import { AppError } from "../lib/errors";
import { isRosterGoalkeeper } from "@sfl/shared";
import { getTournamentRegistrationReviewState, getLockedRosterAdditionEligibility } from "../lib/teamAuthorization";
import { getAcceptedTournamentInvitations, markTournamentInvitationsWithdrawn } from "../repositories/tournamentInvitationRepository";
import {
  createRegistrationChangeRequest, decideRegistrationChangeRequest, finalizeRegistrationChangeRequest,
  getChangeRequestRegistration, getRegistrationChangeRequestById, resetRegistrationChangeDecision, listRegistrationChangeRequests, type RegistrationChangeKind,
} from "../repositories/teamRegistrationChangeRequestRepository";
import { releaseTournamentInvitationParticipation } from "../lib/teamAuthorization";
import { syncApprovedRegistrationPlayerClaims } from "../lib/teamAuthorization";
import { listApprovedRegistrationPlayerClaims } from "../repositories/teamRepository";

function rosterEntry(invite: Record<string, unknown>) {
  return {
    playerId: String(invite.player_id), fullName: invite.full_name ?? null,
    studentId: invite.student_id ?? null, competitionRole: invite.competition_role,
    lineupRole: invite.lineup_role, isGoalkeeper: invite.is_goalkeeper === true,
    proposedJerseyNumber: invite.proposed_jersey_number ?? null, position: invite.position_snapshot ?? null,
    invitationId: String(invite.id),
  };
}

export async function requestRegistrationChange(input: {
  registrationId: string; requestedBy: string; kind: RegistrationChangeKind; reason: string; playerIds: string[];
}) {
  const registration = await getChangeRequestRegistration(input.registrationId);
  if (!registration) throw new AppError(404,"Không tìm thấy hồ sơ đăng ký","REGISTRATION_NOT_FOUND");
  if (registration.status !== "APPROVED") throw new AppError(409,"Chỉ hồ sơ APPROVED mới được đề xuất thay đổi","REGISTRATION_NOT_APPROVED");
  if (!input.reason.trim() || input.reason.length > 2000) throw new AppError(400,"Cần nhập lý do (tối đa 2000 ký tự)","CHANGE_REASON_REQUIRED");
  if (!input.playerIds.length || input.playerIds.length > 40 || new Set(input.playerIds).size !== input.playerIds.length) throw new AppError(400,"Danh sách cầu thủ không hợp lệ","INVALID_PROPOSED_ROSTER");
  const state = await getTournamentRegistrationReviewState(String(registration.tournament_id));
  const locked = ["ROSTER_LOCKED","PREPARING","IN_PROGRESS"].includes(state.status);
  if (input.kind === "APPROVED_AMENDMENT" && !["OPEN_REGISTRATION","REGISTRATION_CLOSED"].includes(state.status)) throw new AppError(409,"Chỉ được đề xuất chỉnh sửa hồ sơ trước khi giải khóa roster","ROSTER_LOCKED");
  if (input.kind === "LOCKED_PLAYER_ADDITION" && !locked) throw new AppError(409,"Yêu cầu bổ sung ngoại lệ chỉ dùng sau khi roster đã khóa và giải chưa kết thúc","ROSTER_NOT_LOCKED");
  const accepted = await getAcceptedTournamentInvitations(String(registration.team_id), String(registration.tournament_id), input.playerIds);
  if (accepted.length !== input.playerIds.length) throw new AppError(409,"Chỉ được chọn cầu thủ đã xác nhận lời mời cho giải này","ROSTER_INVITATION_NOT_ACCEPTED");
  const proposed = accepted.map(rosterEntry);
  const officialRoster = Array.isArray(registration.submitted_roster) ? registration.submitted_roster as Array<Record<string, unknown>> : [];
  const oldSet = new Set(officialRoster.map((x) => String(x.playerId ?? x.player_id ?? "")));
  const newSet = new Set(input.playerIds);
  if (oldSet.size === newSet.size && [...oldSet].every((id) => newSet.has(id))) throw new AppError(409,"Đề xuất không làm thay đổi roster hiện tại","ROSTER_CHANGE_HAS_NO_CHANGES");
  const minPlayers=state.minPlayers ?? 1, maxPlayers=state.maxPlayersPerTeam ?? 40, minGoalkeepers=state.minGoalkeepers ?? 0;
  if (proposed.length < minPlayers || proposed.length > maxPlayers) throw new AppError(409,`Roster đề xuất phải có từ ${minPlayers} đến ${maxPlayers} cầu thủ đã xác nhận`,"ROSTER_SIZE_INVALID");
  const rosterForRules = input.kind === "LOCKED_PLAYER_ADDITION"
    ? [...officialRoster, ...proposed.filter(player => !oldSet.has(player.playerId))]
    : proposed;
  if (rosterForRules.filter(player => isRosterGoalkeeper(player.position, player.isGoalkeeper)).length < minGoalkeepers) {
    throw new AppError(409,`Roster đề xuất cần tối thiểu ${minGoalkeepers} thủ môn đã xác nhận`,"ROSTER_GOALKEEPERS_INVALID");
  }
  if (input.kind === "LOCKED_PLAYER_ADDITION") {
    const officialIds = oldSet;
    const addedIds = input.playerIds.filter((id) => !officialIds.has(id));
    if (addedIds.length !== 1) throw new AppError(409,"Chỉ được bổ sung đúng một cầu thủ mới","LOCKED_ROSTER_ADDITION_ONLY");
    const eligibility = await getLockedRosterAdditionEligibility(String(registration.tournament_id), addedIds);
    if (!eligibility.eligible) throw new AppError(409,eligibility.reason ?? "Không còn đủ điều kiện bổ sung cầu thủ","LOCKED_ROSTER_ADDITION_NOT_ALLOWED");
    if ((eligibility.alreadyAppearedPlayerIds ?? []).length) throw new AppError(409,"Cầu thủ đã xuất hiện trong trận đấu đã diễn ra","PLAYER_ALREADY_APPEARED");
  }
  return createRegistrationChangeRequest({
    registrationId: input.registrationId, requestKind: input.kind, requestedBy: input.requestedBy,
    reason: input.reason, proposedRoster: proposed, expectedVersion: Number(registration.version),
  });
}

