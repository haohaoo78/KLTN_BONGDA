import { useEffect, useState } from "react";
import { changeDemoTime, getDemoTime, type DemoTimeAction, type DemoTimeWorkspace } from "../../api/matchDemoTime";
import { getMatchClock } from "../../api/competition";
import type { RefereeMatchContext } from "../../api/refereePortal";
import "../demo-time.css";

type Props = {
  context?: RefereeMatchContext; matchId?: string; complaintId?: string; organizer?: boolean;
  refresh: () => void; disabled?: boolean; actions?: DemoTimeAction[];
};

/** Existing match Demo API, rendered beside the relevant official action. */
export function MatchDemoTimePanel({ context, matchId, complaintId, organizer = false, refresh, disabled = false, actions }: Props) {
  const id = context?.match.id ?? matchId ?? "";
  const [data, setData] = useState<{ id: string; workspace: DemoTimeWorkspace; clockVersion: number } | null>(null);
  const [busy, setBusy] = useState(false), [error, setError] = useState(""), [notice, setNotice] = useState("");
  useEffect(() => {
    let active = true; setData(null); setError("");
    const load = () => { if (id) void Promise.all([getDemoTime(id, complaintId), context ? Promise.resolve({ clock: context.clock }) : getMatchClock(id)])
      .then(([workspace, { clock }]) => { if (active) setData({ id, workspace, clockVersion: clock.version }); }).catch(() => { if (active) setData(null); });
    };
    load(); const timer = window.setInterval(load, 10000); window.addEventListener("focus", load);
    return () => { active = false; window.clearInterval(timer); window.removeEventListener("focus", load); };
  }, [id, complaintId, context?.clock?.version, context?.match.status]);
  const canControl = organizer || Boolean(context?.assignment.isFinalAuthority && context.assignment.capabilities.includes("FINALIZE") && context.readiness?.crewPublished !== false);
  if (!canControl || data?.id !== id || !data.workspace.available) return null;
  const workspace = data.workspace;
  const phase = context?.clock.phase;
  const selectedActions: DemoTimeAction[] = actions ?? (phase === "NOT_STARTED" ? ["PREMATCH", "KICKOFF"] : phase === "HALF_TIME" ? ["HALF_TIME_END"] : context?.clock.isRunning ? ["PERIOD_END"] : []);
  const beforeMatch = phase === "NOT_STARTED" && ["SCHEDULED", "LINEUP_CONFIRMED"].includes(context?.match.status ?? "");
  const preMatchTarget = (action: DemoTimeAction) => {
    const kickoff = Date.parse(context?.schedule.scheduledDate ?? "");
    const values = context?.operationRules?.rules.values;
    const deadlines = [values?.lineupSubmissionMinutes, values?.lineupEditMinutes].filter((value): value is number => typeof value === "number");
    return kickoff - (action === "LINEUP" ? (Math.max(3, ...deadlines) + 1) * 60000 : action === "PREMATCH" ? 3 * 60000 : 0);
  };
  // These milestones share one match clock. Switching off returns that clock to real time.
  const canSwitchOff = (action: DemoTimeAction) => beforeMatch && workspace.enabled === true
    && ["LINEUP", "PREMATCH", "KICKOFF"].includes(action)
    && Date.parse(workspace.effectiveNow ?? "") >= preMatchTarget(action);
  const available = (action: DemoTimeAction) => {
    if (action === "DISABLE") return beforeMatch && workspace.enabled === true;
    if (["COMPLAINT_END", "APPEAL_END"].includes(action)) return workspace.deadlines?.[action]?.allowed === true;
    if (!context) return false;
    if (["LINEUP", "PREMATCH", "KICKOFF"].includes(action)) return beforeMatch
      && preMatchTarget(action) > Date.parse(workspace.effectiveNow ?? "");
    if (action === "HALF_TIME_END") return phase === "HALF_TIME";
    return action === "PERIOD_END" && context.match.status === "IN_PROGRESS" && context.clock.isRunning
      && ["FIRST_HALF", "SECOND_HALF", "EXTRA_TIME_FIRST_HALF", "EXTRA_TIME_SECOND_HALF"].includes(phase ?? "");
  };
  async function advance(action: DemoTimeAction) {
    if (busy || disabled || !available(action) || !data) return;
    setBusy(true); setError(""); setNotice("");
    try { const next = await changeDemoTime(id, action, workspace.revision ?? 0, context?.clock.version ?? data.clockVersion, complaintId); setData({ ...data, workspace: next }); setNotice(action === "DISABLE" ? "Đã tắt thời gian Demo trước trận; trận dùng thời gian thực. Đội trưởng tải lại đội hình để kiểm tra hạn gửi." : next.notificationFailures?.length ? "Đã chuyển mốc Demo, nhưng chưa gửi được thông báo đến một số đội trưởng. Hãy báo trực tiếp và kiểm tra lại." : action === "PREMATCH" ? "Đã đến 3 phút chuẩn bị. Hai đội trưởng đã nhận thông báo trong ứng dụng; trọng tài tiếp tục kiểm tra đội hình." : "Đã chuyển mốc Demo. Tiếp tục bằng thao tác nghiệp vụ chính thức."); refresh(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Không chuyển được mốc thời gian."); refresh(); }
    finally { setBusy(false); }
  }
  return <span className="demo-time-inline">{selectedActions.map(action => {
    const off = canSwitchOff(action);
    return <button className="rf-button demo-time-button" key={action} type="button" disabled={busy || disabled || (!off && !available(action))} aria-pressed={["LINEUP", "PREMATCH", "KICKOFF"].includes(action) && beforeMatch ? off : undefined} title={off ? "Tắt thời gian Demo trước trận và trở về thời gian thực. Các mốc trước trận dùng chung một đồng hồ; không đổi lịch hay đội hình." : workspace.deadlines?.[action]?.reason ?? "Chỉ chuyển mốc thời gian; tiếp tục bằng thao tác nghiệp vụ chính thức."} onClick={() => void advance(off ? "DISABLE" : action)}><span className="demo-time-label">Demo</span>{busy ? "Đang cập nhật…" : `${off ? "Tắt · " : ""}${workspace.actions?.[action] ?? action}`}</button>;
  })}{notice ? <small role="status">{notice}</small> : null}{error ? <small className="rf-inline-error" role="alert">{error}</small> : null}</span>;
}
