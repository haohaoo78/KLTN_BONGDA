import type { Player, RosterEntry, TeamRegistration, TeamRegistrationVersion, Tournament, TournamentPlayerInvitation } from "../api/competition";

export const MAX_REGISTRATION_SUPPLEMENTS = 3;

/** Refetch on a different submission, not every time a registration object is refreshed. */
export function registrationRosterReadKey(registration?: Pick<TeamRegistration, "id" | "version" | "status">): string {
  return registration ? `${registration.id}:${registration.version ?? 0}:${registration.status}` : "";
}

export function getCaptainInvitationCandidates(
  players: readonly Player[],
  eligiblePlayerIds: readonly string[],
  unavailablePlayerIds: readonly string[],
  invitations: readonly Pick<TournamentPlayerInvitation, "player_id" | "status">[],
  roster: readonly Pick<RosterEntry, "playerId">[],
) {
  const eligible = new Set(eligiblePlayerIds);
  const excluded = new Set([...unavailablePlayerIds, ...roster.map(entry => entry.playerId)]);
  for (const invitation of invitations) {
    if (invitation.status === "PENDING" || invitation.status === "ACCEPTED") excluded.add(invitation.player_id);
  }
  return players.filter(player => eligible.has(player.id) && !excluded.has(player.id)
    && !player.leftAt && player.userId && player.fullName?.trim() && player.studentId?.trim());
}

export function isRegistrationPeriodOpen(tournament: Tournament | undefined, now = Date.now()): boolean {
  if (tournament?.status !== "OPEN_REGISTRATION") return false;
  const effectiveNow = now + (tournament.demoTimeOffsetMilliseconds ?? 0);
  return (tournament.registrationPeriods ?? []).some(period => {
    const start = Date.parse(/^\d{4}-\d{2}-\d{2}$/.test(period.startDate)
      ? `${period.startDate}T00:00:00+07:00` : period.startDate);
    const end = Date.parse(/^\d{4}-\d{2}-\d{2}$/.test(period.endDate)
      ? `${period.endDate}T23:59:59.999+07:00` : period.endDate);
    return start <= effectiveNow && effectiveNow <= end;
  });
}

export function submittedRegistrationAction(registration: TeamRegistration | undefined, periodOpen: boolean, now: number) {
  if (!registration) return null;
  const supplement = ["NEEDS_SUPPLEMENT", "REVISION_REQUIRED"].includes(registration.status);
  const conflict = registration.status === "CONFLICT_ADJUSTMENT_REQUIRED";
  const pending = registration.status === "PENDING" || registration.status === "WAITLIST";
  if (!supplement && !pending && !conflict && !(registration.status === "REJECTED" && registration.resubmissionAllowed)) return null;
  const label = supplement ? "Bổ sung hồ sơ" : pending ? "Cập nhật hồ sơ" : conflict ? "Điều chỉnh hồ sơ" : "Chỉnh sửa và nộp lại";
  const deadline = registration.supplementDeadline;
  const reason = !periodOpen ? "Đã hết thời gian nhận hồ sơ đăng ký. Không thể chỉnh sửa hoặc gửi lại hồ sơ."
    : supplement && deadline && Date.parse(deadline) <= now ? "Đã quá hạn bổ sung hồ sơ do BTC quy định."
      : supplement && (registration.supplementSubmissionCount ?? 0) >= MAX_REGISTRATION_SUPPLEMENTS
        ? "Hồ sơ đã sử dụng hết lượt bổ sung."
        : "";
  return { label, reason, allowed: !reason, supplement, conflict };
}

export function rosterRequestStage(tournament: Tournament | undefined) {
  if (["OPEN_REGISTRATION", "REGISTRATION_CLOSED"].includes(tournament?.status ?? "")) return "amend";
  if (!["ROSTER_LOCKED", "PREPARING", "IN_PROGRESS"].includes(tournament?.status ?? "")) return "closed";
  return tournament?.competitionFormat === "KNOCKOUT" ? "knockout" : "addition-unverified";
}

export function submittedVersions(history: TeamRegistrationVersion[], registration?: Pick<TeamRegistration, "status" | "version">) {
  return history.filter(version =>
    (registration?.version === undefined || version.version <= registration.version)
    && (["SUBMITTED", "RESUBMITTED", "ADJUSTMENT_RESUBMITTED"].includes(version.action)
      || (registration?.status === "APPROVED" && ["APPROVED_ROSTER_AMENDED", "LOCKED_ROSTER_PLAYER_ADDED"].includes(version.action))))
    .sort((a, b) => b.version - a.version || b.createdAt.localeCompare(a.createdAt));
}
