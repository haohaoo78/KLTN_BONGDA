import type { PublicMatchLiveState, TournamentPlayerInvitation } from "../api/competition";

export function personalMatchStatus(status: string, officialResult: boolean): string {
  if (officialResult) return "Kết quả chính thức";
  const labels: Record<string,string> = { SCHEDULED:"Sắp diễn ra", LINEUP_CONFIRMED:"Đã xác nhận đội hình", IN_PROGRESS:"Đang thi đấu", FINISHED:"Kết thúc trên sân · chưa có kết quả chính thức", VERIFIED:"Trận đã xác minh · chưa tải được kết quả", LOCKED:"Trận đã khóa · chưa tải được kết quả", POSTPONED:"Trận tạm hoãn", CANCELLED:"Trận đã hủy", UNSCHEDULED:"Chưa xếp lịch" };
  return labels[status] ?? "Chưa xác minh được trạng thái trận";
}

/** Public lineup data is separate from a tournament invitation or roster. */
export function personalLineupLabel(state: Pick<PublicMatchLiveState, "lineups"> | null, teamId: string, playerId: string): string {
  if (!state) return "Chưa xác minh được đội hình";
  const ownLineup = state.lineups.filter(item => item.teamId === teamId);
  if (!ownLineup.length) return "Chưa có đội hình công khai của đội";
  const selected = ownLineup.find(item => item.playerId === playerId);
  if (!selected) return "Không có tên trong đội hình trận";
  return selected.isStarting ? "Có tên trong đội hình xuất phát" : "Có tên trong danh sách dự bị";
}

export function personalInvitationLabel(item: Pick<TournamentPlayerInvitation, "status" | "registration_status" | "in_approved_roster">): string {
  const labels: Record<string, string> = { PENDING: "Chờ phản hồi lời mời", DECLINED: "Đã từ chối lời mời", WITHDRAWN: "Đã rút xác nhận", EXPIRED: "Lời mời hết hạn", CANCELLED: "Lời mời đã hủy", INVALIDATED: "Lời mời không còn hiệu lực" };
  if (item.status !== "ACCEPTED") return labels[item.status] ?? "Chưa xác minh được lời mời";
  if (item.in_approved_roster === true) return "Đã có tên trong danh sách dự giải chính thức";
  if (item.registration_status === "APPROVED") return item.in_approved_roster === false
    ? "Hồ sơ đội đã duyệt · bạn chưa có tên trong danh sách chính thức"
    : "Hồ sơ đội đã duyệt · chưa xác minh tên trong danh sách chính thức";
  if (["PENDING", "WAITLIST", "REVISION_REQUIRED", "NEEDS_SUPPLEMENT", "CONFLICT_ADJUSTMENT_REQUIRED"].includes(item.registration_status ?? ""))
    return "Đội đã nộp hồ sơ · chưa được công nhận chính thức";
  if (["WITHDRAWN", "REJECTED", "APPROVAL_REVOKED"].includes(item.registration_status ?? "")) return "Đã xác nhận · hồ sơ đội không còn được duyệt";
  return "Đã xác nhận lời mời · đội chưa nộp hồ sơ";
}
