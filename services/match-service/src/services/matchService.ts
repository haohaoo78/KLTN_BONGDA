import { randomUUID } from "node:crypto";
import type {
  Match,
  MatchCreateInput,
  MatchUpdateInput,
  MatchResult,
  MatchResultCreateInput,
  MatchResultCorrectionRequest,
  Standing,
  StandingUpdateInput,
  MatchStatus,
} from "../models/match";
import { AppError } from "../lib/errors";
import { assertKickoffReached } from "./matchKickoff";
import {
  findMatchById,
  listMatches,
  createMatch,
  updateMatch,
  deleteMatch,
  findMatchResultByMatchId,
  recordMatchResultAndRecalculate,
  listStandings,
  findStanding,
  createResultCorrectionRequest as createCorrectionRequestRecord,
  findResultCorrectionRequest,
  listResultCorrectionRequests,
  reviewResultCorrectionRequest as reviewCorrectionRequestRecord,
} from "../repositories/matchRepository";
import { assertResultRulePolicy, getEffectiveMatchRules } from "./matchOperationRulesService";
import { validateMatchScore } from "./matchResultValidation";
import { getPool } from "../lib/db";
import { administrativeContext, decideAdministrativeCase, forfeitIncidentEligible } from "../repositories/matchAdministrationRepository";

// Workflow state transitions
const validTransitions: Record<MatchStatus, MatchStatus[]> = {
  UNSCHEDULED: ["SCHEDULED", "CANCELLED"],
  SCHEDULED: ["LINEUP_CONFIRMED", "CANCELLED", "POSTPONED"],
  LINEUP_CONFIRMED: ["IN_PROGRESS", "CANCELLED", "POSTPONED"],
  IN_PROGRESS: ["FINISHED", "CANCELLED", "POSTPONED"],
  FINISHED: ["VERIFIED", "CANCELLED"],
  VERIFIED: ["LOCKED"],
  LOCKED: [],
  CANCELLED: [],
  POSTPONED: ["SCHEDULED"],
};

export function canTransition(from: MatchStatus, to: MatchStatus): boolean {
  return validTransitions[from]?.includes(to) ?? false;
}

// Matches
export async function getMatch(id: string): Promise<Match> {
  const match = await findMatchById(id);
  if (!match) {
    throw new AppError(404, "Match not found", "MATCH_NOT_FOUND");
  }
  return match;
}

export async function getMatches(
  tournamentId: string,
  limit: number,
  offset: number,
  status?: string,
): Promise<{ items: Match[]; total: number }> {
  return listMatches(tournamentId, limit, offset, status);
}

export async function createNewMatch(input: MatchCreateInput): Promise<Match> {
  if (input.homeTeamId === input.awayTeamId) {
    throw new AppError(400, "Home and away teams must be different", "SAME_TEAMS");
  }

  if (new Date(input.matchDate) < new Date()) {
    throw new AppError(400, "Match date must be in the future", "INVALID_DATE");
  }

  return createMatch(input);
}

export async function updateMatchInfo(id: string, input: MatchUpdateInput, actorId?:string): Promise<Match> {
  const existing = await findMatchById(id);
  if (!existing) {
    throw new AppError(404, "Match not found", "MATCH_NOT_FOUND");
  }
  if(input.status==="LINEUP_CONFIRMED"||existing.status==="LINEUP_CONFIRMED"&&input.status==="SCHEDULED")throw new AppError(409,"Cần dùng quy trình kiểm tra đội hình hoặc mở lại chuẩn bị có lý do.","MATCH_LINEUPS_WORKFLOW_REQUIRED");

  if (input.status && !canTransition(existing.status, input.status)) {
    throw new AppError(400, `Cannot transition from ${existing.status} to ${input.status}`, "INVALID_STATUS_TRANSITION");
  }
  if (input.status && ["IN_PROGRESS", "FINISHED", "VERIFIED", "LOCKED"].includes(input.status)) {
    throw new AppError(409, "Trạng thái này chỉ được cập nhật qua đồng hồ trận và quy trình xác nhận kết quả.", "MATCH_CLOCK_ACTION_REQUIRED");
  }

  if (input.status && input.status !== "SCHEDULED" && (!existing.homeTeamId || !existing.awayTeamId)) {
    throw new AppError(409, "Chưa thể điều hành trận khi chưa xác định đủ hai đội", "BRACKET_TEAMS_UNRESOLVED");
  }

  if (input.status === "IN_PROGRESS") {
    assertKickoffReached(existing.matchDate);
  }

  if (existing.status === "LOCKED") {
    throw new AppError(400, "Cannot update locked match", "MATCH_LOCKED");
  }

  if (input.matchDate && new Date(input.matchDate) < new Date()) {
    throw new AppError(400, "Match date must be in the future", "INVALID_DATE");
  }

  const updated = await updateMatch(id, input,existing.status,actorId);
  if (!updated) {
    throw new AppError(404, "Match not found", "MATCH_NOT_FOUND");
  }
  return updated;
}

export async function removeMatch(id: string): Promise<void> {
  const existing = await findMatchById(id);
  if (!existing) {
    throw new AppError(404, "Match not found", "MATCH_NOT_FOUND");
  }

  const result = await findMatchResultByMatchId(id);
  if (result) {
    throw new AppError(400, "Cannot delete match with recorded result", "MATCH_HAS_RESULT");
  }

  await deleteMatch(id);
}

