"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { invariant, privatePaths } = require("./targets.cjs");

function lock(root, action) {
  const { directory, lock: windowsLock } = privatePaths(root);
  fs.mkdirSync(directory, { recursive: true, mode: 0o700 });
  if (process.platform === "linux") {
    // Same inode as deploy-vps.sh and bootstrap-first-admin.sh. flock locks the
    // open file description inherited at fd 3; this process retains its own fd.
    const seedDir = path.join(directory, "..", "system-test-data");
    fs.mkdirSync(seedDir, { recursive: true, mode: 0o700 });
    const fd = fs.openSync(path.join(seedDir, "ubuntu-seed.lock"),
      fs.constants.O_CREAT | fs.constants.O_WRONLY | fs.constants.O_NOFOLLOW, 0o600);
    try {
      const result = spawnSync("flock", ["-n", "3"], { stdio: ["ignore", "ignore", "ignore", fd] });
      invariant(result.status === 0, "Another host operation holds the lock, or flock is unavailable");
      invariant(!fs.existsSync(windowsLock), "Legacy operation lock present; inspect its owner and journal before upgrading");
      invariant(!fs.existsSync(path.join(root, ".deploy", "operation.pending")), "A release needs recovery before changing data mode");
      return { fd, release: () => fs.closeSync(fd) };
    } catch (error) {
      fs.closeSync(fd);
      throw error;
    }
  }
  invariant(process.platform === "win32", "Unsupported host lock platform");
  const owner = path.join(windowsLock, "owner.json");
  try { fs.mkdirSync(windowsLock, { mode: 0o700 }); }
  catch (error) {
    if (error.code !== "EEXIST") throw error;
    invariant(action === "recover-real" && !fs.lstatSync(windowsLock).isSymbolicLink(),
      "A mode operation is running or left a lock. Use recover-real after verifying its owner stopped.");
    const reclaim = windowsLock + ".reclaim";
    fs.mkdirSync(reclaim, { mode: 0o700 });
    try {
      const previous = JSON.parse(fs.readFileSync(owner, "utf8"));
      invariant(Number.isSafeInteger(previous.pid) && previous.pid > 0, "Cannot verify stale lock ownership");
      let dead = false;
      try { process.kill(previous.pid, 0); } catch (cause) { dead = cause.code === "ESRCH"; }
      invariant(dead, "A mode operation still owns the lock");
      fs.unlinkSync(owner);
      fs.rmdirSync(windowsLock);
      // A normal contender may win mkdir here; never delete its lock.
      fs.mkdirSync(windowsLock, { mode: 0o700 });
    } finally { fs.rmdirSync(reclaim); }
  }
  fs.writeFileSync(owner, JSON.stringify({ pid: process.pid, action }), { flag: "wx", mode: 0o600 });
  return { release() { fs.unlinkSync(owner); fs.rmdirSync(windowsLock); } };
}

module.exports = { lock };
