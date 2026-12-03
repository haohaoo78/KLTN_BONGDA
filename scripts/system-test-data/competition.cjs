"use strict";

/**
 * Official test-data competition orchestration. Importing this module does nothing.
 * All competition transitions, drawing, fixture and schedule writes use current APIs.
 * Mail-emitting API calls require the runner's independently verified seed mail boundary.
 * No demo time, test draw, test schedule, clock, events or results are created here.
 */
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const OFFSET = 7 * 60 * MINUTE;
const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];
const CREW_POSITIONS = [{ code: "REFEREE", label: "Trọng tài chính", required: true,
  capabilities: ["RECORD_EVENT", "EDIT_EVENT", "MANAGE_REPORT", "FINALIZE"] }];
const FORMATS = { RR: "ROUND_ROBIN", KO: "KNOCKOUT", HYBRID: "GROUP_AND_KNOCKOUT" };

function refereeCrewPlan(format, refereeKeys) {
  const main = { ...CREW_POSITIONS[0], capabilities: [...CREW_POSITIONS[0].capabilities] };
  const assistant = (number) => ({ code: `ASSISTANT_REFEREE_${number}`, label: `Trợ lý trọng tài ${number}`,
    required: true, capabilities: ["RECORD_EVENT"] });
  if (format === "ROUND_ROBIN") return { positions: [main, assistant(1)], keys: refereeKeys.slice(0, 2) };
  if (format === "KNOCKOUT") return { positions: [main, assistant(1), assistant(2),
    { code: "MATCH_SECRETARY", label: "Thư ký trận đấu", required: true, capabilities: ["MANAGE_REPORT"] }],
    keys: refereeKeys.slice(2, 6) };
  return { positions: [main], keys: refereeKeys.slice(6, 7) };
}

function fail(message) { throw new Error(`[official900/competition] ${message}`); }
function request(ctx, userKey, method, endpoint, body) {
  return ctx.api(userKey, method, endpoint.startsWith("/api/") ? endpoint.slice(4) : endpoint, body);
}
function localDate(value = Date.now()) { return new Date(Number(value) + OFFSET).toISOString().slice(0, 10); }
function localTime(value) { return new Date(Number(value) + OFFSET).toISOString().slice(0, 19); }
function getId(value, label) {
  const id = typeof value === "string" ? value : value?.id ?? value?.userId;
  if (!id) fail(`Missing ${label} ID`);
  return id;
}
function stateMaps(ctx) {
  for (const key of ["tournaments", "competitionProgress", "supplements", "venues", "ruleBindings", "matchSamples"])
    ctx.state[key] ??= {};
}
function tournamentConfig(item) {
  const format = FORMATS[item.format] ?? item.competitionFormat ?? item.format;
  if (!["ROUND_ROBIN", "KNOCKOUT", "GROUP_AND_KNOCKOUT"].includes(format)) fail(`Unsupported format: ${item.key}/${format}`);
  const field = item.teamKeys?.length || item.fieldSize;
  if (!field || field < 2) fail(`Missing teamKeys for ${item.key}`);
  return { format, field, hybrid: format === "GROUP_AND_KNOCKOUT", footballFormat: Number(item.footballFormat) };
}
function account(ctx, key) {
  const value = ctx.state.accounts?.[key] ?? ctx.accounts?.[key];
  if (!value) fail(`Unknown account key ${key}`);
  return value;
}
function institution(ctx, key) {
  const value = ctx.state.institutions?.[key] ?? ctx.institutions?.[key];
  if (!value) fail(`Unknown institution key ${key}`);
  return value;
}
function team(ctx, key) {
  const value = ctx.state.teams?.[key] ?? ctx.teams?.[key];
  if (!value) fail(`Unknown team key ${key}`);
  return value;
}
function captainKey(ctx, teamKey) {
  const value = team(ctx, teamKey);
  const key = value.captainKey ?? ctx.manifest.teams?.find(row => row.key === teamKey)?.captainKey;
  if (!key) fail(`Missing captainKey for ${teamKey}`);
  return key;
}
function unwrap(value, property, label = property) {
  const item = value?.[property];
  if (!item) fail(`API did not return ${label}`);
  return item;
}
async function save(ctx) { await ctx.save(); }
async function getTournament(ctx, item) {
  const id = getId(ctx.state.tournaments[item.key], item.key);
  const value = unwrap(await request(ctx, item.btcKey, "GET", `/api/tournaments/${id}`), "tournament");
  ctx.state.tournaments[item.key] = { ...ctx.state.tournaments[item.key], ...value };
  return value;
}
function mailBoundary(ctx) {
  if (ctx.seedMailBoundaryVerified !== true)
    fail("Referee membership/publication emits email. Runner must verify the isolated seed mail boundary first; refusing to enqueue mail without it.");
}

