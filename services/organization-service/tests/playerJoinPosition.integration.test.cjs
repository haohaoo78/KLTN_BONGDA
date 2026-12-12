const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const test = require("node:test");

test("club review respects capacity, allows rejection on full teams and preserves approved positions", {
  skip: !process.env.SFL_PLAYER_JOIN_TEST_DB,
}, async () => {
  const database = new URL(process.env.SFL_PLAYER_JOIN_TEST_DB);
  assert.equal(database.hostname, "127.0.0.1");
  assert.equal(database.pathname, "/sfl_player_join_test");
  process.env.DATABASE_URL = database.href;
  const { runMigrations } = require("../dist/db/migrate");
  const { getPool, closePool } = require("../dist/lib/db");
  const { createPlayerRequest, updatePlayerRequest } = require("../dist/repositories/institutionRepository");
  const { listPlayers } = require("../dist/repositories/teamRepository");
  const { listTeams } = require("../dist/repositories/teamRepository");

  await runMigrations();
  const pool = getPool();
  const captainId = randomUUID();
  const teamId = randomUUID();
  const otherTeamId = randomUUID();
  const applicantId = randomUUID();
  const oldApplicantId = randomUUID();
  try {
    await pool.query("INSERT INTO teams (id,name,captain_id) VALUES ($1,$2,$3),($4,$5,$3)",
      [teamId, "Position test " + teamId, captainId, otherTeamId, "Other team " + otherTeamId]);
    const submitted = await createPlayerRequest({
      teamId, userId: applicantId, fullName: "Applicant", profileData: { playingPosition: " mid " },
    });
    await updatePlayerRequest(submitted.id, "APPROVED", captainId, null);
    assert.equal((await pool.query("SELECT position FROM players WHERE team_id=$1 AND user_id=$2", [teamId, applicantId])).rows[0].position, "MID");

    // Simulate a member approved before the fix. A later pending or other-team
    // request must not supply that member's position.
    await pool.query("INSERT INTO players (team_id,user_id,full_name) VALUES ($1,$2,'Older member')", [teamId, oldApplicantId]);
    await pool.query(`INSERT INTO player_requests (team_id,user_id,full_name,status,profile_data,responded_at)
       VALUES ($1,$2,'Older member','APPROVED','{"playingPosition":"DEF"}',NOW()-interval '2 days'),
              ($1,$2,'Older member','PENDING','{"playingPosition":"GK"}',NULL),
              ($3,$2,'Older member','APPROVED','{"playingPosition":"FWD"}',NOW())`, [teamId, oldApplicantId, otherTeamId]);
    const member = async () => (await listPlayers(teamId)).find(player => player.userId === oldApplicantId);
    assert.equal((await member()).position, "DEF");
    assert.equal((await pool.query("SELECT position FROM players WHERE user_id=$1", [oldApplicantId])).rows[0].position, null,
      "legacy fallback must not modify the row");
    await pool.query("UPDATE players SET position='GK' WHERE team_id=$1 AND user_id=$2", [teamId, oldApplicantId]);
    assert.equal((await member()).position, "GK", "an existing team position takes precedence");

    const missingId = randomUUID();
    const missing = await createPlayerRequest({ teamId, userId: missingId, fullName: "Unknown position", profileData: {} });
    await updatePlayerRequest(missing.id, "APPROVED", captainId, null);
    assert.equal((await listPlayers(teamId)).find(player => player.userId === missingId).position, null);

    const nextMemberId = randomUUID();
    const rejectedMemberId = randomUUID();
    const waiting = await createPlayerRequest({ teamId, userId: nextMemberId, fullName: "Waiting for a slot" });
    const declined = await createPlayerRequest({ teamId, userId: rejectedMemberId, fullName: "Applicant to decline" });
    await pool.query("UPDATE teams SET max_players=3 WHERE id=$1", [teamId]);
    const available = () => listTeams(100, 0, true, undefined, teamId, "NAME", true);
    assert.equal((await available()).items.some(team => team.id === teamId), false);
    assert.equal((await listTeams(100, 0, true, undefined, teamId)).items.some(team => team.id === teamId), true);
    await assert.rejects(createPlayerRequest({ teamId, userId: randomUUID(), fullName: "Too late" }), { code: "TEAM_NOT_ACCEPTING_MEMBERS" });
    await assert.rejects(updatePlayerRequest(waiting.id, "APPROVED", captainId, null), { code: "TEAM_ROSTER_FULL" });
    assert.equal((await pool.query("SELECT status FROM player_requests WHERE id=$1", [waiting.id])).rows[0].status, "PENDING");

    const rejection = await updatePlayerRequest(declined.id, "REJECTED", captainId, "No slots left in the club.");
    assert.equal(rejection.status, "REJECTED");
    assert.equal(rejection.decisionReason, "No slots left in the club.");
    assert.equal((await listPlayers(teamId)).some(player => player.userId === rejectedMemberId), false);

    await pool.query("UPDATE teams SET max_players=4 WHERE id=$1", [teamId]);
    assert.equal((await available()).items.some(team => team.id === teamId), true);
    const approval = await updatePlayerRequest(waiting.id, "APPROVED", captainId, null);
    assert.equal(approval.status, "APPROVED");
    assert.equal((await listPlayers(teamId)).filter(player => player.userId === nextMemberId && !player.leftAt).length, 1);
    await assert.rejects(updatePlayerRequest(waiting.id, "APPROVED", captainId, null), { code: "REQUEST_ALREADY_REVIEWED" });
  } finally {
    await closePool();
  }
});