export async function getTournamentRegistrationChangeRequests(tournamentId: string) {
  return listRegistrationChangeRequests(tournamentId);
}

export async function decideRegistrationChange(input: { id:string; actorId:string; decision:"APPROVED"|"REJECTED"; note:string }) {
  const existing = await getRegistrationChangeRequestById(input.id);
  if (!existing) throw new AppError(404,"Không tìm thấy yêu cầu thay đổi","CHANGE_REQUEST_NOT_FOUND");
  const started = await decideRegistrationChangeRequest(input);
  const registration = await getChangeRequestRegistration(started.registrationId);
  if (!registration) throw new AppError(404,"Hồ sơ đăng ký không còn tồn tại","REGISTRATION_NOT_FOUND");
  let completed;
  try {
    const approveBefore = input.decision === "APPROVED" && started.status !== "APPROVED"
      ? await validateApprovalEligibility(started, String(registration.tournament_id))
      : null;
    completed = await finalizeRegistrationChangeRequest({
      ...input, actorId: started.decidedBy ?? input.actorId, note: started.decisionNote ?? input.note, approveBefore,
    });
  } catch (error) {
    if (input.decision === "APPROVED") {
      await resetRegistrationChangeDecision(input.id, input.actorId, error instanceof AppError ? error.message : "Chưa thể lưu phê duyệt danh sách.");
    }
    throw error;
  }
  const registrationAfter = await getChangeRequestRegistration(completed.registrationId);
  if (completed.status === "APPROVED" && registrationAfter?.status === "APPROVED") {
    await syncApprovedRegistrationPlayerClaims(await listApprovedRegistrationPlayerClaims(completed.registrationId));
  }
  const previousIds = new Set(started.previousRoster.map((x) => String(x.playerId ?? x.player_id ?? "")).filter(Boolean));
  const proposedIds = new Set(started.proposedRoster.map((x) => String(x.playerId ?? x.player_id ?? "")).filter(Boolean));
  const releasedPlayerIds = input.decision === "APPROVED"
    ? [...previousIds].filter((id) => !proposedIds.has(id))
    : [...proposedIds].filter((id) => !previousIds.has(id));
  const officialIds = new Set<string>((Array.isArray(registrationAfter?.submitted_roster) ? registrationAfter.submitted_roster : [])
    .map((entry: Record<string, unknown>) => String(entry.playerId ?? entry.player_id ?? "")));
  const excludedIds = releasedPlayerIds.filter(id => !officialIds.has(id));
  const invitations = registrationAfter && excludedIds.length
    ? await getAcceptedTournamentInvitations(String(registrationAfter.team_id),String(registrationAfter.tournament_id),excludedIds)
    : [];
  const excludedSnapshot = input.decision === "APPROVED" ? started.previousRoster : started.proposedRoster;
  const invitationByPlayer = new Map(excludedSnapshot.map(entry => [String(entry.playerId ?? entry.player_id), entry.invitationId]));
  const invitationIds = invitations.filter(item => {
    const originalId = invitationByPlayer.get(String(item.player_id));
    return originalId ? String(item.id) === String(originalId)
      : Boolean(completed.decidedAt && new Date(item.created_at).getTime() <= Date.parse(completed.decidedAt));
  }).map(item => String(item.id));
  for (const invitationId of invitationIds) await releaseTournamentInvitationParticipation(invitationId);
  await markTournamentInvitationsWithdrawn(invitationIds);
  return completed;
}

