"use strict";

const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { execFileSync } = require("node:child_process");
const readline = require("node:readline/promises");
const { PROJECT, TARGETS, DATABASES, APPLICATIONS, RESET, invariant, privatePaths, readState, physicalDatabase, assertPrivateDemo } = require("./data-mode/targets.cjs");
const { connectDocker, containerEnv } = require("./data-mode/docker.cjs");
const { postgres, backup, databaseFingerprints, identifier, literal } = require("./data-mode/backup.cjs");
const { credentials, provision, assertIsolation, verifyModeTargets, loginProbe, MARKER } = require("./data-mode/provision.cjs");
const { BACKENDS, jobs, privateWrite, capture, render, redisFiles, assertCreated, stop } = require("./data-mode/compose.cjs");
const ui = require("./data-mode/ui.cjs");
const demoSnapshot = require("./data-mode/snapshot.cjs");
const { lock } = require("./data-mode/operation-lock.cjs");
const { runSnapshotReset } = require("./data-mode/reset-cycle.cjs");
const { releaseContext, assertManagedReal } = require("./data-mode/vps-release.cjs");

const codeRoot = path.resolve(__dirname, "..");
const managedDeploy = process.argv[2] === "deploy-managed";
const vps = releaseContext(codeRoot, managedDeploy);
const root = vps?.root ?? codeRoot;
const locations = privatePaths(root);
const snapshotFile = path.join(locations.directory, "baseline.private.json");
const base = path.join(root, "docker-compose.yml");
const baseFiles = vps?.composeFiles ?? [base];
const writeState = value => privateWrite(locations.state, JSON.stringify(value, null, 2) + "\n");

function inventory(pg) {
  const { buildManifest } = require("./system-test-data/manifest.cjs");
  const manifest = buildManifest(root);
  const ids = manifest.accounts.map(row => row.id);
  const tournamentNames = manifest.tournaments.map(tournament=>literal(tournament.name)).join(",");
  const tournamentIds = JSON.parse(pg.sql("sfl_tournament",
    `SELECT coalesce(json_agg(id ORDER BY id),'[]') FROM tournaments WHERE name IN (${tournamentNames})
      AND created_by IN (${ids.map(literal).join(",")});`));
  const rosterChecks = [
    ["sfl_user", "users", "id", ids],
    ["sfl_team", "players", "user_id", ids],
    ["sfl_team", "teams", "captain_id", ids],
    ["sfl_tournament", "tournaments", "created_by", ids],
    ["sfl_team", "team_registrations", "tournament_id", tournamentIds],
    ["sfl_team", "rosters", "tournament_id", tournamentIds],
    ["sfl_team", "tournament_player_invitations", "tournament_id", tournamentIds],
    ["sfl_match", "matches", "tournament_id", tournamentIds],
    ["sfl_scheduling", "schedules", "tournament_id", tournamentIds],
    ["sfl_discipline", "suspensions", "tournament_id", tournamentIds],
    ["sfl_notification", "notifications", "user_id", ids],
  ];
  return Object.fromEntries(rosterChecks.map(([db, table, field, keys]) => {
    const values = keys.map(key => {
      invariant(/^[a-f0-9-]{36}$/i.test(key), "Fixture identifier must be a UUID");
      return "'" + key + "'";
    }).join(",") || "NULL";
    const result = pg.sql(db, `SELECT count(*) FILTER (WHERE ${identifier(field)} IN (${values})),count(*) FROM ${identifier(table)};`);
    const [linkedToFixture, total] = result.split("|").map(Number);
    return [`${db}.${table}`, { linkedToFixture, total, reference: field }];
  }));
}

function restoreProof(pg, file) {
  const safeRoot = path.join(root, "backups", "data-mode");
  const proofPath = fs.realpathSync(file);
  invariant(path.relative(safeRoot, proofPath).match(/^real-\d+[\\/]manifest\.json$/), "Backup manifest must be under this checkout's private backup directory");
  const proof = JSON.parse(fs.readFileSync(proofPath, "utf8"));
  invariant(proof.postgresId === pg.container.Id &&
    proof.artifacts?.length === 9 && proof.artifacts.some(item => item.database === "redis"),
    "Backup does not match this PostgreSQL and Redis deployment");
  for (const archive of proof.artifacts) {
    invariant(DATABASES.includes(archive.database) || archive.database === "redis", "Unexpected archive name in backup manifest");
    const name = archive.database === "redis" ? "redis.rdb" : archive.database + ".dump";
    const bytes = fs.readFileSync(path.join(path.dirname(proofPath), name));
    invariant(bytes.length === archive.bytes && crypto.createHash("sha256").update(bytes).digest("hex") === archive.sha256, `${name} digest does not match`);
  }
  return proof;
}

function pinnedAuth(docker, captured, skipBuild) {
  if (vps) {
    docker.call(["run","--rm","--pull","never","--network","none","--entrypoint","sh",captured.services["auth-service"].id,
      "-ec","grep -q userSessionsKey /app/services/auth-service/dist/services/sessionStore.js"]);
    return;
  }
  if (!skipBuild) docker.compose([base], ["--profile", "apps", "build", "auth-service"], { show: true });
  const image = JSON.parse(docker.call(["image", "inspect", "sfl/auth-service:local"]))[0];
  docker.call(["run", "--rm", "--pull", "never", "--network", "none", "--entrypoint", "sh", image.Id,
    "-ec", "grep -q userSessionsKey /app/services/auth-service/dist/services/sessionStore.js"]);
  const tag = "sanco-mode/auth-service:" + image.Id.slice(7,23);
  docker.call(["image", "tag", image.Id, tag]);
  captured.services["auth-service"] = { ...captured.services["auth-service"], id: image.Id, image: tag };
}

