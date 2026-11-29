"use strict";

// No work runs on import. These checks observe the completed seed; the only
// writes made by runtime verification are ordinary login/session bookkeeping.
function check(value, message) {
  if (!value) throw new Error(`[official900/verify] ${message}`);
}
function equal(actual, expected, label) {
  check(actual === expected, `${label}: expected ${expected}, observed ${actual}`);
}
function setEqual(actual, expected, label) {
  equal(JSON.stringify([...actual].sort()), JSON.stringify([...expected].sort()), label);
}
function index(rows, key = "id") {
  return new Map(rows.map((row) => [row[key], row]));
}
function playerIds(snapshot) {
  check(Array.isArray(snapshot), "Registration roster snapshot is not an array");
  return snapshot.map((row) => row.playerId ?? row.player_id);
}
async function rows(ctx, database, query, params = []) {
  return (await ctx.sql(database, query, params)).rows;
}
async function zero(ctx, database, query, label, params = []) {
  const value = Number((await rows(ctx, database, query, params))[0].count);
  equal(value, 0, label);
}
function field(row, camel, snake) { return row[camel] ?? row[snake]; }
function unique(values, label) { equal(new Set(values).size, values.length, label); }

async function verifyInitialData(ctx) {
  const users = await rows(ctx, "sfl_user", `SELECT u.id,u.email,u.full_name,u.student_id,u.institution_id,
    u.is_active,u.email_verified,u.account_status,p.profile_data,
    ARRAY(SELECT role FROM user_roles WHERE user_id=u.id ORDER BY role) AS roles
    FROM users u LEFT JOIN account_profiles p ON p.user_id=u.id ORDER BY u.id`);
  equal(users.length, 960, "All account identities");
  const usersById = index(users);
  setEqual(users.map((row) => row.id), ctx.manifest.accounts.map((row) => row.id), "Exact account manifest");
  const counts = {};
  for (const role of ["ADMIN", "BTC", "TEAM_CAPTAIN", "PLAYER", "REFEREE", "VIEWER"])
    counts[role] = users.filter((user) => user.roles.includes(role)).length;
  equal(counts.PLAYER, 900, "Distinct PLAYER identities");
  equal(counts.TEAM_CAPTAIN, 42, "Distinct Captain identities");
  equal(counts.BTC, 16, "BTC identities");
  equal(counts.REFEREE, 12, "Referee identities");
  equal(counts.ADMIN, 2, "Admin identities");
  equal(users.filter((user) => user.roles.includes("TEAM_CAPTAIN") && user.roles.includes("PLAYER")).length, 24, "Captain + Player identities");
  equal(users.filter((user) => user.roles.length === 1 && user.roles[0] === "VIEWER").length, 12, "Viewer-only identities");
  for (const account of ctx.manifest.accounts) {
    const user = usersById.get(account.id);
    equal(user.email, account.email.toLowerCase(), `Email identity ${account.key}`);
    equal(user.student_id, account.studentId, `Student identity ${account.key}`);
    equal(user.is_active, account.isActive, `Active flag ${account.key}`);
    equal(user.email_verified, account.emailVerified, `Verification flag ${account.key}`);
    equal(user.account_status, account.accountStatus, `Account status ${account.key}`);
    setEqual(user.roles, account.roles, `Role set ${account.key}`);
    check(user.profile_data && user.profile_data.birthDate && user.profile_data.faculty,
      `Missing account profile ${account.key}`);
  }
  // Bcrypt salts legitimately differ after a resumed partial seed. Actual
  // password correctness is proved separately by every account's real login.
  await zero(ctx, "sfl_user", `SELECT count(*)::int AS count FROM users
    WHERE password_hash !~ '^\\$2[aby]\\$10\\$'`,
  "Every seeded password uses bcrypt cost 10");

  const schools = await rows(ctx, "sfl_team", "SELECT id,name,code,status,is_active FROM institutions ORDER BY id");
  equal(schools.length, 8, "School count");
  setEqual(schools.map((row) => row.id), ctx.manifest.institutions.map((row) => row.id), "Exact school manifest");
  for (const school of schools) {
    check(school.status === "ACTIVE" && school.is_active, "A seeded school is not active");
    equal(users.filter((user) => user.institution_id === school.id && user.roles.includes("BTC") && user.is_active && user.email_verified).length,
      2, "Active verified BTC per school");
  }
  const teams = await rows(ctx, "sfl_team", "SELECT id,name,institution_id,captain_id,is_active FROM teams ORDER BY id");
  equal(teams.length, 45, "Team count");
  const teamsById = index(teams);
  setEqual(teams.map((row) => row.id), Object.values(ctx.state.teams).map((row) => row.id), "Exact team manifest");
  for (const team of teams) {
    const captain = usersById.get(team.captain_id);
    check(captain && captain.roles.includes("TEAM_CAPTAIN") && captain.institution_id === team.institution_id,
      "Team captain role or verified school link is inconsistent");
    check(team.is_active, "An expected active team is inactive");
  }
  const players = await rows(ctx, "sfl_team", `SELECT id,user_id,team_id,full_name,student_id,left_at,
    jersey_number,position FROM players ORDER BY id`);
  equal(players.length, 900, "Organization player records");
  unique(players.map((row) => row.user_id), "One player record per distinct seeded account");
  const playersById = index(players);
  equal(players.filter((row) => !row.left_at).length, 810, "Active memberships");
  equal(players.filter((row) => row.left_at).length, 90, "Historical memberships");
  for (const player of players) {
    const user = usersById.get(player.user_id), team = teamsById.get(player.team_id);
    check(user && user.roles.includes("PLAYER") && team, "Player has an orphan account or team link");
    equal(user.institution_id, team.institution_id, "Player/team school scope");
    check(player.full_name && player.student_id && player.student_id === user.student_id,
      "Player profile/student identity is incomplete");
  }
  for (const team of teams) {
    equal(players.filter((row) => row.team_id === team.id && !row.left_at).length, 18, "Active members per team");
    equal(players.filter((row) => row.team_id === team.id && row.left_at).length, 2, "Historical members per team");
  }
  await zero(ctx, "sfl_team", `SELECT count(*)::int AS count FROM players p
    WHERE p.left_at IS NOT NULL AND NOT EXISTS(SELECT 1 FROM player_leave_requests r
      WHERE r.player_id=p.id AND r.status='APPROVED' AND r.reviewed_at IS NOT NULL)`,
  "Historical memberships have actual approved leave records");
  await zero(ctx, "sfl_team", `SELECT count(*)::int AS count FROM teams t
    WHERE NOT EXISTS(SELECT 1 FROM club_requests r WHERE r.approved_team_id=t.id AND r.status='APPROVED')`,
  "Every team has its approved club request");

  const tournaments = await rows(ctx, "sfl_tournament", "SELECT id,name,created_by,status,start_date,end_date FROM tournaments ORDER BY id");
  equal(tournaments.length, 8, "Tournament count");
  const tournamentsById = index(tournaments);
  setEqual(tournaments.map((row) => row.id), Object.values(ctx.state.tournaments).map((row) => row.id), "Exact tournament manifest");
  for (const definition of ctx.manifest.tournaments) {
    const tournament = tournamentsById.get(ctx.state.tournaments[definition.key].id);
    equal(tournament.created_by, ctx.state.accounts[definition.btcKey].id, "Tournament owner");
    const expectedStage = definition.group === "C"
      ? (ctx.state.matchSamples?.[definition.key]?.operationsStarted ? "IN_PROGRESS" : "PREPARING")
      : "OPEN_REGISTRATION";
    equal(tournament.status, expectedStage, `Tournament stage ${definition.key}`);
  }
  const registrations = await rows(ctx, "sfl_team", `SELECT id,team_id,tournament_id,institution_id,status,
    version,submitted_at,submission_sequence,submitted_roster,locked_at FROM team_registrations`);
  equal(registrations.length, 43, "All registrations including three scenarios");
  const mainTourIds = ctx.manifest.tournaments.filter((row) => row.group !== "A").map((row) => ctx.state.tournaments[row.key].id);
  const main = registrations.filter((row) => mainTourIds.includes(row.tournament_id));
  equal(main.length, 40, "Main registrations");
  equal(main.filter((row) => row.status === "PENDING").length, 26, "Main pending registrations");
  equal(main.filter((row) => row.status === "APPROVED").length, 14, "Main approved registrations");
  for (const status of ["NEEDS_SUPPLEMENT", "REJECTED", "WITHDRAWN"])
    equal(registrations.filter((row) => row.status === status).length, 1, `Registration scenario ${status}`);
  const reservations = await rows(ctx, "sfl_tournament", `SELECT registration_id,tournament_id,team_id,status,
    persisted_in_organization,roster_player_ids FROM tournament_registration_reservations`);
  equal(reservations.length, 43, "All registration reservations");
  for (const reservation of reservations)
    check(registrations.some((row) => row.id === reservation.registration_id && row.team_id === reservation.team_id && row.tournament_id === reservation.tournament_id),
      "Tournament reservation has an orphan Organization registration");
  const reservationById = index(reservations, "registration_id");
  const rosters = await rows(ctx, "sfl_team", "SELECT team_id,tournament_id,player_id,lineup_role,is_goalkeeper,jersey_number_snapshot FROM rosters");
  const invitations = await rows(ctx, "sfl_team", `SELECT id,team_id,tournament_id,player_id,player_user_id,status,
    responded_at,lineup_role,is_goalkeeper,proposed_jersey_number FROM tournament_player_invitations`);
  const invitationsById = index(invitations);
  const claims = await rows(ctx, "sfl_tournament", "SELECT invitation_id,tournament_id,team_id,player_id,state FROM tournament_player_participation_claims");
  const claimByInvitation = index(claims, "invitation_id");
  const history = await rows(ctx, "sfl_team", "SELECT registration_id,action,version,roster_snapshot FROM team_registration_versions");
  for (const invitation of invitations) {
    const player = playersById.get(invitation.player_id);
    check(player && player.user_id === invitation.player_user_id && player.team_id === invitation.team_id && tournamentsById.has(invitation.tournament_id),
      "Tournament invitation has an orphan or mismatched player/team/account link");
  }
  for (const roster of rosters)
    check(playersById.get(roster.player_id)?.team_id === roster.team_id && tournamentsById.has(roster.tournament_id),
      "Roster has an orphan player/team/tournament link");
  equal(rosters.filter((row) => mainTourIds.includes(row.tournament_id)).length, 720, "Main roster rows");
  equal(invitations.filter((row) => mainTourIds.includes(row.tournament_id) && row.status === "ACCEPTED").length,
    720, "Main accepted invitations");
  equal(claims.filter((row) => mainTourIds.includes(row.tournament_id) && row.state === "ACTIVE").length,
    720, "Main active date claims");
  for (const registration of registrations) {
    check(teamsById.has(registration.team_id) && tournamentsById.has(registration.tournament_id), "Registration has an orphan team/tournament");
    check(registration.submitted_at && Number(registration.submission_sequence) > 0, "Registration is missing submission/FIFO metadata");
    check(history.some((row) => row.registration_id === registration.id && row.action === "SUBMITTED" && playerIds(row.roster_snapshot).length === 18),
      "Registration has no full submitted history snapshot");
  }
  for (const registration of main) {
    const reservation = reservationById.get(registration.id);
    check(reservation && reservation.persisted_in_organization && reservation.status === registration.status,
      "Main Organization registration and Tournament reservation are not synchronized");
    equal(reservation.team_id, registration.team_id, "Reservation team link");
    equal(reservation.tournament_id, registration.tournament_id, "Reservation tournament link");
    const roster = rosters.filter((row) => row.team_id === registration.team_id && row.tournament_id === registration.tournament_id);
    equal(roster.length, 18, "Players per main roster");
    setEqual(playerIds(registration.submitted_roster), roster.map((row) => row.player_id), "Submitted roster snapshot fidelity");
    setEqual(reservation.roster_player_ids, roster.map((row) => row.player_id), "Reservation player snapshot fidelity");
    unique(roster.map((row) => row.jersey_number_snapshot), "Unique tournament shirt numbers");
    const definition = ctx.manifest.tournaments.find((row) => ctx.state.tournaments[row.key].id === registration.tournament_id);
    equal(roster.filter((row) => row.lineup_role === "STARTER").length, definition.footballFormat, "Registration starter count");
    equal(roster.filter((row) => row.is_goalkeeper && row.lineup_role === "STARTER").length, 1, "Registration starting goalkeeper");
    for (const entry of roster) {
      const player = playersById.get(entry.player_id);
      check(player && !player.left_at && player.team_id === entry.team_id, "Roster includes an inactive or foreign-team player");
      const invitation = invitations.find((row) => row.team_id === entry.team_id && row.tournament_id === entry.tournament_id && row.player_id === entry.player_id && row.status === "ACCEPTED");
      check(invitation && invitation.responded_at && invitation.player_user_id === player.user_id, "Roster lacks its player's accepted invitation");
      const claim = claimByInvitation.get(invitation.id);
      check(claim && claim.state === "ACTIVE" && claim.player_id === entry.player_id, "Accepted main player lacks an active date claim");
    }
  }
  for (const claim of claims) {
    check(invitationsById.has(claim.invitation_id) && playersById.has(claim.player_id) &&
      teamsById.has(claim.team_id) && tournamentsById.has(claim.tournament_id), "Participation claim has an orphan cross-database link");
    const invitation = invitationsById.get(claim.invitation_id);
    check(invitation.player_id === claim.player_id && invitation.team_id === claim.team_id && invitation.tournament_id === claim.tournament_id,
      "Date claim references a different invitation participant");
    if (claim.state === "ACTIVE") equal(invitationsById.get(claim.invitation_id).status, "ACCEPTED", "Active claim invitation status");
  }
  const approved = await rows(ctx, "sfl_tournament", "SELECT registration_id,tournament_id,player_id FROM tournament_player_participation_reservations");
  equal(approved.length, 252, "Approved player participation rows");
  check(approved.every((row) => main.some((registration) => registration.id === row.registration_id && registration.status === "APPROVED") && playersById.has(row.player_id)),
    "Approved participation has no approved registration/player");
  const locks = await rows(ctx, "sfl_tournament", "SELECT tournament_id,version,roster_data FROM tournament_roster_lock_snapshots");
  equal(new Set(locks.map((row) => row.tournament_id)).size, 3, "Three locked competition fields");
  check(locks.every((row) => Array.isArray(row.roster_data) && row.roster_data.length > 0), "Roster lock snapshot is empty");
  // The versioned official draw workspace does not write the legacy `groups`
  // table. A knockout draw has one stored branch in tournament_draw_groups;
  // it is included here as a draw allocation unit, not a round-robin group.
  const officialDrawGroups = await rows(ctx, "sfl_tournament", `SELECT g.id,g.draw_version_id,v.tournament_id
    FROM tournament_draw_groups g JOIN tournament_draw_versions v ON v.id=g.draw_version_id
    WHERE v.status='PUBLISHED' ORDER BY v.tournament_id,g.name,g.id`);
  const groupCount = officialDrawGroups.length;
  for (const definition of ctx.manifest.tournaments.filter((row) => row.group === "C")) {
    const tournamentId = ctx.state.tournaments[definition.key].id;
    equal(officialDrawGroups.filter((row) => row.tournament_id === tournamentId).length,
      definition.format === "GROUP_AND_KNOCKOUT" ? 2 : 1, `Published draw allocation units ${definition.key}`);
  }

  const matches = await rows(ctx, "sfl_match", "SELECT id,tournament_id,home_team_id,away_team_id,draw_version_id,status FROM matches");
  equal(matches.length, 18, "Official fixtures");
  const matchesById = index(matches);
  for (const match of matches) {
    check(tournamentsById.has(match.tournament_id) && match.draw_version_id, "Fixture has no official tournament/draw");
    for (const teamId of [match.home_team_id, match.away_team_id].filter(Boolean))
      check(main.some((row) => row.tournament_id === match.tournament_id && row.team_id === teamId && row.status === "APPROVED"), "Fixture contains a non-approved participant");
    check(!match.home_team_id || !match.away_team_id || match.home_team_id !== match.away_team_id, "A fixture pairs a team with itself");
    check(["UNSCHEDULED", "SCHEDULED", "LINEUP_CONFIRMED"].includes(match.status), "Seed unexpectedly advanced a match into live/result processing");
  }
  const schedules = await rows(ctx, "sfl_scheduling", "SELECT id,match_id,tournament_id,status FROM schedules");
  equal(schedules.length, 18, "Published schedules");
  check(schedules.every((row) => row.status === "PUBLISHED" && matchesById.get(row.match_id)?.tournament_id === row.tournament_id), "Schedule is unpublished or has an orphan fixture link");
  unique(schedules.map((row) => row.match_id), "One official schedule per fixture");
  const scheduleById = index(schedules);
  const publications = await rows(ctx, "sfl_scheduling", "SELECT schedule_id,revision,positions,slots FROM schedule_referee_publications WHERE voided_at IS NULL");
  equal(publications.length, 17, "Active referee publications");
  const assignments = await rows(ctx, "sfl_scheduling", "SELECT schedule_id,referee_id,position,is_final_authority FROM schedule_referee_assignments WHERE is_active");
  equal(assignments.length, 31, "Active referee assignment slots across the three crew configurations");
  for (const publication of publications) {
    check(scheduleById.has(publication.schedule_id) && publication.slots.length > 0, "Referee publication lacks its schedule or crew");
    const crew = assignments.filter((row) => row.schedule_id === publication.schedule_id);
    equal(crew.length, publication.slots.length, "Published/active referee slot consistency");
    equal(crew.filter((row) => row.is_final_authority).length, 1, "One final authority per published crew");
    for (const assignment of crew) {
      check(usersById.get(assignment.referee_id)?.roles.includes("REFEREE"), "Crew member has no REFEREE role");
      check(publication.slots.some((slot) => field(slot, "refereeId", "referee_id") === assignment.referee_id && slot.position === assignment.position), "Published slot differs from active assignment");
    }
  }
  const manual = schedules.find((row) => row.match_id === ctx.state.manualRefereeMatchId);
  check(manual && !publications.some((row) => row.schedule_id === manual.id) && !assignments.some((row) => row.schedule_id === manual.id),
    "The reserved manual real-email match already has a referee assignment/publication");
  const samples = Object.values(ctx.state.matchSamples || {});
  equal(samples.length, 3, "Prepared match samples");
  for (const sample of samples) equal(matchesById.get(sample.matchId)?.status, "LINEUP_CONFIRMED", "Prepared sample status");
  const submittedSquads = await rows(ctx, "sfl_match", "SELECT match_id,team_id,status,reviewed_at FROM match_squads WHERE status='SUBMITTED'");
  equal(submittedSquads.length, 6, "Submitted sample squads");
  check(submittedSquads.every((row) => row.reviewed_at && samples.some((sample) => sample.matchId === row.match_id)), "Sample squad was not reviewed for the intended match");
  for (const table of ["match_events", "match_results", "match_reports"])
    await zero(ctx, "sfl_match", `SELECT count(*)::int AS count FROM ${table}`, `Seed has no fabricated ${table}`);
  await zero(ctx, "sfl_match", `SELECT count(*)::int AS count FROM match_clock_states
    WHERE phase<>'NOT_STARTED' OR elapsed_seconds<>0 OR is_running`, "No sample clock has started");
  await zero(ctx, "sfl_team", `SELECT count(*)::int AS count FROM team_registration_decision_outbox WHERE state IN ('PENDING','PROCESSING')`, "Registration decision synchronization is complete");
  const summary = { verifiedAt: new Date().toISOString(), scope: "database invariants, completed initial seed",
    accounts: users.length, roleCounts: counts, players: players.length, activeMemberships: 810,
    historicalMemberships: 90, schools: schools.length, teams: teams.length, tournaments: tournaments.length,
    mainRegistrations: main.length, scenarioRegistrations: registrations.length - main.length,
    mainRosterRows: 720, mainActiveClaims: 720, approvedParticipationRows: approved.length,
    fixtures: matches.length, schedules: schedules.length, refereePublications: publications.length,
    publishedDrawGroups: groupCount, publishedDrawVersions: new Set(officialDrawGroups.map((row) => row.draw_version_id)).size,
    drawGroupScope: "One round-robin pool, one knockout branch and two hybrid pools in published draw versions",
    refereeAssignmentSlots: assignments.length, reservedManualMatch: ctx.state.manualRefereeMatchId,
    preparedMatchSamples: samples.length, backendLogicCoverage: "NOT an end-to-end certification" };
  ctx.state.verification ||= {};
  // Report real observations for every manifest field. Do not substitute the
  // expected values when a query/check has not actually completed.
  const observedCounts = {
    institutions: schools.length,
    accounts: users.length,
    players: players.length,
    activeMembers: players.filter((row) => !row.left_at).length,
    historicalMembers: players.filter((row) => row.left_at).length,
    teams: teams.length,
    admins: counts.ADMIN,
    btc: counts.BTC,
    captains: counts.TEAM_CAPTAIN,
    playingCaptains: users.filter((user) => user.roles.includes("TEAM_CAPTAIN") && user.roles.includes("PLAYER")).length,
    referees: counts.REFEREE,
    viewerOnly: users.filter((user) => user.roles.length === 1 && user.roles[0] === "VIEWER").length,
    tournaments: tournaments.length,
    mainRegistrations: main.length,
    mainRosterRows: rosters.filter((row) => mainTourIds.includes(row.tournament_id)).length,
    pendingRegistrations: main.filter((row) => row.status === "PENDING").length,
    approvedRegistrations: main.filter((row) => row.status === "APPROVED").length,
    fixtures: matches.length,
    groups: groupCount,
    unassignedManualMatches: schedules.filter((row) => row.match_id === ctx.state.manualRefereeMatchId &&
      !publications.some((publication) => publication.schedule_id === row.id) &&
      !assignments.some((assignment) => assignment.schedule_id === row.id)).length,
  };
  for (const [name, expected] of Object.entries(ctx.manifest.expected))
    equal(observedCounts[name], expected, `Observed manifest count ${name}`);
  ctx.state.verification.counts = observedCounts;
  ctx.state.verification.initialData = summary;
  await ctx.save();
  ctx.log("Initial data invariants passed: 900 distinct players, 40 main applications, 18 fixtures, 17 referee publications; the manual email match remains unassigned.");
  return summary;
}

