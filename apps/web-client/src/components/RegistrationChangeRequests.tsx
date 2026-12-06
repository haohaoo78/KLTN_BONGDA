import { useEffect, useRef, useState } from "react";
import {
  decideRegistrationChangeRequest,
  getTournamentRegistrationChangeRequests,
  getTournamentRegistrations,
  type RegistrationChangeRequest,
  type TeamRegistration,
} from "../api/competition";
import { NOTIFICATION_REALTIME_EVENT } from "../api/client";

export function isOpenRosterRequest(request: RegistrationChangeRequest) {
  return request.status === "PENDING" || request.status === "PROCESSING";
}

const statusLabels = {
  PENDING: "Chờ BTC xét duyệt",
  PROCESSING: "Đang áp dụng quyết định",
  APPROVED: "Đã chấp thuận",
  REJECTED: "Đã từ chối",
};

type Snapshot = RegistrationChangeRequest["previousRoster"][number];

function playerKey(player: Snapshot) {
  return String(player.playerId ?? player.player_id ?? "");
}

function playerLabel(player: Snapshot) {
  return String(player.fullName ?? player.playerName ?? player.playerNameSnapshot ?? "Cầu thủ chưa có tên");
}

function rosterChanges(request: RegistrationChangeRequest) {
  const previousIds = new Set(request.previousRoster.map(playerKey));
  const proposedIds = new Set(request.proposedRoster.map(playerKey));
  return {
    added: request.proposedRoster.filter(player => !previousIds.has(playerKey(player))),
    removed: request.previousRoster.filter(player => !proposedIds.has(playerKey(player))),
  };
}

export function RosterRequestList({
  requests, teamLabel, busy, onDecision, decisionError,
}: {
  requests: RegistrationChangeRequest[];
  teamLabel?: (request: RegistrationChangeRequest) => string;
  busy?: boolean;
  onDecision?: (request: RegistrationChangeRequest, decision: "APPROVED" | "REJECTED", note: string) => Promise<void>;
  decisionError?: { id: string; message: string } | null;
}) {
  const [notes, setNotes] = useState<Record<string, string>>({});
  const ordered = [...requests].sort((a, b) => Number(isOpenRosterRequest(b)) - Number(isOpenRosterRequest(a)) || b.createdAt.localeCompare(a.createdAt));
  if (!ordered.length) return <p>Chưa có yêu cầu thay đổi danh sách cầu thủ.</p>;
  return <div className="registration-change-requests">
    {ordered.map(request => {
      const { added, removed } = rosterChanges(request);
      const note = notes[request.id] ?? "";
      return <details className="roster-request-card" key={request.id}>
        <summary>
          <strong>{teamLabel ? `${teamLabel(request)} · ` : ""}{request.requestKind === "LOCKED_PLAYER_ADDITION" ? "Bổ sung cầu thủ" : "Cập nhật danh sách"}</strong>
          <span className={`status-pill status-${request.status.toLowerCase()}`}>{statusLabels[request.status]}</span>
          <small>{new Date(request.createdAt).toLocaleString("vi-VN")}</small>
          {added.length ? <small>Thêm: {added.map(playerLabel).join(", ")}</small> : null}
          {removed.length ? <small>Loại: {removed.map(playerLabel).join(", ")}</small> : null}
          <span className="roster-request-action">{onDecision && isOpenRosterRequest(request) ? "Xem & xử lý" : "Xem chi tiết"}</span>
        </summary>
        <div className="roster-request-body">
          <p><strong>Lý do gửi:</strong> {request.reason}</p>
          <div className="roster-compare">
            <section><h4>Danh sách trước thay đổi ({request.previousRoster.length})</h4>
              <ul>{request.previousRoster.map((player, index) => <li key={index}>{playerLabel(player)}
                {removed.includes(player) ? <strong> · Đề xuất loại</strong> : null}</li>)}</ul>
            </section>
            <section><h4>Danh sách đề xuất ({request.proposedRoster.length})</h4>
              <ul>{request.proposedRoster.map((player, index) => <li key={index}>{playerLabel(player)}
                {added.includes(player) ? <strong> · Bổ sung</strong> : null}</li>)}</ul>
            </section>
          </div>
          {request.decisionNote ? <p><strong>Phản hồi của BTC:</strong> {request.decisionNote}</p> : null}
          {decisionError?.id === request.id ? <p className="message-banner message-error" role="alert">{decisionError.message}</p> : null}
          {onDecision && request.status === "PENDING" ? <>
            <label className="field">Căn cứ chấp thuận hoặc lý do từ chối
              <textarea rows={3} maxLength={2000} value={note} onChange={event => setNotes(current => ({ ...current, [request.id]: event.target.value }))} />
            </label>
            <div className="button-row">
              <button type="button" className="primary-button" disabled={busy || !note.trim()} onClick={() => void onDecision(request, "APPROVED", note.trim())}>Chấp thuận</button>
              <button type="button" className="button-secondary" disabled={busy || !note.trim()} onClick={() => void onDecision(request, "REJECTED", note.trim())}>Từ chối</button>
            </div>
          </> : null}
          {onDecision && request.status === "PROCESSING" && (request.desiredDecision === "APPROVED" || request.desiredDecision === "REJECTED") && request.decisionNote
            ? <button type="button" className="button-secondary" disabled={busy} onClick={() => {
              if ((request.desiredDecision === "APPROVED" || request.desiredDecision === "REJECTED") && request.decisionNote) {
                void onDecision(request, request.desiredDecision, request.decisionNote);
              }
            }}>Tiếp tục áp dụng quyết định</button> : null}
        </div>
      </details>;
    })}
  </div>;
}

