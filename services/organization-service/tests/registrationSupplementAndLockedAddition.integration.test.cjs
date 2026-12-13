const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { createServer } = require("node:http");
const test = require("node:test");

const isolated = process.env.SFL_ISOLATED_ROSTER_TEST === "1";
let api, db, repository, service, changes, readMatchRoster;
let locked = false;
let finalRoundStartsAt;

test.before(async () => {
  if (!isolated) return;
  const databaseUrl = new URL(process.env.DATABASE_URL);
  assert.equal(databaseUrl.hostname, "127.0.0.1");
  assert.ok(Number(databaseUrl.port) > 10000, "Use a dedicated isolated PostgreSQL instance");
  api = createServer((req, res) => {
    res.setHeader("content-type", "application/json");
    const rules = { minPlayers: 1, maxPlayersPerTeam: 25, minGoalkeepers: 0 };
    if (req.url.endsWith("/registration-review-eligibility")) {
      return res.end(JSON.stringify({ ...rules, eligible: !locked, status: locked ? "IN_PROGRESS" : "OPEN_REGISTRATION" }));
    }
    if (req.url.endsWith("/roster-addition-eligibility")) {
      return res.end(JSON.stringify({ eligible: Date.parse(finalRoundStartsAt) > Date.now(), finalGroupRoundStartsAt: finalRoundStartsAt, alreadyAppearedPlayerIds: [] }));
    }
    if (req.method === "POST" && req.url.endsWith("/registration-reservations")) {
      return res.end(JSON.stringify({ reservationStatus: "PENDING" }));
    }
    if (req.method === "PATCH" && req.url.startsWith("/internal/registration-reservations/")) return res.end("{}");
    if (req.method === "POST" && req.url === "/internal/player-participation/reconcile") return res.end("{}");
    if (req.method === "POST" && req.url === "/internal/player-participation/invitations/reserve") return res.end("{}");
    if (req.method === "POST" && /^\/internal\/player-participation\/invitations\/[^/]+\/release$/.test(req.url)) return res.end("{}");
    if (req.method === "GET" && req.url.startsWith("/tournaments/")) {
      return res.end(JSON.stringify({ tournament: { ...rules, id: req.url.split("/").pop(), name: "Giải kiểm thử riêng" } }));
    }
    res.writeHead(404).end();
  });
  await new Promise(resolve => api.listen(0, "127.0.0.1", resolve));
  const url = `http://127.0.0.1:${api.address().port}`;
  process.env.INTERNAL_API_KEY = "isolated-organization-test-key";
  process.env.TOURNAMENT_SERVICE_URL = url;
  process.env.MATCH_SERVICE_URL = url;
  db = require("../dist/lib/db");
  repository = require("../dist/repositories/teamRepository");
  service = require("../dist/services/teamService");
  changes = require("../dist/services/registrationChangeRequestService");
  ({ readMatchRoster } = require("../dist/repositories/matchRosterRepository"));
});

test.after(async () => {
  await db?.closePool();
  if (api) await new Promise(resolve => api.close(resolve));
});

async function fixture(t, status) {
  const pool = db.getPool();
  const teamId = randomUUID(), captainId = randomUUID(), tournamentId = randomUUID(), registrationId = randomUUID(), btc = randomUUID();
  await pool.query("INSERT INTO teams (id,name,captain_id) VALUES ($1,'Đội kiểm thử',$2)", [teamId, captainId]);
  t.after(async () => {
    await pool.query("DELETE FROM organization_notification_outbox WHERE user_id=$1 OR data->>'registrationId'=$2", [captainId, registrationId]);
    await pool.query("DELETE FROM team_registrations WHERE id=$1", [registrationId]);
    await pool.query("DELETE FROM teams WHERE id=$1", [teamId]);
  });
  async function player(name, jersey) {
    const id = randomUUID(), user = randomUUID(), invitation = randomUUID();
    const student = randomUUID().slice(0, 12);
    await pool.query("INSERT INTO players (id,team_id,user_id,full_name,student_id) VALUES ($1,$2,$3,$4,$5)", [id, teamId, user, name, student]);
    await pool.query(
      `INSERT INTO tournament_player_invitations
       (id,tournament_id,team_id,player_id,player_user_id,invited_by,competition_role,lineup_role,is_goalkeeper,status,
        proposed_jersey_number,position_snapshot,expires_at,tournament_start_date,tournament_end_date,tournament_name)
       VALUES ($1,$2,$3,$4,$5,$6,'PLAYER','SUBSTITUTE',FALSE,'ACCEPTED',$7,'MID',NOW()+INTERVAL '1 day',CURRENT_DATE,CURRENT_DATE+10,'Giải kiểm thử')`,
      [invitation, tournamentId, teamId, id, user, captainId, jersey],
    );
    return { playerId: id, playerName: name, studentId: student, jerseyNumber: jersey, position: "MID", lineupRole: "SUBSTITUTE", competitionRole: "PLAYER", isGoalkeeper: false, invitationId: invitation };
  }
  const original = await player("Cầu thủ ban đầu", 8);
  await pool.query(
    `INSERT INTO team_registrations (id,team_id,tournament_id,status,submission_sequence,submitted_at,submitted_roster)
     VALUES ($1,$2,$3,$4,1,NOW(),$5::jsonb)`, [registrationId, teamId, tournamentId, status, JSON.stringify([original])],
  );
  await pool.query(
    `INSERT INTO rosters (team_id,tournament_id,player_id,lineup_role,review_status,jersey_number_snapshot)
     VALUES ($1,$2,$3,'SUBSTITUTE',$4,8)`, [teamId, tournamentId, original.playerId, status],
  );
  return { pool, teamId, captainId, tournamentId, registrationId, btc, original, player };
}

