const assert = require("node:assert/strict");
const test = require("node:test");
const auth = require("../dist/lib/teamAuthorization");
const { AppError } = require("../dist/lib/errors");
const registration = require("../dist/repositories/teamRepository");
const withdrawal = require("../dist/repositories/teamWithdrawalRepository");
const { decideApprovedTeamWithdrawal } = require("../dist/services/teamService");

test("a definitive withdrawal approval refusal returns to pending and BTC can reject with a reason", async t => {
  let request = { id: "request", registrationId: "registration", status: "PENDING" };
  t.mock.method(withdrawal, "findWithdrawalRequest", async () => request);
  t.mock.method(registration, "findTeamRegistrationById", async () => ({ institutionId: "institution" }));
  t.mock.method(withdrawal, "beginWithdrawalDecision", async ({ decision, note }) =>
    (request = { ...request, status: "PROCESSING", desiredDecision: decision, decisionNote: note }));
  const tournamentApproval = t.mock.method(auth, "approveTournamentTeamWithdrawal", async () => {
    throw new AppError(409, "Đã chốt bảng", "WITHDRAWAL_REQUIRES_COMPETITION_CHANGE_WORKFLOW");
  });
  t.mock.method(withdrawal, "releaseWithdrawalDecision", async ({ id, decision }) => {
    assert.equal(id, request.id);
    assert.equal(decision, "APPROVED");
    request = { ...request, status: "PENDING", desiredDecision: null, decisionNote: null };
  });
  const complete = t.mock.method(withdrawal, "completeWithdrawalDecision", async (_id, decision) =>
    (request = { ...request, status: decision }));

  await assert.rejects(decideApprovedTeamWithdrawal("request", "APPROVED", "btc", "Chấp thuận rút"), {
    code: "WITHDRAWAL_REQUIRES_COMPETITION_CHANGE_WORKFLOW",
  });
  assert.equal(request.status, "PENDING");
  assert.equal(complete.mock.callCount(), 0);
  const denied = await decideApprovedTeamWithdrawal("request", "REJECTED", "btc", "Bảng đấu đã được chốt");
  assert.equal(denied.status, "REJECTED");
  assert.equal(denied.decisionNote, "Bảng đấu đã được chốt");
  assert.equal(tournamentApproval.mock.callCount(), 1);
});

test("after Tournament commits, retrying a local sync failure finishes the same withdrawal", async t => {
  let request = { id: "request", registrationId: "registration", status: "PENDING" };
  let applied = false;
  let localAttempts = 0;
  t.mock.method(withdrawal, "findWithdrawalRequest", async () => request);
  t.mock.method(registration, "findTeamRegistrationById", async () => ({ institutionId: "institution" }));
  t.mock.method(withdrawal, "beginWithdrawalDecision", async ({ decision, decidedBy, note }) => {
    if (request.status === "PENDING") request = { ...request, status: "PROCESSING", desiredDecision: decision, decidedBy, decisionNote: note };
    return request;
  });
  const release = t.mock.method(withdrawal, "releaseWithdrawalDecision", async () => assert.fail("Do not release an accepted Tournament decision"));
  const approve = t.mock.method(auth, "approveTournamentTeamWithdrawal", async () => { applied = true; });
  t.mock.method(withdrawal, "completeWithdrawalDecision", async (_id, decision) => {
    assert.equal(applied, true);
    if (++localAttempts === 1) throw Object.assign(new Error("database error"), { code: "42P18" });
    return (request = { ...request, status: decision });
  });
  t.mock.method(console, "error", () => {});

  await assert.rejects(decideApprovedTeamWithdrawal("request", "APPROVED", "btc", "Chấp thuận rút"), {
    code: "WITHDRAWAL_LOCAL_SYNC_PENDING",
  });
  assert.equal(request.status, "PROCESSING");
  await assert.rejects(decideApprovedTeamWithdrawal("request", "REJECTED", "btc", "Thử đổi quyết định"), {
    code: "WITHDRAWAL_REQUEST_ALREADY_DECIDED",
  });
  const result = await decideApprovedTeamWithdrawal("request", "APPROVED", "btc2", "");
  assert.equal(result.status, "APPROVED");
  assert.equal(result.decisionNote, "Chấp thuận rút");
  assert.deepEqual(approve.mock.calls[0].arguments[0], approve.mock.calls[1].arguments[0]);
  assert.equal(release.mock.callCount(), 0);
});