function operationRules(footballFormat) {
  const lawCode = { 5: "FIFA_FUTSAL_2026_27", 7: "VFF_7_433_2023", 11: "IFAB_2026_27" }[footballFormat];
  if (!lawCode) fail(`Unsupported footballFormat ${footballFormat}`);
  const futsal = footballFormat === 5;
  const values = {
    startingPlayers: footballFormat, minimumPlayers: { 5: 3, 7: 4, 11: 7 }[footballFormat],
    maxSubstitutes: futsal ? 9 : 18 - footballFormat, goalkeepers: 1, shirtNumbers: "UNIQUE_1_99",
    lineupSubmissionMinutes: 5, lineupEditMinutes: 5,
    lateLineupAuthority: "BTC xử lý ngoại lệ có lý do theo quy trình chuẩn bị trận hiện hành.",
    periods: 2, periodMinutes: { 5: 20, 7: 35, 11: 45 }[footballFormat],
    halfTimeMinutes: footballFormat === 7 ? 10 : 15,
    clockMode: futsal ? "STOPPED" : "CONTINUOUS", addedTime: futsal ? "NO_ADDED_TIME" : "REFEREE_ALLOWANCE",
    timeoutsPerPeriod: futsal ? 1 : 0, timeoutSeconds: futsal ? 60 : 0,
    substitutionMode: futsal ? "ROLLING" : "LIMITED", returnSubstitutes: futsal ? "YES" : "NO",
    maxSubstitutions: futsal ? null : footballFormat === 7 ? 7 : 5,
    substitutionOpportunities: futsal ? null : footballFormat === 7 ? 4 : 3,
    extraTimeSubstitutions: futsal ? null : 1, extraTimeOpportunities: futsal ? null : 1,
    redCardReduction: futsal ? "FUTSAL_TWO_MINUTES" : "REST_OF_MATCH",
    disciplineScope: "TOURNAMENT", suspensionStarts: "NEXT_TEAM_MATCH", cardResetPolicy: "CARRY_ALL",
    directRedSuspensionMatches: 1, secondYellowSuspensionMatches: 1,
    secondYellowAccumulation: "COUNT_FIRST", directRedYellowAccumulation: "COUNT_FIRST",
    shootoutDiscipline: "CARRY_CARDS", concurrentSanctions: "SEQUENTIAL",
    groupDrawPolicy: "ALLOW_DRAW", shootoutKicks: 5,
    complaintAnchor: "FINALIZED_AT", appealWindowHours: 24, appealAnchor: "DECISION_PUBLISHED_AT",
    appealPolicy: "Người khiếu nại sử dụng quy trình kháng nghị hiện hành trong thời hạn đã công bố.",
    complaintsBlockCompletion: "YES", completionWaitPolicy: "WAIT_DECLARED_WINDOWS",
    cancelledMatchPolicy: "REQUIRES_REPLACEMENT",
    matchInterruptionPolicy: "BTC quyết định tiếp tục hoặc xử lý sự cố qua hồ sơ hành chính có căn cứ.",
    matchCancellationPolicy: "BTC quyết định qua hồ sơ hành chính có lý do và lịch sử.",
    resultRecognitionPolicy: "Trọng tài có thẩm quyền chốt kết quả thường; BTC xử lý trường hợp ngoại lệ theo quy trình hiện có.",
    tournamentStartPolicy: "BTC_CONFIRM", tournamentCompletionPolicy: "BTC_CONFIRM",
    lateArrivalPolicy: "Trọng tài ghi nhận; BTC xử lý bằng hồ sơ sự cố theo điều lệ.",
    headToHeadPolicy: "POINTS_GOAL_DIFFERENCE_GOALS_FOR",
  };
  return { schemaVersion: 1, lawCode, modifications: null, values };
}

