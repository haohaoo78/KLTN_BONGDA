import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import {
  decideRegistrationChangeRequest,
  getTournamentRegistrationChangeRequests,
  getTournamentRegistrations,
  type RegistrationChangeRequest,
  type TeamRegistration,
  type TeamWithdrawalRequest,
  getRegistrationWithdrawalRequests,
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

const withdrawalStatusLabels = {
  ...statusLabels,
  CANCELLED: "Đội đã hủy yêu cầu",
};

function RequestCard({ title, detailId, status, statusLabel, createdAt, meta, expanded, actionable, onToggle, children }: {
  title: string;
  detailId: string;
  status: string;
  statusLabel: string;
  createdAt: string;
  meta?: string;
  expanded: boolean;
  actionable?: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  return <article className={`roster-request-card${expanded ? " is-expanded" : ""}`}>
    <header className="registration-request-heading">
      <div className="registration-request-title">
        <strong>{title}</strong>
        <small><time dateTime={createdAt}>{new Date(createdAt).toLocaleString("vi-VN")}</time>{meta ? ` · ${meta}` : ""}</small>
      </div>
      <span className={`status-pill status-${status.toLowerCase()}`}>{statusLabel}</span>
      <button type="button" className="button-secondary registration-request-toggle" aria-expanded={expanded} aria-controls={detailId} onClick={onToggle}>
        {expanded ? "Thu gọn" : actionable ? "Xem và xử lý" : "Xem chi tiết"}
      </button>
    </header>
    <div className="roster-request-body" id={detailId} hidden={!expanded}>{expanded ? children : null}</div>
  </article>;
}

export function TeamWithdrawalRequestList({ requests, teamLabel, actions }: {
  requests: TeamWithdrawalRequest[];
  teamLabel?: (request: TeamWithdrawalRequest) => string;
  actions?: (request: TeamWithdrawalRequest) => ReactNode;
}) {
  const [openId, setOpenId] = useState<string | null>(null);
  const groupId = useId();
  const ordered = [...requests].sort((a, b) => Number(["PENDING", "PROCESSING"].includes(b.status)) - Number(["PENDING", "PROCESSING"].includes(a.status))
    || b.createdAt.localeCompare(a.createdAt));
  if (!ordered.length) return <p>Chưa có yêu cầu rút đội.</p>;
  return <div className="registration-change-requests">
    {ordered.map(request => <RequestCard key={request.id} title={teamLabel?.(request) ?? "Rút đội khỏi giải"}
      detailId={`${groupId}-${request.id}`} status={request.status} statusLabel={withdrawalStatusLabels[request.status]} createdAt={request.createdAt}
      expanded={openId === request.id} actionable={Boolean(actions && teamLabel && ["PENDING", "PROCESSING"].includes(request.status))}
      onToggle={() => setOpenId(current => current === request.id ? null : request.id)}>
        <div className="registration-request-note"><strong>Lý do gửi</strong><p>{request.reason}</p></div>
        {request.decisionNote ? <div className="registration-request-note">
          <strong>{request.status === "CANCELLED" ? "Ghi nhận hủy" : "Phản hồi của BTC"}</strong>
          <p>{request.decisionNote}</p>
          {request.decidedAt && <small>Xử lý lúc {new Date(request.decidedAt).toLocaleString("vi-VN")}</small>}
        </div> : null}
        {openId === request.id ? actions?.(request) : null}
    </RequestCard>)}
  </div>;
}

export function TeamWithdrawalHistory({ registrationId, revision }: { registrationId: string; revision: number }) {
  const [requests, setRequests] = useState<TeamWithdrawalRequest[] | null>(null);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    setError(false);
    getRegistrationWithdrawalRequests(registrationId)
      .then(result => { if (active) setRequests(result.withdrawalRequests); })
      .catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, [registrationId, revision, retry]);
  return <section className="actor-history">
    <h3>Yêu cầu rút đội</h3>
    {error ? <p role="alert">Không tải được lịch sử rút đội. <button type="button" className="text-button" onClick={() => setRetry(value => value + 1)}>Thử lại</button></p>
      : requests ? <TeamWithdrawalRequestList requests={requests} /> : <p role="status">Đang tải lịch sử rút đội…</p>}
  </section>;
}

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
  requests, teamLabel, busy, onDecision, decisionError, canRetryApprovedAmendment,
}: {
  requests: RegistrationChangeRequest[];
  teamLabel?: (request: RegistrationChangeRequest) => string;
  busy?: boolean;
  onDecision?: (request: RegistrationChangeRequest, decision: "APPROVED" | "REJECTED", note: string) => Promise<void>;
  decisionError?: { id: string; message: string } | null;
  canRetryApprovedAmendment?: (request: RegistrationChangeRequest) => boolean;
}) {
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [openId, setOpenId] = useState<string | null>(null);
  const [compareId, setCompareId] = useState<string | null>(null);
  const groupId = useId();
  const ordered = [...requests].sort((a, b) => Number(isOpenRosterRequest(b)) - Number(isOpenRosterRequest(a)) || b.createdAt.localeCompare(a.createdAt));
  if (!ordered.length) return <p>Chưa có yêu cầu thay đổi danh sách cầu thủ.</p>;
  return <div className="registration-change-requests">
    {ordered.map(request => {
      const { added, removed } = rosterChanges(request);
      const note = notes[request.id] ?? "";
      const expanded = openId === request.id;
      const detailId = `${groupId}-${request.id}`;
      const title = request.requestKind === "LOCKED_PLAYER_ADDITION" ? "Bổ sung cầu thủ" : "Cập nhật danh sách";
      const showComparison = expanded && compareId === request.id;
      return <RequestCard key={request.id} title={teamLabel ? `${teamLabel(request)} · ${title}` : title}
        detailId={detailId} status={request.status} statusLabel={statusLabels[request.status]} createdAt={request.createdAt}
        meta={`${request.previousRoster.length} → ${request.proposedRoster.length} cầu thủ`}
        expanded={expanded} actionable={Boolean(onDecision && isOpenRosterRequest(request))}
        onToggle={() => { setOpenId(expanded ? null : request.id); setCompareId(null); }}>
          <div className="registration-request-note"><strong>Lý do gửi</strong><p>{request.reason}</p></div>
          <div className="registration-request-delta">
            <div>
              {added.length ? <p><strong>Thêm:</strong> {added.map(playerLabel).join(", ")}</p> : null}
              {removed.length ? <p><strong>Loại:</strong> {removed.map(playerLabel).join(", ")}</p> : null}
              {!added.length && !removed.length ? <p>Không thay đổi thành viên trong danh sách.</p> : null}
            </div>
            <button type="button" className="button-secondary" aria-expanded={showComparison} aria-controls={`${detailId}-compare`}
              onClick={() => setCompareId(showComparison ? null : request.id)}>{showComparison ? "Ẩn hai danh sách" : "So sánh hai danh sách"}</button>
          </div>
          <div className="roster-compare" id={`${detailId}-compare`} hidden={!showComparison}>
            {showComparison ? <>
            <section><h4>Danh sách trước thay đổi ({request.previousRoster.length})</h4>
              <ul>{request.previousRoster.map((player, index) => <li key={index}>{playerLabel(player)}
                {removed.includes(player) ? <strong> · Đề xuất loại</strong> : null}</li>)}</ul>
            </section>
            </> : null}
            <section><h4>Danh sách đề xuất ({request.proposedRoster.length})</h4>
              <ul>{request.proposedRoster.map((player, index) => <li key={index}>{playerLabel(player)}
                {added.includes(player) ? <strong> · Bổ sung</strong> : null}</li>)}</ul>
            </section>
          </div>
          {request.decisionNote ? <div className="registration-request-note"><strong>Phản hồi của BTC</strong><p>{request.decisionNote}</p>
            {request.decidedAt && <small>Xử lý lúc {new Date(request.decidedAt).toLocaleString("vi-VN")}</small>}
          </div> : null}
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
          {onDecision && request.decisionNote && (decisionError?.id === request.id || canRetryApprovedAmendment?.(request))
            && (request.status === "APPROVED" || request.status === "REJECTED") ? <button type="button" className="button-secondary" disabled={busy}
              onClick={() => void onDecision(request, request.status as "APPROVED" | "REJECTED", request.decisionNote!)}>Thử đồng bộ lại</button> : null}
      </RequestCard>;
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
    if (request.status === "PENDING" && !window.confirm(decision === "APPROVED" ? "Chấp thuận thay đổi danh sách cầu thủ?" : "Từ chối yêu cầu thay đổi danh sách?")) return;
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

  const registrationById = new Map(registrations.map(item => [item.id, item]));
  return <section className="panel data-panel roster-request-panel">
    <header className="panel-heading">
      <div><h3>Yêu cầu thay đổi danh sách</h3>{!loading && !error ? <p>{requests.filter(isOpenRosterRequest).length} yêu cầu cần xử lý</p> : null}</div>
      <button type="button" className="text-button" disabled={loading || busy} onClick={() => setRevision(value => value + 1)}>Tải lại</button>
    </header>
    {loading ? <p role="status">Đang tải yêu cầu…</p> : null}
    {busy ? <p role="status">Đang lưu quyết định…</p> : null}
    {error ? <p className="message-banner message-error" role="alert">{error}</p> : null}
    {requests.length || (!loading && !error) ? <RosterRequestList requests={requests}
      teamLabel={request => teamNames.get(registrationById.get(request.registrationId)?.teamId ?? "") ?? "Đội bóng"}
      canRetryApprovedAmendment={request => {
        const registration = registrationById.get(request.registrationId);
        return request.status === "APPROVED" && request.requestKind === "APPROVED_AMENDMENT"
          && registration?.status === "APPROVED" && registration.version === request.baseVersion + 1;
      }}
      busy={loading || busy || Boolean(error)} onDecision={decide} decisionError={decisionError} /> : null}
  </section>;
}
