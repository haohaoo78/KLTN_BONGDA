"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawn, spawnSync } = require("node:child_process");
const { once } = require("node:events");
const test = require("node:test");
const { lock } = require("../data-mode/operation-lock.cjs");

test("a second process cannot acquire the operation lock while reset owns it", t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "sanco-lock-test-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const operation = lock(root, "snapshot-reset");
  try {
    const second = spawnSync(process.execPath, ["-e",
      "require(process.argv[1]).lock(process.argv[2], 'recover-real').release()",
      require.resolve("../data-mode/operation-lock.cjs"), root], { encoding: "utf8" });
    assert.equal(second.status, 1);
    assert.match(second.stderr, /still owns the lock|holds the lock/);
    if (process.platform === "linux") {
      const file = path.join(root, ".local-legacy-config/system-test-data/ubuntu-seed.lock");
      assert.equal(spawnSync("flock", ["-n", file, "true"]).status, 1,
        "deploy-vps.sh uses the same flock inode");
    }
  } finally {
    operation.release();
  }
  lock(root, "snapshot-recover").release();
});

test("a dead lock holder cannot silently clear recovery requirements", {timeout:10000}, async t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "sanco-lock-test-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const child=spawn(process.execPath,["-e",`
    require(process.argv[1]).lock(process.argv[2],"snapshot-reset");
    console.log("locked"); process.stdin.resume();
  `,require.resolve("../data-mode/operation-lock.cjs"),root], {stdio:["pipe","pipe","inherit"]});
  t.after(()=>child.kill());
  const exited=once(child,"exit");
  assert.match(String((await once(child.stdout,"data"))[0]), /locked/);
  child.kill("SIGKILL");
  await exited;
  if(process.platform==="win32") {
    assert.throws(()=>lock(root,"snapshot-reset"), /left a lock/);
    lock(root,"recover-real").release();
  } else {
    assert.equal(process.platform,"linux");
    lock(root,"snapshot-recover").release();
  }
});