async function prepareCompetitions(ctx, groups = ["B", "C", "D", "A"]) {
  stateMaps(ctx);
  for (const item of ctx.manifest.tournaments.filter(row => groups.includes(row.group))) {
    const cfg = tournamentConfig(item), progress = ctx.state.competitionProgress[item.key] ??= {};
    if (!ctx.state.tournaments[item.key]) {
      const btc = account(ctx, item.btcKey);
      const schoolKey = item.institutionKey ?? btc.institutionKey;
      const schoolId = getId(institution(ctx, schoolKey), schoolKey);
      const startDate = item.startDate ?? localDate(Date.now() + (item.group === "C" ? 0 : 7) * DAY);
      const endDate = item.endDate ?? localDate(new Date(`${startDate}T00:00:00+07:00`).getTime() + 60 * DAY);
      const single = item.scope === "SINGLE_INSTITUTION";
      const input = {
        name: item.name, description: item.description ?? `Bộ kiểm thử chính thức 900 cầu thủ · Nhóm ${item.group}.`,
        location: "TP. Hồ Chí Minh", organizerName: institution(ctx, schoolKey).name ?? schoolKey,
        organizerContactName: btc.fullName ?? btc.name ?? "Ban tổ chức",
        organizerEmail: btc.email, organizerPhone: "", scope: item.scope,
        allowedInstitutionIds: single ? [schoolId] : [], allInstitutionsAllowed: !single,
        allowedInstitutionLevels: ["UNIVERSITY", "COLLEGE"], defaultMaxTeamsPerInstitution: null, institutionTeamLimits: [],
        footballFormat: cfg.footballFormat, competitionFormat: cfg.format,
        competitionConfig: { groupCountMode: cfg.hybrid ? "FIXED" : "AUTO_BY_CAPACITY", groupCount: cfg.hybrid ? 2 : null,
          groupAllocation: "BALANCED", sameInstitutionPolicy: "NONE", knockoutPairing: "GROUP_RANK",
          fixedPairingRule: "STANDARD_CROSSOVER", knockoutLegs: 1, thirdPlaceMatch: false,
          byePolicy: "AUTOMATIC", schedulingStartTime: "08:00", schedulingEndTime: "22:00" },
        roundRobinLegs: 1, maxTeamsPerGroup: cfg.hybrid ? Math.max(3, Math.ceil(cfg.field / 2)) : null,
        knockoutDecisionMethod: "PENALTIES_ONLY", extraTimeMinutes: { 5: 10, 7: 20, 11: 30 }[cfg.footballFormat],
        plannedPitchCount: 1, playableHoursPerDay: 14, minTeams: cfg.field, maxTeams: cfg.field,
        minPlayers: 18, maxPlayersPerTeam: 18, minGoalkeepers: 1, startDate, endDate,
        registrationStart: localDate(Date.now() - DAY), registrationEnd: startDate,
        eligibilityDescription: "Cầu thủ có tài khoản được xác minh, là thành viên hợp lệ của đội và đã xác nhận lời mời dự giải.",
        pointsForWin: 3, pointsForDraw: 1, pointsForLoss: 0,
        rankingCriteria: ["POINTS", "GOAL_DIFFERENCE", "GOALS_FOR", "HEAD_TO_HEAD", "LOT_DRAW"],
        advancingTeamsPerGroup: cfg.hybrid ? 2 : 1, yellowCardsForSuspension: 2, suspensionMatches: 1,
        complaintWindowHours: 24, minimumRestMinutes: 60,
        matchDurationMinutes: { 5: 40, 7: 70, 11: 90 }[cfg.footballFormat],
        forfeitPolicy: "ORGANIZER_DECISION", forfeitWinnerScore: 3, forfeitLoserScore: 0,
      };
      ctx.state.tournaments[item.key] = unwrap(await request(ctx, item.btcKey, "POST", "/api/tournaments", input), "tournament");
      await save(ctx);
    }
    let tournament = await getTournament(ctx, item);
    const path = `/api/tournaments/${tournament.id}`;
    // The create response has a legacy rules publication DTO discrepancy. Always GET canonical rules.
    if (!(tournament.rules?.publishedVersion >= 1) || !tournament.rules.publishedAt)
      fail(`${item.key}: canonical base regulations are not published`);
    if (!ctx.state.supplements[item.key]) {
      const existing = await request(ctx, item.btcKey, "GET", `${path}/regulation-operation-rules`);
      const versions = existing.versions ?? [];
      let supplement = versions.find(row => row.status === "PUBLISHED" && row.baseRegulationVersion === tournament.rules.publishedVersion);
      if (!supplement) {
        const draft = versions.find(row => row.status === "DRAFT" && row.baseRegulationVersion === tournament.rules.publishedVersion);
        supplement = draft ?? unwrap(await request(ctx, item.btcKey, "POST", `${path}/regulation-operation-rules`, {
          baseRegulationVersion: tournament.rules.publishedVersion,
          expectedRevision: versions.reduce((maximum, row) => Math.max(maximum, row.revision), 0),
          reason: "Công bố đầy đủ căn cứ tác nghiệp cho bộ kiểm thử; giữ nguyên thời lượng và kiểm soát nghiệp vụ.",
          rules: operationRules(cfg.footballFormat),
        }), "version");
        supplement = unwrap(await request(ctx, item.btcKey, "POST", `${path}/regulation-operation-rules/${supplement.revision}/publish`, {
          expectedRevision: supplement.revision,
        }), "version");
      }
      ctx.state.supplements[item.key] = supplement;
      await save(ctx);
    }
    if (item.group === "C" && !progress.registrationPeriodPrepared) {
      if (tournament.status !== "DRAFT") fail(`${item.key}: cannot replace the initial period after opening registration`);
      const periods = tournament.registrationPeriods ?? [];
      for (const period of periods) await request(ctx, item.btcKey, "DELETE", `/api/registration-periods/${period.id}`);
      const endAt = new Date(Date.now() + (ctx.registrationWindowMinutes ?? 8) * MINUTE).toISOString();
      const result = await request(ctx, item.btcKey, "POST", `${path}/registration-periods`, {
        name: "Kỳ đăng ký kiểm thử chính thức", startDate: new Date(Date.now() - MINUTE).toISOString(), endDate: endAt,
      });
      progress.registrationPeriodPrepared = true;
      progress.registrationEndsAt = result.period?.endDate ?? endAt;
      await save(ctx);
    }
    if (tournament.status === "DRAFT") {
      ctx.state.tournaments[item.key] = unwrap(await request(ctx, item.btcKey, "PUT", path, { status: "OPEN_REGISTRATION" }), "tournament");
      await save(ctx);
    }
    ctx.log(`${item.key}: ${ctx.state.tournaments[item.key].status}; ${cfg.field} teams, ${cfg.footballFormat}-a-side`);
  }
}

