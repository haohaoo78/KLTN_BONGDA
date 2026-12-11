"use strict";

const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { APPLICATIONS, TARGETS, MIGRATOR, PROJECT, invariant, privatePaths, physicalDatabase, verifyDsn, runtimeRole, assertPrivateDemo, isLoopback } = require("./targets.cjs");
const { containerEnv } = require("./docker.cjs");
const ui = require("./ui.cjs");
const { assertHostBindings } = require("./vps-release.cjs");

const AUTH_COOKIE = { SESSION_COOKIE_NAME: "sid", REFRESH_COOKIE_NAME: "refresh" };
const WEB_MODE_KEYS = new Set(["SFL_DATA_MODE", "SFL_MODE_EPOCH", "DEMO_TIME_ENABLED", "DEMO_TIME_TOURNAMENT_IDS", "SCHEDULING_TEST_API_ENABLED"]);
const BACKENDS = APPLICATIONS.filter(name => name !== "web-client");
const jobs = Object.keys(TARGETS).map(name => name.replace(/-service$/, "-migrate"));
const quote = value => JSON.stringify(value).replace(/\$/g, "$$$$");

function privateWrite(file, value) {
  const staged = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(staged, value, { mode: 0o600 });
  const sleeper = new Int32Array(new SharedArrayBuffer(4));
  for (let attempt = 0; ; attempt++) {
    try { fs.renameSync(staged, file); return; }
    catch (error) {
      if (process.platform !== "win32" || !["EPERM","EBUSY","EACCES"].includes(error.code) || attempt >= 12) throw error;
      // Docker Desktop, antivirus and the progress reader can briefly own the read handle.
      Atomics.wait(sleeper, 0, 0, 30 + attempt * 15);
    }
  }
}

function assertPorts(container) {
  invariant(container.HostConfig.NetworkMode !== "host" &&
    Object.values(container.HostConfig.PortBindings ?? {}).flat().filter(Boolean).every(port => isLoopback(port.HostIp)),
  "Demo requires loopback-only container bindings");
}

function capture(root, docker, release, skipBuild) {
  const base = path.join(root, "docker-compose.yml");
  const compose = JSON.parse(docker.compose(docker.release?.composeFiles ?? [base], ["--profile", "apps", "config", "--format", "json"]));
  const result = { release, vps:Boolean(docker.release), services: {} };
  for (const name of APPLICATIONS) {
    const current = docker.container(name);
    invariant(current.State.Running, `Cannot capture existing runtime: ${name} is not running`);
    const environment = containerEnv(current);
    if (docker.release) {
      const pinned = JSON.parse(docker.call(["image","inspect",docker.release.refs[name]]))[0].Id;
      invariant(current.Image === pinned && environment.SFL_DATA_MODE !== "demo", `Unexpected active VPS image for ${name}`);
      if (name === "web-client") assertHostBindings(current,5173);
      if (name === "api-gateway" || name === "auth-service") {
        const url=new URL(environment.APP_PUBLIC_URL);
        invariant(url.protocol==="https:" && !isLoopback(url.hostname), "VPS Demo requires the existing public HTTPS origin");
      }
    } else {
      assertPrivateDemo(environment);
    }
    assertPorts(current);
    let selected = current.Image;
    try { docker.call(["image", "inspect", selected]); }
    catch {
      const reference = compose.services[name].image ?? `${PROJECT}-${name}`;
      try { selected = JSON.parse(docker.call(["image", "inspect", reference]))[0].Id; }
      catch {
        invariant(!skipBuild, `-SkipBuild: no reusable image was found for ${name}`);
        docker.compose([base], ["--profile", "apps", "build", name], { show: true });
        selected = JSON.parse(docker.call(["image", "inspect", reference]))[0].Id;
      }
      console.log(`Running image for ${name} is not retained; using verified local image ${selected.slice(0, 19)}.`);
    }
    const image = `sanco-mode/${name}:${selected.slice(7, 23)}`;
    docker.call(["image", "tag", selected, image]);
    result.services[name] = { image, id: selected, environment };
  }
  return result;
}

