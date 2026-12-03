"use strict";
// Guard for subsequent E2E automation, not an alternative to backend RBAC.
const fs = require("node:fs");
const path = require("node:path");
function readPolicy() {
  const policy = JSON.parse(fs.readFileSync(path.join(__dirname, "protected-fixtures.json"), "utf8"));
  if (policy.namespace !== "sanco-official-900-v1" || !policy.runId || policy.allowedTournamentIds?.length !== 1)
    throw new Error("Official E2E policy is missing or inconsistent; no automatic mutation is allowed.");
  return policy;
}
function assertE2EMutation({ runId, tournamentId, matchId } = {}) {
  const policy = readPolicy();
  if (runId !== policy.runId) throw new Error("E2E run does not match the prepared dataset.");
  if (matchId && policy.deniedMatchIds.includes(matchId))
    throw new Error("This match is reserved for the user's real-email referee assignment.");
  if (!policy.allowedTournamentIds.includes(tournamentId))
    throw new Error("Automatic E2E mutations are restricted to the designated D_E2E tournament.");
  return { tournamentId, matchId: matchId || null, runId };
}
module.exports = { readPolicy, assertE2EMutation };