async function approveAndDraw(ctx, item) {
  const progress = ctx.state.competitionProgress[item.key] ??= {};
  let tournament = await getTournament(ctx, item);
  const path = `/api/tournaments/${tournament.id}`, cfg = tournamentConfig(item);
  if (tournament.status === "OPEN_REGISTRATION") {
    ctx.log(`${item.key}: waiting for the actual registration deadline ${progress.registrationEndsAt}; no forced transition`);
    await ctx.poll(async () => (await getTournament(ctx, item)).status === "REGISTRATION_CLOSED", {
      timeoutMs: (ctx.registrationWindowMinutes ?? 8) * MINUTE + 2 * MINUTE,
      intervalMs: 15_000, label: `${item.key} registration expiry`,
    });
    tournament = await getTournament(ctx, item);
  }
  if (tournament.status === "REGISTRATION_CLOSED") {
    const result = await ctx.sql("sfl_team", `SELECT id,status,submission_sequence FROM team_registrations
      WHERE tournament_id=$1 ORDER BY submission_sequence,submitted_at,id`, [tournament.id]);
    if (result.rows.length !== cfg.field) fail(`${item.key}: expected ${cfg.field} submitted registrations, found ${result.rows.length}`);
    for (const row of result.rows) {
      if (row.status === "APPROVED") continue;
      if (row.status !== "PENDING") fail(`${item.key}: cannot automatically decide ${row.id} in ${row.status}`);
      try {
        await request(ctx, item.btcKey, "PUT", `/api/registrations/${row.id}`, { status: "APPROVED", notes: "Hồ sơ kiểm thử hợp lệ đã được BTC xét duyệt theo thứ tự nộp." });
      } catch (error) {
        if (error.body?.error?.code !== "REGISTRATION_DECISION_SYNC_PENDING") throw error;
        ctx.log(`${item.key}: decision accepted for synchronization; waiting for authoritative APPROVED`);
      }
      await ctx.poll(async () => (await ctx.sql("sfl_team", "SELECT status FROM team_registrations WHERE id=$1", [row.id])).rows[0]?.status === "APPROVED", {
        timeoutMs: 60_000, intervalMs: 1500, label: `${item.key} approval synchronization`,
      });
    }
    ctx.state.tournaments[item.key] = unwrap(await request(ctx, item.btcKey, "PUT", path, { status: "ROSTER_LOCKED" }), "tournament");
    await save(ctx);
    tournament = await getTournament(ctx, item);
  }
  if (tournament.status === "ROSTER_LOCKED") {
    const publicDraw = await request(ctx, item.btcKey, "GET", `${path}/draw-public`);
    if (!publicDraw.draw) {
      const managed = await request(ctx, item.btcKey, "GET", `${path}/draw-management`);
      const versions = managed.history ?? [];
      let current = versions.find(row => row.method === "RANDOM" && ["DRAFT", "CONFIRMED"].includes(row.status));
      if (!current) current = unwrap(await request(ctx, item.btcKey, "POST", `${path}/draw-management/drafts`, {
        method: "RANDOM", groupCount: cfg.hybrid ? 2 : 1,
        maxTeamsPerGroup: cfg.hybrid ? Math.max(3, Math.ceil(cfg.field / 2)) : cfg.field,
        noSameInstitution: false,
      }), "draw");
      if (current.status === "DRAFT") await request(ctx, item.btcKey, "POST", `${path}/draw-management/confirm`, { method: "RANDOM" });
      await request(ctx, item.btcKey, "POST", `${path}/draw-management/publish`, { method: "RANDOM" });
    }
    ctx.state.tournaments[item.key] = unwrap(await request(ctx, item.btcKey, "PUT", path, { status: "PREPARING" }), "tournament");
    await save(ctx);
  }
  tournament = await getTournament(ctx, item);
  if (!["PREPARING", "IN_PROGRESS"].includes(tournament.status)) fail(`${item.key}: expected PREPARING or resumed IN_PROGRESS, found ${tournament.status}`);
  if (!progress.fixturesPublished) {
    await request(ctx, item.btcKey, "POST", `${path}/fixtures/generate`, { legs: 1 });
    await request(ctx, item.btcKey, "POST", `${path}/fixtures/validate`, {});
    await request(ctx, item.btcKey, "POST", `${path}/fixtures/publish`, {});
    progress.fixturesPublished = true;
    await save(ctx);
  }
  if (!progress.rulesApplied) {
    const candidates = await request(ctx, item.btcKey, "GET", `${path}/fixtures/operation-rules`);
    const matches = candidates.matches;
    if (!Array.isArray(matches) || !matches.length) fail(`${item.key}: no rule-binding candidates`);
    const bound = matches.map(row => ({ matchId: row.matchId ?? row.id, expectedBindingRevision: row.bindingRevision ?? 0 }));
    await request(ctx, item.btcKey, "POST", `${path}/fixtures/operation-rules/apply`, {
      supplementId: ctx.state.supplements[item.key].id, matches: bound,
      reason: "Áp dụng phiên bản quy tắc đã công bố trước khi chuẩn bị trận.",
    });
    progress.rulesApplied = true;
    await save(ctx);
  }
}

