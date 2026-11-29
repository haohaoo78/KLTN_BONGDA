import { useEffect, useState } from "react";
import { advanceTournamentDemoTime, getTournamentDemoTime, type TournamentDemoAction, type TournamentDemoWorkspace } from "../api/tournamentDemoTime";
import "./demo-time.css";

export function TournamentDemoTimeButton({ tournamentId, action, revision, onChanged, disabled = false }: {
  tournamentId: string; action: TournamentDemoAction; revision?: string | number;
  onChanged: (workspace: TournamentDemoWorkspace) => void; disabled?: boolean;
}) {
  const [data, setData] = useState<{ id: string; workspace: TournamentDemoWorkspace } | null>(null);
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  useEffect(() => {
    let active = true; setError(""); setData(null);
    const load = () => void getTournamentDemoTime(tournamentId).then(workspace => { if (active) setData({ id: tournamentId, workspace }); }).catch(() => { if (active) setData(null); });
    load(); const timer = window.setInterval(load, 10000); window.addEventListener("focus", load);
    return () => { active = false; window.clearInterval(timer); window.removeEventListener("focus", load); };
  }, [tournamentId, action, revision]);
  if (data?.id !== tournamentId || !data.workspace.available) return null;
  const workspace = data.workspace, item = workspace.actions?.[action];
  async function advance() {
    if (busy || disabled || !item?.allowed) return;
    setBusy(true); setError("");
    try { const next = await advanceTournamentDemoTime(tournamentId, action, workspace.revision ?? 0); setData({ id: tournamentId, workspace: next }); onChanged(next); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Không chuyển được mốc thời gian."); void getTournamentDemoTime(tournamentId).then(next => setData({ id: tournamentId, workspace: next })).catch(() => undefined); }
    finally { setBusy(false); }
  }
  return <span className="demo-time-inline"><button type="button" className="button button-secondary demo-time-button" disabled={busy || disabled || !item?.allowed} title={item?.reason ?? "Chỉ chuyển mốc thời gian; tiếp tục bằng thao tác nghiệp vụ chính thức."} onClick={() => void advance()}><span className="demo-time-label">Demo</span>{busy ? "Đang cập nhật…" : item?.label}</button>{error ? <small role="alert" className="form-error">{error}</small> : null}</span>;
}