async function verifyRuntimeAccess(ctx, { reuseVerifiedLogins = false } = {}) {
  check(ctx.state.resetSafety?.runtimeConfigurationRestored && !ctx.state.resetSafety.seedModeActive,
    "Run final access checks only after actual SMTP/auth configuration is restored");
  const previous = ctx.state.verification?.runtimeAccess;
  const loginResults = [];
  let loginVerifiedAt = new Date().toISOString();
  if (reuseVerifiedLogins) {
    check(previous?.loginChecksPassed && previous.testedAccounts === 960 && previous.successfulLogins === 956 &&
      previous.intentionallyBlockedLogins === 4 && Array.isArray(previous.loginResults) && previous.loginResults.length === 960,
    "Targeted access recheck requires the already-persisted complete 960-account login evidence");
    setEqual(previous.loginResults.map((row) => row.key), ctx.manifest.accounts.map((row) => row.key), "Reused login manifest identities");
    loginResults.push(...previous.loginResults);
    loginVerifiedAt = previous.loginVerifiedAt ?? previous.verifiedAt;
    // Preserve the previous outcome in the private report rather than silently
    // erasing the incorrect endpoint and its observed HTTP401 evidence.
    ctx.state.verification.runtimeAccessHistory ||= [];
    ctx.state.verification.runtimeAccessHistory.push({ verifiedAt: previous.verifiedAt,
      completedAt: previous.completedAt, passed: previous.passed, accessChecks: previous.accessChecks,
      unresolvedIssues: previous.unresolvedIssues, correction:
        "Public UI details use /matches/:id/live-state. A prior guest test incorrectly expected the session-protected bare /matches/:id endpoint to return HTTP200." });
  } else {
    ctx.clearSessions();
  }
  for (let offset = 0; !reuseVerifiedLogins && offset < ctx.manifest.accounts.length; offset += 4) {
    const batch = ctx.manifest.accounts.slice(offset, offset + 4);
    loginResults.push(...await Promise.all(batch.map(async (account) => {
      const blocked = !account.isActive || !account.emailVerified;
      try {
        const { user } = await ctx.api(account.key, "GET", "/auth/me");
        check(!blocked, `Blocked fixture unexpectedly logged in: ${account.key}`);
        equal(user.userId, account.id, `Session identity ${account.key}`);
        setEqual(user.roles, account.roles, `Session roles ${account.key}`);
        return { key: account.key, result: "LOGIN_OK" };
      } catch (error) {
        if (!blocked) throw error;
        const expectedStatus = account.isActive ? 403 : 401;
        equal(error.status, expectedStatus, `Blocked fixture login ${account.key}`);
        return { key: account.key, result: "LOGIN_BLOCKED", status: error.status };
      }
    })));
    if (offset % 80 === 0) ctx.log(`Verified login/session ${Math.min(offset + batch.length, 960)}/960 accounts.`);
  }
  equal(loginResults.filter((row) => row.result === "LOGIN_OK").length, 956, "Successful account logins");
  equal(loginResults.filter((row) => row.result === "LOGIN_BLOCKED").length, 4, "Intentionally blocked account logins");
  // Persist the completed 960-account evidence before a later permission or
  // public-data assertion can fail. Never discard passed login evidence just
  // because an unrelated backend returns an unexpected status.
  const summary = { verifiedAt: new Date().toISOString(), scope: "HTTP login/session and read-only access checks",
    testedAccounts: loginResults.length, successfulLogins: 956, intentionallyBlockedLogins: 4,
    loginResults, loginChecksPassed: true, loginVerifiedAt, loginEvidenceReused: reuseVerifiedLogins,
    completed: false, passed: false,
    publicMatchContract: { endpoint: "/matches/:id/live-state", source:
      "apps/web-client/src/api/competition.ts:getPublicMatchLiveState; apps/web-client/src/components/LiveMatchCenterPanel.tsx",
    note: "The bare /matches/:id API is session-protected by Gateway; it is not the endpoint used by the public match-detail UI." },
    accessChecks: [], unresolvedIssues: [],
    limitation: "No UI automation, match operation, result recognition or real mailbox delivery is certified by these checks." };
  ctx.state.verification ||= {};
  ctx.state.verification.runtimeAccess = summary;
  await ctx.save();
  const errorCode = (error) => {
    const value = error.body?.error?.code ?? error.body?.code;
    return typeof value === "string" && /^[A-Z0-9_]{1,100}$/.test(value) ? value : null;
  };
  const record = async (entry) => {
    summary.accessChecks.push(entry);
    if (!entry.passed) summary.unresolvedIssues.push({ check: entry.label, userKey: entry.userKey,
      endpoint: entry.endpoint, expectedStatuses: entry.expectedStatuses, actualStatus: entry.status,
      code: entry.code ?? null, detail: entry.detail });
    await ctx.save();
  };
  const allowed = async (label, userKey, endpoint, validate) => {
    let result;
    const entry = { label, userKey: userKey ?? "guest", endpoint, expectedStatuses: [200], status: null, passed: false };
    try {
      result = await ctx.api(userKey, "GET", endpoint);
      entry.status = 200;
    } catch (error) {
      entry.status = error.status ?? "NETWORK_FAILURE";
      entry.code = errorCode(error);
      entry.detail = "An allowed read did not return HTTP 200; no data mutation was attempted.";
      await record(entry);
      return null;
    }
    try {
      if (validate) validate(result);
      entry.passed = true;
      entry.result = "ALLOWED_AND_VALIDATED";
    } catch (error) {
      entry.detail = error instanceof Error ? error.message : "Response validation failed";
      entry.result = "RESPONSE_MISMATCH";
    }
    await record(entry);
    return entry.passed ? result : null;
  };
  const denied = async (label, userKey, endpoint, statuses = [401, 403, 404]) => {
    const entry = { label, userKey: userKey ?? "guest", endpoint, expectedStatuses: statuses, status: null, passed: false };
    try {
      await ctx.api(userKey, "GET", endpoint);
      entry.status = 200;
      entry.result = "UNEXPECTED_ACCESS";
      entry.detail = "A restricted read returned data; review permission enforcement separately.";
    } catch (error) {
      entry.status = error.status ?? "NETWORK_FAILURE";
      entry.code = errorCode(error);
      entry.passed = statuses.includes(error.status);
      entry.result = entry.passed ? "EXPECTED_DENIAL" : "UNEXPECTED_ERROR";
      if (!entry.passed) entry.detail = "The request did not return the expected permission-denial status; an upstream/server failure is not a passed authorization check.";
    }
    await record(entry);
  };
  const publicTeams = await allowed("Guest public team listing", null, "/public/teams?limit=100", (data) => {
    equal(data.total, 45, "Public team total");
    check(Array.isArray(data.items) && data.items.every((team) => !["captainId", "contactEmail", "contactPhone"].some((key) => Object.hasOwn(team, key))),
      "Public team listing unexpectedly contains internal contact/owner fields");
  });
  summary.publicTeams = publicTeams?.total ?? null;
  const publicTournaments = await allowed("Guest public tournament listing", null, "/tournaments?limit=100", (data) => {
    const items = data.items ?? data.tournaments;
    check(Array.isArray(items) && items.length === 8 && items.every((row) => row.status !== "DRAFT"),
      "Public tournament listing is incomplete or includes draft data");
  });
  summary.publicTournaments = publicTournaments ? (publicTournaments.items ?? publicTournaments.tournaments).length : null;
  const definition = ctx.manifest.tournaments.find((row) => row.key === "C_RR"), tournament = ctx.state.tournaments.C_RR;
  await allowed("Assigned BTC referee workspace", definition.btcKey, `/tournaments/${tournament.id}/referee-team/assignments`);
  await denied("Foreign BTC cannot manage tournament", "btc01", `/tournaments/${tournament.id}/referee-team/assignments`, [403, 404]);
  await denied("Admin has no organizer authority", "admin01", `/tournaments/${tournament.id}/referee-team/assignments`, [403]);
  await denied("Guest has no organizer workspace", null, `/tournaments/${tournament.id}/referee-team/assignments`, [401]);
  const ownTeam = ctx.state.teams.team01, foreignTeam = ctx.state.teams.team09;
  await allowed("Captain owned team workspace", ownTeam.captainKey, "/teams/my/managed", (data) => {
    check(data.teams.some((row) => row.id === ownTeam.id), "Captain cannot access the owned team");
  });
  await denied("Captain cannot view another team's invitations", ownTeam.captainKey, `/teams/${foreignTeam.id}/tournaments/${ctx.state.tournaments.B_KO.id}/invitations`, [403]);
  await denied("Player has no Captain workspace", "player002", "/teams/my/managed", [403]);
  await denied("Viewer has no Captain workspace", "viewer01", "/teams/my/managed", [403]);
  for (const key of ["player002", ownTeam.captainKey, "viewer01"])
    await allowed("Role application access remains available", key, "/users/me/role-applications");
  const sample = ctx.state.matchSamples.C_RR;
  await allowed("Assigned referee context", sample.refereeKey, `/matches/${sample.matchId}/referee-context`);
  await denied("Unassigned referee context", "referee12", `/matches/${sample.matchId}/referee-context`, [403, 404]);
  await denied("Viewer has no referee context", "viewer01", `/matches/${sample.matchId}/referee-context`, [403]);
  const publicMatch = await allowed("Guest published match", null, `/matches/${sample.matchId}/live-state`, (data) => {
    equal(data.match.id, sample.matchId, "Guest reads the published match");
    check(Array.isArray(data.events) && Array.isArray(data.lineups), "Public match detail projection is incomplete");
    check(data.result === null || data.result.status === "APPROVED", "Public match detail exposes an unofficial result");
  });
  await allowed("Viewer canonical public match", "viewer01", `/matches/${sample.matchId}/live-state`, (data) => {
    equal(data.match.id, sample.matchId, "Viewer reads the published match");
    if (publicMatch) {
      equal(data.match.id, publicMatch.match.id, "Guest/viewer canonical match identity");
      equal(data.match.status, publicMatch.match.status, "Guest/viewer canonical match state");
    }
  });
  for (const item of ctx.manifest.tournaments) {
    await allowed(`Guest published fixture scope ${item.key}`, null, `/tournaments/${ctx.state.tournaments[item.key].id}/fixtures/public`, (data) => {
      check(Array.isArray(data.stages), "Public fixtures response lacks its publication state");
      if (item.group !== "C") equal(data.stages.length, 0, `No unpublished fixtures exposed for ${item.key}`);
      else check(data.stages.length > 0 && data.stages.every((stage) => stage.status === "PUBLISHED"), "Public fixture stage is missing or unpublished");
    });
  }
  summary.completed = true;
  summary.completedAt = new Date().toISOString();
  summary.passed = summary.unresolvedIssues.length === 0;
  await ctx.save();
  ctx.log(summary.passed
    ? "Runtime checks passed: 956 successful logins, four expected login denials, and all representative public/scope checks."
    : `Runtime checks completed: 956 successful logins, four expected login denials; ${summary.unresolvedIssues.length} access/public-data issues require separate investigation.`);
  return summary;
}

async function verifyRuntimeAccessTargeted(ctx) {
  return verifyRuntimeAccess(ctx, { reuseVerifiedLogins: true });
}

module.exports = { verifyInitialData, verifyRuntimeAccess, verifyRuntimeAccessTargeted };