function resourcesFor(tournament, cfg, venue) {
  const half = { 5: 20, 7: 35, 11: 45 }[cfg.footballFormat];
  const timing = { halfMinutes: half, halftimeBreakMinutes: cfg.footballFormat === 7 ? 10 : 15,
    preparationBeforeMinutes: 10, transitionAfterMinutes: 10, extraTimeReserveMinutes: 0, penaltyReserveMinutes: 0 };
  const start = tournament.startDate.slice(0, 10), end = tournament.endDate.slice(0, 10);
  return {
    competitionStartDate: start, competitionEndDate: end, officialCompetitionStartDate: start, officialCompetitionEndDate: end,
    allowedWeekdays: ALL_DAYS, slots: [{ id: "official-window", label: "Khung giờ điều lệ", start: "08:00", end: "22:00" }],
    blockedDates: [], groupTiming: { ...timing }, knockoutTiming: { ...timing, penaltyReserveMinutes: 20 },
    minimumTeamRestMinutes: 60, maximumMatchesPerTeamPerDay: 1, travelBufferMinutes: 0,
    venues: [{ id: venue.id, code: venue.code, name: venue.name, location: venue.location, pitchType: cfg.footballFormat,
      active: true, weekdays: ALL_DAYS, availableFrom: "08:00", availableTo: "22:00", turnaroundMinutes: 10,
      unavailablePeriods: [], availabilityConfirmed: true, availabilityStartDate: start, availabilityEndDate: end }],
    setupRegulationVersion: tournament.rules.publishedVersion, scheduleMode: "CENTRALIZED",
    maximumRoundsPerDay: 1, requireSimultaneousGroupFinalRound: false,
  };
}