function verifyRedis(docker, secrets, mode) {
  const redis = docker.container("redis");
  const opposite = mode === "demo" ? "real" : "demo";
  const value = docker.call(["exec", "-i", redis.Id, "sh", "-ec",
    'IFS= read -r REDISCLI_AUTH; export REDISCLI_AUTH; exec redis-cli --user "$1" get "$2"',
    "sh", "sfl_" + mode, "sfl:" + opposite + ":session:probe"], { input: secrets["sfl_" + mode] + "\n" });
  invariant(value.includes("NOPERM"), "Redis realm ACL did not reject the opposite prefix");
}

async function health(docker, names) {
  const until = Date.now() + 150000;
  do {
    const states = docker.containers(names).map(item=>item.State);
    invariant(!states.some(value => ["exited", "dead"].includes(value.Status)), "A mode container exited before becoming healthy");
    if (states.every(value => value.Running && (!value.Health || value.Health.Status === "healthy"))) return;
    await new Promise(resolve => setTimeout(resolve, 1200));
  } while (Date.now() < until);
  throw new Error("The local mode did not become healthy in time");
}

function redisOverlay(docker, secrets, mode, privateVerifier = false) {
  if (privateVerifier) {
    const current=docker.container("redis");
    const file=path.join(locations.directory,"compose.redis.yml");
    invariant(current.State.Running && containerEnv(current).SFL_REDIS_HEALTH_PASSWORD===secrets.sfl_health &&
      fs.existsSync(file), "Snapshot reset requires the existing isolated Redis; it will not restart Redis");
    verifyRedis(docker,secrets,mode);
    return file;
  }
  const file = redisFiles(root, secrets);
  const previous = docker.container("redis");
  const volume = previous.Mounts.find(item => item.Destination === "/data");
  invariant(volume?.Type === "volume", "Redis is missing its existing named volume");
  const ready = previous.State.Running && containerEnv(previous).SFL_REDIS_HEALTH_PASSWORD === secrets.sfl_health;
  if (!ready) {
    docker.compose([...baseFiles, file], ["up", "-d", "--no-deps", "--no-build", "--pull", "never", "--wait", "redis"]);
    invariant(docker.container("redis").Mounts.find(item => item.Destination === "/data")?.Name === volume.Name, "Redis volume changed");
  }
  verifyRedis(docker, secrets, mode);
  return file;
}

async function probeFence(docker) {
  const web = docker.container("web-client");
  const mount = web.Mounts.find(item => item.Destination === "/run/sanco-demo-public");
  invariant(web.State.Running && mount?.Type === "bind" && !mount.RW,
    "Reset requires the running Web maintenance bind mount");
  const port = web.NetworkSettings.Ports["80/tcp"]?.find(item => item.HostIp === "127.0.0.1")?.HostPort;
  invariant(port, "Web is not bound to local loopback");
  const response = await fetch(`http://127.0.0.1:${port}/api/matches/live/stream`, {
    signal: AbortSignal.timeout(3500),
  });
  if (response.status !== 503) await response.body?.cancel();
  invariant(response.status === 503 && (await response.json()).error?.code === "DEMO_RUNTIME_MAINTENANCE",
    "Web did not confirm Demo maintenance; refusing database restore");
}

async function publishWeb(docker, config, snapshot, files) {
  const web = docker.container("web-client", false);
  const keepWeb = ui.ingressClosed(root) && web?.State.Running && web.Image === snapshot.services["web-client"].id &&
    containerEnv(web).SFL_DEMO_UI_BRIDGE === "1" &&
    (!vps || web.NetworkSettings.Ports["80/tcp"]?.some(binding=>binding.HostPort===String(config.webPort)));
  if (!keepWeb) docker.compose(files, ["up", "--no-start", "--no-deps", "--no-build", "--pull", "never", "--force-recreate", "web-client"]);
  assertCreated(docker, config, snapshot, ["web-client"]);
  if (!keepWeb) docker.call(["start", docker.container("web-client").Id]);
  await health(docker, ["web-client"]);
  if (ui.ingressClosed(root)) {
    await probeFence(docker);
    if (config.vpsDemo) {
      const ingress = `http://127.0.0.1:${config.webPort}/`;
      const result = await fetch(ingress, { signal: AbortSignal.timeout(3500), redirect: "error" });
      await result.body?.cancel();
      invariant(result.status===401 && result.headers.get("www-authenticate")?.includes("San Co Demo"),
        "VPS Demo access gate was not verified; ingress stays closed");
      const password = fs.readFileSync(ui.paths(root).vpsDemoPassword, "utf8").trim();
      const authorization = "Basic " + Buffer.from(`demo:${password}`).toString("base64");
      const permitted = await fetch(ingress, { headers: { authorization }, signal: AbortSignal.timeout(3500), redirect: "error" });
      await permitted.body?.cancel();
      invariant(permitted.status === 200, "VPS Demo access credentials could not be verified; ingress stays closed");
    }
    return;
  }
  const port = docker.container("web-client").NetworkSettings.Ports["80/tcp"]?.find(item => item.HostIp === "127.0.0.1")?.HostPort;
  invariant(port, "Web is not bound to local loopback");
  for (let attempt = 0; attempt < 12; attempt++) {
    try {
      const response = await fetch(`http://127.0.0.1:${port}/health`, { signal: AbortSignal.timeout(3500) });
      if (response.ok) { await response.body?.cancel(); return; }
    } catch { /* the fixed Web container may have cached the old Gateway address */ }
    await new Promise(resolve => setTimeout(resolve, 1000));
  }
  throw Error("Gateway is not healthy through the web ingress");
}

