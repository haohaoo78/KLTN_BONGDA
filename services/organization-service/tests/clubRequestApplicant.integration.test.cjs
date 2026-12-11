const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { once } = require("node:events");
const test = require("node:test");

test("club applicant can update and withdraw only their pending request", {
  skip: !process.env.SFL_CLUB_REQUEST_TEST_DB,
}, async () => {
  const database = new URL(process.env.SFL_CLUB_REQUEST_TEST_DB);
  assert.equal(database.hostname, "127.0.0.1");
  assert.equal(database.pathname, "/sfl_club_requests_test");
  process.env.DATABASE_URL = database.href;
  process.env.INTERNAL_API_KEY = randomUUID();
  const express = require("express");
  const { runMigrations } = require("../dist/db/migrate.js");
  const { getPool, closePool } = require("../dist/lib/db.js");
  const { teamRoutes } = require("../dist/routes/teamRoutes.js");
  const { errorHandler } = require("../dist/middleware/errorHandler.js");
  const { reviewClubRequest } = require("../dist/repositories/clubRequestRepository.js");

  await runMigrations();
  const pool = getPool();
  const school = randomUUID();
  const owner = randomUUID();
  const otherCaptain = randomUUID();
  const reviewer = randomUUID();
  await pool.query("INSERT INTO institutions (id, name, status, is_active) VALUES ($1, $2, 'ACTIVE', TRUE)", [school, "School " + school]);
  const app = express();
  app.use(express.json());
  app.use(teamRoutes);
  app.use(errorHandler);
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");

  async function request(method, path, body, { actor = owner, role = "TEAM_CAPTAIN", institution = school } = {}) {
    const res = await fetch(`http://127.0.0.1:${server.address().port}${path}`, {
      method,
      headers: {
        "content-type": "application/json",
        "x-gateway-internal-key": process.env.INTERNAL_API_KEY,
        "x-user-id": actor,
        "x-user-roles": role,
        "x-user-institution-id": institution,
        "x-user-name": Buffer.from("Captain test").toString("base64url"),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(5000),
    });
    return { status: res.status, body: await res.json() };
  }
  const initial = {
    name: "Club " + randomUUID(), contactEmail: "captain@example.test", contactPhone: "0912345678",
    initialMembers: [{ fullName: "Nguyễn, Mai", studentId: "123456", position: "MID" }],
  };
  try {
    const created = await request("POST", "/club-requests", initial);
    assert.equal(created.status, 201);
    const club = created.body.request;
    const ownPath = "/club-requests/my/" + club.id;
    const revised = { ...initial, name: initial.name + " edited", institutionId: randomUUID() };
    assert.equal((await request("PATCH", ownPath, revised, { actor: otherCaptain })).status, 404);
    assert.equal((await request("POST", ownPath + "/withdraw", undefined, { actor: otherCaptain })).status, 404);
    assert.equal((await request("PATCH", ownPath, revised, { role: "PLAYER" })).status, 403);
    assert.equal((await request("PATCH", ownPath, revised, { institution: randomUUID() })).status, 403);
    assert.equal((await request("PATCH", ownPath, { ...revised, contactPhone: "invalid" })).status, 400);
    const edited = await request("PATCH", ownPath, revised);
    assert.equal(edited.status, 200);
    assert.equal(edited.body.request.name, revised.name);
    assert.equal(edited.body.request.institutionId, school);
    assert.equal(edited.body.request.status, "PENDING");
    assert.deepEqual(edited.body.request.initialMembers, initial.initialMembers);

    const withdrawn = await request("POST", ownPath + "/withdraw");
    assert.equal(withdrawn.status, 200);
    assert.equal(withdrawn.body.request.status, "WITHDRAWN");
    assert.ok(withdrawn.body.request.withdrawnAt);
    assert.equal(withdrawn.body.request.reviewedAt, null);
    assert.equal((await request("PATCH", ownPath, revised)).body.error.code, "CLUB_REQUEST_NOT_PENDING");
    assert.equal((await request("POST", ownPath + "/withdraw")).status, 409);
    assert.equal((await request("GET", "/club-requests/my")).body.requests[0].status, "WITHDRAWN");
    assert.equal((await request("GET", "/club-requests?status=WITHDRAWN", undefined, { role: "BTC" })).body.requests[0].id, club.id);
    assert.equal((await request("GET", "/club-requests?status=PENDING", undefined, { role: "BTC" })).body.requests.length, 0);

    const resubmitted = await request("POST", "/club-requests", revised);
    assert.equal(resubmitted.status, 201, "a withdrawn request does not reserve the name");
    const id = resubmitted.body.request.id;
    const [withdrawResult, reviewResult] = await Promise.allSettled([
      request("POST", `/club-requests/my/${id}/withdraw`),
      reviewClubRequest({ requestId: id, reviewerId: reviewer, reviewerInstitutionId: school,
        isAdmin: false, decision: "APPROVED", decisionNote: null }),
    ]);
    assert.equal(withdrawResult.status, "fulfilled");
    const teams = await pool.query("SELECT id FROM teams WHERE institution_id = $1", [school]);
    if (withdrawResult.value.status === 200) {
      assert.equal(reviewResult.status, "rejected");
      assert.equal(reviewResult.reason.code, "CLUB_REQUEST_ALREADY_REVIEWED");
      assert.equal(teams.rowCount, 0);
    } else {
      assert.equal(withdrawResult.value.status, 409);
      assert.equal(reviewResult.status, "fulfilled");
      assert.equal(reviewResult.value.status, "APPROVED");
      assert.equal(teams.rows[0].id, reviewResult.value.approvedTeamId);
    }
  } finally {
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
    await closePool();
  }
});