async function publishSchedules(ctx, item) {
  const progress = ctx.state.competitionProgress[item.key], tournament = await getTournament(ctx, item);
  const path = `/api/tournaments/${tournament.id}`, cfg = tournamentConfig(item);
  let context = await request(ctx, item.btcKey, "GET", `${path}/schedules/context`);
  if (context.schedulePublishedAt) { progress.schedulesPublished = true; await save(ctx); return context; }
  if (!ctx.state.venues[item.key]) {
    const venue = unwrap(await request(ctx, item.btcKey, "POST", "/api/venues", {
      name: `Sân kiểm thử chính thức ${item.key} · ${cfg.footballFormat} người`, location: "TP. Hồ Chí Minh",
      capacity: 500, surface: "ARTIFICIAL_TURF",
    }), "venue");
    ctx.state.venues[item.key] = { ...venue, code: `O900_${item.key.replace(/[^A-Za-z0-9]/g, "_")}` };
    await save(ctx);
  }
  if (!context.resources) {
    await request(ctx, item.btcKey, "PUT", `${path}/scheduling-resources`, {
      expectedRevision: null, resources: resourcesFor(tournament, cfg, ctx.state.venues[item.key]),
    });
    context = await request(ctx, item.btcKey, "GET", `${path}/schedules/context`);
  }
  const fixtures = [...context.fixtures].filter(row => !row.bye).sort((a, b) =>
    (a.stage === "GROUP" ? 0 : 1) - (b.stage === "GROUP" ? 0 : 1) ||
    (a.roundNumber ?? 0) - (b.roundNumber ?? 0) || a.id.localeCompare(b.id));
  if (!fixtures.length) fail(`${item.key}: no official fixtures to schedule`);
  // One match per date gives every potential participant ample rest, including unresolved KO branches.
  // This is explicit input to the official validator, not an alternative scheduling algorithm.
  let firstAt = Math.ceil((Date.now() + 20 * MINUTE) / MINUTE) * MINUTE;
  const hour = Number(localTime(firstAt).slice(11, 13));
  if (hour < 8) firstAt = new Date(`${localDate(firstAt)}T08:20:00+07:00`).getTime();
  if (hour >= 19) firstAt = new Date(`${localDate(firstAt + DAY)}T08:20:00+07:00`).getTime();
  const tournamentStartAt = new Date(`${tournament.startDate.slice(0, 10)}T08:20:00+07:00`).getTime();
  firstAt = Math.max(firstAt, tournamentStartAt);
  const entries = {};
  fixtures.forEach((fixture, index) => {
    const scheduledAt = firstAt + index * DAY;
    if (localDate(scheduledAt) > tournament.endDate.slice(0, 10)) fail(`${item.key}: tournament dates cannot fit the explicit schedule`);
    entries[fixture.id] = { scheduledAt: localTime(scheduledAt), durationMinutes: null,
      venue: ctx.state.venues[item.key].code, slotId: "official-window", refereeNames: [],
      notes: "Lịch kiểm thử chính thức; giờ và điều kiện nghỉ được kiểm tra bằng validator hiện hành.", locked: false };
  });
  await request(ctx, item.btcKey, "PUT", `${path}/schedules/draft`, { entries, baseSignature: context.baseSignature });
  await request(ctx, item.btcKey, "POST", `${path}/schedules/publish`, {});
  progress.schedulesPublished = true;
  progress.fixtureCount = fixtures.length;
  progress.firstKickoff = localTime(firstAt);
  await save(ctx);
  return request(ctx, item.btcKey, "GET", `${path}/schedules/context`);
}

