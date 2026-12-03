const assert = require("node:assert/strict");
const test = require("node:test");
const { normalizeStartingGoalkeeper } = require("../dist/services/tournamentInvitationLineup");

test("a reserve goalkeeper keeps GK position without becoming a starting goalkeeper", () => {
  const reserve = { position: "GK", lineupRole: "SUBSTITUTE", isGoalkeeper: false };
  assert.equal(normalizeStartingGoalkeeper(reserve), false);
  assert.equal(reserve.position, "GK");
  assert.equal(normalizeStartingGoalkeeper({ ...reserve, isGoalkeeper: undefined }), false);
});

test("explicitly assigning a substitute as the starting goalkeeper remains invalid", () => {
  for (const position of ["GK", "DEF", null]) {
    assert.throws(() => normalizeStartingGoalkeeper({ position, lineupRole: "SUBSTITUTE", isGoalkeeper: true }), error => error.code === "INVALID_STARTING_LINEUP" && error.status === 400);
  }
});

test("the 18-player official roster has two natural goalkeepers and one designated starting goalkeeper", () => {
  const startingJerseys = new Set([1, 3, 4, 5, 9, 16, 17]);
  const roster = Array.from({ length: 20 }, (_, i) => i + 1).filter(n => ![7, 15].includes(n)).map(jerseyNumber => {
    const position = jerseyNumber <= 2 ? "GK" : jerseyNumber <= 8 ? "DEF" : jerseyNumber <= 15 ? "MID" : "FWD";
    const lineupRole = startingJerseys.has(jerseyNumber) ? "STARTER" : "SUBSTITUTE";
    return { jerseyNumber, position, lineupRole, isGoalkeeper: normalizeStartingGoalkeeper({ position, lineupRole, isGoalkeeper: false }) };
  });
  assert.equal(roster.length, 18);
  assert.equal(roster.filter(p => p.position === "GK").length, 2);
  assert.equal(roster.filter(p => p.lineupRole === "STARTER").length, 7);
  assert.equal(roster.filter(p => p.isGoalkeeper && p.lineupRole === "STARTER").length, 1);
  assert.equal(roster.some(p => p.isGoalkeeper && p.lineupRole !== "STARTER"), false);
  assert.deepEqual(Object.fromEntries(["GK", "DEF", "MID", "FWD"].map(position => [position, roster.filter(p => p.position === position).length])), { GK: 2, DEF: 5, MID: 6, FWD: 5 });
});

test("a starting goalkeeper is still inferred and an outfield starter remains unflagged", () => {
  assert.equal(normalizeStartingGoalkeeper({ position: "GK", lineupRole: "STARTER", isGoalkeeper: false }), true);
  assert.equal(normalizeStartingGoalkeeper({ position: "DEF", lineupRole: "STARTER", isGoalkeeper: undefined }), false);
});
