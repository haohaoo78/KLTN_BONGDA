"use strict";

// Shared by demo.ps1 and the official setup runner. Importing this module is inert.
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { execFile } = require("node:child_process");
const { promisify } = require("node:util");
const runFile = promisify(execFile);
const TARGETS = Object.freeze(["tournament-service", "match-service", "web-client"]);
const NODE_RUNTIMES = Object.freeze(["auth-service", "organization-service", "tournament-service", "match-service", "notification-service", "api-gateway"]);
const FLAGS = Object.freeze(["DEMO_TIME_ENABLED", "DEMO_TIME_TOURNAMENT_IDS", "SCHEDULING_TEST_API_ENABLED"]);

function invariant(value, message) { if (!value) throw new Error(message); }
function values(enabled) {
  return { DEMO_TIME_ENABLED: String(enabled), DEMO_TIME_TOURNAMENT_IDS: enabled ? "*" : "", SCHEDULING_TEST_API_ENABLED: String(enabled) };
}
function patchDemoEnvironment(source, enabled) {
  const desired = values(enabled), seen = new Set();
  const newline = source.includes("\r\n") ? "\r\n" : "\n";
  let output = source.replace(/^(?:export[ \t]+)?(DEMO_TIME_ENABLED|DEMO_TIME_TOURNAMENT_IDS|SCHEDULING_TEST_API_ENABLED)[ \t]*=.*$/gm, (line, key) => {
    invariant(!seen.has(key), `Duplicate Demo setting ${key}; resolve it before changing modes`);
    seen.add(key);
    return `${key}=${desired[key]}${line.endsWith("\r") ? "\r" : ""}`;
  });
  for (const key of FLAGS) if (!seen.has(key)) {
    if (output && !output.endsWith("\n")) output += newline;
    output += `${key}=${desired[key]}${newline}`;
  }
  return output;
}
function environment(container) {
  const result = {};
  for (const entry of container.Config.Env || []) {
    const split = entry.indexOf("=");
    invariant(split > 0 && !Object.hasOwn(result, entry.slice(0, split)), "Malformed or duplicate runtime environment entry");
    result[entry.slice(0, split)] = entry.slice(split + 1);
  }
  return result;
}
function stable(value) {
  if (Array.isArray(value)) return value.map(stable);
  if (value && typeof value === "object") return Object.fromEntries(Object.keys(value).sort().map(key => [key, stable(value[key])]));
  return value;
}
function equal(left, right) { return JSON.stringify(stable(left)) === JSON.stringify(stable(right)); }
function normalized(location) { return path.resolve(location).replace(/\\/g, "/").toLowerCase(); }
function contained(root, location) {
  const relative = path.relative(root, path.resolve(location));
  return relative !== ".." && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative);
}
function shape(container) {
  return {
    entrypoint: container.Config.Entrypoint ?? null, command: container.Config.Cmd ?? null,
    workingDirectory: container.Config.WorkingDir ?? "", user: container.Config.User ?? "",
    ports: container.HostConfig.PortBindings ?? {}, restart: container.HostConfig.RestartPolicy,
    mounts: (container.Mounts || []).map(m => ({ type: m.Type, source: m.Source, destination: m.Destination, rw: m.RW })).sort((a, b) => a.destination.localeCompare(b.destination)),
    networks: Object.keys(container.NetworkSettings.Networks || {}).sort(),
  };
}
function createDocker(root, binary = process.env.DOCKER_BINARY || "docker") {
  return async (args, options = {}) => (await runFile(binary, args, {
    cwd: root, encoding: "utf8", timeout: options.timeout || 1800000,
    maxBuffer: 32 * 1024 * 1024, windowsHide: true,
  })).stdout;
}
async function applyDemo(root, enabled, options = {}) {
  invariant(typeof enabled === "boolean", "Demo mode must be a boolean");
  root = fs.realpathSync(path.resolve(root));
  invariant(!fs.existsSync(path.join(root, ".local-legacy-config", "data-mode", "state.json")),
    "Legacy flag toggles cannot operate on the managed stack. Use scripts/data-mode.cjs on|off.");
  const baseFile = path.join(root, "docker-compose.yml"), envFile = path.join(root, ".env");
  invariant(fs.existsSync(baseFile) && fs.existsSync(envFile), "Run Demo control in a configured project containing docker-compose.yml and .env");
  invariant(contained(root, fs.realpathSync(envFile)), "The .env file resolves outside this repository");
  const log = options.log || (message => process.stdout.write(`${message}\n`));
  const adapter = options.docker || createDocker(root, options.dockerBinary);
  const docker = async (args, settings = {}) => {
    try {
      const response = await adapter(args, { sensitive: true, ...settings });
      if (typeof response === "string") return response;
      if (typeof response?.stdout === "string") return response.stdout;
      if (typeof response?.output === "string") return response.output;
      throw new Error("Missing Docker output");
    } catch {
      // Rendered Compose errors can contain expanded secrets. Never print them.
      throw new Error(`Docker ${args[0]} ${args[1] || ""} failed; inspect Docker locally without publishing environment values`);
    }
  };
  const inspect = async id => {
    const result = JSON.parse(await docker(["inspect", id]));
    invariant(result.length === 1, "Unexpected Docker container inspection result");
    return result[0];
  };
  const ids = (await docker(["ps", "-a", "--filter", "label=com.docker.compose.service=postgres", "--format", "{{.ID}}"])).trim().split(/\s+/).filter(Boolean);
  const candidates = [];
  for (const id of ids) {
    const item = await inspect(id);
    const directory = item.Config.Labels?.["com.docker.compose.project.working_dir"];
    if (directory && normalized(directory) === normalized(root)) candidates.push(item);
  }
  invariant(candidates.length === 1, "Expected exactly one existing official Compose project for this repository; start its development stack first");
  const project = candidates[0].Config.Labels["com.docker.compose.project"];
  invariant(project, "Official Compose project label is missing");
  const projectIds = (await docker(["ps", "-a", "--filter", `label=com.docker.compose.project=${project}`, "--format", "{{.ID}}"])).trim().split(/\s+/).filter(Boolean);
  const snapshot = {};
  for (const id of projectIds) {
    const item = await inspect(id), name = item.Config.Labels?.["com.docker.compose.service"];
    if (!name || /^true$/i.test(item.Config.Labels?.["com.docker.compose.oneoff"] || "")) continue;
    invariant(!snapshot[name], `Multiple official containers exist for ${name}`);
    snapshot[name] = item;
  }
  for (const name of TARGETS) {
    invariant(snapshot[name], `Official ${name} container is missing; start the development stack first`);
    const directory = snapshot[name].Config.Labels?.["com.docker.compose.project.working_dir"];
    invariant(directory && normalized(directory) === normalized(root), "Official application working directory differs from this repository");
  }
  // Migration jobs inherit NODE_ENV=production from the shared runner image,
  // even in a development Compose stack. Static frontend builds may also use
  // production assets. The deployment guard belongs to the actual Node apps.
  for (const name of NODE_RUNTIMES) if (snapshot[name]) {
    invariant(environment(snapshot[name]).NODE_ENV !== "production", `Demo controls are restricted to the development/test stack (${name} runtime is production)`);
  }
  for (const name of ["tournament-service", "match-service"]) {
    invariant(["development", "test"].includes(environment(snapshot[name]).NODE_ENV || "development"), `${name} is outside development/test`);
  }
  const files = [...new Set(TARGETS.flatMap(name => (snapshot[name].Config.Labels["com.docker.compose.project.config_files"] || "").split(",").filter(Boolean)))];
  invariant(files.length && files.every(file => contained(root, file) && fs.existsSync(file)), "An actual Compose source file is missing or outside this repository");
  const originalEnv = fs.readFileSync(envFile);
  const patchedEnv = patchDemoEnvironment(originalEnv.toString("utf8"), enabled);
  const runId = `${new Date().toISOString().replace(/[-:.TZ]/g, "")}-${crypto.randomBytes(3).toString("hex")}`;
  const privateDir = path.join(root, ".local-legacy-config", "demo-control", runId);
  fs.mkdirSync(privateDir, { recursive: true, mode: 0o700 });
  invariant(contained(root, fs.realpathSync(privateDir)), "Private snapshot directory escapes the repository");
  const writePrivate = (name, value) => {
    const file = path.join(privateDir, name);
    fs.writeFileSync(file, value, { mode: 0o600 });
    return file;
  };
  writePrivate("env.before.private", originalEnv);
  writePrivate("runtime.before.private.json", JSON.stringify(snapshot, null, 2));
  const expected = Object.fromEntries(TARGETS.map(name => [name, environment(snapshot[name])]));
  Object.assign(expected["tournament-service"], { DEMO_TIME_ENABLED: String(enabled), DEMO_TIME_TOURNAMENT_IDS: enabled ? "*" : "" });
  Object.assign(expected["match-service"], values(enabled));
  // No-build callers must retain the deployed content, including a repaired
  // image from a resumed seed, rather than switch to possibly stale local tags.
  const images = options.rebuild === false
    ? Object.fromEntries(TARGETS.map(name => [name, snapshot[name].Image]))
    : { "tournament-service": "sfl/tournament-service:local", "match-service": "sfl/match-service:local", "web-client": `${project}-web-client` };
  const override = (filename, environments, references) => writePrivate(filename,
    `# PRIVATE runtime snapshot. Do not print or commit.\nservices:\n${TARGETS.map(name => `  ${name}:\n    image: ${JSON.stringify(references[name])}\n    pull_policy: never\n    environment: !override ${JSON.stringify(environments[name])}\n`).join("")}`);
  const appliedFile = override("compose.demo.private.yml", expected, images);
  const recoveryImages = Object.fromEntries(TARGETS.map(name => [name, `sfl/demo-recovery-${name}:${runId.toLowerCase()}`]));
  const rollbackFile = override("compose.rollback.private.yml", Object.fromEntries(TARGETS.map(name => [name, environment(snapshot[name])])), recoveryImages);
  const compose = selected => ["compose", "--project-directory", root, "--project-name", project, "--env-file", envFile,
    ...selected.flatMap(file => ["-f", file]), "--profile", "apps"];
  const runtimeArgs = compose([...files, appliedFile]);
  const rollbackArgs = compose([...files, rollbackFile]);
  const originalProcessFlags = Object.fromEntries(FLAGS.map(key => [key, process.env[key]]));
  let changed = false, runtimeMutationRequested = false;
  const poll = async (fn, label) => {
    const deadline = Date.now() + (options.healthTimeoutMs || 180000);
    while (Date.now() < deadline) {
      if (await fn()) return;
      await new Promise(resolve => setTimeout(resolve, options.pollIntervalMs || 2000));
    }
    throw new Error(`Timed out waiting for ${label}`);
  };
  const current = name => inspect(snapshot[name].Name.replace(/^\//, ""));
  try {
    Object.assign(process.env, values(enabled));
    // Complete validation occurs before modifying the persistent environment file.
    await docker([...runtimeArgs, "config", "--quiet"]);
    await docker([...rollbackArgs, "config", "--quiet"]);
    for (const name of TARGETS) {
      await docker(["image", "inspect", snapshot[name].Image]);
      // A rebuild moves the normal local tag. Keep the exact current image
      // reachable for rollback even when Docker discards untagged manifests.
      await docker(["image", "tag", snapshot[name].Image, recoveryImages[name]]);
    }
    invariant(fs.readFileSync(envFile).equals(originalEnv), "The .env file changed after the snapshot; retry with a stable configuration");
    fs.writeFileSync(envFile, patchedEnv);
    changed = true;
    log(`Applying Demo ${enabled ? "on" : "off"} to the official Docker project ${project}.`);
    // There is no Vite Demo build variable. Build the current frontend code once
    // with the same runtime capability checks used by the existing Demo controls.
    if (options.rebuild !== false) {
      log("Building tournament, match and frontend images; configuration and SMTP values are not printed.");
      await docker([...compose([baseFile, appliedFile]), "build", ...TARGETS], { timeout: 1800000 });
    }
    runtimeMutationRequested = true;
    await docker([...runtimeArgs, "up", "--detach", "--no-deps", "--no-build", "--pull", "never", "--force-recreate", ...TARGETS]);
    for (const name of TARGETS) await poll(async () => {
      const item = await current(name);
      return item.State.Running && (!item.Config.Healthcheck || item.State.Health?.Status === "healthy");
    }, name);
    for (const name of TARGETS) {
      const item = await current(name);
      if (options.rebuild === false) invariant(item.Image === snapshot[name].Image, `${name} image changed in no-build mode`);
      invariant(equal(environment(item), expected[name]), `${name} did not receive the exact requested environment`);
      invariant(equal(shape(item), shape(snapshot[name])), `${name} ports, mounts, command or networks changed`);
    }
    for (const [name, before] of Object.entries(snapshot)) if (!TARGETS.includes(name)) {
      const item = await inspect(before.Id);
      invariant(item.Id === before.Id && item.Image === before.Image && equal(environment(item), environment(before)) && item.State.Running === before.State.Running,
        `Unrelated service ${name} changed during Demo control`);
    }
    if (options.verifyHttp !== false) {
      const bindings = snapshot["web-client"].HostConfig.PortBindings || {};
      const port = bindings["80/tcp"]?.[0]?.HostPort;
      invariant(port && /^\d+$/.test(port), "Frontend host port is unavailable for verification");
      await poll(async () => {
        try { const result = await fetch(`http://127.0.0.1:${port}/`, { signal: AbortSignal.timeout(5000) }); await result.body?.cancel(); return result.ok; }
        catch { return false; }
      }, "frontend HTTP readiness");
    }
    const report = { enabled, project, targets: [...TARGETS], verifiedAt: new Date().toISOString(),
      runtimeEnvironmentVerified: true, unrelatedServicesUnchanged: true, smtpConfigurationUnchanged: true,
      databaseResetPerformed: false, privateDir };
    writePrivate("result.json", JSON.stringify(report, null, 2));
    log(`Demo ${enabled ? "on" : "off"} verified in Docker. Business data, volumes and SMTP configuration were not modified by this command.`);
    return report;
  } catch (error) {
    if (changed) {
      fs.writeFileSync(envFile, originalEnv);
      if (runtimeMutationRequested) {
        try {
          await docker([...rollbackArgs, "up", "--no-start", "--no-deps", "--no-build", "--pull", "never", "--force-recreate", ...TARGETS]);
          for (const name of TARGETS) if (snapshot[name].State.Running) await docker(["start", snapshot[name].Name.replace(/^\//, "")]);
        } catch { throw new Error("Demo application failed. The original .env was restored; container rollback needs local inspection using the private runtime snapshot"); }
      }
    }
    throw error;
  } finally {
    for (const key of FLAGS) {
      if (originalProcessFlags[key] === undefined) delete process.env[key];
      else process.env[key] = originalProcessFlags[key];
    }
  }
}

module.exports = { applyDemo, createDocker, patchDemoEnvironment };
if (require.main === module) {
  const mode = process.argv[2];
  if (!["on", "off"].includes(mode)) { process.stderr.write("Usage: node scripts/demo-control.cjs on|off\n"); process.exitCode = 1; }
  else applyDemo(path.resolve(__dirname, ".."), mode === "on").catch(error => { process.stderr.write(`${error.message}\n`); process.exitCode = 1; });
}