async function startMode(docker, pg, snapshot, secrets, mode, epoch, seed = false, holdWeb = false, privateVerifier = false) {
  if (vps && mode === "demo") invariant(ui.ingressClosed(root) && fs.existsSync(ui.paths(root).demoAccess),
    "VPS Demo requires a closed, authenticated ingress before starting its backend");
  verifyModeTargets(docker, pg, secrets, mode);
  const redis = redisOverlay(docker, secrets, mode, privateVerifier);
  const verifier = privateVerifier || Boolean(vps && mode === "demo");
  const config = render(root, snapshot, secrets, mode, epoch, seed, verifier,
    !seed && mode === "demo" && notificationCanFenceMail(docker, snapshot));
  const files = [...(docker.release?.composeFiles ?? baseFiles), redis, config.overlay];
  docker.compose(files, ["--profile", "apps", "config", "--quiet"]);
  docker.compose(files, ["up", "--no-start", "--no-deps", "--no-build", "--pull", "never", "--force-recreate", ...BACKENDS]);
  const ids = assertCreated(docker, config, snapshot, BACKENDS).map(item=>item.Id);
  docker.call(["start", ...ids]);
  await health(docker, BACKENDS);
  if (verifier) {
    const gateway=docker.container("api-gateway");
    const checked=docker.call(["exec",gateway.Id,"node","-e",`
      const address=Object.values(require("node:os").networkInterfaces()).flat()
        .find(item=>item.family==="IPv4"&&!item.internal)?.address;
      if (!address) process.exit(1);
      fetch("http://"+address+":8080/api/matches/live/stream",{signal:AbortSignal.timeout(3500)})
        .then(async response=>{if(response.status!==503)process.exit(1);
          if((await response.json()).error?.code!=="DEMO_RUNTIME_MAINTENANCE")process.exit(1);
        }).catch(()=>process.exit(1));
    `]);
    invariant(checked.trim()==="", "Gateway maintenance verification failed");
  }
  if (!seed && !holdWeb) await publishWeb(docker, config, snapshot, files);
  return { ...config, files };
}

async function deployManaged(previous, origin, previousOrigin) {
  invariant(managedDeploy && vps && /^[0-9a-f]{40}$/.test(previous ?? "") && previous !== vps.revision,
    "Use the signed VPS release receiver to update the managed runtime");
  const deploy = path.join(root, ".deploy");
  const pending = path.join(deploy, "operation.pending");
  const lockFile = fs.lstatSync(path.join(root, ".local-legacy-config/system-test-data/ubuntu-seed.lock"));
  const inherited = fs.fstatSync(9);
  invariant(lockFile.isFile() && lockFile.dev === inherited.dev && lockFile.ino === inherited.ino,
    "Managed deploy is missing the shared host operation lock");
  execFileSync("flock", ["-n", "3"], { stdio: ["ignore", "ignore", "ignore", 9] });
  let previousRelease;
  let state;
  let baseline;
  let next;
  let docker;
  let fallback;
  let pg;
  let secrets;
  try {
    previousRelease = releaseContext(path.join(deploy, "releases", previous));
    invariant(origin.startsWith("https://") && previousOrigin.startsWith("https://"),
      "Managed VPS mail and browser sessions require the public HTTPS origin");
    state = readState(root);
    assertManagedReal(state, previous);
    invariant(ui.enabled(root) && !ui.ingressClosed(root), "Managed Web is unavailable or already under maintenance");
    baseline = JSON.parse(fs.readFileSync(snapshotFile, "utf8"));
    invariant(baseline.vps && baseline.release === previous, "Managed baseline does not match the verified release");
    fallback = connectDocker(root, previousRelease);
    fallback.carryOperationLock(9);
    docker = connectDocker(root, vps);
    docker.carryOperationLock(9);
    pg = postgres(docker);
    invariant(fs.lstatSync(locations.credentials).isFile(), "Existing managed credentials are required");
    secrets = credentials(root);
    verifyModeTargets(docker, pg, secrets, "real");
    redisOverlay(fallback, secrets, "real", true);
    for (const [index, current] of docker.containers(APPLICATIONS).entries()) {
      const name = APPLICATIONS[index];
      invariant(current.State.Running && current.Image === baseline.services[name].id &&
        (name === "web-client" || containerEnv(current).SFL_DATA_MODE === "real"), `Current ${name} does not match the Real baseline`);
    }
    const compose = JSON.parse(docker.compose(vps.composeFiles, ["--profile", "apps", "config", "--format", "json"]));
    next = { ...baseline, release: vps.revision, services: {} };
    for (const name of APPLICATIONS) {
      const image = vps.refs[name];
      const id = JSON.parse(docker.call(["image", "inspect", image]))[0].Id;
      next.services[name] = { image, id, environment: compose.services[name].environment ?? {} };
    }
    invariant(notificationCanFenceMail(docker, next), "The new Notification image must support fenced Demo SMTP");
    require("./system-test-data/verify.cjs").checkVerifierDependencies();
  } catch (error) {
    fs.unlinkSync(pending);
    throw error;
  }

  const epoch = state.modeEpoch + 1;
  const currentFile = path.join(deploy, "current");
  const previousFile = path.join(deploy, "previous");
  const oldPrevious = fs.existsSync(previousFile) ? fs.readFileSync(previousFile, "utf8") : null;
  const verified = path.join(deploy, "verified", vps.revision);
  function recordActive(snapshot, activeEpoch) {
    privateWrite(snapshotFile, JSON.stringify(snapshot));
    writeState({ ...state, release: snapshot.release, modeEpoch: activeEpoch, operationStage: null, lastFailure: null });
  }
  async function checkPublicFence(publicOrigin) {
    const response = await fetch(new URL("/health", publicOrigin), { signal: AbortSignal.timeout(12000), redirect: "error" });
    const protectedByWeb = response.status === 503 && (await response.json()).error?.code === "DEMO_RUNTIME_MAINTENANCE";
    if (response.status !== 503) await response.body?.cancel();
    invariant(protectedByWeb, "Public HTTPS does not reach the managed maintenance ingress");
  }
  ui.fence(root, true);
  try {
    await probeFence(docker);
    await checkPublicFence(previousOrigin);
  } catch (error) {
    ui.fence(root, false);
    fs.unlinkSync(pending);
    throw error;
  }

  writeState({ ...state, phase: "switching", activeMode: null, operationStage: "release-deploy", modeEpoch: epoch });
  try {
    stop(docker, true);
    applyManagedMigrations(docker, next, secrets, epoch);
    await startMode(docker, pg, next, secrets, "real", epoch);
    await checkPublicFence(origin);
    // The VPS keeps the SPA available during maintenance. Check the deep link
    // before recording the release so a broken Nginx route restores the old stack.
    const adminPage = await fetch(new URL("/admin?section=institutions", origin), {
      signal: AbortSignal.timeout(12000), redirect: "error",
    });
    const isHtml = adminPage.headers.get("content-type")?.startsWith("text/html");
    await adminPage.body?.cancel();
    invariant(adminPage.ok && isHtml, "Public HTTPS does not serve the Admin deep link");
    recordActive(next, epoch);
    privateWrite(previousFile, previous + "\n");
    fs.closeSync(fs.openSync(verified, "wx", 0o600));
    privateWrite(currentFile, vps.revision + "\n");
  } catch (error) {
    try {
      stop(fallback, true);
      await startMode(fallback, pg, baseline, secrets, "real", epoch + 1);
      await checkPublicFence(previousOrigin);
      recordActive(baseline, epoch + 1);
      privateWrite(currentFile, previous + "\n");
      if (oldPrevious === null) fs.rmSync(previousFile, { force: true });
      else privateWrite(previousFile, oldPrevious);
      fs.rmSync(verified, { force: true });
      fs.unlinkSync(pending);
      ui.fence(root, false);
    } catch (recovery) {
      writeState({ ...state, activeMode: null, phase: "maintenance", operationStage: "release-deploy",
        lastFailure: error.message, recoveryFailure: recovery.message });
      throw new Error("Managed deploy and rollback failed; maintenance remains enabled. Inspect the host journals.");
    }
    throw new Error(`Managed deploy failed; restored ${previous}. ${error.message}`);
  }
  fs.unlinkSync(pending);
  ui.fence(root, false);
  console.log(`Verified managed Real release ${vps.revision}; Demo data and Snapshot unchanged.`);
}

