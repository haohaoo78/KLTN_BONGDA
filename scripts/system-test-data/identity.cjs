"use strict";

function account(ctx, key) {
  const found = ctx.manifest.accounts.find(a => a.key === key);
  if (!found) throw Error(`Unknown official account ${key}`);
  return found;
}
function school(ctx, key) {
  const found = ctx.state.institutions[key];
  if (!found) throw Error(`Institution has not been initialized: ${key}`);
  return found;
}
function requireSeedBoundary(ctx) {
  if (!ctx.seedMailBoundaryVerified) throw Error("Official identities require the verified SMTP-suppressed seed boundary");
}

// This explicitly verified fixture is not evidence of Gmail ownership or SMTP delivery.
// Business role approvals, institution activation and memberships still use their real APIs.
async function verifiedFixture(ctx, a, { roles = a.roles, institutionId = null } = {}) {
  const seedKey = `${ctx.manifest.namespace}:${a.key}`;
  const existing = (await ctx.sql("sfl_user", `SELECT u.id,u.email,u.full_name,u.is_active,u.email_verified,u.account_status,
    registry.seed_key,ARRAY(SELECT role FROM user_roles WHERE user_id=u.id ORDER BY role) AS roles
    FROM users u LEFT JOIN demo_account_registry registry ON registry.user_id=u.id
    WHERE u.id=$1 OR LOWER(u.email)=LOWER($2)`, [a.id, a.email])).rows;
  if (existing.length) {
    const u = existing[0];
    if (existing.length !== 1 || u.id !== a.id || u.email !== a.email || u.full_name !== a.fullName || u.seed_key !== seedKey || !u.is_active || !u.email_verified || u.account_status !== "ACTIVE") throw Error(`Official account fixture conflicts with existing data: ${a.key}`);
    if (roles.some(role => !u.roles.includes(role))) throw Error(`Official fixture has incomplete bootstrap roles: ${a.key}`);
  } else {
    await ctx.sql("sfl_user", `WITH created AS (
      INSERT INTO users(id,email,password_hash,full_name,student_id,is_active,email_verified,institution_id,account_status)
      VALUES($1,$2,$3,$4,$5,TRUE,TRUE,$6,'ACTIVE') RETURNING id
    ), role_rows AS (
      INSERT INTO user_roles(user_id,role) SELECT created.id,unnest($7::text[]) FROM created RETURNING user_id
    ), profile AS (
      INSERT INTO account_profiles(user_id,profile_data) SELECT id,$8::jsonb FROM created RETURNING user_id
    ), registry AS (
      INSERT INTO demo_account_registry(user_id,seed_key,email) SELECT id,$9,$2 FROM created RETURNING user_id
    ) INSERT INTO account_profile_history(user_id,changes)
      SELECT id,$10::jsonb FROM created`, [a.id, a.email, ctx.passwordHash, a.fullName, a.studentId, institutionId, roles,
      JSON.stringify({ ...a.profileData, institutionId }), seedKey,
      JSON.stringify({ action: "OFFICIAL_SEED_VERIFIED_FIXTURE", fixtureNamespace: ctx.manifest.namespace, roles, institutionId,
        emailVerificationSource: "EXPLICIT_DEVELOPMENT_FIXTURE", smtpDeliveryPerformed: false })]);
  }
  ctx.state.accounts[a.key] = { ...a, institutionId };
  await ctx.save();
}

async function assertBtc(ctx, s) {
  const btc = account(ctx, s.btcKeys[0]);
  const { user } = await ctx.api(btc.key, "GET", "/users/me");
  if (!user || user.userId !== btc.id || !user.roles.includes("BTC") || user.institutionId !== s.id || !user.isActive || !user.emailVerified || user.accountStatus !== "ACTIVE") throw Error(`BTC organizational access is invalid for ${s.key}`);
  const { users } = await ctx.api("admin", "GET", `/users?role=BTC&status=active&institutionId=${encodeURIComponent(s.id)}&limit=100`);
  if (users.length !== 1 || users[0].userId !== btc.id) throw Error(`Institution must have exactly its designated BTC: ${s.key}`);
  return btc;
}

