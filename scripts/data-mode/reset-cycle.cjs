"use strict";
const { invariant } = require("./targets.cjs");

// Shared by the live runner and the isolated acceptance test. The caller owns
// the operation lock and the failure journal; this cycle never opens ingress
// on a failure, including a verifier or publication failure.
async function runSnapshotReset(steps) {
  await steps.fence();
  await steps.quiesce();
  await steps.markPending();
  const restored = await steps.restore();
  const runtime = await steps.start(restored);
  const checks = await steps.verify(runtime, restored);
  invariant(checks?.dataVerified === true && Number.isSafeInteger(checks.permissions) && checks.permissions > 0,
    "Snapshot verification did not confirm data and permissions");
  await steps.publish(runtime);
  await steps.complete(restored, checks);
  await steps.open();
}

module.exports = { runSnapshotReset };