async function validateApprovalEligibility(request: {
  requestKind: RegistrationChangeKind; previousRoster: Array<Record<string, unknown>>;
  proposedRoster: Array<Record<string, unknown>>;
}, knownTournamentId?: string) {
  const tournamentId = knownTournamentId;
  if (!tournamentId) throw new AppError(409,"Không thể xác minh giải đấu của yêu cầu","CHANGE_REQUEST_CONTEXT_MISSING");
  const state = await getTournamentRegistrationReviewState(tournamentId);
  const locked = ["ROSTER_LOCKED","PREPARING","IN_PROGRESS"].includes(state.status);
  if (request.requestKind === "APPROVED_AMENDMENT" && !["OPEN_REGISTRATION","REGISTRATION_CLOSED"].includes(state.status)) throw new AppError(409,"Roster đã khóa trong lúc BTC xử lý yêu cầu","ROSTER_LOCKED");
  if (request.proposedRoster.length < (state.minPlayers ?? 1) || request.proposedRoster.length > (state.maxPlayersPerTeam ?? 40)) {
    throw new AppError(409, "Danh sách đề xuất không còn đúng giới hạn số cầu thủ của giải.", "ROSTER_SIZE_INVALID");
  }
  if (request.proposedRoster.filter(player => isRosterGoalkeeper(player.position, player.isGoalkeeper)).length < (state.minGoalkeepers ?? 0)) {
    throw new AppError(409, "Danh sách đề xuất không còn đủ số thủ môn theo điều lệ.", "ROSTER_GOALKEEPERS_INVALID");
  }
  if (request.requestKind === "LOCKED_PLAYER_ADDITION") {
    const officialIds = new Set(request.previousRoster.map((x) => String(x.playerId ?? x.player_id ?? "")));
    const ids = request.proposedRoster.map((x) => String(x.playerId ?? x.player_id ?? "")).filter((id) => !officialIds.has(id));
    const check = await getLockedRosterAdditionEligibility(tournamentId, ids);
    if (!check.eligible || (check.alreadyAppearedPlayerIds ?? []).length) throw new AppError(409,check.reason ?? "Không còn đủ điều kiện bổ sung roster","LOCKED_ROSTER_ADDITION_NOT_ALLOWED");
    if (!check.finalGroupRoundStartsAt || !Number.isFinite(Date.parse(check.finalGroupRoundStartsAt))) {
      throw new AppError(409, "Chưa xác định được giờ bắt đầu vòng đấu cuối.", "LOCKED_ROSTER_ADDITION_NOT_ALLOWED");
    }
    return check.finalGroupRoundStartsAt;
  }
  return null;
}