test("BTC returns specific player notes; only 3 successful supplement updates count, and a fourth request rejects", { skip: !isolated }, async t => {
  const { pool, registrationId: id, captainId, btc, original } = await fixture(t, "PENDING");
  const reason = "Cập nhật minh chứng sinh viên";
  const deadline = new Date(Date.now() + 60_000).toISOString();
  const request = (playerId, expectedVersion) => service.updateTeamRegistrationStatus(id, {
    status: "NEEDS_SUPPLEMENT", supplementDeadline: deadline, supplementPlayerNotes: [{ playerId, reason }], expectedVersion,
  }, btc);
  await pool.query(
    `INSERT INTO team_registration_versions (registration_id,version,action,roster_snapshot,actor_id)
     VALUES ($1,1,'RESUBMITTED','[]',$2)`, [id, captainId],
  );
  await assert.rejects(request(randomUUID(), 1), { code: "INVALID_SUPPLEMENT_PLAYER" });
  for (let round = 1; round <= 3; round++) {
    const opened = await request(original.playerId, round);
    assert.equal(opened.status, "NEEDS_SUPPLEMENT");
    assert.equal(opened.supplementSubmissionCount, round - 1);
    assert.match(opened.notes, /Cầu thủ ban đầu.*Cập nhật minh chứng sinh viên/);
    const attempts = await Promise.allSettled([
      service.resubmitTeamRegistrationForCaptain(id, captainId),
      service.resubmitTeamRegistrationForCaptain(id, captainId),
    ]);
    assert.equal(attempts.filter(item => item.status === "fulfilled").length, 1);
    assert.equal(attempts.find(item => item.status === "fulfilled").value.status, "PENDING");
    assert.equal((await repository.findTeamRegistrationById(id)).supplementSubmissionCount, round);
    await assert.rejects(request(original.playerId, round), { code: "REGISTRATION_VERSION_CONFLICT" });
  }
  const rejection = await request(original.playerId, 4);
  assert.equal(rejection.status, "REJECTED");
  assert.equal(rejection.resubmissionAllowed, false);
  assert.match(rejection.notes, /3 lượt bổ sung/);
  assert.equal((await repository.findTeamRegistrationById(id)).supplementSubmissionCount, 3);
});

test("amendment approval replaces the official roster, records history and queues only one notice", { skip: !isolated }, async t => {
  locked = false;
  const { pool, teamId, tournamentId, registrationId, original, player, captainId, btc } = await fixture(t, "APPROVED");
  const replacement = await player("Cầu thủ thay thế", 11);
  const request = await changes.requestRegistrationChange({
    registrationId, requestedBy: captainId, kind: "APPROVED_AMENDMENT",
    reason: "Thay cầu thủ trong danh sách dự giải", playerIds: [replacement.playerId],
  });
  const officialIds = async () => (await readMatchRoster(tournamentId, teamId)).players.filter(row => row.eligible).map(row => row.id);
  assert.deepEqual(await officialIds(), [original.playerId]);
  const decision = { id: request.id, decision: "APPROVED", actorId: btc, note: "Cầu thủ thay thế đủ điều kiện." };
  assert.equal((await changes.decideRegistrationChange(decision)).status, "APPROVED");
  // Simulate the old approval path's leftover row, without changing the approved snapshot.
  await pool.query(
    "INSERT INTO rosters (team_id,tournament_id,player_id,lineup_role,review_status) VALUES ($1,$2,$3,'SUBSTITUTE','APPROVED')",
    [teamId, tournamentId, original.playerId],
  );
  assert.equal((await changes.decideRegistrationChange(decision)).status, "APPROVED");
  assert.deepEqual(await officialIds(), [replacement.playerId]);
  assert.deepEqual((await repository.listTeamRegistrationVersions(registrationId)).map(row => row.action), ["APPROVED_ROSTER_AMENDED"]);
  const notices = await pool.query("SELECT user_id,body FROM organization_notification_outbox WHERE idempotency_key=$1",
    [`registration-change:${request.id}:APPROVED`]);
  assert.deepEqual(notices.rows, [{ user_id: captainId, body: decision.note }]);
});

