import { useEffect, useState } from "react";
import { ApiError } from "../api/client";
import { advanceTournamentDemoTime, getTournamentDemoTime, type TournamentDemoAction, type TournamentDemoWorkspace } from "../api/tournamentDemoTime";
import "./demo-time.css";
import { useDemoRuntime } from "../utils/demoRuntime";

export function TournamentDemoTimeButton({ tournamentId, action, revision, onChanged, disabled = false }: {
  tournamentId: string; action: TournamentDemoAction; revision?: string | number;
  onChanged: (workspace: TournamentDemoWorkspace) => void; disabled?: boolean;
}) {
  const runtime = useDemoRuntime();
  const demoEnabled = runtime?.enabled;
  const [data, setData] = useState<{ id: string; workspace: TournamentDemoWorkspace } | null>(null);
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  useEffect(() => {
    let active = true; setError(""); setData(null);
    if (demoEnabled === false) return;
    const load = () => void getTournamentDemoTime(tournamentId)
      .then(workspace => { if (active) { setData({ id: tournamentId, workspace }); setError(""); } })
      .catch(cause => {
        if (!active) return;
        if (cause instanceof ApiError && cause.code === "DEMO_TIME_DISABLED") {
          setData({ id: tournamentId, workspace: { available: false } }); setError("");
        } else setError(cause instanceof Error ? cause.message : "Không tải được trạng thái Demo.");
      });
    load(); const timer = window.setInterval(load, 10000); window.addEventListener("focus", load);
    return () => { active = false; window.clearInterval(timer); window.removeEventListener("focus", load); };
  }, [tournamentId, action, revision, demoEnabled]);
  if (demoEnabled === false) return null;
  if (data?.id !== tournamentId) return error ? <span className="demo-time-inline"><small role="alert" className="form-error">Không tải được nút Demo: {error}</small></span> : null;
  if (!data.workspace.available) return null;
  const workspace = data.workspace, item = workspace.actions?.[action];
  async function advance() {
    if (busy || disabled || !item?.allowed) return;
    setBusy(true); setError("");
    try { const next = await advanceTournamentDemoTime(tournamentId, action, workspace.revision ?? 0); setData({ id: tournamentId, workspace: next }); onChanged(next); }
    catch (cause) {
      const message = cause instanceof Error ? cause.message : "Không chuyển được mốc thời gian.";
      setError(message);
      try { setData({ id: tournamentId, workspace: await getTournamentDemoTime(tournamentId) }); }
      catch (refreshCause) { setError(`${message} Không tải lại được trạng thái Demo: ${refreshCause instanceof Error ? refreshCause.message : "lỗi không xác định"}`); }
    }
    finally { setBusy(false); }
  }
  return <span className="demo-time-inline"><button type="button" className="button button-secondary demo-time-button" disabled={busy || disabled || !item?.allowed} title={item?.reason ?? "Chỉ chuyển mốc thời gian; tiếp tục bằng thao tác nghiệp vụ chính thức."} onClick={() => void advance()}><span className="demo-time-label">Demo</span>{busy ? "Đang cập nhật…" : item?.label}</button>{error ? <small role="alert" className="form-error">{error}</small> : null}</span>;
}
