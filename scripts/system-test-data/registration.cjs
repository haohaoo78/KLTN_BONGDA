"use strict";
const path = require("node:path");
const NAMESPACE = require.main === module ? "sanco-official-demo-v2" : require("./manifest.cjs").NAMESPACE;
const STARTERS = new Set([1, 3, 4, 5, 6, 8, 9]);
function definition(ctx, key) {
  const t = ctx.manifest.tournaments.find(item => item.key === key);
  if (!t) throw Error(`Unknown official tournament: ${key}`);
  return t;
}
function registrationRoster(ctx, teamKey) {
  const team = ctx.state.teams[teamKey], def = ctx.manifest.teams.find(item => item.key === teamKey);
  if (!team || !def) throw Error(`Club is not ready: ${teamKey}`);
  const roster = def.rosterKeys.map(key => {
    const p = team.players.find(item => item.accountKey === key);
    if (!p) throw Error(`Missing active club player: ${key}`);
    return { playerId: p.id, competitionRole: p.jerseyNumber === 3 ? "PLAYING_CAPTAIN" : p.jerseyNumber === 9 ? "VICE_CAPTAIN" : "PLAYER",
      lineupRole: STARTERS.has(p.jerseyNumber) ? "STARTER" : "SUBSTITUTE", isGoalkeeper: p.jerseyNumber === 1,
      proposedJerseyNumber: p.jerseyNumber, position: p.position };
  });
  if (roster.length !== 18 || new Set(roster.map(p => p.playerId)).size !== 18 || roster.filter(p => p.lineupRole === "STARTER").length !== 7 || roster.filter(p => p.isGoalkeeper).length !== 1 || roster.some(p => p.isGoalkeeper && p.lineupRole !== "STARTER")) throw Error(`Invalid official tournament lineup: ${teamKey}`);
  const counts = Object.fromEntries(["GK", "DEF", "MID", "FWD"].map(position => [position, roster.filter(p => p.position === position).length]));
  if (counts.GK !== 2 || counts.DEF !== 5 || counts.MID !== 6 || counts.FWD !== 5 || roster.some(p => [7, 15].includes(p.proposedJerseyNumber))) throw Error(`Invalid 18-player position distribution: ${teamKey}`);
  return roster;
}

async function inviteAcceptSubmit(ctx, tournamentKey, teamKey) {
  if (!ctx.seedMailBoundaryVerified) throw Error("SMTP seed boundary is not verified");
  const td = definition(ctx, tournamentKey), tour = ctx.state.tournaments[tournamentKey], team = ctx.state.teams[teamKey];
  if (!td.teamKeys.includes(teamKey) || !tour || !team) throw Error("Registration is outside the official allocation");
  if (tournamentKey === "TEST04") return seedHistoricalRegistration(ctx, tournamentKey, teamKey);
  ctx.state.registrations ||= {};
  const key = `${tournamentKey}:${teamKey}`;
  if (ctx.state.registrations[key]) return ctx.state.registrations[key];
  const existing = (await ctx.sql("sfl_team", "SELECT id,status FROM team_registrations WHERE team_id=$1 AND tournament_id=$2", [team.id, tour.id])).rows[0];
  if (existing) {
    if (existing.status !== "PENDING") throw Error(`Unexpected existing registration status: ${key}`);
    ctx.state.registrations[key] = { ...existing, teamId: team.id, tournamentId: tour.id, tournamentKey, teamKey };
    await ctx.save(); return ctx.state.registrations[key];
  }
  const roster = registrationRoster(ctx, teamKey);
  await ctx.api(team.captainKey, "PUT", `/teams/${team.id}/tournaments/${tour.id}/registration-draft`, { roster, notes: "Danh sách 18 cầu thủ đã được đối chiếu hồ sơ câu lạc bộ." });
  let invitations = (await ctx.api(team.captainKey, "GET", `/teams/${team.id}/tournaments/${tour.id}/invitations`)).invitations;
  const missing = roster.filter(p => !invitations.some(item => (item.player_id || item.playerId) === p.playerId && ["PENDING", "ACCEPTED"].includes(item.status)));
  if (missing.length) {
    await ctx.api(team.captainKey, "POST", `/teams/${team.id}/tournaments/${tour.id}/invitations`, { players: missing, message: `Mời tham gia ${td.name}.` });
    invitations = (await ctx.api(team.captainKey, "GET", `/teams/${team.id}/tournaments/${tour.id}/invitations`)).invitations;
  }
  const selected = invitations.filter(item => roster.some(p => p.playerId === (item.player_id || item.playerId)) && ["PENDING", "ACCEPTED"].includes(item.status));
  if (selected.length !== 18) throw Error(`Expected 18 valid invitations: ${key}`);
  for (const invitation of selected) {
    const p = team.players.find(item => item.id === (invitation.player_id || invitation.playerId));
    if (invitation.status !== "ACCEPTED") await ctx.api(p.accountKey, "POST", `/tournament-invitations/${invitation.id}/respond`, { status: "ACCEPTED" });
  }
  const { registration } = await ctx.api(team.captainKey, "POST", "/registrations", { teamId: team.id, tournamentId: tour.id,
    notes: "Đội trưởng đã nộp danh sách 18 cầu thủ với đủ xác nhận tham gia giải.",
    roster: roster.map(p => ({ ...p, evidenceUrl: ctx.manifest.accounts.find(a => a.id === team.players.find(member => member.id === p.playerId).userId).profileData.evidenceUrl })) });
  if (registration.status !== "PENDING") throw Error(`Official initial application must remain PENDING: ${key}`);
  ctx.state.registrations[key] = { ...registration, tournamentKey, teamKey, invitationIds: selected.map(i => i.id) };
  ctx.log(`${tournamentKey}/${teamKey}: 18 xác nhận qua API, hồ sơ chờ BTC duyệt.`);
  await ctx.save(); return ctx.state.registrations[key];
}