async function assignReferees(ctx, item, competitionIndex) {
  mailBoundary(ctx);
  const progress = ctx.state.competitionProgress[item.key], tournament = await getTournament(ctx, item);
  const path = `/api/tournaments/${tournament.id}`, cfg = tournamentConfig(item);
  const refereeKeys = ctx.manifest.refereeKeys;
  if (!Array.isArray(refereeKeys) || refereeKeys.length !== 12) fail("Exactly 12 manifest refereeKeys are required");
  const teamView = await request(ctx, item.btcKey, "GET", `${path}/referee-team`);
  const members = [...(teamView.members ?? [])];
  // Two-, four- and one-person crews exercise distinct capabilities without sharing people at concurrent kickoffs.
  const crewPlan = refereeCrewPlan(cfg.format, refereeKeys);
  const selectedKeys = crewPlan.keys;
  for (const [crewIndex, key] of selectedKeys.entries()) {
    const identity = account(ctx, key), userId = getId(identity, key);
    if (members.some(member => member.userId === userId)) continue;
    const added = await request(ctx, item.btcKey, "POST", `${path}/referee-team`, {
      requestId: ctx.id(`referee-team:${item.key}:${key}`), email: identity.email, fullName: identity.fullName,
      profile: { organization: "Đội ngũ trọng tài kiểm thử chính thức", club: "", formats: [cfg.footballFormat],
        level: "CITY", experienceYears: 3, positions: [crewPlan.positions[crewIndex].code], unavailablePeriods: [], notes: "Hồ sơ kiểm thử." },
    });
    const refreshed = await request(ctx, item.btcKey, "GET", `${path}/referee-team`);
    members.splice(0, members.length, ...(refreshed.members ?? []));
    if (!members.some(member => member.userId === userId)) fail(`${item.key}: referee add did not produce canonical member ${key}`);
    void added;
  }
  let config = await request(ctx, item.btcKey, "GET", `${path}/referee-team/configuration`);
  if (!config.configuration) config = await request(ctx, item.btcKey, "PUT", `${path}/referee-team/configuration`, {
    expectedRevision: config.revision, configuration: { defaultPositions: crewPlan.positions, overrides: [], minimumRestMinutes: 60 },
  });
  let workspace = await request(ctx, item.btcKey, "GET", `${path}/referee-team/assignments`);
  const matches = workspace.matches ?? [];
  if (!matches.length) fail(`${item.key}: no published schedule assignment rows`);
  if (!ctx.state.manualRefereeMatchId && competitionIndex === 0) {
    const manual = matches.filter(row => row.fixture.homeTeamId && row.fixture.awayTeamId).at(-1);
    if (!manual) fail("No resolved match to reserve for manual real-email referee assignment");
    ctx.state.manualRefereeMatchId = manual.matchId;
    ctx.state.manualRefereeTournamentKey = item.key;
    await save(ctx);
  }
  const planned = [];
  for (const row of matches) {
    if (row.matchId === ctx.state.manualRefereeMatchId || row.isPublished) continue;
    await request(ctx, item.btcKey, "PUT", `${path}/referee-team/assignments/${row.matchId}`, {
      expectedRevision: row.revision, configurationRevision: row.configurationRevision,
      scheduleSignature: row.scheduleSignature, slots: crewPlan.positions.map((position, index) => ({
        position: position.code, refereeId: getId(account(ctx, selectedKeys[index]), selectedKeys[index]),
      })),
    });
    planned.push(row.matchId);
  }
  workspace = await request(ctx, item.btcKey, "GET", `${path}/referee-team/assignments`);
  const publish = workspace.matches.filter(row => planned.includes(row.matchId)).map(row => ({
    matchId: row.matchId, expectedRevision: row.revision, configurationRevision: row.configurationRevision, scheduleSignature: row.scheduleSignature,
  }));
  if (publish.length) await request(ctx, item.btcKey, "POST", `${path}/referee-team/assignments/publish`, {
    requestId: ctx.id(`referee-publication:${item.key}:initial`), matches: publish,
  });
  const canonical = await request(ctx, item.btcKey, "GET", `${path}/referee-team/assignments`);
  const manual = canonical.matches.find(row => row.matchId === ctx.state.manualRefereeMatchId);
  if (manual && (manual.isPublished || manual.slots.length)) fail("Manual email match acquired an assignment unexpectedly");
  if (canonical.matches.some(row => row.matchId !== ctx.state.manualRefereeMatchId && row.status !== "PUBLISHED"))
    fail(`${item.key}: some required referee crews remain unpublished or conflicted`);
  progress.refereesPublished = true;
  progress.crewAccounts = crewPlan.positions.map((position, index) => ({
    accountKey: selectedKeys[index], position: position.code, capabilities: position.capabilities,
  }));
  progress.assignments = canonical.matches.map(row => ({ matchId: row.matchId, status: row.status,
    refereeIds: row.slots.map(slot => slot.refereeId), scheduledDate: row.schedule.scheduledDate,
    homeTeamId: row.fixture.homeTeamId, awayTeamId: row.fixture.awayTeamId }));
  await save(ctx);
}

async function advanceScheduledCompetitions(ctx) {
  stateMaps(ctx);
  const competitions = ctx.manifest.tournaments.filter(row => row.group === "C");
  if (competitions.length !== 3) fail("Expected three group C competitions");
  for (const [index, item] of competitions.entries()) {
    await approveAndDraw(ctx, item);
    await publishSchedules(ctx, item);
    await assignReferees(ctx, item, index);
    ctx.log(`${item.key}: official fixture/schedule published; referee crews published except the reserved manual match`);
  }
}

