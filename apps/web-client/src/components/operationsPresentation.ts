import type { TournamentDossier, TournamentOperationsBlocker, TournamentOperationsMatch, TournamentOperationsWorkspaceData } from "../api/competition";

export type Step7Focus = { tab?: "matches" | "cases" | "reports" | "discipline"; matchId?: string; kind?: string; dossierId?: string; complaintWindow?: boolean };

export function matchTitle(match?: TournamentOperationsMatch, names?: Map<string, string>) {
  if (!match) return "Trận chưa xác định";
  return [match.homeTeam?.name || names?.get(match.homeTeamId ?? "") || "Đội chưa xác định",
    match.awayTeam?.name || names?.get(match.awayTeamId ?? "") || "Đội chưa xác định"].join(" – ");
}

export function operationRoundLabel(match: TournamentOperationsMatch, finalRound: number) {
  if (match.slotType === "THIRD_PLACE") return "Tranh hạng ba";
  if (match.round) return match.round;
  if (match.stage !== "KNOCKOUT" || match.roundNumber == null) return match.round ?? match.groupName ?? "Vòng đấu";
  const fromFinal = finalRound - match.roundNumber;
  return ["Chung kết", "Bán kết", "Tứ kết"][fromFinal] ?? match.round ?? `Vòng ${match.roundNumber}`;
}

export const dossierLabels: Record<string, string> = {
  ADMINISTRATIVE: "Báo cáo sự cố / vi phạm", PREPARATION: "Vấn đề kiểm tra trước trận", PAUSE: "Yêu cầu tạm dừng",
  REPORT: "Biên bản cần BTC kiểm tra", COMPLAINT: "Khiếu nại", APPEAL: "Kháng nghị", CORRECTION: "Đính chính",
  DISCIPLINE: "Quyết định kỷ luật", SUSPENSION_REVIEW: "Điều chỉnh án treo giò", CONFLICT: "Xung đột kết quả / nhánh đấu", FORFEIT: "Quyết định xử thua",
};
export const recordLabels: Record<string, string> = {
  PENDING: "Chờ xử lý", NEEDS_SUPPLEMENT: "Cần bổ sung", SUPPLEMENTED: "Đã bổ sung", UNDER_REVIEW: "Đang xem xét",
  APPROVED: "Đã công nhận / chấp thuận", REJECTED: "Đã từ chối", CLOSED: "Đã đóng", RECORDED: "Đã ghi nhận",
  MANUALLY_LIFTED: "Đã gỡ theo quyết định", DRAFT: "Bản nháp", REVISION_REQUIRED: "Cần chỉnh sửa",
};
export const dateTime = (value: string) => new Date(value).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" });
export const waitingForDeadline = (blocker: TournamentOperationsBlocker) =>
  ["COMPLAINT_WINDOW_OPEN", "APPEAL_WINDOW_OPEN"].includes(blocker.code);
export const blockerText = (blocker: TournamentOperationsBlocker) =>
  waitingForDeadline(blocker) ? (blocker.code === "APPEAL_WINDOW_OPEN" ? "Đang chờ hết hạn kháng nghị." : "Đang chờ hết hạn khiếu nại.") : blocker.message;

export function focusDossier(item: TournamentDossier): Step7Focus {
  return { tab: item.kind === "REPORT" ? "reports" : "cases", matchId: item.matchId, kind: item.kind, dossierId: item.id };
}

const dossierKindsByBlocker: Record<string, string[]> = {
  MATCH_INCIDENT_OPEN: ["ADMINISTRATIVE", "PREPARATION", "PAUSE"],
  OPEN_COMPLAINTS: ["COMPLAINT", "APPEAL"],
  CORRECTIONS_PENDING: ["CORRECTION"],
  PROJECTION_CONFLICTS: ["CONFLICT"],
};

export function blockerDossiers(blocker: TournamentOperationsBlocker, queue: TournamentDossier[]) {
  const kinds = dossierKindsByBlocker[blocker.code] ?? (blocker.code === "MATCH_UNRESOLVED" ? ["REPORT"] : []);
  return queue.filter(item => kinds.includes(item.kind) && (!blocker.matchId || blocker.matchId === item.matchId));
}

export function blockerFocus(blocker: TournamentOperationsBlocker, match?: TournamentOperationsMatch): Step7Focus | null {
  if (blocker.code === "DISCIPLINE_DECISION_PENDING") return { tab: "discipline" };
  if (!match) return null;
  if (blocker.code === "MATCH_UNRESOLVED" && match.missingReport) return { tab: "reports", matchId: match.id, kind: "REPORT" };
  if (blocker.code === "MATCH_INCIDENT_OPEN") return { tab: "cases", matchId: match.id };
  if (blocker.code === "APPEAL_WINDOW_OPEN") return { tab: "cases", matchId: match.id, kind: "APPEAL" };
  return { tab: "matches", matchId: match.id, complaintWindow: blocker.code === "COMPLAINT_WINDOW_OPEN" };
}

export function completionChecks(workspace: TournamentOperationsWorkspaceData) {
  const checks = [
    { label: "Sơ đồ thi đấu đã công bố", codes: ["FIXTURE_NOT_PUBLISHED", "PUBLISHED_FIXTURES_REQUIRED"] },
    { label: "Các trận và biên bản bắt buộc đã hoàn tất", codes: ["MATCH_UNRESOLVED", "CLOCK_RUNNING"] },
    { label: "Hồ sơ ảnh hưởng đến kết quả đã được xử lý", codes: ["MATCH_INCIDENT_OPEN", "OPEN_COMPLAINTS", "CORRECTIONS_PENDING", "PROJECTION_CONFLICTS"] },
    { label: "Kết quả và quyết định đã đồng bộ", codes: ["SYNCHRONIZATION_PENDING", "DISCIPLINE_DECISION_PENDING"] },
    { label: "Đủ điều kiện về thời hạn khiếu nại và kháng nghị", codes: ["COMPLAINT_WINDOW_OPEN", "APPEAL_WINDOW_OPEN", "COMPLAINT_POLICY_UNDEFINED", "APPEAL_POLICY_UNDEFINED"] },
    { label: "Đã xác lập bảng xếp hạng hoặc đội vô địch", codes: ["STANDINGS_UNRESOLVED", "CHAMPION_UNRESOLVED"] },
    { label: "Điều lệ cho phép BTC xác nhận kết thúc", codes: ["COMPLETION_AUTHORITY_UNDEFINED"] },
  ];
  const result = checks.map(check => ({ label: check.label, blockers: workspace.blockers.filter(b => check.codes.includes(b.code)) }));
  const other = workspace.blockers.filter(b => !checks.some(check => check.codes.includes(b.code)));
  if (other.length) result.push({ label: "Các điều kiện khác", blockers: other });
  return result;
}
