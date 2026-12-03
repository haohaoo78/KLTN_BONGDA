import type { DrawVersion, FixturePublication, Match, KnockoutBracketSlot, TournamentRules } from "../api/competition";
import type { DemoFixture, DemoPublishedAllocation, DrawTestState } from "./drawTestStorage";

export type OfficialFixtureResult = {
  homeScore: number | null;
  awayScore: number | null;
  homeExtraTimeScore?: number | null;
  awayExtraTimeScore?: number | null;
  homePenaltyScore?: number | null;
  awayPenaltyScore?: number | null;
};

export type OfficialFixtureMatch = Pick<Match, "id" | "stage" | "groupId" | "roundNumber" | "leg" | "homeTeamId" | "awayTeamId" | "status" | "matchDate" | "venue"> & {
  groupName?: string | null;
  resultStatus?: string | null;
  result?: OfficialFixtureResult | null;
  winnerTeamId?: string | null;
  forfeit?: boolean;
  slotType?: string | null;
  report?: {
    status: string;
    attendance: number | null;
    weather: string | null;
    notes: string | null;
    homeScoreAtHalfTime: number | null;
    awayScoreAtHalfTime: number | null;
    submittedAt: string | null;
    reviewNote: string | null;
  } | null;
};

export type OfficialFixtureDetail = {
  position?: number;
  homeSourceId?: string;
  awaySourceId?: string;
  status?: string;
  resultStatus?: string | null;
  winnerTeamId?: string | null;
  forfeit?: boolean;
  slotType?: string | null;
  result?: OfficialFixtureResult;
  report?: OfficialFixtureMatch["report"];
};

type Input = {
  tournamentId: string;
  drawVersion: DrawVersion;
  format: DemoPublishedAllocation["format"];
  rules: Pick<TournamentRules, "advancingTeamsPerGroup" | "roundRobinLegs">;
  fixtureStages: FixturePublication[];
  matches: OfficialFixtureMatch[];
  bracket: KnockoutBracketSlot[];
  groupNames: Map<string, string>;
};

export type OfficialFixturePresentation = {
  state: DrawTestState;
  details: Record<string, OfficialFixtureDetail>;
  qualifiers: Record<string, Record<number, string>>;
};