function notificationCanFenceMail(docker, snapshot) {
  const [image] = JSON.parse(docker.call(["image", "inspect", snapshot.services["notification-service"].id]));
  return image.Config?.Labels?.["org.sanco.demo-mail-fence"] === "1";
}

function managedMigrationPlan() {
  const file = path.join(codeRoot, "migration-plan.json");
  if (!fs.existsSync(file)) return null;
  const plan = JSON.parse(fs.readFileSync(file, "utf8"));
  invariant(plan.kind === "transactional-additive" && plan.service === "organization-service" &&
    plan.version === 36 && plan.name === "club-request-withdrawal",
  "Managed migration plan is not an approved migration 36 transition");
  return plan;
}

function runManagedMigration(docker, files, job) {
  docker.compose(files, ["run", "--rm", "--no-deps", "--pull", "never", job]);
}

function applyManagedMigrations(docker, snapshot, secrets, epoch) {
  if (!managedMigrationPlan()) return;
  runManagedMigration(docker, vps.composeFiles, "organization-migrate");
  // deployManaged has already fenced the public HTTPS ingress and verified the
  // maintenance response before reaching this point. Keep the Linux-only
  // confirmation scoped to rendering this private migration overlay; the
  // deploy wrapper intentionally runs the helper with a clean environment.
  const previousIngressConfirmation = process.env.SFL_PRIVATE_DEMO_INGRESS;
  process.env.SFL_PRIVATE_DEMO_INGRESS = "confirmed";
  try {
    const demo = render(root, snapshot, secrets, "demo", epoch, false, true, false);
    runManagedMigration(docker, [...vps.composeFiles, demo.overlay], "organization-migrate");
  } finally {
    if (previousIngressConfirmation === undefined) delete process.env.SFL_PRIVATE_DEMO_INGRESS;
    else process.env.SFL_PRIVATE_DEMO_INGRESS = previousIngressConfirmation;
  }
}

async function confirmation(args) {
  const expected = "RESET " + PROJECT + " DEMO";
  const supplied = args.includes("--confirm") ? args[args.indexOf("--confirm") + 1] : null;
  if (supplied !== null) { invariant(supplied === expected, "The explicit Demo reset confirmation is incorrect"); return; }
  invariant(process.stdin.isTTY, "Reset requires an interactive or explicit Demo confirmation");
  const input = readline.createInterface({ input: process.stdin, output: process.stdout });
  try { invariant((await input.question(`Only the eight Demo databases will be reset. Type ${expected}: `)) === expected, "Reset cancelled"); }
  finally { input.close(); }
}

function resetDemo(docker, pg, secrets) {
  for (const logical of DATABASES) {
    const db = physicalDatabase(logical, "demo");
    const result = loginProbe(docker, pg, db, RESET, secrets[RESET],
      `SELECT current_database(),current_user,shobj_description(oid,'pg_database') FROM pg_database WHERE datname=current_database();`);
    invariant(result === `${db}|${RESET}|${MARKER}`, "Reset target identity does not match the Demo manifest");
    const writers = loginProbe(docker, pg, db, RESET, secrets[RESET], "SELECT count(*) FROM pg_stat_activity WHERE datname=current_database() AND pid<>pg_backend_pid();");
    invariant(writers === "0", `Connections are still active in ${db}`);
    const tables = JSON.parse(loginProbe(docker, pg, db, RESET, secrets[RESET],
      "SELECT coalesce(json_agg(tablename ORDER BY tablename),'[]') FROM pg_tables WHERE schemaname='public' AND tablename<>'sfl_schema_migrations';"));
    invariant(tables.length > 0, `The Demo migrations have not prepared ${db}`);
    const objects = tables.map(name => "public." + identifier(name));
    loginProbe(docker, pg, db, RESET, secrets[RESET],
      `BEGIN; SET LOCAL lock_timeout='4s'; TRUNCATE TABLE ${objects.join(", ")} RESTART IDENTITY; COMMIT;`);
    const count = loginProbe(docker, pg, db, RESET, secrets[RESET],
      "SELECT sum(n) FROM (" + objects.map(name => `SELECT count(*) n FROM ${name}`).join(" UNION ALL ") + ") q;");
    invariant(count === "0", `Demo reset did not leave ${db} empty`);
  }
}