// Match Results
export async function getMatchResult(matchId: string): Promise<MatchResult> {
  const result = await findMatchResultByMatchId(matchId);
  if (!result) {
    throw new AppError(404, "Match result not found", "RESULT_NOT_FOUND");
  }
  return result;
}

export async function recordMatchResult(
  input: MatchResultCreateInput,
  recordedBy: string,
): Promise<MatchResult> {
  validateMatchScore(input);
  const match = await getMatch(input.matchId);
  if (!match.homeTeamId || !match.awayTeamId) {
    throw new AppError(409, "Chưa thể nhập kết quả khi chưa xác định đủ hai đội", "BRACKET_TEAMS_UNRESOLVED");
  }
  if (match.status === "UNSCHEDULED") {
    throw new AppError(409, "A match must be scheduled before recording a result", "MATCH_UNSCHEDULED");
  }
  assertResultRulePolicy(await getEffectiveMatchRules(input.matchId), input);
  return recordMatchResultAndRecalculate(input, recordedBy);
}

export async function decideMatchForfeit(
  matchId: string,
  forfeitingTeamId: string,
  reason: string,
  decidedBy: string,
): Promise<{ decision: Record<string, unknown>; result: MatchResult; alreadyApplied: boolean; notificationFailures: string[] }> {
  const match = await getMatch(matchId);
  if (![match.homeTeamId, match.awayTeamId].includes(forfeitingTeamId)) {
    throw new AppError(400, "The forfeiting team must be part of this match", "MATCH_TEAM_MISMATCH");
  }
  const normalizedReason = reason.trim();
  if (normalizedReason.length < 10 || normalizedReason.length > 2000) {
    throw new AppError(400, "Forfeit reason must contain 10–2000 characters", "FORFEIT_REASON_REQUIRED");
  }
  const cases = (await getPool().query(
    "SELECT id,kind,evidence,description,version FROM match_administrative_cases WHERE match_id=$1 AND resolved_at IS NULL ORDER BY created_at DESC",
    [matchId],
  )).rows as Array<{ id: string; kind: string; evidence: string | null; description: string; version: number }>;
  const incident = cases.find((item) => {
    if (!forfeitIncidentEligible(item.kind) || !item.evidence) return false;
    try {
      const evidence = JSON.parse(item.evidence) as { teamId?: unknown; snapshot?: { teamId?: unknown } };
      return (evidence.teamId ?? evidence.snapshot?.teamId) === forfeitingTeamId;
    } catch {
      return false;
    }
  });
  if (!incident) throw new AppError(409, "Ghi nhận walkover qua hồ sơ hành chính Bước 7; quyết định phải gắn với chứng cứ và loại vi phạm cụ thể.", "FORFEIT_CASE_REQUIRED");
  const current = await administrativeContext(matchId);
  const outcome = await decideAdministrativeCase(matchId, incident.id, decidedBy, {
    requestId: randomUUID(),
    expectedVersion: incident.version,
    expectedMatchRevision: current.revision,
    expectedClockVersion: current.clockVersion,
    action: "FORFEIT",
    basis: incident.description,
    reason: normalizedReason,
    forfeitingTeamId,
  });
  const result = await findMatchResultByMatchId(matchId);
  if (!result) throw new AppError(500, "Administrative forfeit completed without an official result", "FORFEIT_RESULT_INCONSISTENT");
  return { decision: outcome.decision, result, alreadyApplied: outcome.alreadyApplied, notificationFailures: [] };
}

export async function requestMatchResultCorrection(
  matchId: string,
    input: import('../models/match').MatchCorrectionProposal,
  reason: string,
  requestedBy: string,
): Promise<MatchResultCorrectionRequest> {
  validateMatchScore(input);
  if (reason.trim().length < 10 || reason.trim().length > 2000) {
    throw new AppError(400, "Correction reason must be between 10 and 2000 characters", "CORRECTION_REASON_REQUIRED");
  }
  assertResultRulePolicy(await getEffectiveMatchRules(matchId),input,true);
  return createCorrectionRequestRecord({ matchId, proposal: input, reason, requestedBy });
}

export async function getMatchResultCorrectionRequest(id: string): Promise<MatchResultCorrectionRequest> {
  const request = await findResultCorrectionRequest(id);
  if (!request) throw new AppError(404, "Correction request not found", "CORRECTION_REQUEST_NOT_FOUND");
  return request;
}

export async function getTournamentResultCorrectionRequests(tournamentId: string, status?: string): Promise<MatchResultCorrectionRequest[]> {
  if (status && !["PENDING", "APPROVED", "REJECTED"].includes(status)) {
    throw new AppError(400, "Invalid correction request status", "INVALID_STATUS");
  }
  return listResultCorrectionRequests(tournamentId, status);
}

export async function decideMatchResultCorrectionRequest(
  id: string,
  decision: "APPROVED" | "REJECTED",
  reviewerId: string,
  reviewReason: string,
): Promise<MatchResultCorrectionRequest> {
  return reviewCorrectionRequestRecord(id, decision, reviewerId, reviewReason);
}

// Standings
export async function getStandings(tournamentId: string): Promise<Standing[]> {
  return listStandings(tournamentId);
}

export async function getStanding(tournamentId: string, teamId: string): Promise<Standing> {
  const standing = await findStanding(tournamentId, teamId);
  if (!standing) {
    throw new AppError(404, "Standing not found", "STANDING_NOT_FOUND");
  }
  return standing;
}
