import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";

const ts = createRequire(import.meta.url)("typescript");

function loadModule(relativePath, imports = {}) {
  const source = readFileSync(new URL(relativePath, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, {
    fileName: relativePath,
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  });
  const exports = {};
  new Function("require", "exports", outputText)(name => imports[name] ?? {}, exports);
  return exports;
}

const { getCaptainInvitationCandidates, isRegistrationPeriodOpen, registrationRosterReadKey, rosterRequestStage, submittedRegistrationAction, submittedVersions } =
  loadModule("../src/utils/teamRegistrationActions.ts");

test("the BTC queue effect does not clear the captain's loaded registration", () => {
  const workflow = readFileSync(new URL("../src/components/TournamentWorkflowPanel.tsx", import.meta.url), "utf8").replace(/\r\n/g, "\n");
  const effects = [...workflow.matchAll(/useEffect\(\(\) => \{([\s\S]*?)\n  \}, \[/g)].map(match => match[1]);
  const loadBtcQueue = effects.find(effect => effect.includes("getTournamentRegistrations(selectedTournamentId)"));
  assert.ok(loadBtcQueue, "expected the BTC registration queue effect");

  const registration = { id: "registration-1", status: "PENDING", supplementSubmissionCount: 1 };
  let registrations = [registration];
  const { outputText } = ts.transpileModule(loadBtcQueue, { compilerOptions: { target: ts.ScriptTarget.ES2022 } });
  const runQueueEffect = new Function("mode", "selectedTournamentId", "setRegistrations", "setSchoolCounts", outputText);
  runQueueEffect("captain", "tournament-1", next => { registrations = next; }, () => {});

  assert.deepEqual(registrations, [registration]);
  assert.equal(submittedRegistrationAction(registrations[0], true, Date.now())?.label, "Cập nhật hồ sơ");
});

test("roster load stays scoped to the same registration across list refreshes", () => {
  const registration = { id: "registration-1", status: "NEEDS_SUPPLEMENT", version: 2 };
  const current = registrationRosterReadKey(registration);
  assert.equal(registrationRosterReadKey({ ...registration, notes: "Updated feedback" }), current);
  assert.notEqual(registrationRosterReadKey({ ...registration, version: 3 }), current);
  assert.notEqual(registrationRosterReadKey({ ...registration, status: "APPROVED" }), current);
  assert.notEqual(registrationRosterReadKey({ ...registration, id: "registration-2" }), current);
  assert.equal(registrationRosterReadKey(undefined), "");
});

test("the captain can only select eligible new players, including a player whose previous invitation was declined", () => {
  const players = ["new", "rostered", "accepted", "pending", "declined", "conflict", "ineligible", "left"].map(id => ({
    id, userId: id, fullName: id, studentId: id, leftAt: id === "left" ? "2026-12-02" : null,
  }));
  const candidates = getCaptainInvitationCandidates(
    players,
    players.filter(player => player.id !== "ineligible").map(player => player.id),
    ["conflict"],
    [
      { player_id: "accepted", status: "ACCEPTED" },
      { player_id: "pending", status: "PENDING" },
      { player_id: "declined", status: "DECLINED" },
    ],
    [{ playerId: "rostered" }],
  );
  assert.deepEqual(candidates.map(player => player.id), ["new", "declined"]);
});
const opening = Date.parse("2026-12-01T00:00:00+07:00");
const closing = Date.parse("2026-12-05T23:59:59.999+07:00");
const tournament = {
  status: "OPEN_REGISTRATION",
  registrationPeriods: [{ startDate: "2026-12-01", endDate: "2026-12-05" }],
};

test("pending application can be edited only in the active registration window", () => {
  const registration = { status: "PENDING" };
  assert.equal(isRegistrationPeriodOpen(tournament, opening - 1), false);
  assert.equal(submittedRegistrationAction(registration, isRegistrationPeriodOpen(tournament, closing), closing).label, "Cập nhật hồ sơ");
  const closed = submittedRegistrationAction(registration, isRegistrationPeriodOpen(tournament, closing + 1), closing + 1);
  assert.equal(closed.allowed, false);
  assert.match(closed.reason, /hết thời gian/);
  assert.equal(isRegistrationPeriodOpen({ ...tournament, status: "REGISTRATION_CLOSED" }, opening), false);
  assert.equal(isRegistrationPeriodOpen({ ...tournament, demoTimeOffsetMilliseconds: 1 }, closing), false);
});

test("a supplement has its own action and must meet both deadlines", () => {
  const deadline = opening + 60_000;
  for (const status of ["NEEDS_SUPPLEMENT", "REVISION_REQUIRED"]) {
    const registration = { status, supplementDeadline: new Date(deadline).toISOString() };
    const allowed = submittedRegistrationAction(registration, true, deadline - 1);
    assert.equal(allowed.allowed, true);
    assert.equal(allowed.label, "Bổ sung hồ sơ");
    assert.equal(submittedRegistrationAction(registration, true, deadline + 1).allowed, false);
    assert.equal(submittedRegistrationAction(registration, true, deadline).allowed, false);
    assert.match(submittedRegistrationAction({ ...registration, supplementSubmissionCount: 3 }, true, deadline - 1).reason, /hết lượt/);
    assert.equal(submittedRegistrationAction(registration, false, deadline - 1).allowed, false);
  }
});

test("waitlisted applications offer the ordinary update flow only while intake is open", () => {
  const registration = { status: "WAITLIST" };
  const open = submittedRegistrationAction(registration, true, closing);
  assert.equal(open?.label, "Cập nhật hồ sơ");
  assert.equal(open?.allowed, true);
  assert.equal(open?.supplement, false);
  assert.equal(submittedRegistrationAction(registration, false, closing + 1)?.allowed, false);
});

test("a closed intake window does not imply a locked approved roster", () => {
  assert.equal(rosterRequestStage({ status: "OPEN_REGISTRATION" }), "amend");
  assert.equal(rosterRequestStage({ status: "REGISTRATION_CLOSED" }), "amend");
  for (const status of ["ROSTER_LOCKED", "PREPARING", "IN_PROGRESS"]) {
    assert.equal(rosterRequestStage({ status, competitionFormat: "ROUND_ROBIN" }), "addition-unverified");
    assert.equal(rosterRequestStage({ status, competitionFormat: "GROUP_AND_KNOCKOUT" }), "addition-unverified");
    assert.equal(rosterRequestStage({ status, competitionFormat: "KNOCKOUT" }), "knockout");
  }
  assert.equal(rosterRequestStage({ status: "COMPLETED" }), "closed");
  assert.equal(submittedRegistrationAction({ status: "APPROVED" }, true, opening), null);
});

test("review uses the newest submitted snapshot, including conflict adjustments", () => {
  const versions = [
    { action: "NEEDS_SUPPLEMENT", version: 4, createdAt: "2026-12-04" },
    { action: "SUBMITTED", version: 1, createdAt: "2026-12-01" },
    { action: "ADJUSTMENT_RESUBMITTED", version: 3, createdAt: "2026-12-03" },
    { action: "RESUBMITTED", version: 2, createdAt: "2026-12-02" },
  ];
  assert.deepEqual(submittedVersions(versions).map(version => version.version), [3, 2, 1]);
});

test("pending and processing roster requests block another request; final decisions do not", () => {
  const { isOpenRosterRequest } = loadModule("../src/components/RegistrationChangeRequests.tsx");
  assert.equal(isOpenRosterRequest({ status: "PENDING" }), true);
  assert.equal(isOpenRosterRequest({ status: "PROCESSING" }), true);
  assert.equal(isOpenRosterRequest({ status: "APPROVED" }), false);
  assert.equal(isOpenRosterRequest({ status: "REJECTED" }), false);
});

test("captain and BTC see the effective roster after approval, not the original submission", () => {
  const snapshot = (version, action, ids) => ({
    version, action, rosterSnapshot: ids.map(playerId => ({ playerId })), createdAt: "2026-12-01",
  });
  const history = [
    snapshot(1, "SUBMITTED", ["kept", "removed"]),
    snapshot(2, "APPROVED_ROSTER_AMENDED", ["kept"]),
    snapshot(3, "LOCKED_ROSTER_PLAYER_ADDED", ["kept", "new"]),
    snapshot(4, "APPROVAL_REVIEW_OPENED", ["kept", "removed", "new"]),
  ];
  const roster = (status, version) => submittedVersions(history, { status, version })[0].rosterSnapshot.map(row => row.playerId);
  assert.deepEqual(roster("APPROVED", 2), ["kept"]);
  assert.deepEqual(roster("APPROVED", 4), ["kept", "new"]);
  assert.deepEqual(roster("PENDING", 2), ["kept", "removed"]);
});

test("match service cuts off addition at the start, not the end, of the final group round", async t => {
  const cutoff = new Date("2026-12-05T10:00:00+07:00");
  const groupRows = [{ group_round_count: 5, final_round: 5, final_round_starts_at: cutoff }];
  let schedule = groupRows;
  let appearances = [];
  const { getRosterAdditionEligibility } = loadModule("../../../services/match-service/src/repositories/matchRepository.ts", {
    "../lib/db": { getPool: () => ({ query: async sql => ({ rows: sql.includes("base_group_matches") ? schedule : appearances }) }) },
  });
  const now = t.mock.method(Date, "now", () => cutoff.getTime() - 1);
  const before = await getRosterAdditionEligibility("tournament", ["player"]);
  assert.equal(before.eligible, true);
  assert.equal(before.finalGroupRoundStartsAt, cutoff.toISOString());
  for (const offset of [0, 1]) {
    now.mock.mockImplementation(() => cutoff.getTime() + offset);
    const closed = await getRosterAdditionEligibility("tournament", ["player"]);
    assert.equal(closed.eligible, false);
    assert.match(closed.reason, /vòng bảng đã bắt đầu/i);
  }
  now.mock.mockImplementation(() => cutoff.getTime() - 1);
  appearances = [{ player_id: "player" }];
  assert.equal((await getRosterAdditionEligibility("tournament", ["player"])).eligible, false);
  schedule = [];
  assert.equal((await getRosterAdditionEligibility("knockout", [])).eligible, false);
});