function validateIsolationAccess(snapshot, mode, seed) {
  if (mode !== "demo") return;
  if (!snapshot.vps) for (const entry of Object.values(snapshot.services)) assertPrivateDemo(entry.environment);
  invariant(process.platform === "win32" || process.env.SFL_PRIVATE_DEMO_INGRESS === "confirmed",
    "On Linux, confirm that the Demo fixture is protected by the configured ingress");
  invariant(!seed || mode === "demo", "Seeding outside Demo is forbidden");
}

function render(root, snapshot, secrets, mode, epoch, seed = false, privateVerifier = false, notificationCanFenceMail = false) {
  invariant(epoch > 0 && Number.isSafeInteger(epoch), "Invalid mode epoch");
  validateIsolationAccess(snapshot, mode, seed);
  const directory = privatePaths(root).directory;
  const overlay = path.join(directory, `compose.${mode}${seed ? ".seed" : ""}.yml`);
  const output = ["# PRIVATE - generated configuration; do not print or commit.", "services:"];
  const expected = {};
  const redisIndex = mode === "demo" ? 1 : 0;
  const vpsDemo = snapshot.vps && mode === "demo";
  const demoSmtp = mode === "demo" && !seed && ui.enabled(root) && notificationCanFenceMail;
  const webPort = 5173;
  for (const name of APPLICATIONS) {
    const env = { ...snapshot.services[name].environment, SFL_DATA_MODE: mode, SFL_MODE_EPOCH: String(epoch) };
    delete env.SFL_VPS_DEMO_MANAGED;
    delete env.SFL_DEMO_MAIL_FENCE;
    if (snapshot.vps && ui.enabled(root)) {
      env.SFL_VPS_DEMO_MANAGED = "1";
      env.DEMO_RUNTIME_MANAGEMENT_ENABLED = "false";
      if (name === "api-gateway" && !seed) env.SFL_DEMO_UI_BRIDGE = "1";
    }
    for (const key of ["DATABASE_URL", "ACCOUNT_DATABASE_URL", "SCHEDULING_DATABASE_URL", "DISCIPLINE_DATABASE_URL", "REDIS_URL"]) delete env[key];
    if (TARGETS[name]) {
      const role = runtimeRole(name, mode);
      for (const [key, logical] of Object.entries(TARGETS[name])) {
        env[key] = `postgresql://${role}:${secrets[role]}@postgres:5432/${physicalDatabase(logical, mode)}`;
        verifyDsn(env[key], logical, mode, role);
      }
    }
    env.DEMO_RUNTIME_MANAGEMENT_ENABLED = "false";
    env.DEMO_TIME_ENABLED = String(mode === "demo");
    env.DEMO_TIME_TOURNAMENT_IDS = mode === "demo" ? "*" : "";
    env.SCHEDULING_TEST_API_ENABLED = String(mode === "demo");
    env.SEED_DEMO_USERS = "false";
    if (name === "auth-service") {
      const redisRole = `sfl_${mode}`;
      env.REDIS_URL = `redis://${redisRole}:${secrets[redisRole]}@redis:6379/${redisIndex}`;
      env.SFL_SESSION_PREFIX = `sfl:${mode}:session:${epoch}:`;
      env.REFRESH_COOKIE_NAME = `sfl_${mode}_${epoch}_${AUTH_COOKIE.REFRESH_COOKIE_NAME}`;
      if (mode === "demo") env.EMAIL_VERIFICATION_REQUIRED = seed ? "false" : "true";
      if (seed) env.NODE_ENV = "test";
      if (vpsDemo) env.COOKIE_SECURE = "true";
    }
    if (name === "auth-service" || name === "api-gateway") {
      env.SESSION_COOKIE_NAME = `sfl_${mode}_${epoch}_${AUTH_COOKIE.SESSION_COOKIE_NAME}`;
    }
    if (name === "api-gateway") {
      delete env.SFL_VERIFIER_PRIVATE;
      if (privateVerifier) env.SFL_VERIFIER_PRIVATE = "true";
    }
    if (mode === "demo") {
      if (vpsDemo && (name === "match-service" || name === "tournament-service")) env.NODE_ENV = "development";
      const retainSmtp = name === "notification-service" && demoSmtp;
      for (const key of Object.keys(env)) {
        if (/^POSTGRES_/.test(key) || (!retainSmtp && /^(SMTP_|EMAIL_FROM|MAIL_FROM)/.test(key))) delete env[key];
      }
      if (env.INTERNAL_API_KEY !== undefined) env.INTERNAL_API_KEY = secrets.sfl_demo_internal;
      if (name === "auth-service") env.SESSION_SECRET = secrets.sfl_demo_session;
      if (name === "notification-service") {
        if (retainSmtp) {
          env.SFL_DEMO_MAIL_FENCE = "true";
        } else {
          env.NODE_ENV = "test";
          env.MAIL_DELIVERY_MODE = "disabled";
        }
      }
    }
    expected[name] = env;
    const bridge = ui.enabled(root) && (name === "auth-service" || name === "web-client");
    if (bridge) env.SFL_DEMO_UI_BRIDGE = "1";
    output.push(`  ${name}:`, `    image: ${quote(snapshot.services[name].image)}`, "    pull_policy: never",
      `    restart: ${JSON.stringify(seed ? "no" : "unless-stopped")}`, `    environment: !override ${quote(env)}`);
    if (bridge || env.SFL_DEMO_MAIL_FENCE === "true" || privateVerifier && name === "api-gateway") {
      const settings = ui.paths(root);
      const mount = (source, target, read_only) => ({ type: "bind", source: source.replace(/\\/g, "/"), target, read_only, bind: { create_host_path: false } });
      const mounts = [mount(settings.public, "/run/sanco-demo-public", true)];
      if (name === "auth-service" && !seed) mounts.push(mount(settings.policy(mode), "/run/sanco-demo-policy", true),
        mount(settings.inbox, "/run/sanco-demo-inbox", false));
      output.push(`    volumes: ${quote(mounts)}`);
    }
    // The browser keeps port 5173. Host-side fixture scripts use a private
    // gateway binding which is never reused by the real gateway.
    if (snapshot.vps && name === "web-client") {
      output.push(`    ports: !override ["127.0.0.1:${webPort}:80"]`);
    } else if ((privateVerifier || snapshot.vps) && BACKENDS.includes(name)) {
      output.push("    ports: !override []");
    } else if (mode === "demo" && name === "api-gateway") {
      output.push('    ports: !override ["127.0.0.1::8080"]');
    }
  }
  if (mode === "demo") {
    for (const [service, variables] of Object.entries(TARGETS)) {
      const migration = service.replace(/-service$/, "-migrate");
      const env = {};
      for (const [key, logical] of Object.entries(variables)) {
        env[key] = `postgresql://${MIGRATOR}:${secrets[MIGRATOR]}@postgres:5432/${physicalDatabase(logical, mode)}`;
        verifyDsn(env[key], logical, mode, MIGRATOR);
      }
      output.push(`  ${migration}:`, `    image: ${quote(snapshot.services[service].image)}`, `    environment: !override ${quote(env)}`);
    }
  }
  privateWrite(overlay, output.join("\n") + "\n");
  return { overlay, expected, redisIndex, privateVerifier, webPort, vpsDemo };
}

