import type { ApprovalReview, TeamRegistration, Tournament, TournamentPlayerInvitation } from "../api/competition";

export const registrationLabels: Record<TeamRegistration["status"], string> = {
  PENDING: "Chờ BTC duyệt", APPROVED: "Đã duyệt", REJECTED: "Bị từ chối",
  APPROVAL_REVOKED: "Đã thu hồi phê duyệt", REVISION_REQUIRED: "Cần chỉnh sửa hồ sơ",
  NEEDS_SUPPLEMENT: "Cần bổ sung theo yêu cầu BTC", WITHDRAWN: "Đã rút",
  WAITLIST: "Chờ suất", CONFLICT_ADJUSTMENT_REQUIRED: "Cần điều chỉnh cầu thủ trùng giải",
};

const vietnamTime = new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh" });
export const taskTime = (iso: string) => Number.isFinite(Date.parse(iso)) ? vietnamTime.format(new Date(iso)) : "Chưa xác định";
function registrationInstant(value: string, end = false) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) ? value + (end ? "T23:59:59.999+07:00" : "T00:00:00+07:00") : value;
}
export const registrationNeedsCaptain = (status: TeamRegistration["status"]) =>
  ["REVISION_REQUIRED", "NEEDS_SUPPLEMENT", "CONFLICT_ADJUSTMENT_REQUIRED"].includes(status);

export function registrationTask(registration: TeamRegistration, tournament: Tournament | null, now = Date.now(), reviews: ApprovalReview[] = []) {
  const status = registration.status;
  const ended = ["COMPLETED", "CANCELLED"].includes(tournament?.status ?? "");
  const effectiveNow = now + (tournament?.demoTimeOffsetMilliseconds ?? 0);
  const periods = [...(tournament?.registrationPeriods ?? [])].sort((a, b) => a.startDate.localeCompare(b.startDate));
  const activePeriod = periods.find(period => Date.parse(registrationInstant(period.startDate)) <= effectiveNow && effectiveNow <= Date.parse(registrationInstant(period.endDate, true)));
  const registrationPeriod = activePeriod ?? periods.find(period => Date.parse(registrationInstant(period.startDate)) > effectiveNow) ?? periods.at(-1);
  const deadlines = [
    ...(registrationPeriod ? [{ label: "Hạn kỳ đăng ký", at: registrationInstant(registrationPeriod.endDate, true) }] : []),
    ...(registration.supplementDeadline ? [{ label: "Hạn bổ sung hồ sơ", at: registration.supplementDeadline }] : []),
    ...(status === "CONFLICT_ADJUSTMENT_REQUIRED" && registration.adjustmentDeadline
      ? [{ label: "Hạn điều chỉnh cầu thủ", at: registration.adjustmentDeadline }] : []),
  ];
  const rosterLocked = ["ROSTER_LOCKED", "PREPARING", "IN_PROGRESS", "PAUSED", "COMPLETED"].includes(tournament?.status ?? "");
  const rosterState = rosterLocked ? "Đã qua bước chốt danh sách" : tournament && !ended ? "Chưa đến bước chốt danh sách" : null;
  const supplementExpired = Boolean(registration.supplementDeadline && Date.parse(registration.supplementDeadline) <= now)
    || (registration.supplementSubmissionCount ?? 0) >= 3;
  const adjustmentExpired = Boolean(registration.adjustmentDeadline && Date.parse(registration.adjustmentDeadline) <= now);
  if (ended) return { owner: "Không còn việc cần xử lý", next: "Xem hồ sơ và lịch sử của giải.", action: "Xem chi tiết", tab: "overview" as const, priority: 3, deadlines, rosterState };
  const review = status === "APPROVED" ? reviews.find(item => item.status === "OPEN" || item.status === "RESPONDED") : undefined;
  if (review) {
    const needsResponse = review.status === "OPEN" && Date.parse(review.responseDeadline) > now
      && tournament?.status === "OPEN_REGISTRATION" && Boolean(activePeriod);
    deadlines.push({ label: "Hạn giải trình", at: review.responseDeadline });
    return { owner: needsResponse ? "Đội trưởng" : "Ban tổ chức", next: needsResponse ? "Xem yêu cầu của BTC và gửi giải trình."
      : review.status === "RESPONDED" ? "Đã gửi giải trình. Theo dõi quyết định của BTC." : "Không còn mở gửi giải trình. Theo dõi quyết định của BTC.",
      action: "Xem hồ sơ giải trình", tab: "registration" as const, priority: needsResponse ? 0 : 1, deadlines, rosterState };
  }
  if (registrationNeedsCaptain(status)) {
    const expired = status === "CONFLICT_ADJUSTMENT_REQUIRED" ? adjustmentExpired : supplementExpired;
    const ready = tournament?.status === "OPEN_REGISTRATION" && Boolean(activePeriod) && !expired;
    return {
      owner: ready ? "Đội trưởng" : "Đội trưởng liên hệ BTC nếu cần",
      next: ready ? status === "CONFLICT_ADJUSTMENT_REQUIRED" ? "Kiểm tra và điều chỉnh cầu thủ trùng giải." : "Xem phản hồi của BTC và hoàn thiện hồ sơ."
        : expired ? "Đã hết hạn hoặc hết lượt xử lý. Xem phản hồi của BTC." : "Chưa thể xác nhận còn mở chỉnh sửa. Xem phản hồi của BTC.",
      action: ready ? "Mở hồ sơ cần xử lý" : "Xem phản hồi BTC", tab: "registration" as const, priority: ready ? 0 : 2, deadlines, rosterState,
    };
  }
  if (status === "PENDING" || status === "WAITLIST") return {
    owner: "Ban tổ chức", next: status === "WAITLIST" ? "Theo dõi kết quả xét suất tham gia." : "Theo dõi phản hồi xét duyệt hồ sơ.",
    action: "Xem hồ sơ", tab: "registration" as const, priority: 1, deadlines, rosterState,
  };
  if (status === "APPROVED" && rosterLocked) return {
    owner: "Đội trưởng", next: "Xem lịch; hạn nộp đội hình được xác định riêng cho từng trận.", action: "Xem lịch đội",
    tab: "matches" as const, priority: 2, deadlines, rosterState,
  };
  return {
    owner: status === "APPROVED" ? "Ban tổ chức" : "Không có việc đang chờ",
    next: status === "APPROVED" ? "Theo dõi bước chốt danh sách và lịch công bố." : registration.resubmissionAllowed
      ? "Xem điều kiện gửi lại trong hồ sơ." : "Xem quyết định và lịch sử hồ sơ.",
    action: "Xem hồ sơ", tab: "registration" as const, priority: 3, deadlines, rosterState,
  };
}

export const invitationOpen = (item: TournamentPlayerInvitation, now = Date.now()) =>
  item.status === "PENDING" && Date.parse(item.expires_at) > now && Boolean(item.can_accept || item.can_decline);

export const invitationRole = (item: TournamentPlayerInvitation) => ({
  PLAYING_CAPTAIN: "Đội trưởng thi đấu", VICE_CAPTAIN: "Đội phó", PLAYER: "Cầu thủ",
})[item.competition_role];
