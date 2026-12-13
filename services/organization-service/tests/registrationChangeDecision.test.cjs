const assert = require("node:assert/strict");
const test = require("node:test");
const { teamController } = require("../dist/controllers/teamController");
const { AppError } = require("../dist/lib/errors");
const auth = require("../dist/lib/teamAuthorization");
const repository = require("../dist/repositories/teamRegistrationChangeRequestRepository");
const service = require("../dist/services/registrationChangeRequestService");

test("BTC roster decision authorizes the tournament through the registration linked to the request", async t => {
  const req = {
    userRoles: ["BTC"], userId: "btc-a", params: { id: "change-1" },
    body: { decision: "APPROVED", note: "  Đủ điều kiện  " },
  };
  t.mock.method(repository, "getRegistrationChangeRequestById", async id => {
    assert.equal(id, "change-1");
    return { registrationId: "registration-2" };
  });
  t.mock.method(repository, "getChangeRequestRegistration", async id => {
    assert.equal(id, "registration-2");
    return { tournament_id: "tournament-3" };
  });
  let authorized = false;
  t.mock.method(auth, "assertCanManageTournament", async (actor, tournamentId) => {
    assert.equal(actor, req);
    assert.equal(tournamentId, "tournament-3");
    if (!authorized) throw new AppError(403, "Not assigned", "FORBIDDEN");
  });
  const decide = t.mock.method(service, "decideRegistrationChange", async input => ({ id: input.id, status: input.decision }));
  let body;
  const res = { json: value => { body = value; } };
  await assert.rejects(teamController.decideRegistrationChangeRequest(req, res, error => { throw error; }), { code: "FORBIDDEN" });
  assert.equal(decide.mock.callCount(), 0);

  authorized = true;
  await teamController.decideRegistrationChangeRequest(req, res, error => { throw error; });
  assert.deepEqual(decide.mock.calls[0].arguments[0], { id: "change-1", actorId: "btc-a", decision: "APPROVED", note: "Đủ điều kiện" });
  assert.deepEqual(body, { changeRequest: { id: "change-1", status: "APPROVED" } });
});