function redisFiles(root, secrets) {
  const files = privatePaths(root);
  const acl = ["user default off"];
  const hash = value => crypto.createHash("sha256").update(value).digest("hex");
  for (const mode of ["real", "demo"]) {
    acl.push(`user sfl_${mode} on #${hash(secrets[`sfl_${mode}`])} ~sfl:${mode}:* +ping +info +select +get +setex +del +sadd +smembers +srem +expire +multi +exec +hgetall +client|setname +client|setinfo`);
  }
  acl.push(`user sfl_health on #${hash(secrets.sfl_health)} +ping`);
  privateWrite(files.redisAcl, acl.join("\n") + "\n");
  const overlay = path.join(files.directory, "compose.redis.yml");
  const command = ["sh", "-ec", "umask 077; cp /run/sanco-redis.acl /tmp/sanco-redis.acl; chown redis:redis /tmp/sanco-redis.acl; exec docker-entrypoint.sh redis-server --aclfile /tmp/sanco-redis.acl"];
  const health = ["CMD-SHELL", 'REDISCLI_AUTH="$$SFL_REDIS_HEALTH_PASSWORD" redis-cli --user sfl_health ping | grep -qx PONG'];
  privateWrite(overlay, [
    "services:", "  redis:", `    command: ${JSON.stringify(command)}`,
    `    volumes: ${JSON.stringify([files.redisAcl.replace(/\\/g,"/") + ":/run/sanco-redis.acl:ro"])}`,
    `    environment: ${quote({ SFL_REDIS_HEALTH_PASSWORD: secrets.sfl_health })}`,
    "    healthcheck:", `      test: ${JSON.stringify(health)}`,
  ].join("\n") + "\n");
  return overlay;
}

