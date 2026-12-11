"use strict";

const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { spawn } = require("node:child_process");
const { readState, PROJECT, invariant } = require("./data-mode/targets.cjs");
const { privateWrite } = require("./data-mode/compose.cjs");
const { paths, read, enabled, ID, actions, assertRequestState, status } = require("./data-mode/ui.cjs");
const { releaseContext } = require("./data-mode/vps-release.cjs");

const codeRoot = path.resolve(__dirname, "..");
const vps = releaseContext(codeRoot);
const root = vps?.root ?? codeRoot;
const locations = paths(root);
const current = path.join(locations.ledger, "current.json");
const REQUEST_TTL = 60_000;

function configure(real, demo) {
  invariant(ID.test(real ?? "") && ID.test(demo ?? ""), "Provide the verified Admin UUID from each realm");
  invariant(!fs.existsSync(locations.dir), "Host operator policies already exist; stop the runner before rotating them");
  for (const dir of [locations.public, locations.inbox, locations.ledger, locations.policy("real"), locations.policy("demo")]) {
    fs.mkdirSync(dir, { recursive: true, mode: dir === locations.public || dir === locations.inbox ? 0o755 : 0o700 });
  }
  // Nginx needs read access to public status. Neither mount contains the other realm's policy.
  fs.chmodSync(locations.public, 0o755);
  for (const [mode, actor] of [["real", real], ["demo", demo]]) {
    const code = crypto.randomBytes(24).toString("hex");
    privateWrite(path.join(locations.policy(mode), "operator.json"), JSON.stringify({
      actor, codeHash: crypto.createHash("sha256").update(code).digest("hex"),
      signingKey: crypto.randomBytes(32).toString("hex"),
    }));
    privateWrite(path.join(locations.dir, mode, "operation-code.txt"), code + "\n");
  }
  if (vps) {
    const password = crypto.randomBytes(24).toString("base64url");
    const salt = crypto.randomBytes(16);
    const hash = Buffer.concat([crypto.createHash("sha1").update(password).update(salt).digest(),salt]).toString("base64");
    fs.writeFileSync(locations.demoPasswordFile,`demo:{SSHA}${hash}\n`,{flag:"wx",mode:0o644});
    fs.chmodSync(locations.demoPasswordFile,0o644);
    fs.writeFileSync(locations.vpsDemoPassword,password+"\n",{flag:"wx",mode:0o600});
    fs.closeSync(fs.openSync(locations.vpsStatus,"wx",0o600));
  }
  console.log("Created private operator policies and separate operation-code.txt files for real/demo. No modes changed.");
}

function validateRequest(envelope, expectedId, now, lookup) {
  const { fields, signature } = envelope;
  invariant(Array.isArray(fields) && fields.length === 7 && /^[0-9a-f]{64}$/.test(signature ?? ""), "Invalid UI request");
  const [id, action, actor, mode, epoch, issued, expires] = fields;
  invariant(ID.test(id ?? "") && id === expectedId && ID.test(actor ?? "") && Object.hasOwn(actions, action) && actions[action] === mode &&
    Number.isSafeInteger(epoch) && epoch > 0 && Number.isSafeInteger(issued) && Number.isSafeInteger(expires) &&
    expires - issued === REQUEST_TTL && issued <= now + 1000 && now < expires, "Invalid or expired UI request");
  const policy = lookup(mode);
  const expected = crypto.createHmac("sha256", policy.signingKey).update(JSON.stringify(fields)).digest();
  invariant(policy.actor === actor && crypto.timingSafeEqual(Buffer.from(signature, "hex"), expected), "Invalid operator proof");
  return { id, action, actor, mode, epoch, expires };
}

function argsFor(request) {
  const expected = ["--expect-active", request.mode, String(request.epoch), String(request.expires)];
  if (request.action === "reset") return ["snapshot-reset", "--confirm", "RESET " + PROJECT + " DEMO", ...expected];
  return [request.action, ...expected];
}