export function buildOfficialFixturePresentation(input: Input): OfficialFixturePresentation {
  const { tournamentId, drawVersion, format, rules, fixtureStages, matches, bracket, groupNames } = input;
  const orderedGroups = drawVersion.groups.map((group) => [...group.assignments].sort((a, b) => a.position - b.position));
  const teamIds = orderedGroups.flatMap((group) => group.map((assignment) => assignment.teamId));
  const slots = format === "KNOCKOUT"
    ? Array.from({ length: 2 ** Math.ceil(Math.log2(Math.max(2, teamIds.length))) }, (_, index) => orderedGroups[0]?.find((assignment) => assignment.position === index + 1)?.teamId ?? null)
    : teamIds;
  const slotByMatch = new Map(bracket.filter((slot) => slot.matchId).map((slot) => [slot.matchId!, slot]));
  const slotById = new Map(bracket.map((slot) => [slot.id, slot]));
  const maxRound = Math.max(1, ...bracket.map((slot) => slot.roundNumber));
  const label = (round: number) => round === maxRound ? "Chung kết" : round === maxRound - 1 ? "Bán kết" : round === maxRound - 2 ? "Tứ kết" : `Vòng ${2 ** (maxRound - round + 1)}`;
  const source = (slot: KnockoutBracketSlot | undefined, side: "home" | "away") => {
    const qualification = side === "home" ? slot?.homeQualification : slot?.awayQualification;
    if (qualification) return `${qualification.groupRank === 1 ? "Nhất" : qualification.groupRank === 2 ? "Nhì" : `Hạng ${qualification.groupRank}`} ${groupNames.get(qualification.groupId) ?? "bảng"}`;
    const parentId = side === "home" ? slot?.homeSourceSlotId : slot?.awaySourceSlotId;
    const parent = parentId ? slotById.get(parentId) : undefined;
    return parent ? `${(side === "home" ? slot?.homeSourceOutcome : slot?.awaySourceOutcome) === "LOSER" ? "Thua" : "Thắng"} trận ${(parent.matchId ?? parent.id).slice(0, 8).toUpperCase()}` : undefined;
  };
  const fixtures: DemoFixture[] = matches.map((match) => {
    const slot = slotByMatch.get(match.id);
    return {
      id: match.id,
      stage: match.stage ?? "GROUP",
      groupName: match.groupName ?? (match.groupId ? groupNames.get(match.groupId) : undefined),
      round: slot ? slot.slotType === "THIRD_PLACE" ? "Tranh hạng ba" : label(slot.roundNumber) : `Vòng ${match.roundNumber ?? 1}`,
      roundNumber: match.roundNumber ?? 1,
      leg: match.leg ?? 1,
      homeTeamId: match.homeTeamId,
      awayTeamId: match.awayTeamId,
      homeSource: source(slot, "home"),
      awaySource: source(slot, "away"),
    };
  });
  for (const slot of bracket.filter((item) => !item.matchId)) fixtures.push({
    id: slot.id,
    stage: "KNOCKOUT",
    round: slot.slotType === "THIRD_PLACE" ? "Tranh hạng ba" : label(slot.roundNumber),
    roundNumber: slot.roundNumber,
    homeTeamId: slot.homeTeamId,
    awayTeamId: slot.awayTeamId,
    homeSource: source(slot, "home") ?? (slot.homeQualification ? undefined : "BYE"),
    awaySource: source(slot, "away") ?? (slot.awayQualification ? undefined : "BYE"),
    bye: true,
  });
  const allocation: DemoPublishedAllocation = {
    method: drawVersion.method === "MANUAL" ? "MANUAL" : "RANDOM",
    format,
    teamIds,
    slots,
    teamsPerGroup: format === "KNOCKOUT" ? [slots.length] : orderedGroups.map((group) => group.length),
    groupCount: orderedGroups.length,
    qualifiersPerGroup: rules.advancingTeamsPerGroup,
    extraQualificationSlots: 0,
    publishedAt: drawVersion.publishedAt ?? drawVersion.createdAt,
  };
  const publishedAt = fixtureStages.map((stage) => stage.publishedAt).filter((value): value is string => Boolean(value)).sort().at(-1) ?? null;
  const state: DrawTestState = {
    version: 1,
    tournamentId,
    configuration: null,
    publication: allocation,
    fixtures,
    fixturesPublishedAt: publishedAt,
    directSession: null,
    completedSteps: { step3: true, step4: fixtureStages.length > 0 },
    currentStep: 5,
    updatedAt: publishedAt ?? drawVersion.createdAt,
  };

  const details: Record<string, OfficialFixtureDetail> = {};
  for (const match of matches) details[match.id] = {
    status: match.status,
    resultStatus: match.resultStatus,
    winnerTeamId: match.winnerTeamId,
    forfeit: match.forfeit,
    slotType: match.slotType,
    ...(match.resultStatus === "APPROVED" && match.result?.homeScore != null && match.result.awayScore != null ? { result: match.result } : {}),
    report: match.report,
  };
  for (const slot of bracket) details[slot.matchId ?? slot.id] = {
    ...details[slot.matchId ?? slot.id],
    position: slot.position,
    homeSourceId: bracket.find((parent) => parent.id === slot.homeSourceSlotId)?.matchId ?? slot.homeSourceSlotId ?? undefined,
    awaySourceId: bracket.find((parent) => parent.id === slot.awaySourceSlotId)?.matchId ?? slot.awaySourceSlotId ?? undefined,
    status: slot.matchStatus ?? (slot.status === "BYE" || !slot.matchId ? "BYE" : details[slot.matchId]?.status ?? "UNSCHEDULED"),
    winnerTeamId: slot.winnerTeamId ?? details[slot.matchId ?? slot.id]?.winnerTeamId ?? null,
    slotType: slot.slotType,
  };

  const qualifiers: Record<string, Record<number, string>> = {};
  for (const slot of bracket) for (const side of ["home", "away"] as const) {
    const qualification = side === "home" ? slot.homeQualification : slot.awayQualification;
    const teamId = side === "home" ? slot.homeTeamId : slot.awayTeamId;
    if (qualification && teamId) (qualifiers[groupNames.get(qualification.groupId) ?? ""] ??= {})[qualification.groupRank] = teamId;
  }
  return { state, details, qualifiers };
}