test("withdrawal decisions record the response and change the approved registration only on acceptance", { skip: !isolated }, async t => {
  const { pool, teamId, tournamentId, registrationId, original, captainId, btc } = await fixture(t, "APPROVED");
  const withdrawals = require("../dist/repositories/teamWithdrawalRepository");
  for (const decision of ["REJECTED", "APPROVED"]) {
    const request = await withdrawals.createWithdrawalRequest({
      registrationId, teamId, tournamentId, requestedBy: captainId, reason: "Đội không thể tiếp tục tham gia giải.",
    });
    const note = decision === "APPROVED" ? "Đã kiểm tra điều kiện rút đội." : "Chưa đủ điều kiện rút đội.";
    await withdrawals.beginWithdrawalDecision({ id: request.id, decision, decidedBy: btc, note });
    const saved = await withdrawals.completeWithdrawalDecision(request.id, decision);
    assert.equal(saved.decisionNote, note);
    assert.equal((await withdrawals.completeWithdrawalDecision(request.id, decision)).status, decision);
    const registration = await repository.findTeamRegistrationById(registrationId);
    assert.equal(registration.status, decision === "APPROVED" ? "WITHDRAWN" : "APPROVED");
    const invitation = await pool.query("SELECT status FROM tournament_player_invitations WHERE id=$1", [original.invitationId]);
    assert.equal(invitation.rows[0].status, decision === "APPROVED" ? "WITHDRAWN" : "ACCEPTED");
    const roster = await pool.query("SELECT player_id FROM rosters WHERE team_id=$1 AND tournament_id=$2", [teamId, tournamentId]);
    assert.deepEqual(roster.rows, decision === "APPROVED" ? [] : [{ player_id: original.playerId }]);
    const membership = await pool.query("SELECT user_id,left_at FROM players WHERE id=$1 AND team_id=$2", [original.playerId, teamId]);
    assert.equal(membership.rows[0].left_at, null);
    if (decision === "APPROVED") {
      const history = await repository.listTeamRegistrationVersions(registrationId);
      assert.deepEqual(history.find(row => row.action === "WITHDRAWN").rosterSnapshot, [original]);
      const playerNotice = await pool.query("SELECT user_id FROM organization_notification_outbox WHERE idempotency_key=$1",
        [`team-withdrawal:${request.id}:player:${membership.rows[0].user_id}`]);
      assert.deepEqual(playerNotice.rows, [{ user_id: membership.rows[0].user_id }]);
    }
    const notices = await pool.query("SELECT body FROM organization_notification_outbox WHERE idempotency_key=$1",
      [`team-withdrawal:${request.id}:${decision}`]);
    assert.deepEqual(notices.rows, [{ body: note }]);
  }
});

test("overdue supplementation does not overwrite the submitted version and expires via the normal decision path", { skip: !isolated }, async t => {
  const { pool, registrationId: id, captainId, btc } = await fixture(t, "PENDING");
  await service.updateTeamRegistrationStatus(id, {
    status: "NEEDS_SUPPLEMENT", notes: "Sửa giấy tờ.", supplementDeadline: new Date(Date.now() + 60_000).toISOString(),
  }, btc);
  await pool.query("UPDATE team_registrations SET supplement_deadline=NOW()-INTERVAL '1 second' WHERE id=$1", [id]);
  await assert.rejects(service.resubmitTeamRegistrationForCaptain(id, captainId), { code: "SUPPLEMENT_DEADLINE_EXPIRED" });
  await service.expireClosedSupplementRegistrations();
  const registration = await repository.findTeamRegistrationById(id);
  assert.equal(registration.status, "REJECTED");
  assert.equal(registration.version, 1);
  assert.equal(registration.supplementSubmissionCount, 0);
});