function watch() {
  invariant(enabled(root), "Configure verified operators first");
  if (process.platform !== "win32") invariant(process.env.SFL_PRIVATE_DEMO_INGRESS === "confirmed", "Private ingress must be confirmed for Linux");

  let operation = fs.existsSync(current) ? read(current) : null;
  let child = null;
  const store = () => privateWrite(current, JSON.stringify(operation));
  const project = () => {
    const published = status(root, operation, Date.now());
    const filename = path.join(locations.public, "status.json");
    const next = filename + ".next";
    fs.writeFileSync(next, JSON.stringify(published), { mode: 0o644 });
    // A Web request or Desktop's file-sharing layer can briefly hold the old file on Windows.
    try { fs.renameSync(next, filename); }
    catch (error) { if (!["EPERM","EBUSY","EACCES"].includes(error.code)) throw error; }
    return published;
  };
  // The dispatcher lock is an exclusive file with PID, separate from the existing operation lock.
  const lock = path.join(locations.ledger, "watch.lock");
  try { fs.writeFileSync(lock, String(process.pid), { flag: "wx", mode: 0o600 }); }
  catch (error) {
    if (error.code !== "EEXIST") throw error;
    const pid = Number(fs.readFileSync(lock, "utf8"));
    invariant(Number.isSafeInteger(pid) && pid > 0, "Invalid dispatcher lock");
    let dead = false;
    try { process.kill(pid, 0); } catch (cause) { dead = cause.code === "ESRCH"; }
    invariant(dead, "A dispatcher is already active");
    const reclaim = lock + ".reclaim";
    fs.writeFileSync(reclaim, String(process.pid), { flag: "wx", mode: 0o600 });
    try {
      invariant(Number(fs.readFileSync(lock, "utf8")) === pid, "Dispatcher lock changed while recovering");
      fs.unlinkSync(lock);
      fs.writeFileSync(lock, String(process.pid), { flag: "wx", mode: 0o600 });
    } finally { fs.rmSync(reclaim, { force: true }); }
  }
  if (operation?.status === "running") {
    operation = { ...operation, status: "interrupted", endedAt: Date.now(), error: "RUNNER_INTERRUPTED" };
    store();
  }

  function tick() {
    if (vps && !child && fs.readFileSync(path.join(root, ".deploy", "current"), "utf8").trim() !== vps.revision) {
      console.log("VPS release changed; restart the dispatcher using the current release.");
      process.exit(1);
    }
    const projection = project();
    if (child) {
      if (projection.maintenance && operation.stages.at(-1)?.name !== projection.stage) {
        operation.stages.push({ name: projection.stage, at: Date.now() });
        store();
      }
      return;
    }
    for (const name of fs.readdirSync(locations.inbox).filter(name => ID.test(name.slice(0, -5)) && name.endsWith(".json")).sort()) {
      const source = path.join(locations.inbox, name);
      const stat = fs.lstatSync(source);
      if (!stat.isFile() || stat.size > 2048 || Date.now() - stat.mtimeMs < 1200) continue;
      const archived = path.join(locations.ledger, name);
      try {
        let request;
        try {
          request = validateRequest(read(source), name.slice(0, -5), Date.now(),
            mode => read(path.join(locations.policy(mode), "operator.json")));
        } catch { continue; }
        if (fs.existsSync(archived)) continue;
        fs.writeFileSync(archived, JSON.stringify({ ...request, acceptedAt: Date.now() }), { flag: "wx", mode: 0o600 });
        try { assertRequestState(request, readState(root)); }
        catch {
          if (!operation || operation.status === "interrupted") {
            operation = { id: request.id, action: request.action, status: "rejected", startedAt: Date.now(), endedAt: Date.now(), error: "MODE_CHANGED", stages: [] };
            store();
          }
          continue;
        }
        operation = { id: request.id, action: request.action, status: "running", startedAt: Date.now(), stages: [] };
        store();
        const logPath = path.join(locations.ledger, request.id + ".log");
        const log = fs.openSync(logPath, "wx", 0o600);
        try {
          child = spawn(process.execPath, [path.join(codeRoot, "scripts/data-mode.cjs"), ...argsFor(request)], {
            cwd: root, stdio: ["ignore", log, log], windowsHide: true,
          });
        } finally { fs.closeSync(log); }
        let launchFailed = false;
        child.on("error", () => { launchFailed = true; });
        child.once("close", code => {
          const logText = !launchFailed && code !== 0 ? fs.readFileSync(logPath, "utf8") : "";
          const error = /snapshot (is missing|is incompatible|manifest is invalid|checksum mismatch|schema incompatible|payload|signature|signing key)/i.test(logText) ? "SNAPSHOT_INVALID"
            : /snapshot restore failed/i.test(logText) ? "SNAPSHOT_RESTORE_FAILED"
            : /active match clock/.test(logText) ? "MATCH_ACTIVE"
            : /mode operation is running|no longer matches/.test(logText) ? "MODE_CHANGED" : "CHECK_HOST";
          operation = { ...operation, status: !launchFailed && code === 0 ? "succeeded" : "failed",
            endedAt: Date.now(), error: !launchFailed && code === 0 ? null : error };
          child = null;
          try { store(); project(); }
          catch (error) { console.error("Demo dispatcher:", error.code ?? error.name); }
        });
        return;
      } finally { fs.rmSync(source, { force: true }); }
    }
  }
  process.on("exit", () => fs.rmSync(lock, { force: true }));
  for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => { if (!child) process.exit(0); });
  setInterval(() => {
    try { tick(); } catch (error) { console.error("Demo dispatcher:", error.code ?? error.name); }
  }, 1000);
  tick();
  console.log("Watching the private Demo request inbox on this host.");
}

if (require.main === module) {
  try {
    const [action, real, demo] = process.argv.slice(2);
    if (action === "configure") configure(real, demo);
    else if (action === "watch") watch();
    else throw Error("Usage: node scripts/demo-ui.cjs configure REAL_ADMIN_UUID DEMO_ADMIN_UUID | watch");
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
module.exports = { validateRequest, argsFor };