async function approveSchoolRole(ctx, a) {
  const s = school(ctx, a.institutionKey);
  if (!ctx.state.onboarding.schools[a.institutionKey]?.verified) throw Error(`BTC must be verified before creating ${a.key}`);
  // Public signup always starts as VIEWER. Verification alone is the authorized fixture;
  // the school assignment and PLAYER/TEAM_CAPTAIN grant are created by actual approval.
  await verifiedFixture(ctx, a, { roles: ["VIEWER"] });
  const targetRole = a.roles.includes("PLAYER") ? "PLAYER" : "TEAM_CAPTAIN";
  let { user } = await ctx.api(a.key, "GET", "/users/me");
  if (!user.roles.includes(targetRole)) {
    const { applications } = await ctx.api(a.key, "GET", "/users/me/role-applications");
    let application = applications.find(item => item.requestedRole === targetRole && item.status === "PENDING");
    if (!application) ({ application } = await ctx.api(a.key, "POST", "/users/me/role-applications", {
      requestedRole: targetRole, institutionId: s.id,
      applicationData: { ...a.profileData, ...(a.studentId ? { studentId: a.studentId } : {}) },
      message: "Hồ sơ sinh viên và minh chứng giả lập được nộp theo quy trình xét quyền của bộ kiểm thử chính thức.",
    }));
    if (application.institutionId !== s.id) throw Error(`Role application points to a different institution: ${a.key}`);
    await ctx.api(s.btcKeys[0], "PATCH", `/users/role-applications/${application.id}`, { decision: "APPROVED", decisionNote: "BTC trường đã đối chiếu đầy đủ hồ sơ giả lập của bộ kiểm thử chính thức." });
    ctx.state.onboarding.roleApplications[a.key] = application.id;
    ctx.resetSession?.(a.key);
    ({ user } = await ctx.api(a.key, "GET", "/users/me"));
  }
  if (!user.roles.includes(targetRole) || user.institutionId !== s.id || !user.isActive || !user.emailVerified) throw Error(`School account approval was not applied: ${a.key}`);
  ctx.state.accounts[a.key] = { ...a, institutionId: s.id };
  await ctx.save();
}

async function seedIdentities(ctx) {
  requireSeedBoundary(ctx);
  ctx.state.accounts ||= {}; ctx.state.institutions ||= {};
  ctx.state.onboarding ||= { schools: {}, roleApplications: {}, order: [] };
  ctx.state.onboarding.schools ||= {}; ctx.state.onboarding.roleApplications ||= {}; ctx.state.onboarding.order ||= [];
  await verifiedFixture(ctx, account(ctx, "admin"));
  const adminProfile = (await ctx.api("admin", "GET", "/users/me")).user;
  if (!adminProfile?.roles.includes("ADMIN") || !adminProfile.isActive || !adminProfile.emailVerified) throw Error("Admin bootstrap login failed");
  if (!ctx.state.onboarding.order.includes("ADMIN_BOOTSTRAPPED")) ctx.state.onboarding.order.push("ADMIN_BOOTSTRAPPED");

  const { institutions: existing } = await ctx.api("admin", "GET", "/institutions/manage");
  for (const def of ctx.manifest.foundationInstitutions) {
    let institution = existing.find(item => item.code === def.code);
    if (!institution) ({ institution } = await ctx.api("admin", "POST", "/institutions", {
      name: def.name, code: def.code, shortName: def.shortName, institutionType: def.institutionType,
      address: def.address, city: def.city, officialWebsite: def.officialWebsite, dataSourceUrl: def.dataSourceUrl,
    }));
    if (institution.institutionType !== def.institutionType || institution.code !== def.code) throw Error(`Foundation institution conflicts with the catalog: ${def.code}`);
    if (!def.usedInDataset && institution.status !== "DRAFT") ({ institution } = await ctx.api("admin", "PATCH", `/institutions/${institution.id}/status`, { status: "DRAFT" }));
    ctx.state.institutions[def.key] = { ...def, ...institution, key: def.key, btcKeys: def.btcKeys, usedInDataset: def.usedInDataset };
    await ctx.save();
  }
  if (!ctx.state.onboarding.order.includes("FOUNDATION_CATALOG_CREATED")) ctx.state.onboarding.order.push("FOUNDATION_CATALOG_CREATED");

  for (const def of ctx.manifest.institutions) {
    const s = school(ctx, def.key), btc = account(ctx, def.btcKeys[0]);
    await verifiedFixture(ctx, btc, { institutionId: s.id });
    await assertBtc(ctx, s);
    const { institution } = await ctx.api("admin", "PATCH", `/institutions/${s.id}/status`, { status: "ACTIVE" });
    ctx.state.institutions[s.key] = { ...s, ...institution };
    const publicSchools = (await ctx.api(null, "GET", "/institutions")).institutions;
    if (!publicSchools.some(item => item.id === s.id && item.status === "ACTIVE" && item.isActive)) throw Error(`School assignment verification failed through the public catalog: ${s.key}`);
    await assertBtc(ctx, ctx.state.institutions[s.key]);
    ctx.state.onboarding.schools[s.key] = { verified: true, institutionId: s.id, btcUserId: btc.id, verifiedBy: ["GET /users/me", "GET /users?role=BTC", "PATCH /institutions/:id/status", "GET /institutions"] };
    await ctx.save();
  }
  if (!ctx.state.onboarding.order.includes("ALL_FIVE_SCHOOL_BTCS_VERIFIED")) ctx.state.onboarding.order.push("ALL_FIVE_SCHOOL_BTCS_VERIFIED");
  for (const a of ctx.manifest.accounts.filter(item => item.roles.includes("TEAM_CAPTAIN") || item.roles.includes("PLAYER"))) await approveSchoolRole(ctx, a);
  for (const a of ctx.manifest.accounts.filter(item => item.roles.includes("REFEREE") || item.roles.length === 1)) await verifiedFixture(ctx, a);
  if (!ctx.state.onboarding.order.includes("SCHOOL_ACCOUNTS_APPROVED")) ctx.state.onboarding.order.push("SCHOOL_ACCOUNTS_APPROVED");
  const count = Number((await ctx.sql("sfl_user", "SELECT count(*)::int AS count FROM users")).rows[0].count);
  if (count !== 524) throw Error(`Expected exactly 524 official accounts, observed ${count}`);
  ctx.log("524 tài khoản hoạt động, xác minh bằng fixture; 5 BTC đã được kiểm tra trước 24 đội trưởng và 480 cầu thủ.");
  await ctx.save();
}

