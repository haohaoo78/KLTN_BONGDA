"use strict";
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const test = require("node:test");
const { validateRequest, argsFor } = require("../demo-ui.cjs");
const { assertRequestState } = require("../data-mode/ui.cjs");

const actor = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
const id = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb";
const key = "test-signing-key";
const now = 100000;
const lookup = () => ({ actor, signingKey: key });

function signed(action = "reset", mode = "demo") {
  const fields = [id, action, actor, mode, 12, now, now + 60000];
  return { fields, signature: crypto.createHmac("sha256", key).update(JSON.stringify(fields)).digest("hex") };
}

test("admin bridge accepts only fixed signed operations with a live request ID", () => {
  const valid = signed();
  assert.equal(validateRequest(valid, id, now, lookup).action, "reset");
  assert.throws(() => validateRequest(valid, actor, now, lookup), /Invalid/);
  assert.throws(() => validateRequest(valid, id, now + 60000, lookup), /expired/);
  assert.throws(() => validateRequest(signed("constructor"), id, now, lookup), /Invalid/);
  assert.throws(() => validateRequest(signed("reset", "real"), id, now, lookup), /Invalid/);
  valid.fields[1] = "off";
  assert.throws(() => validateRequest(valid, id, now, lookup), /operator proof/);
});

test("stale or busy operations cannot reset data and request fields never become arbitrary CLI arguments", () => {
  const request = validateRequest(signed(), id, now, lookup);
  assert.throws(() => assertRequestState(request, { phase:"active", activeMode:"real", modeEpoch:12, demoReady:true }), /active mode/);
  assert.throws(() => assertRequestState(request, { phase:"seeding", activeMode:"demo", modeEpoch:12, demoReady:true }), /active mode/);
  assert.throws(() => assertRequestState(request, { phase:"active", activeMode:"demo", modeEpoch:13, demoReady:true }), /active mode/);
  assert.doesNotThrow(() => assertRequestState(request, { phase:"active", activeMode:"demo", modeEpoch:12, demoReady:true }));
  assert.deepEqual(argsFor(request), ["snapshot-reset","--confirm","RESET student-football-league DEMO","--expect-active","demo","12","160000"]);
});