async function main() {
  const [action = "status", ...args] = process.argv.slice(2);
  if (managedDeploy) return deployManaged(...args);
  invariant(["status","inventory","backup","provision","setup","on","off","recover-real","verify","verify-fixture","refresh-ui","snapshot-create","snapshot-check","snapshot-reset","snapshot-recover"].includes(action),
    "Usage: node scripts/data-mode.cjs status|inventory|backup|provision|setup|on|off|recover-real|verify|verify-fixture|refresh-ui|snapshot-create|snapshot-check|snapshot-reset|snapshot-recover");
  if (action === "status" && !args.includes("--live")) { console.log(JSON.stringify(readState(root), null, 2)); return; }
  const operation = lock(root, action);
  try {
    const docker = connectDocker(root);
    docker.carryOperationLock(operation.fd);
    const pg = postgres(docker);
    if (action === "inventory") {
      console.log(JSON.stringify({ fixtureReferences: inventory(pg), realFingerprints: databaseFingerprints(docker, pg, "real") }, null, 2));
      return;
    }
    let state = readState(root);
    const startedAt = Date.now();
    if (args.includes("--initialize-only")) {
      invariant(vps && action === "setup" && !args.includes("--reseed") && !state.demoReady &&
        !state.pendingSeedRun && !state.snapshotResetPending &&
        ["unmanaged","provisioned"].includes(state.phase) && !fs.existsSync(demoSnapshot.directory(root)),
      "Initialization is only for the first VPS Demo seed; inspect the existing state");
    }
    if (vps && ["provision","setup","on","snapshot-reset","snapshot-recover"].includes(action)) {
      const uiFiles = ui.paths(root);
      invariant(process.env.SFL_PRIVATE_DEMO_INGRESS === "confirmed" && ui.enabled(root) &&
        fs.existsSync(uiFiles.vpsStatus) && fs.existsSync(uiFiles.demoPasswordFile) && fs.existsSync(uiFiles.vpsDemoPassword),
        "Configure VPS Demo operators and confirm the protected HTTPS ingress before changing the runtime");
      const deps = require("node:module").createRequire(path.join(codeRoot,"demo-runtime/package.json"));
      deps.resolve("pg"); deps.resolve("bcryptjs");
      if (action === "setup" || action === "snapshot-reset" || action === "snapshot-recover") {
        require("./system-test-data/verify.cjs").checkVerifierDependencies();
      }
      const binding = pg.container.NetworkSettings.Ports["5432/tcp"]?.find(item=>item.HostIp==="127.0.0.1");
      invariant(binding,"VPS seed needs a PostgreSQL IPv4 loopback binding; do not expose the database");
    }
    if (action === "backup") {
      const proof = backup(root, docker, "real");
      console.log(path.join(proof.directory, "manifest.json"));
      return;
    }
    if (action === "provision" || action === "setup" && state.phase === "unmanaged") {
      const backupFile = args.includes("--backup") ? args[args.indexOf("--backup") + 1] : null;
      const proof = backupFile ? restoreProof(pg, backupFile) : backup(root, docker);
      const existing = fs.existsSync(snapshotFile);
      const release = vps?.revision ?? execFileSync("git", ["rev-parse", "HEAD"], { cwd: root, encoding: "utf8" }).trim();
      if (!existing) {
        const captured = capture(root, docker, release, args.includes("--skip-build"));
        pinnedAuth(docker, captured, args.includes("--skip-build"));
        privateWrite(snapshotFile, JSON.stringify(captured));
      } else if (args.includes("--refresh-auth")) {
        invariant(!state.activeMode && state.phase === "provisioned", "Auth can only be pinned again before the first activation");
        const captured = JSON.parse(fs.readFileSync(snapshotFile, "utf8"));
        pinnedAuth(docker, captured, args.includes("--skip-build"));
        privateWrite(snapshotFile, JSON.stringify(captured));
      }
      const secrets = credentials(root);
      provision(docker, pg, secrets, proof);
      if (state.phase === "unmanaged") {
        state = { ...state, phase:"provisioned", release };
        writeState(state);
      }
      console.log("Verified eight isolated Demo databases and denied all Demo roles on eight real databases.");
      if (action === "provision") return;
    }
    invariant(fs.existsSync(snapshotFile) && fs.existsSync(locations.credentials), "Provision and verify the managed mode first");
    const previousSnapshot = JSON.parse(fs.readFileSync(snapshotFile, "utf8"));
    invariant(!vps || previousSnapshot.vps && previousSnapshot.release===vps.revision,
      "VPS Demo baseline does not match the current release");
    let snapshot = previousSnapshot;
    const secrets = credentials(root);
    if (action==="snapshot-check") {
      const archive=demoSnapshot.loadSnapshot(root);
      invariant(archive.seedRun===state.lastSeed?.runId,"Demo snapshot is incompatible with the current verified fixture");
      demoSnapshot.prepareRestore(docker,pg,secrets,archive);
      console.log("All eight Demo snapshot payloads and schemas have been verified.");
      return;
    }
    if (action === "verify-fixture") {
      invariant(state.activeMode === "demo" && state.phase === "active", "Activate Demo before verifying the fixture");
      const run=state.lastSeed?.runId;
      const clock=state.lastSnapshotReset?.baseDate;
      const fixture=clock ? {...demoSnapshot.checkpoint(root,run),baseDate:clock} : undefined;
      await require("./system-test-data/main.cjs").verifySeed(root,run,{fixture});
      return;
    }
    if (action === "verify" || action === "status") {
      assertIsolation(docker, pg, secrets);
      if (state.activeMode) verifyModeTargets(docker, pg, secrets, state.activeMode);
      if (state.phase === "active") {
        const config = render(root, snapshot, secrets, state.activeMode, state.modeEpoch, false, state.privateVerifier === true,
          state.activeMode === "demo" && notificationCanFenceMail(docker, snapshot));
        assertCreated(docker, config, snapshot, APPLICATIONS);
        await health(docker, APPLICATIONS);
      }
      console.log(JSON.stringify({ ...state, demoPostgresDenials: 56 }, null, 2));
      return;
    }
    const captureDemo = action === "snapshot-create";
    const fastReset = action === "snapshot-reset" || action === "snapshot-recover" ||
      action === "setup" && state.demoReady && !args.includes("--reseed");
    const setup = action === "setup" && !fastReset;
    const captureAfterSeed = args.includes("--capture-snapshot");
    if (captureAfterSeed) {
      invariant(setup, "Capture at seed completion requires an explicit seed operation");
      invariant(!fs.existsSync(demoSnapshot.directory(root)), "Archive the existing snapshot before seeding and capturing a replacement");
    }
    const refresh = action === "refresh-ui";
    const refreshDemo = args.includes("--in-demo");
    invariant(!refreshDemo || (refresh && !vps), "Demo image refresh is only supported by local refresh-ui");
    const refreshNotification = args.includes("--with-notification");
    invariant(!refreshNotification || (refresh && !vps), "Notification image refresh is only supported by local refresh-ui");
    const refreshOrganization = args.includes("--with-organization");
    invariant(!refreshOrganization || (refresh && refreshDemo && !vps), "Organization image refresh is only supported by local refresh-ui in Demo");
    const refreshAllServices = args.includes("--with-all-services");
    invariant(!refreshAllServices || (refresh && !vps), "All-service image refresh is only supported by local refresh-ui");
    const refreshGateway = args.includes("--use-local-gateway");
    if (refreshGateway) invariant(setup && process.platform === "win32", "A new local Gateway may only be selected during Windows Demo setup");
    if (refresh) {
      const refreshMode = refreshDemo ? "demo" : "real";
      invariant(ui.enabled(root) && state.phase === "active" && state.activeMode === refreshMode &&
        !state.snapshotResetPending && !state.pendingSeedRun,
      `Install updated images while the managed stack is active in ${refreshMode} with no pending seed or reset`);
    }
    if (refresh || refreshGateway) {
      const compose = JSON.parse(docker.compose([base], ["--profile", "apps", "config", "--format", "json"]));
      snapshot = { ...previousSnapshot, services: { ...previousSnapshot.services } };
      const refreshed = refreshGateway ? ["api-gateway"] : ["auth-service", "api-gateway", "web-client"];
      if (refreshNotification) refreshed.push("notification-service");
      if (refreshOrganization) refreshed.push("organization-service");
      for (const service of refreshAllServices ? APPLICATIONS : refreshed) {
        const reference = compose.services[service].image ?? `${PROJECT}-${service}`;
        const image = JSON.parse(docker.call(["image", "inspect", reference]))[0].Id;
        const tag = `sanco-mode/${service}:${image.slice(7, 23)}`;
        docker.call(["image", "tag", image, tag]);
        snapshot.services[service] = { ...previousSnapshot.services[service], image: tag, id: image };
      }
    }
    const requested = args.indexOf("--expect-active");
    if (requested !== -1) {
      const [mode, epoch, expires] = args.slice(requested + 1, requested + 4);
      invariant(Number(expires) > Date.now() && Number(expires) <= Date.now() + 60000, "UI request no longer matches its deadline");
      ui.assertRequestState({ action: setup || fastReset ? "reset" : action, mode, epoch: Number(epoch) }, state);
    }
    const resumeRun = setup && args.includes("--resume") ? args[args.indexOf("--resume") + 1] : null;
    const isReset = setup && state.demoReady;
    const resumedReset = Boolean(resumeRun && !state.demoReady && state.lastSeed && resumeRun !== state.lastSeed.runId);
    const next = (refresh && !refreshDemo) || action === "off" || action === "recover-real" ? "real" : "demo";
    invariant(next === "real" || setup || state.demoReady || action === "snapshot-recover", "Demo is not initialized; run demo-setup first");
    if (captureDemo) {
      invariant(state.activeMode === "demo" && state.phase === "active" && state.demoReady, "Activate verified Demo before capturing the snapshot");
      invariant(!fs.existsSync(demoSnapshot.directory(root)), "Demo snapshot already exists; it will not be overwritten");
      demoSnapshot.loadSeedProof(root,state.lastSeed);
    }
    if (fastReset) {
      invariant(action === "snapshot-recover"
        ? state.snapshotResetPending && (state.phase === "maintenance" || state.phase === "active" && state.activeMode === "real")
        : state.demoReady && state.phase === "active" && state.activeMode === "demo",
      "Snapshot reset is allowed only in active Demo; snapshot-recover requires an interrupted reset");
      await confirmation(args);
    }
    const archive = fastReset ? demoSnapshot.loadSnapshot(root) : null;
    if (archive) invariant(archive.seedRun===state.lastSeed?.runId, "Demo snapshot is incompatible with the current verified fixture");
    const proofRequested = args.includes("--prove-real");
    invariant(!proofRequested || fastReset && requested === -1, "Real fingerprint audit is reserved for the host CLI");
    invariant(!setup || !state.snapshotResetPending, "An interrupted snapshot reset must be recovered before using setup");
    invariant(!isReset || state.activeMode === "demo" && state.phase === "active", "Reset is not allowed while operating in the real realm");
    if (resumeRun !== null) {
      invariant(!isReset && /^\d+$/.test(resumeRun), "Resume requires an interrupted Demo seed identifier");
      const checkpointFile = path.join(root,".local-legacy-config","system-test-data",resumeRun,"state.json");
      invariant(fs.existsSync(checkpointFile), "Demo seed checkpoint is missing");
      const checkpoint = JSON.parse(fs.readFileSync(checkpointFile,"utf8"));
      const olderCheckpoint = !state.pendingSeedRun && !state.lastSeed && state.lastFailure &&
        checkpoint.finalStatus === "DỪNG — CHƯA HOÀN TẤT";
      invariant((resumeRun === state.pendingSeedRun || olderCheckpoint) && checkpoint.runId === resumeRun &&
        checkpoint.runtimeSnapshot?.project === PROJECT && checkpoint.runtimeSnapshot.mode === "demo" &&
        checkpoint.postgres?.containerId === pg.container.Id && checkpoint.postgres.project === PROJECT,
      "Only a recorded Demo seed from this local PostgreSQL container can be resumed");
    }
    invariant(!setup || state.phase === "active" || state.phase === "provisioned", "Recover the interrupted activation before another setup");
    if (isReset) await confirmation(args);
    if (!setup && !fastReset && !captureDemo && !refresh && state.phase === "active" && state.activeMode === next && action !== "recover-real") {
      console.log(`Already operating in ${next}; no data or containers changed.`);
      return;
    }
    if (next === "demo" && !vps) for (const value of Object.values(snapshot.services)) assertPrivateDemo(value.environment);
    if (next === "demo") invariant(process.platform === "win32" || process.env.SFL_PRIVATE_DEMO_INGRESS === "confirmed",
      "Confirm protected ingress before disturbing the active stack");
    if (!fastReset) verifyModeTargets(docker, pg, secrets, next);
    const targets=fastReset ? demoSnapshot.prepareRestore(docker,pg,secrets,archive) : null;
    const fallback = state.activeMode ?? "real";
    const priorActiveMode = state.activeMode;
    const epoch = state.modeEpoch + 1;
    const web = docker.container("web-client", false);
    const targetPort = 5173;
    const keepWeb = ui.enabled(root) && web && containerEnv(web).SFL_DEMO_UI_BRIDGE === "1" &&
      (!vps || web.NetworkSettings.Ports["80/tcp"]?.some(binding=>binding.HostPort===String(targetPort)));
    if (fastReset) {
      invariant(keepWeb, "Install the managed Web maintenance bridge before snapshot reset");
      redisOverlay(docker,secrets,"demo",true);
      docker.call(["run","--rm","--pull","never","--network","none","--entrypoint","sh",
        snapshot.services["api-gateway"].id,"-ec",
        "grep -q SFL_VERIFIER_PRIVATE /app/apps/api-gateway/dist/index.js"]);
    }
    function begin() {
      ui.fence(root, true);
      if (vps && next === "demo") ui.restrictVpsDemo(root,true);
      state = { ...state, activeMode:null, requestedMode:next, phase:"switching", operationStage:"stop", modeEpoch:epoch,
        release:snapshot.release, privateVerifier:fastReset || Boolean(vps && next === "demo") };
      writeState(state);
    }
    function quiesce() {
      stop(docker, keepWeb);
      if (requested !== -1 || (fastReset && (action !== "snapshot-recover" || priorActiveMode === "real"))) {
        const db = physicalDatabase("sfl_match", fallback);
        const role = `sfl_${fallback}_match`;
        const playing = loginProbe(docker, pg, db, role, secrets[role],
          `SELECT EXISTS(SELECT 1 FROM matches m LEFT JOIN match_clock_states c ON c.match_id=m.id
            WHERE m.status='IN_PROGRESS' OR (c.phase NOT IN ('NOT_STARTED','ENDED')
            AND m.status NOT IN ('FINISHED','VERIFIED','LOCKED','CANCELLED','ABANDONED')))`);
        invariant(playing === "f", "An active match clock must be finished before switching or resetting");
      }
    }
    const timings = {};
    let previousStage = "stop", stageStartedAt = startedAt;
    function stage(operationStage) {
      timings[previousStage] = Date.now()-stageStartedAt;
      previousStage=operationStage; stageStartedAt=Date.now();
      state = { ...state, operationStage }; writeState(state);
    }
    let before;
    try {
      if (fastReset) {
        await runSnapshotReset({
          fence: async () => { begin(); await probeFence(docker); },
          quiesce,
          markPending() {
            stage("safety");
            if (proofRequested) before=databaseFingerprints(docker,pg,"real");
            state={...state,demoReady:false,snapshotResetPending:true};
            writeState(state);
          },
          restore() {
            stage("restore");
            const restored=demoSnapshot.restoreSnapshot(root,docker,pg,secrets,archive,targets);
            if (proofRequested) {
              stage("compare");
              const after=databaseFingerprints(docker,pg,"real");
              invariant(JSON.stringify(before)===JSON.stringify(after),"Real fingerprint changed during snapshot restore");
            }
            return restored;
          },
          start() {
            state={...state,phase:"seeding"};
            stage("startup");
            return startMode(docker,pg,snapshot,secrets,"demo",epoch,false,true,true);
          },
          verify(_ready, restored) {
            stage("verify");
            const fixture=demoSnapshot.checkpoint(root,archive.seedRun);
            fixture.baseDate=restored.baseDate;
            return require("./system-test-data/main.cjs").verifySeed(root,archive.seedRun,{fixture,fast:true});
          },
          publish(ready) {
            stage("publish");
            return publishWeb(docker,ready,snapshot,ready.files);
          },
          complete(restored, checks) {
            stage("complete");
            state={...state,phase:"active",activeMode:"demo",requestedMode:"demo",demoReady:true,snapshotResetPending:false,
              operationStage:null,lastFailure:null,recoveryFailure:null,lastResetAt:new Date().toISOString(),
              lastSnapshotReset:{...restored,checks,timings,elapsedMs:Date.now()-startedAt,realFingerprintMatched:proofRequested?8:null}};
            writeState(state);
          },
          open: () => ui.fence(root,false),
        });
        console.log(JSON.stringify(state.lastSnapshotReset));
        return;
      }
      begin();
      quiesce();
      if (captureDemo) {
        stage("snapshot-verify");
        await demoSnapshot.createSnapshot(root,docker,pg,secrets,state.lastSeed);
      }
      if (setup) {
        stage("safety");
        assertIsolation(docker, pg, secrets);
        before = databaseFingerprints(docker, pg, "real");
        if (isReset) {
          invariant(args.includes("--reseed"),"Use snapshot reset; use --reseed explicitly only to recreate an incompatible snapshot");
          state.demoReady = false;
          writeState(state);
          stage("reset");
          resetDemo(docker, pg, secrets);
        } else if (!resumeRun) {
          stage("migrations");
          const config = render(root, snapshot, secrets, "demo", epoch, true);
          for (const job of jobs) docker.compose([...baseFiles, config.overlay], ["--profile", "apps", "run", "--rm", "--no-deps", job]);
          for (const db of DATABASES) {
            const physical = physicalDatabase(db, "demo");
            const tables = JSON.parse(loginProbe(docker, pg, physical, RESET, secrets[RESET],
              "SELECT coalesce(json_agg(tablename ORDER BY tablename),'[]') FROM pg_tables WHERE schemaname='public' AND tablename<>'sfl_schema_migrations';"));
            invariant(tables.length > 0, `Missing migrations in ${physical}`);
            const catalog = JSON.parse(fs.readFileSync(path.join(codeRoot,"services/organization-service/src/db/institution-catalog.json"),"utf8"));
            const catalogCodes = catalog.map(school=>literal(school.code)).join(",");
            const occupied = tables.map(name => `EXISTS (SELECT 1 FROM public.${identifier(name)}${
              db === "sfl_team" && name === "institutions"
                ? ` WHERE NOT (code IN (${catalogCodes}) AND status='DRAFT' AND is_active=false)` : ""
            })`).join(" OR ");
            invariant(loginProbe(docker, pg, physical, RESET, secrets[RESET], "SELECT " + occupied + ";") === "f",
              "Unfinished Demo data exists; verify and explicitly recover before initializing again");
          }
        }
        state.phase = "seeding";
        state.operationStage = "seed";
        state.pendingSeedRun = resumeRun ?? new Date().toISOString().replace(/[^0-9]/g,"");
        writeState(state);
        const config = await startMode(docker, pg, snapshot, secrets, "demo", epoch, true);
        const evidence = await require("./system-test-data/main.cjs").seedManagedDemo(root,
          () => assertCreated(docker, config, snapshot, BACKENDS), state.pendingSeedRun, Boolean(resumeRun));
        stop(docker, keepWeb);
        stage("compare");
        const after = databaseFingerprints(docker, pg, "real");
        invariant(JSON.stringify(before) === JSON.stringify(after), "A real fingerprint changed while the real stack was stopped");
        state = { ...state, lastSeed:evidence, lastSnapshotReset:null, realDataProof:{ matched:true, checkedAt:new Date().toISOString(), fingerprints:after } };
      }
      stage("startup");
      let ready = await startMode(docker, pg, snapshot, secrets, next, epoch, false, setup);
      if (setup) {
        stage("verify");
        const checks = await require("./system-test-data/main.cjs").verifySeed(root, state.lastSeed.runId);
        state = { ...state, demoReady:true, pendingSeedRun:null, lastResetAt:isReset || resumedReset ? new Date().toISOString() : state.lastResetAt,
          lastSeed:{ ...state.lastSeed, ...checks } };
        stage("fixture-proof");
        stop(docker, keepWeb);
        await demoSnapshot.recordVerifiedSeed(root,docker,pg,secrets,state.lastSeed);
        if (captureAfterSeed) {
          stage("snapshot-verify");
          await demoSnapshot.createSnapshot(root,docker,pg,secrets,state.lastSeed);
        }
        ready = await startMode(docker, pg, snapshot, secrets, next, epoch, false, true);
        await publishWeb(docker, ready, snapshot, ready.files);
      }
      if (refresh || refreshGateway) privateWrite(snapshotFile, JSON.stringify(snapshot));
      writeState({ ...state, activeMode:next, requestedMode:next, phase:"active", operationStage:null, lastFailure:null, recoveryFailure:null });
      if (vps && next === "real") ui.restrictVpsDemo(root,false);
      ui.fence(root, false);
      console.log(`Verified and active: ${next}, epoch ${epoch}`);
    } catch (error) {
      await stop(docker, keepWeb);
      if (before) {
        try {
          const after = databaseFingerprints(docker, pg, "real");
          state = { ...state, lastFailedSetupProof: { matched: JSON.stringify(before) === JSON.stringify(after), checkedAt: new Date().toISOString() } };
        } catch { /* proof must not prevent safe recovery after a cluster failure */ }
      }
      writeState({ ...state, activeMode:null, phase:"maintenance", operationStage:"recovery", lastFailure:error.message });
      if (fastReset) throw error;
      const recover = fallback === "demo" && state.demoReady ? "demo" : "real";
      try {
        await startMode(docker, pg, previousSnapshot, secrets, recover, epoch + 1);
        writeState({ ...state, activeMode:recover, requestedMode:recover, phase:"active", privateVerifier:Boolean(vps && recover === "demo"),
          operationStage:"recovery", modeEpoch:epoch+1, lastFailure:error.message });
        if (vps && recover === "real") ui.restrictVpsDemo(root,false);
        ui.fence(root, false);
      } catch (recovery) {
        stop(docker);
        writeState({ ...state, activeMode:null, phase:"maintenance", lastFailure:error.message, recoveryFailure:recovery.message });
      }
      throw error;
    }
  } finally { operation.release(); }
}


if (require.main === module) main().catch(error => { console.error(error.message); process.exitCode = 1; });
module.exports = { main, resetDemo };