test("BTC can still approve the third completed supplement", { skip: !isolated }, async t => {
  const { registrationId: id, captainId, btc } = await fixture(t, "PENDING");
  for (let round = 0; round < 3; round++) {
    await service.updateTeamRegistrationStatus(id, {
      status: "NEEDS_SUPPLEMENT", notes: "Bổ sung giấy tờ.",
      supplementDeadline: new Date(Date.now() + 60_000).toISOString(),
    }, btc);
    await service.resubmitTeamRegistrationForCaptain(id, captainId);
  }
  const result = await service.updateTeamRegistrationStatus(id, { status: "APPROVED", expectedVersion: 4 }, btc);
  assert.equal(result.status, "APPROVED");
  assert.equal(result.supplementSubmissionCount, 3);
});

test("approved locked addition is atomic, preserves original roster, and becomes selectable only after approval", { skip: !isolated }, async t => {
  locked = true;
  finalRoundStartsAt = new Date(Date.now() + 60_000).toISOString();
  const { pool, teamId, tournamentId, registrationId, original, player, captainId, btc } = await fixture(t, "APPROVED");
  const added = await player("Cầu thủ bổ sung", 12);
  const submit = playerIds => changes.requestRegistrationChange({
    registrationId, requestedBy: captainId, kind: "LOCKED_PLAYER_ADDITION", reason: "Bổ sung cầu thủ đủ điều kiện", playerIds,
  });
  await assert.rejects(submit([added.playerId]), { code: "LOCKED_ROSTER_ADDITION_ONLY" });
  const request = await submit([original.playerId, added.playerId]);
  await assert.rejects(submit([original.playerId, added.playerId]), { code: "CHANGE_REQUEST_ALREADY_OPEN" });
  const decide = () => changes.decideRegistrationChange({ id: request.id, actorId: btc, decision: "APPROVED", note: "Đủ điều kiện" });
  const eligible = async () => (await readMatchRoster(tournamentId, teamId)).players.filter(item => item.eligible).map(item => item.id).sort();
  assert.deepEqual(await eligible(), [original.playerId]);
  finalRoundStartsAt = new Date(Date.now() - 1).toISOString();
  await assert.rejects(decide(), { code: "LOCKED_ROSTER_ADDITION_NOT_ALLOWED" });
  assert.deepEqual(await eligible(), [original.playerId]);
  finalRoundStartsAt = new Date(Date.now() + 60_000).toISOString();
  await pool.query("UPDATE tournament_player_invitations SET status='WITHDRAWN' WHERE id=$1", [added.invitationId]);
  await assert.rejects(decide(), { code: "ROSTER_INVITATION_NOT_ACCEPTED" });
  await pool.query("UPDATE tournament_player_invitations SET status='ACCEPTED' WHERE id=$1", [added.invitationId]);
  const { decideRegistrationChangeRequest, finalizeRegistrationChangeRequest } = require("../dist/repositories/teamRegistrationChangeRequestRepository");
  const attempt = { id: request.id, actorId: btc, decision: "APPROVED", note: "Kiểm thử thời hạn lúc ghi" };
  await decideRegistrationChangeRequest(attempt);
  await assert.rejects(
    finalizeRegistrationChangeRequest({ ...attempt, approveBefore: new Date(Date.now() - 1).toISOString() }),
    { code: "LOCKED_ROSTER_ADDITION_NOT_ALLOWED" },
  );
  assert.deepEqual(await eligible(), [original.playerId], "Rollback must undo the new roster row");
  assert.equal((await decide()).status, "APPROVED");
  assert.equal((await decide()).status, "APPROVED");
  assert.deepEqual(await eligible(), [original.playerId, added.playerId].sort());
  const current = (await pool.query("SELECT submitted_roster,version FROM team_registrations WHERE id=$1", [registrationId])).rows[0];
  assert.deepEqual(current.submitted_roster[0], original);
  assert.equal(current.version, 2);
  const history = await repository.listTeamRegistrationVersions(registrationId);
  assert.deepEqual(history.map(entry => entry.action), ["LOCKED_ROSTER_PLAYER_ADDED"]);
  finalRoundStartsAt = new Date(Date.now() - 1).toISOString();
  const afterCutoff = await player("Cầu thủ đến muộn", 22);
  await assert.rejects(submit([original.playerId, added.playerId, afterCutoff.playerId]), { code: "LOCKED_ROSTER_ADDITION_NOT_ALLOWED" });
});