async function prepareMatchSamples(ctx) {
  stateMaps(ctx);
  const competitions = ctx.manifest.tournaments.filter(row => row.group === "C");
  for (const item of competitions) {
    if (ctx.state.matchSamples[item.key]?.confirmed) {
      await startSampleTournament(ctx, item);
      continue;
    }
    const cfg = tournamentConfig(item), tournament = await getTournament(ctx, item);
    const path = `/api/tournaments/${tournament.id}`;
    const workspace = await request(ctx, item.btcKey, "GET", `${path}/referee-team/assignments`);
    const row = workspace.matches.find(match => match.status === "PUBLISHED" && match.fixture.homeTeamId && match.fixture.awayTeamId
      && Date.parse(match.schedule.scheduledDate) > Date.now() + 6 * MINUTE);
    if (!row) fail(`${item.key}: no published, resolved fixture before its real lineup deadline`);
    const refereeId = row.slots.find(slot => slot.position === "REFEREE")?.refereeId;
    const refereeKey = ctx.manifest.refereeKeys.find(key => getId(account(ctx, key), key) === refereeId);
    if (!refereeKey) fail(`${item.key}: could not resolve final referee account key`);
    for (const teamId of [row.fixture.homeTeamId, row.fixture.awayTeamId]) {
      const teamKey = item.teamKeys.find(key => getId(team(ctx, key), key) === teamId);
      if (!teamKey) fail(`${item.key}: match participant is outside the manifest team field`);
      const cap = captainKey(ctx, teamKey);
      let view = await request(ctx, cap, "GET", `/api/matches/${row.matchId}/squads/${teamId}`);
      const missing = view.rules?.missing?.LINEUP ?? [];
      if (missing.length) fail(`${item.key}: lineup policy is incomplete: ${missing.join(", ")}`);
      if (view.squad.status !== "SUBMITTED") {
        const eligible = view.roster.players.filter(player => player.eligible);
        const goalkeeper = eligible.find(player => player.isGoalkeeper || player.position === "GK");
        if (!goalkeeper) fail(`${item.key}/${teamKey}: no eligible goalkeeper in official roster`);
        const ordered = [goalkeeper, ...eligible.filter(player => player.id !== goalkeeper.id)];
        const maximum = cfg.footballFormat + Number(view.rules.rules.values.maxSubstitutes);
        if (ordered.length < cfg.footballFormat) fail(`${item.key}/${teamKey}: insufficient eligible roster`);
        const entries = ordered.slice(0, maximum).map((player, index) => ({
          playerId: player.id, jerseyNumber: player.jerseyNumber ?? player.jerseyNumberSnapshot ?? index + 1,
          position: index === 0 ? "GK" : player.position === "GK" ? "DEF" : player.position ?? "DEF",
          isStarting: index < cfg.footballFormat,
        }));
        await request(ctx, cap, "PUT", `/api/matches/${row.matchId}/squads/${teamId}`, {
          expectedRevision: view.squad.revision, entries, submit: true,
        });
        view = await request(ctx, cap, "GET", `/api/matches/${row.matchId}/squads/${teamId}`);
      }
      if (!view.squad.valid) fail(`${item.key}/${teamKey}: submitted squad is not valid`);
      if (!view.squad.reviewedAt) await request(ctx, refereeKey, "POST", `/api/matches/${row.matchId}/squads/${teamId}/review`, {
        expectedRevision: view.squad.revision, action: "APPROVE", note: "Kiểm tra đội hình hợp lệ trước trận qua quy trình chính thức.",
      });
    }
    const preparation = await request(ctx, refereeKey, "GET", `/api/matches/${row.matchId}/preparation`);
    if (!preparation.preparation?.ready) fail(`${item.key}: two reviewed squads did not produce readiness`);
    const confirmed = await request(ctx, refereeKey, "PUT", `/api/matches/${row.matchId}/referee-status`, { status: "LINEUP_CONFIRMED" });
    ctx.state.matchSamples[item.key] = { matchId: row.matchId, refereeKey, confirmed: true,
      scheduledDate: row.schedule.scheduledDate, matchStatus: confirmed.match?.status,
      note: "Đội hình đã gửi/kiểm tra. Chưa start clock, ghi sự kiện, kết quả hoặc biên bản." };
    await save(ctx);
    await startSampleTournament(ctx, item);
    ctx.log(`${item.key}: sample ${row.matchId} LINEUP_CONFIRMED; BTC started tournament operations, kickoff still requires real scheduled time`);
  }
}

async function startSampleTournament(ctx, item) {
  const tournament = await getTournament(ctx, item);
  if (tournament.status === "PREPARING") {
    const result = await request(ctx, item.btcKey, "POST", `/api/tournaments/${tournament.id}/operations/start`, {});
    ctx.state.tournaments[item.key] = { ...ctx.state.tournaments[item.key], ...unwrap(result, "tournament") };
  } else if (tournament.status !== "IN_PROGRESS") {
    fail(`${item.key}: cannot open operations from ${tournament.status}`);
  }
  ctx.state.matchSamples[item.key].operationsStarted = true;
  ctx.state.matchSamples[item.key].note = "Đội hình đã gửi/kiểm tra, BTC đã mở điều hành giải. Chưa start clock, ghi sự kiện, kết quả hoặc biên bản; không bỏ kiểm tra giờ kickoff.";
  await save(ctx);
}

module.exports = { prepareCompetitions, advanceScheduledCompetitions, prepareMatchSamples };
