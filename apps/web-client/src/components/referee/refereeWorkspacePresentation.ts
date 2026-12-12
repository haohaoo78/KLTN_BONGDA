import type { AppNotification } from "../../api/notifications";
import type { RefereeAssignment } from "../../api/refereePortal";
import { fieldCheckWindow } from "../../utils/fieldCheckPresentation";
import { refereePaths } from "./refereeRoutes";

export function assignmentAction(item: RefereeAssignment, now = Date.now()) {
  const { match, report, assignment, workflow, schedule } = item;
  const readOnly = { label: "Xem phân công", href: refereePaths.assignment(match.id), priority: null, note: workflow?.note ?? "" };
  const operate = (label: string, priority: number, note: string) => ({
    label, priority, note, href: refereePaths.operation(match.id),
  });
  if (!assignment.capabilities.includes("READ")) return { ...readOnly, href: null, note: "Vị trí được giao không có quyền mở trận." };
  const final = assignment.isFinalAuthority && assignment.capabilities.includes("FINALIZE");
  const canOpenOperation = final || assignment.capabilities.includes("RECORD_EVENT") || assignment.capabilities.includes("EDIT_EVENT");
  const kickoff = Date.parse(schedule.scheduledDate);
  const effective = workflow ? Date.parse(workflow.effectiveNow) + Math.max(0, now - Date.parse(workflow.checkedAt)) : now;
  if (match.status === "IN_PROGRESS" && canOpenOperation) {
    return operate("Điều hành trận đấu", 0, workflow?.canOperate
      ? "Trận đang diễn ra. Tiếp tục nhiệm vụ được phân công."
      : "Màn hình đã mở; các thao tác sẽ được mở theo trạng thái điều hành.");
  }
  if (match.status === "FINISHED" && workflow?.canWorkOnReport) {
    if (assignment.capabilities.includes("MANAGE_REPORT") && (!report || ["DRAFT", "REVISION_REQUIRED"].includes(report.status))) {
      return operate("Hoàn thiện biên bản", 2, report?.status === "REVISION_REQUIRED" ? "Biên bản cần điều chỉnh." : "Biên bản chưa được gửi.");
    }
    if (final && report?.status === "PENDING" && report.requiresOrganizerReview === false) {
      return operate("Kiểm tra & xác nhận biên bản", 2, "Biên bản đang chờ bạn xác nhận.");
    }
  }
  if (["SCHEDULED", "LINEUP_CONFIRMED"].includes(match.status)) {
    const authorized = final && workflow?.canPrepare === true;
    const window = fieldCheckWindow({ now: effective, kickoff, preparationMinutes: workflow?.preparationMinutes, matchStatus: match.status, authorized });
    if (final && workflow?.canStart) return operate("Điều hành trận đấu", 1, "Đã đủ điều kiện để bắt đầu trận.");
    if (window.canCheck) return operate("Kiểm tra đội hình trước trận", 1,
      workflow?.lineupConfirmed ? "Đội hình đã xác nhận; theo dõi giờ bắt đầu." : "Kiểm tra tình trạng đội hình của hai đội tại sân.");
    if (canOpenOperation) return operate("Điều hành trận đấu", 1,
      "Có thể mở màn hình điều hành ngay. Các nút thao tác sẽ tự mở khi đủ thời gian và trạng thái trận.");
    if (authorized && !window.open && typeof workflow?.preparationMinutes === "number") {
      const opensAt = new Date(kickoff - workflow.preparationMinutes * 60000);
      return { ...readOnly, note: "Mở kiểm tra tại sân lúc " + opensAt.toLocaleString("vi-VN", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh" }) + "." };
    }
  }
  if (report && ["FINISHED", "VERIFIED", "LOCKED"].includes(match.status)) return {
    ...readOnly, href: refereePaths.report(match.id),
    label: report.status === "APPROVED" ? "Xem biên bản đã hoàn thành" : "Xem biên bản",
    note: report.status === "PENDING" ? (report.requiresOrganizerReview ? "Đang chờ BTC xử lý ngoại lệ." : "Đang chờ người có thẩm quyền xác nhận.") : "",
  };
  return readOnly;
}

const identifier = /\b[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}\b/gi;
const safeText = (text: string) => text.replace(identifier, "chưa rõ");
export function refereeNotice(notice: AppNotification, items: RefereeAssignment[]) {
  const { data } = notice;
  const matchId = data?.matchId;
  const item = items.find(row => row.match.id === matchId);
  const confirmed = item?.assignment.capabilities.includes("READ") && data?.kind !== "REPLACED_OUT";
  const context = item ? `${item.home.name} – ${item.away.name} · ${item.tournament.name}` : "";
  const names = new Map<string, string>();
  if (item) {
    names.set(item.match.id.toLowerCase(), item.home.name + " – " + item.away.name);
    names.set(item.tournament.id.toLowerCase(), item.tournament.name);
    for (const team of [item.home, item.away]) if (team.id) names.set(team.id.toLowerCase(), team.name);
  }
  const sanitize = (text: string) => item ? text.replace(identifier, id => names.get(id.toLowerCase()) ?? "trong phân công") : safeText(text);
  return { title: sanitize(notice.title), body: sanitize(notice.body), context,
    relevant: typeof matchId === "string" || /\b(trọng tài|biên bản|đội hình|phân công|lịch thi đấu)\b/iu.test(notice.title),
    href: item && confirmed ? assignmentAction(item).href : null };
}