async function ensureJoined(ctx, t, a) {
  ctx.state.memberships ||= {};
  if (ctx.state.memberships[a.key]) return ctx.state.memberships[a.key];
  const active = (await ctx.sql("sfl_team", "SELECT id FROM players WHERE user_id=$1 AND team_id=$2 AND left_at IS NULL", [a.id, t.id])).rows[0];
  let requestId;
  let playerId = active?.id;
  if (!playerId) {
    const mine = (await ctx.api(a.key, "GET", "/player-requests/my")).requests;
    let request = mine.find(item => item.teamId === t.id && item.status === "PENDING");
    if (!request) ({ request } = await ctx.api(a.key, "POST", "/player-requests", { teamId: t.id, fullName: a.fullName,
      birthDate: a.profileData.birthDate, studentId: a.studentId, profileData: a.profileData,
      message: "Đăng ký sinh hoạt và tập luyện cùng câu lạc bộ bóng đá sinh viên." }));
    requestId = request.id;
    await ctx.api(t.captainKey, "PUT", `/player-requests/${request.id}`, { status: "APPROVED", decisionReason: "Đã đối chiếu hồ sơ sinh viên và xác nhận tham gia câu lạc bộ." });
    playerId = (await ctx.sql("sfl_team", "SELECT id FROM players WHERE user_id=$1 AND team_id=$2 AND left_at IS NULL", [a.id, t.id])).rows[0]?.id;
    if (!playerId) throw Error(`Approved membership did not create a player: ${a.key}`);
  }
  const { player } = await ctx.api(t.captainKey, "PUT", `/players/${playerId}`, { fullName: a.fullName, birthDate: a.profileData.birthDate,
    studentId: a.studentId, contactEmail: a.email, evidenceUrl: a.profileData.evidenceUrl,
    jerseyNumber: a.jerseyNumber, position: a.position, isCaptain: false });
  const member = { ...player, id: player.id, userId: a.id, accountKey: a.key, jerseyNumber: a.jerseyNumber, position: a.position,
    isGoalkeeper: a.position === "GK", membershipRequestId: requestId || null };
  ctx.state.memberships[a.key] = member;
  await ctx.save(); return member;
}

async function seedOrganizations(ctx) {
  requireSeedBoundary(ctx);
  ctx.state.teams ||= {};
  for (const def of ctx.manifest.teams) {
    const s = school(ctx, def.institutionKey);
    if (!ctx.state.onboarding.schools[s.key]?.verified) throw Error(`Club creation requires a valid verified school BTC: ${s.key}`);
    let t = ctx.state.teams[def.key];
    if (!t) {
      const captain = account(ctx, def.captainKey);
      const mine = (await ctx.api(captain.key, "GET", "/club-requests/my")).requests;
      let request = mine.find(item => item.name === def.name && ["PENDING", "APPROVED"].includes(item.status));
      if (!request) ({ request } = await ctx.api(captain.key, "POST", "/club-requests", { name: def.name, shortName: def.shortName,
        unitName: def.unitName, description: `Câu lạc bộ bóng đá sinh viên ${def.unitName} trực thuộc ${s.shortName}; dữ liệu giả lập phục vụ kiểm thử.`,
        contactEmail: captain.email, contactPhone: captain.profileData.phone, initialMembers: [] }));
      if (request.status !== "APPROVED") ({ request } = await ctx.api(s.btcKeys[0], "PATCH", `/club-requests/${request.id}`, {
        decision: "APPROVED", decisionNote: "BTC trường đã kiểm tra hồ sơ và chấp thuận thành lập câu lạc bộ." }));
      if (!request.approvedTeamId) throw Error(`Club approval did not create a team: ${def.key}`);
      t = ctx.state.teams[def.key] = { ...def, id: request.approvedTeamId, clubRequestId: request.id, institutionId: s.id, players: [], alumni: [] };
      await ctx.api(captain.key, "PUT", `/teams/${t.id}`, { maxPlayers: def.maxPlayers, kitColor: def.kitColor, representativeName: captain.fullName });
      await ctx.save();
    }
    for (const key of def.memberKeys) {
      const member = await ensureJoined(ctx, t, account(ctx, key));
      if (!t.players.some(item => item.id === member.id)) t.players.push(member);
    }
    if (t.players.length !== 20 || t.players.some(p => p.userId === account(ctx, t.captainKey).id)) throw Error(`Club must contain 20 players and its separate captain: ${t.key}`);
    ctx.log(`${def.key}: 20 thành viên đã được duyệt, đội trưởng có tài khoản riêng.`);
    await ctx.save();
  }
}
module.exports = { seedIdentities, seedOrganizations };
