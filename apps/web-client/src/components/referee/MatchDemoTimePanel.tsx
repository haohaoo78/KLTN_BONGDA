import { useEffect, useState } from "react";
import { changeDemoTime, getDemoTime, type DemoTimeAction, type DemoTimeWorkspace } from "../../api/matchDemoTime";
import { getMatchClock } from "../../api/competition";
import type { RefereeMatchContext } from "../../api/refereePortal";
import "../demo-time.css";

type Props = {
  context?: RefereeMatchContext; matchId?: string; complaintId?: string; organizer?: boolean;
  refresh: () => void; disabled?: boolean; actions?: DemoTimeAction[];
};

export function MatchDemoTimePanel({ context, matchId, complaintId, organizer = false, refresh, disabled = false, actions }: Props) {
  const id = context?.match.id ?? matchId ?? "";
  const [data, setData] = useState<{ id: string; workspace: DemoTimeWorkspace; clockVersion: number; receivedAt: number } | null>(null);
  const [, setNowTick] = useState(0);
  const [busy, setBusy] = useState(false), [error, setError] = useState(""), [notice, setNotice] = useState("");
  const [teamId, setTeamId] = useState("");
  useEffect(() => {
    let active = true;
    setData(null);
    setError("");
    const load = () => {
      if (!id) return;
      void Promise.all([getDemoTime(id, complaintId), context ? Promise.resolve({ clock: context.clock }) : getMatchClock(id)])
        .then(([workspace, { clock }]) => {
          if (active) setData({ id, workspace, clockVersion: clock.version, receivedAt: performance.now() });
        })
        .catch(cause => { if (active) setError(cause instanceof Error ? cause.message : "Không tải được trạng thái Demo."); });
    };
    load();
    const timer = window.setInterval(load, 5000);
    window.addEventListener("focus", load);
    return () => { active = false; window.clearInterval(timer); window.removeEventListener("focus", load); };
  }, [id, complaintId, context?.clock?.version, context?.match.status, context?.schedule.scheduledDate, context?.operationRules?.rules.values.lineupSubmissionMinutes, context?.operationRules?.rules.values.lineupEditMinutes]);
  useEffect(() => {
    const timer = window.setInterval(() => setNowTick(value => value + 1), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const canControl = organizer || Boolean(context?.assignment.isFinalAuthority && context.assignment.capabilities.includes("FINALIZE") && context.readiness?.crewPublished !== false);
  if (!canControl || data?.id !== id) return null;
  if (!data.workspace.available) return null;
  const workspace = data.workspace;
  const effectiveNow = Date.parse(workspace.effectiveNow ?? "");
  const displayedNow = effectiveNow + Math.max(0, performance.now() - data.receivedAt);
  const phase = context?.clock.phase ?? workspace.phase ?? "NOT_STARTED";
  const beforeMatch = phase === "NOT_STARTED" && ["SCHEDULED", "LINEUP_CONFIRMED"].includes(context?.match.status ?? "");
  const scheduledAt = Date.parse(context?.schedule.scheduledDate ?? workspace.scheduledDate ?? "");
  const values = context?.operationRules?.rules.values;
  const submissionMinutes = values?.lineupSubmissionMinutes;
  const preparationMinutes = values?.lineupEditMinutes ?? values?.lineupSubmissionMinutes ?? workspace.preparationMinutes;
  const targets: Partial<Record<DemoTimeAction, number>> = {
    LINEUP: typeof submissionMinutes === "number" ? scheduledAt - submissionMinutes * 60000 : undefined,
    PREMATCH: typeof preparationMinutes === "number" ? scheduledAt - preparationMinutes * 60000 : undefined,
    KICKOFF: scheduledAt,
    WAIT_END: scheduledAt + 15 * 60000,
  };
  const requested = actions ?? (beforeMatch ? ["LINEUP", "PREMATCH", "KICKOFF", "WAIT_END"] : phase === "HALF_TIME" ? ["HALF_TIME_END"] : context?.clock.isRunning ? ["PERIOD_END"] : []);
  const orderedPreMatch = requested.filter(action => ["LINEUP", "PREMATCH", "KICKOFF"].includes(action))
    .sort((left, right) => (targets[left] ?? Number.POSITIVE_INFINITY) - (targets[right] ?? Number.POSITIVE_INFINITY));
  const waitingTeams = workspace.waitingTeams ?? [];
  const nextAction: DemoTimeAction | undefined = beforeMatch
    ? waitingTeams.length && displayedNow >= scheduledAt
      ? requested.includes("WAIT_END") && workspace.deadlines?.WAIT_END?.allowed ? "WAIT_END" : undefined
      : orderedPreMatch.find(action => targets[action] !== undefined && (targets[action] as number) > displayedNow)
    : requested.find(action => action === "COMPLAINT_END" || action === "APPEAL_END"
      ? workspace.deadlines?.[action]?.allowed
      : action === "HALF_TIME_END" ? phase === "HALF_TIME"
      : action === "PERIOD_END" && context?.match.status === "IN_PROGRESS" && context.clock.isRunning);
  const nextLabel = nextAction
    ? nextAction === "WAIT_END"
      ? `${workspace.actions?.WAIT_END ?? "Hết thời gian chờ QĐ11"} · ${context?.home.id === teamId ? context.home.name : context?.away.id === teamId ? context.away.name : teamId} · ${waitingTeams.find(team => team.teamId === teamId)?.present ?? 0}/${waitingTeams.find(team => team.teamId === teamId)?.minimum ?? workspace.minimumPlayers ?? "?"}`
      : workspace.actions?.[nextAction] ?? nextAction
    : beforeMatch && displayedNow >= scheduledAt + 15 * 60000 && waitingTeams.length
      ? "Đã hết 15 phút chờ · trọng tài có thể ghi nhận QĐ11"
      : beforeMatch && displayedNow >= scheduledAt && waitingTeams.length
        ? "Đang chờ đủ điều kiện hoặc hết hạn QĐ11"
      : beforeMatch && displayedNow >= scheduledAt
        ? "Đến giờ thi đấu · tiếp tục bằng thao tác chính thức"
        : phase !== "NOT_STARTED" ? "Trận đã bắt đầu · không còn mốc Demo trước trận" : "Không có mốc Demo khả dụng";
  const selectedTeamId = waitingTeams.some(team => team.teamId === teamId) ? teamId : waitingTeams[0]?.teamId ?? "";

  async function advance(action: DemoTimeAction) {
    if (busy || disabled || !data || action !== nextAction) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const next = await changeDemoTime(id, action, workspace.revision ?? 0, context?.clock.version ?? data.clockVersion, complaintId, action === "WAIT_END" ? selectedTeamId : undefined);
      setData({ ...data, workspace: next, receivedAt: performance.now() });
      setNotice(next.notificationFailures?.length
        ? "Đã chuyển mốc Demo nhưng thông báo chưa gửi được đến một số đội trưởng; cần báo trực tiếp."
        : "Đã chuyển thời gian giả lập. Không tự thực hiện thao tác nghiệp vụ.");
      refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Không chuyển được mốc thời gian.");
      refresh();
    } finally {
      setBusy(false);
    }
  }

  return <section className="rf-card rf-demo-time-card" aria-label="Khu vực Demo thời gian">
    <header className="rf-card-header"><h2>Demo thời gian</h2><span className="rf-count">{workspace.enabled ? "Đang bật" : "Chưa bật"}</span></header>
    <dl className="rf-demo-time-facts">
      <div><dt>Thời gian giả lập</dt><dd>{Number.isFinite(displayedNow) ? new Date(displayedNow).toLocaleString("vi-VN") : "Chưa xác định"}</dd></div>
      <div><dt>Giờ thi đấu dự kiến</dt><dd>{Number.isFinite(scheduledAt) ? new Date(scheduledAt).toLocaleString("vi-VN") : "Chưa có lịch"}</dd></div>
      <div><dt>Giai đoạn</dt><dd>{phase}</dd></div>
      <div><dt>Mốc tiếp theo</dt><dd>{nextLabel}</dd></div>
      {waitingTeams.length ? <div><dt>Đội đang chờ QĐ11</dt><dd>{waitingTeams.map(team => `${context?.home.id === team.teamId ? context.home.name : context?.away.id === team.teamId ? context.away.name : team.teamId} ${team.present}/${team.minimum}`).join(" · ")}</dd></div> : null}
    </dl>
    {nextAction === "WAIT_END" && waitingTeams.length > 1
      ? <label className="rf-field">Chọn đội để tiến mốc<select value={selectedTeamId} onChange={event => setTeamId(event.target.value)}>{waitingTeams.map(team => <option key={team.teamId} value={team.teamId}>{context?.home.id === team.teamId ? context.home.name : context?.away.id === team.teamId ? context.away.name : team.teamId} · {team.present}/{team.minimum}</option>)}</select></label>
      : null}
    {nextAction ? <button className="rf-button demo-time-button" type="button" disabled={busy || disabled || nextAction === "WAIT_END" && !selectedTeamId} onClick={() => void advance(nextAction)}>
      <span className="demo-time-label">Demo</span>{busy ? "Đang cập nhật…" : workspace.actions?.[nextAction] ?? nextAction}
    </button> : null}
    {notice ? <p role="status">{notice}</p> : null}
    {error ? <p className="rf-inline-error" role="alert">{error}</p> : null}
  </section>;
}