// The past intake is an explicit historical import. It preserves real recorded-at
// audit times for subsequent API decisions; no live business clock is changed.
async function seedHistoricalRegistration(ctx, tournamentKey, teamKey) {
  if (tournamentKey !== "TEST04" || ctx.manifest.namespace !== NAMESPACE || !ctx.state.resetSafety?.resetComplete || !ctx.seedMailBoundaryVerified) throw Error("Historical registration import is restricted to the authorized official TEST04 reset");
  const td = definition(ctx, tournamentKey), tour = ctx.state.tournaments[tournamentKey], team = ctx.state.teams[teamKey];
  if (!td.teamKeys.includes(teamKey) || !tour || !team || td.btcKey !== "btc") throw Error("Historical registration is outside the manifest allocation");
  const roster = registrationRoster(ctx, teamKey), captain = ctx.state.accounts[team.captainKey], institution = ctx.state.institutions[team.institutionKey];
  const at = Date.parse(td.registrationAt), submittedAt = new Date(at + 120000).toISOString(), acceptedAt = new Date(at + 60000).toISOString(), invitedAt = new Date(at).toISOString();
  if (!Number.isFinite(at) || td.startDate !== tour.startDate?.slice(0, 10) || td.endDate !== tour.endDate?.slice(0, 10)) throw Error("Historical dates must exactly match the published TEST04 dates");
  const periods = (await ctx.sql("sfl_tournament", "SELECT start_date,end_date FROM registration_periods WHERE tournament_id=$1", [tour.id])).rows.map(p => ({ startDate: new Date(p.start_date).toISOString(), endDate: new Date(p.end_date).toISOString() }));
  const windowEvidence = await ctx.runInService("tournament-service", "scripts/system-test-data/registration.cjs", ["--validate-historical-window", JSON.stringify({ namespace: NAMESPACE, tournamentKey, at: submittedAt, periods })]);
  if (!windowEvidence.eligible) throw Error("Historical registration date was outside the original published intake window");
  const model = (await ctx.sql("sfl_tournament", "SELECT scope,football_format,min_players,max_players_per_team,min_goalkeepers,max_teams FROM tournaments WHERE id=$1", [tour.id])).rows[0];
  if (!model || model.scope !== "SINGLE_INSTITUTION" || institution.key !== "IUH" || model.football_format !== 7 || roster.length < model.min_players || roster.length > model.max_players_per_team || roster.filter(p => p.isGoalkeeper).length < model.min_goalkeepers) throw Error("Historical roster does not satisfy the real published tournament rules");
  const allowed = (await ctx.sql("sfl_tournament", "SELECT institution_id FROM tournament_allowed_institutions WHERE tournament_id=$1", [tour.id])).rows;
  if (!allowed.some(row => row.institution_id === institution.id)) throw Error("Historical team's institution is not allowed by the tournament");
  const owner = (await ctx.api(captain.key, "GET", "/users/me")).user;
  if (!owner.roles.includes("TEAM_CAPTAIN") || owner.institutionId !== institution.id || !owner.isActive || !owner.emailVerified) throw Error("Historical captain lacks valid school ownership");
  const members = (await ctx.sql("sfl_team", "SELECT id,user_id,full_name,student_id,position,jersey_number FROM players WHERE team_id=$1 AND left_at IS NULL", [team.id])).rows;
  const club = (await ctx.sql("sfl_team", "SELECT captain_id,institution_id,is_active FROM teams WHERE id=$1", [team.id])).rows[0];
  if (!club?.is_active || club.captain_id !== captain.id || club.institution_id !== institution.id || members.length !== 20) throw Error("Historical club ownership or membership is invalid");
  for (const p of roster) {
    const member = members.find(m => m.id === p.playerId), a = member && ctx.state.accounts[team.players.find(item => item.id === member.id).accountKey];
    if (!member?.user_id || !member.full_name?.trim() || !member.student_id?.trim() || member.position !== p.position || member.jersey_number !== p.proposedJerseyNumber || !a?.roles.includes("PLAYER") || a.institutionId !== institution.id || !a.isActive || !a.emailVerified) throw Error("Historical roster player is not an active, approved student member");
  }
  const duplicates = (await ctx.sql("sfl_team", `SELECT 1 FROM rosters r JOIN players p ON p.id=r.player_id
    JOIN team_registrations tr ON tr.team_id=r.team_id AND tr.tournament_id=r.tournament_id
    WHERE r.tournament_id=$1 AND r.team_id<>$2 AND tr.status IN ('PENDING','APPROVED')
      AND (p.user_id=ANY($3::uuid[]) OR LOWER(BTRIM(p.student_id))=ANY($4::text[])) LIMIT 1`, [tour.id, team.id, members.map(p => p.user_id), members.map(p => p.student_id.toLowerCase())])).rows;
  if (duplicates.length) throw Error("Historical roster duplicates a player registered by another team");
  const playerIds = roster.map(p => p.playerId).sort();
  const conflicts = (await ctx.sql("sfl_tournament", `SELECT 1 FROM tournament_player_participation_claims c JOIN tournaments other ON other.id=c.tournament_id
    WHERE c.player_id=ANY($1::uuid[]) AND c.state='ACTIVE' AND c.tournament_id<>$2
      AND other.start_date<=$4::date AND other.end_date>=$3::date
    UNION ALL SELECT 1 FROM tournament_player_participation_reservations p
    JOIN tournament_registration_reservations r ON r.registration_id=p.registration_id JOIN tournaments other ON other.id=p.tournament_id
    WHERE p.player_id=ANY($1::uuid[]) AND r.status='APPROVED' AND p.tournament_id<>$2 AND other.start_date<=$4::date AND other.end_date>=$3::date LIMIT 1`, [playerIds, tour.id, td.startDate, td.endDate])).rows;
  if (conflicts.length) throw Error("Historical roster conflicts with another tournament's active participation");
  ctx.state.registrations ||= {}; ctx.state.historicalRegistrationImports ||= {};
  const key = `${tournamentKey}:${teamKey}`, registrationId = ctx.id(`registration:${key}`);
  const prior = (await ctx.sql("sfl_team", "SELECT id,status FROM team_registrations WHERE team_id=$1 AND tournament_id=$2", [team.id, tour.id])).rows[0];
  if (prior && prior.id !== registrationId) throw Error("Historical registration conflicts with an unrelated application");
  const sequence = td.teamKeys.indexOf(teamKey) + 1;
  if (sequence > model.max_teams) throw Error("Historical allocation exceeds the published tournament capacity");
  const snapshot = roster.map(p => { const m = members.find(item => item.id === p.playerId); return { playerId: p.playerId, playerName: m.full_name, studentId: m.student_id,
    birthDate: ctx.manifest.accounts.find(a => a.id === m.user_id).profileData.birthDate, competitionRole: p.competitionRole, position: p.position,
    jerseyNumber: p.proposedJerseyNumber, lineupRole: p.lineupRole, isGoalkeeper: p.isGoalkeeper }; });
  const invitations = roster.map(p => ({ ...p, id: ctx.id(`invitation:${key}:${p.playerId}`), playerUserId: members.find(m => m.id === p.playerId).user_id }));
  // Tournament-owned reservation and consent claims. Approved player reservations
  // are deliberately created later by the normal BTC decision/outbox service.
  await ctx.sql("sfl_tournament", `WITH reservation AS (
    INSERT INTO tournament_registration_reservations(registration_id,tournament_id,team_id,institution_id,status,persisted_in_organization,expires_at,roster_player_ids,created_at,updated_at)
    VALUES($1,$2,$3,$4,'PENDING',TRUE,'infinity'::timestamptz,$5::uuid[],$7::timestamptz,$7::timestamptz)
    ON CONFLICT(registration_id) DO NOTHING RETURNING registration_id
  ) INSERT INTO tournament_player_participation_claims(invitation_id,tournament_id,team_id,player_id,state,created_at,updated_at)
    SELECT (i->>'id')::uuid,$2,$3,(i->>'playerId')::uuid,'ACTIVE',$8::timestamptz,$8::timestamptz FROM jsonb_array_elements($6::jsonb) i
    ON CONFLICT(invitation_id) DO NOTHING`, [registrationId, tour.id, team.id, institution.id, playerIds, JSON.stringify(invitations), submittedAt, acceptedAt]);
  if (!prior) {
    const notes = "Hồ sơ lịch sử được nhập từ fixture kiểm thử chính thức: 18 cầu thủ đã xác nhận trước hạn đăng ký; BTC quyết định qua nghiệp vụ hiện hành.";
    const outbox = invitations.flatMap(i => [
      { userId: i.playerUserId, type: "TOURNAMENT_INVITATION", title: `Lời mời tham gia giải từ ${team.name}`, body: `${team.name} mời bạn tham gia ${td.name}.`,
        data: { invitationId: i.id, teamId: team.id, tournamentId: tour.id, teamName: team.name, tournamentName: td.name, tournamentStartDate: td.startDate, tournamentEndDate: td.endDate }, idempotencyKey: `${NAMESPACE}:invitation:${i.id}`, occurredAt: invitedAt },
      { userId: captain.id, type: "TOURNAMENT_INVITATION", title: "Cầu thủ đã xác nhận lời mời", body: "Trạng thái lời mời tham gia giải đã được cập nhật.",
        data: { invitationId: i.id, status: "ACCEPTED" }, idempotencyKey: `invitation-response:${i.id}:ACCEPTED`, occurredAt: acceptedAt },
    ]);
    const result = await ctx.sql("sfl_team", `WITH registration AS (
      INSERT INTO team_registrations(id,team_id,tournament_id,institution_id,status,notes,registered_at,submitted_at,submission_sequence,submitted_roster,version)
      VALUES($1,$2,$3,$4,'PENDING',$5,$6::timestamptz,$6::timestamptz,$7,$8::jsonb,1) RETURNING id
    ), invitations AS (
      INSERT INTO tournament_player_invitations(id,tournament_id,team_id,player_id,player_user_id,invited_by,competition_role,lineup_role,is_goalkeeper,
        proposed_jersey_number,position_snapshot,message,status,expires_at,responded_at,created_at,updated_at,tournament_start_date,tournament_end_date,tournament_name)
      SELECT (i->>'id')::uuid,$3,$2,(i->>'playerId')::uuid,(i->>'playerUserId')::uuid,$9,i->>'competitionRole',i->>'lineupRole',(i->>'isGoalkeeper')::boolean,
        (i->>'proposedJerseyNumber')::int,i->>'position',$5,'ACCEPTED',$10::timestamptz,$11::timestamptz,$12::timestamptz,$11::timestamptz,$13::date,$14::date,$15
        FROM jsonb_array_elements($16::jsonb) i RETURNING id
    ), roster AS (
      INSERT INTO rosters(team_id,tournament_id,player_id,lineup_role,is_goalkeeper,competition_role,jersey_number_snapshot,position_snapshot,player_name_snapshot,student_id_snapshot,is_verified,review_status,created_at)
      SELECT $2,$3,(p->>'playerId')::uuid,p->>'lineupRole',(p->>'isGoalkeeper')::boolean,p->>'competitionRole',(p->>'jerseyNumber')::int,p->>'position',p->>'playerName',p->>'studentId',FALSE,'PENDING',$6::timestamptz
        FROM jsonb_array_elements($8::jsonb) p RETURNING id
    ), version AS (
      INSERT INTO team_registration_versions(registration_id,version,action,roster_snapshot,note,actor_id,created_at)
      SELECT id,1,'SUBMITTED',$8::jsonb,$5,$9,$6::timestamptz FROM registration RETURNING id
    ), draft AS (
      INSERT INTO tournament_registration_drafts(team_id,tournament_id,updated_by,roster,notes,updated_at,editing_submitted,draft_state)
      VALUES($2,$3,$9,$17::jsonb,$5,$12::timestamptz,FALSE,'DRAFT') RETURNING team_id
    ), notifications AS (
      INSERT INTO organization_notification_outbox(user_id,type,title,body,data,idempotency_key,created_at)
      SELECT (n->>'userId')::uuid,n->>'type',n->>'title',n->>'body',n->'data',n->>'idempotencyKey',(n->>'occurredAt')::timestamptz
        FROM jsonb_array_elements($18::jsonb) n RETURNING id
    ) SELECT (SELECT count(*)::int FROM invitations) AS invitations,(SELECT count(*)::int FROM roster) AS roster`, [registrationId, team.id, tour.id, institution.id, notes, submittedAt, sequence,
      JSON.stringify(snapshot), captain.id, new Date(at + 86400000).toISOString(), acceptedAt, invitedAt, td.startDate, td.endDate, td.name, JSON.stringify(invitations), JSON.stringify(roster), JSON.stringify(outbox)]);
    if (result.rows[0]?.invitations !== 18 || result.rows[0]?.roster !== 18) throw Error("Historical aggregate import was incomplete");
  }
  const proof = (await ctx.sql("sfl_team", `SELECT tr.status,(SELECT count(*)::int FROM rosters r WHERE r.team_id=tr.team_id AND r.tournament_id=tr.tournament_id) AS roster,
    (SELECT count(*)::int FROM tournament_player_invitations i WHERE i.team_id=tr.team_id AND i.tournament_id=tr.tournament_id AND i.status='ACCEPTED') AS accepted
    FROM team_registrations tr WHERE tr.id=$1`, [registrationId])).rows[0];
  const claims = Number((await ctx.sql("sfl_tournament", "SELECT count(*)::int AS count FROM tournament_player_participation_claims WHERE tournament_id=$1 AND team_id=$2 AND state='ACTIVE'", [tour.id, team.id])).rows[0].count);
  const reservation = (await ctx.sql("sfl_tournament", "SELECT tournament_id,team_id,institution_id,status,persisted_in_organization,roster_player_ids,expires_at::text FROM tournament_registration_reservations WHERE registration_id=$1", [registrationId])).rows[0];
  if (!proof || !["PENDING", "APPROVED"].includes(proof.status) || proof.roster !== 18 || proof.accepted !== 18 || claims !== 18 || !reservation?.persisted_in_organization
    || reservation.tournament_id !== tour.id || reservation.team_id !== team.id || reservation.institution_id !== institution.id || reservation.status !== proof.status
    || reservation.expires_at !== "infinity" || JSON.stringify([...reservation.roster_player_ids].sort()) !== JSON.stringify(playerIds)) throw Error("Historical import failed the cross-domain aggregate reconciliation");
  ctx.state.registrations[key] = { id: registrationId, status: proof.status, teamId: team.id, tournamentId: tour.id, institutionId: institution.id, tournamentKey, teamKey, invitationIds: invitations.map(i => i.id), historicalImport: true };
  ctx.state.historicalRegistrationImports[key] = { recordedAt: new Date().toISOString(), effectiveInvitedAt: invitedAt, effectiveAcceptedAt: acceptedAt, effectiveSubmittedAt: submittedAt,
    provenance: "EXPLICIT_DEVELOPMENT_HISTORICAL_FIXTURE_NOT_REAL_USER_CONSENT", windowValidation: windowEvidence, accepted: 18, roster: 18, activeClaims: claims, approval: "REAL_BTC_API_AFTER_IMPORT" };
  ctx.log(`${key}: nhập lịch sử 18 xác nhận và hồ sơ đầy đủ, chờ BTC duyệt qua API.`);
  await ctx.save(); return ctx.state.registrations[key];
}