export function BtcRosterRequests({ tournamentId, teamNames, onNotice }: {
  tournamentId: string;
  teamNames: ReadonlyMap<string, string>;
  onNotice: (message: string) => void;
}) {
  const [requests, setRequests] = useState<RegistrationChangeRequest[]>([]);
  const [registrations, setRegistrations] = useState<TeamRegistration[]>([]);
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [decisionError, setDecisionError] = useState<{ id: string; message: string } | null>(null);
  const submitting = useRef(false);

  useEffect(() => {
    const reload = () => setRevision(value => value + 1);
    window.addEventListener(NOTIFICATION_REALTIME_EVENT, reload);
    return () => window.removeEventListener(NOTIFICATION_REALTIME_EVENT, reload);
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    void Promise.all([getTournamentRegistrationChangeRequests(tournamentId), getTournamentRegistrations(tournamentId)])
      .then(([list, teams]) => {
        if (!active) return;
        setRequests(list.changeRequests);
        setRegistrations(teams.registrations);
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "Không tải được yêu cầu thay đổi danh sách.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [tournamentId, revision]);

  async function decide(request: RegistrationChangeRequest, decision: "APPROVED" | "REJECTED", note: string) {
    if (submitting.current || !note || loading || error) return;
    if (!window.confirm(decision === "APPROVED" ? "Chấp thuận thay đổi danh sách cầu thủ?" : "Từ chối yêu cầu thay đổi danh sách?")) return;
    submitting.current = true;
    setBusy(true);
    setDecisionError(null);
    try {
      const { changeRequest } = await decideRegistrationChangeRequest(request.id, decision, note);
      setRequests(current => current.map(item => item.id === request.id ? changeRequest : item));
      if (changeRequest.status === "APPROVED" || changeRequest.status === "REJECTED") {
        onNotice(changeRequest.status === "APPROVED" ? "Đã chấp thuận yêu cầu thay đổi danh sách." : "Đã từ chối yêu cầu thay đổi danh sách.");
      }
    } catch (cause) {
      setDecisionError({ id: request.id, message: cause instanceof Error ? cause.message : "Chưa thể lưu quyết định của BTC." });
    } finally {
      setRevision(value => value + 1);
      submitting.current = false;
      setBusy(false);
    }
  }

  const teamByRegistration = new Map(registrations.map(item => [item.id, teamNames.get(item.teamId) ?? "Đội bóng"]));
  return <section className="panel data-panel roster-request-panel">
    <header className="panel-heading">
      <div><h3>Yêu cầu thay đổi danh sách</h3>{!loading && !error ? <p>{requests.filter(isOpenRosterRequest).length} yêu cầu cần xử lý</p> : null}</div>
      <button type="button" className="text-button" disabled={loading || busy} onClick={() => setRevision(value => value + 1)}>Tải lại</button>
    </header>
    {loading ? <p role="status">Đang tải yêu cầu…</p> : null}
    {busy ? <p role="status">Đang lưu quyết định…</p> : null}
    {error ? <p className="message-banner message-error" role="alert">{error}</p> : null}
    {requests.length || (!loading && !error) ? <RosterRequestList requests={requests}
      teamLabel={request => teamByRegistration.get(request.registrationId) ?? "Đội bóng"}
      busy={loading || busy || Boolean(error)} onDecision={decide} decisionError={decisionError} /> : null}
  </section>;
}
