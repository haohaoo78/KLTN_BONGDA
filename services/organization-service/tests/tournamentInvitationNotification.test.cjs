const assert = require("node:assert/strict");
const test = require("node:test");
const { AppError } = require("../dist/lib/errors");
const auth = require("../dist/lib/teamAuthorization");
const summaries = require("../dist/lib/tournamentSummaryClient");
const teams = require("../dist/services/teamService");
const invitations = require("../dist/repositories/tournamentInvitationRepository");
const notifications = require("../dist/services/organizationNotificationOutboxService");
const { tournamentInvitationController } = require("../dist/controllers/tournamentInvitationController");

test("saved batch returns 201 independently of the invitation notification queue", async t => {
  t.mock.method(auth, "assertCanManageTeam", async () => {});
  t.mock.method(auth, "assertTournamentRosterEditable", async () => {});
  t.mock.method(auth, "getUnavailableTournamentPlayerIds", async () => []);
  t.mock.method(teams, "getTeamRegistration", async () => { throw new AppError(404, "No application", "REGISTRATION_NOT_FOUND"); });
  t.mock.method(teams, "getTeam", async () => ({ name: "Test team" }));
  t.mock.method(teams, "getPlayer", async () => ({
    id: "player", teamId: "team", userId: "player-user", fullName: "Reserve goalkeeper", studentId: "TEST01",
    position: "GK", jerseyNumber: 12,
  }));
  t.mock.method(summaries, "getTournamentSummary", async () => ({ startDate: "2026-12-01", endDate: "2026-12-31", name: "Test tournament" }));
  const saved = [{ id: "invitation", player_user_id: "player-user", expires_at: new Date() }];
  const persist = t.mock.method(invitations, "createTournamentInvitations", async rows => {
    assert.equal(rows[0].positionSnapshot, "GK");
    assert.equal(rows[0].isGoalkeeper, false);
    return saved;
  });
  const enqueue = t.mock.method(notifications, "queueOrganizationNotifications", async items => {
    assert.equal(items[0].data.invitationId, "invitation");
  });
  t.mock.method(console, "error", () => {});
  async function send() {
    let status, body;
    const response = { status(value) { status = value; return this; }, json(value) { body = value; } };
    await tournamentInvitationController.createBatch({
      params: { teamId: "team", tournamentId: "tournament" },
      userId: "captain",
      body: { players: [{ playerId: "player", lineupRole: "SUBSTITUTE", position: "GK" }] },
    }, response, error => { throw error; });
    return { status, body };
  }
  assert.deepEqual(await send(), { status: 201, body: { invitations: saved, notificationQueued: true } });
  enqueue.mock.mockImplementation(async () => { throw new Error("queue unavailable"); });
  assert.deepEqual(await send(), { status: 201, body: { invitations: saved, notificationQueued: false } });
  persist.mock.mockImplementation(async () => { throw new AppError(409, "Duplicate", "ACTIVE_INVITATION_EXISTS"); });
  await assert.rejects(send(), { code: "ACTIVE_INVITATION_EXISTS" });
  assert.equal(enqueue.mock.callCount(), 2);
});