async function seedRegistrations(ctx, keys) {
  for (const key of keys) {
    const td = definition(ctx, key);
    for (const teamKey of td.teamKeys) await inviteAcceptSubmit(ctx, key, teamKey);
  }
}
module.exports = { seedRegistrations, inviteAcceptSubmit, seedHistoricalRegistration, registrationRoster };

if (require.main === module) {
  try {
    if (process.argv[2] !== "--validate-historical-window" || process.env.SFL_OFFICIAL_SEED_NAMESPACE !== NAMESPACE || !process.env.SFL_OFFICIAL_SEED_RUN_ID) throw Error("This helper is only callable inside an authorized official seed run");
    const input = JSON.parse(process.argv[3]);
    if (input.namespace !== NAMESPACE || input.tournamentKey !== "TEST04") throw Error("Historical window validation is restricted to TEST04");
    const { isRegistrationReviewEligible } = require(path.join(process.cwd(), "services/tournament-service/dist/services/registrationPeriod.js"));
    const eligible = isRegistrationReviewEligible("OPEN_REGISTRATION", input.periods, Date.parse(input.at));
    if (!eligible) throw Error("The historical registration did not occur during its published intake window");
    process.stdout.write(`SEED_RESULT ${JSON.stringify({ eligible, validator: "TournamentService.isRegistrationReviewEligible", effectiveSubmittedAt: input.at })}\n`);
  } catch (error) { process.stderr.write(`${error.message}\n`); process.exitCode = 1; }
}