function assertCreated(docker, config, snapshot, names) {
  const containers=docker.containers(names);
  for (const [index,name] of names.entries()) {
    const container=containers[index];
    invariant(container.Config.Labels["com.docker.compose.project"] === PROJECT && container.Image === snapshot.services[name].id, `Unexpected image or project for ${name}`);
    const existing = containerEnv(container);
    for (const [key, value] of Object.entries(config.expected[name])) {
      // Nginx hosts the fixed SPA/status endpoint while API containers change.
      if (name === "web-client" && existing.SFL_DEMO_UI_BRIDGE === "1" && WEB_MODE_KEYS.has(key)) continue;
      invariant(existing[key] === value, `Incorrect rendered ${key} for ${name}; refusing to start`);
    }
    if ((existing.SFL_DEMO_UI_BRIDGE === "1" && name !== "api-gateway") || existing.SFL_VERIFIER_PRIVATE === "true" ||
        config.expected[name].SFL_DEMO_MAIL_FENCE === "true") {
      const mount = container.Mounts.find(item => item.Destination === "/run/sanco-demo-public");
      invariant(mount?.Type === "bind" && !mount.RW, "Demo status mount must be read-only");
    }
    for (const key of ["DATABASE_URL", "ACCOUNT_DATABASE_URL", "SCHEDULING_DATABASE_URL", "DISCIPLINE_DATABASE_URL", "REDIS_URL"]) {
      invariant(existing[key] === config.expected[name][key], `Unexpected ${key} for ${name}`);
    }
    if (config.expected[name].SFL_DATA_MODE === "demo") {
      assertPorts(container);
      const fencedSmtp = name === "notification-service" && config.expected[name].SFL_DEMO_MAIL_FENCE === "true";
      invariant(!Object.entries(existing).some(([key, value]) => value &&
        (/^POSTGRES_/.test(key) || (!fencedSmtp && /^(SMTP_|EMAIL_FROM|MAIL_FROM)/.test(key)))),
      `Demo would receive unguarded mail or cluster configuration in ${name}`);
    }
    if (config.privateVerifier && BACKENDS.includes(name)) {
      invariant(!container.HostConfig.PublishAllPorts &&
        !Object.values(container.HostConfig.PortBindings ?? {}).some(bindings => bindings?.length),
      `Private verifier cannot use a published port on ${name}`);
    }
    if (snapshot.vps) {
      assertHostBindings(container,name === "web-client" ? config.webPort : null);
    }
  }
  return containers;
}

function stop(docker, keepWeb = false) {
  for (const group of [keepWeb ? ["api-gateway"] : ["web-client", "api-gateway"], BACKENDS.filter(name => name !== "api-gateway")]) {
    const ids = docker.containers(group,false).filter(container => container?.State.Running).map(container => container.Id);
    if (ids.length) docker.call(["stop", "--time", "25", ...ids]);
  }
}

module.exports = { BACKENDS, jobs, privateWrite, capture, render, redisFiles, assertCreated, stop };
