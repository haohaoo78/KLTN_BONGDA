"use strict";
// Guard for subsequent E2E automation, not an alternative to backend RBAC.
const fs = require("node:fs");
const path = require("node:path");
function readPolicy() {
  const policy = JSON.parse(fs.readFileSync(path.join(__dirname, "protected-fixtures.json"), "utf8"));
  if (policy.namespace !== "sanco-official-demo-v2" || !policy.runId || !Array.isArray(policy.allowedTournamentIds))
    throw new Error("Official E2E policy is missing or inconsistent; no automatic mutation is allowed.");
  return policy;
}
function assertE2EMutation({ runId, tournamentId, matchId } = {}) {
  const policy = readPolicy();
  if (runId !== policy.runId) throw new Error("E2E run does not match the prepared dataset.");
  if (matchId && policy.deniedMatchIds.includes(matchId))
    throw new Error("This final is reserved for the user to assign referees and operate manually.");
  if (!policy.allowedTournamentIds.includes(tournamentId))
    throw new Error("This dataset is reserved for manual testing; no automatic E2E mutation was authorized.");
  return { tournamentId, matchId: matchId || null, runId };
}
module.exports = { readPolicy, assertE2EMutation };
