import { useEffect, useState } from "react";
import type { Player, PlayerLeaveRequest, PlayerTeamRequest, Team } from "../api/competition";
import { Modal } from "./Modal";
import { matchesRequestSearch, RequestStatus } from "./playerRequestPresentation";
import { RequestAvatar, RequestFacts, RequestReload, teamRequestDate, teamRequestDay, teamRequestFact } from "./teamRequestPresentation";

type Decision = "APPROVED" | "REJECTED";
type Item = { kind: "join"; request: PlayerTeamRequest } | { kind: "leave"; request: PlayerLeaveRequest };
const groups = [["PENDING", "Cần xử lý"], ["APPROVED", "Đã chấp thuận"], ["REJECTED", "Đã từ chối"], ["ALL", "Tất cả"]] as const;
const statuses: Record<PlayerTeamRequest["status"], string> = {
  PENDING: "Chờ xử lý", APPROVED: "Đã chấp thuận", REJECTED: "Đã từ chối", WITHDRAWN: "Đã rút yêu cầu",
};
const pageSize = 10;
const itemKey = (item: Item) => `${item.kind}:${item.request.id}`;
const sentAt = (item: Item) => item.kind === "join" ? item.request.createdAt : item.request.requestedAt;
const kindName = (item: Item) => item.kind === "join" ? "Gia nhập đội" : "Rời đội";

export function CaptainMemberRequests({ teams, joins, leaves, members, scopeTeamId, loading, submitting, error, joinDecisionError, reload, onDecision }: {
  teams: Team[];
  joins: PlayerTeamRequest[];
  leaves: PlayerLeaveRequest[];
  members: Player[];
  scopeTeamId: string;
  loading: boolean;
  submitting: boolean;
  error: string | null;
  joinDecisionError: { requestId: string; message: string } | null;
  reload: () => void;
  onDecision: (item: Item, decision: Decision, reason: string) => Promise<boolean>;
}) {
  const [team, setTeam] = useState(scopeTeamId);
  const [group, setGroup] = useState<(typeof groups)[number][0]>("PENDING");
  const [kind, setKind] = useState("all");
  const [search, setSearch] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(0);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [decision, setDecision] = useState<Decision | null>(null);
  const [reason, setReason] = useState("");
  useEffect(() => { setTeam(scopeTeamId); setPage(0); }, [scopeTeamId]);

  const teamNames = new Map(teams.map(item => [item.id, item.name]));
  const players = new Map(members.map(player => [player.id, player]));
  const items: Item[] = [...joins.map(request => ({ kind: "join" as const, request })), ...leaves.map(request => ({ kind: "leave" as const, request }))];
  const scoped = items.filter(item => teamNames.has(item.request.teamId) && (!team || item.request.teamId === team));
  const pendingJoins = scoped.filter(item => item.kind === "join" && item.request.status === "PENDING").length;
  const pendingLeaves = scoped.filter(item => item.kind === "leave" && item.request.status === "PENDING").length;
  const invalidRange = Boolean(from && to && from > to);
  const getName = (item: Item) => (item.kind === "join" ? item.request.fullName : item.request.playerName) || "Cầu thủ";
  const getMember = (item: Item) => item.kind === "leave" ? players.get(item.request.playerId) : undefined;
  const getStudentId = (item: Item) => item.kind === "join" ? item.request.studentId : getMember(item)?.studentId;
  const getTeamName = (item: Item) => teamNames.get(item.request.teamId) ?? item.request.teamName ?? "Đội bóng";
  const getMessage = (item: Item) => item.kind === "join" ? item.request.message : item.request.reason;
  const getStatus = (item: Item) => item.kind === "leave" && item.request.status === "PENDING" && item.request.overdue ? "Chờ xử lý · Quá 3 ngày" : statuses[item.request.status];
  const matches = scoped.filter(item => {
    if (invalidRange || (group !== "ALL" && item.request.status !== group) || (kind !== "all" && item.kind !== kind)) return false;
    const day = teamRequestDay(sentAt(item));
    return (!from || day >= from) && (!to || day <= to)
      && matchesRequestSearch(search, getName(item), getStudentId(item), getTeamName(item), getMessage(item));
  }).sort((a, b) => Date.parse(sentAt(b)) - Date.parse(sentAt(a)));
  const pageCount = Math.max(1, Math.ceil(matches.length / pageSize));
  const activePage = Math.min(page, pageCount - 1);
  const selected = items.find(item => itemKey(item) === selectedKey && teamNames.has(item.request.teamId));
  const selectedTeam = selected?.kind === "join" ? teams.find(item => item.id === selected.request.teamId) : undefined;
  const activeMemberCount = selectedTeam ? members.filter(member => member.teamId === selectedTeam.id && !member.leftAt).length : 0;
  const rosterFull = Boolean(selectedTeam && activeMemberCount >= selectedTeam.maxPlayers);
  const selectedJoinError = selected?.kind === "join" && joinDecisionError?.requestId === selected.request.id ? joinDecisionError.message : null;
  const selectedPlayer = selected ? getMember(selected) : undefined;
  const selectedProfile = selected?.kind === "join" ? selected.request.profileData : undefined;
  const settledAt = selected?.kind === "join" ? selected.request.respondedAt : selected?.request.reviewedAt;
  const canDecide = selected?.request.status === "PENDING" && !loading && !error;

  function resetFilters() {
    setTeam(scopeTeamId);
    setGroup("PENDING");
    setKind("all");
    setSearch("");
    setFrom("");
    setTo("");
    setPage(0);
  }

  function open(item: Item) {
    setDecision(null);
    setReason("");
    setSelectedKey(itemKey(item));
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!selected || !canDecide || !decision || submitting || (decision === "REJECTED" && !reason.trim())) return;
    if (await onDecision(selected, decision, reason.trim())) {
      setDecision(null);
      setReason("");
    }
  }

  return <section className="panel data-panel team-request-workspace">
    <header className="panel-heading"><h2>Yêu cầu thành viên</h2><RequestReload busy={loading || submitting} onClick={reload} /></header>
    <dl className="team-request-metrics">
      <div><dt>Tổng đang chờ</dt><dd>{loading || error ? "—" : pendingJoins + pendingLeaves}</dd></div>
      <div><dt>Gia nhập đang chờ</dt><dd>{loading || error ? "—" : pendingJoins}</dd></div>
      <div><dt>Rời đội đang chờ</dt><dd>{loading || error ? "—" : pendingLeaves}</dd></div>
    </dl>
    <div className="team-request-groups" role="group" aria-label="Nhóm trạng thái">
      {groups.map(([value, label]) => <button type="button" key={value} aria-pressed={group === value} onClick={() => { setGroup(value); setPage(0); }}>{label}</button>)}
    </div>
    <div className="team-request-filters team-request-member-filters">
      <label className="field">Đội bóng<select value={team} onChange={e => { setTeam(e.target.value); setPage(0); }}>
        <option value="">Tất cả đội quản lý</option>{teams.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select></label>
      <label className="field">Loại yêu cầu<select value={kind} onChange={e => { setKind(e.target.value); setPage(0); }}>
        <option value="all">Tất cả loại</option><option value="join">Gia nhập đội</option><option value="leave">Rời đội</option>
      </select></label>
      <label className="field">Tìm kiếm<input type="search" maxLength={150} value={search} placeholder="Tên, MSSV hoặc đội" onChange={e => { setSearch(e.target.value); setPage(0); }} /></label>
      <label className="field">Từ ngày<input type="date" value={from} onChange={e => { setFrom(e.target.value); setPage(0); }} /></label>
      <label className="field">Đến ngày<input type="date" value={to} onChange={e => { setTo(e.target.value); setPage(0); }} /></label>
      <button className="text-button" type="button" onClick={resetFilters}>Đặt lại bộ lọc</button>
    </div>
    {invalidRange ? <p className="message-banner message-error" role="alert">Từ ngày không được sau Đến ngày.</p> : null}
    {error && !selected ? <p className="message-banner message-error" role="alert">{error}</p> : null}
    {loading ? <p className="loading-state" role="status">Đang tải yêu cầu…</p> : matches.length ? <>
      <p className="pr-count" aria-live="polite">{matches.length} yêu cầu phù hợp</p>
      <ul className="team-request-list">
        {matches.slice(activePage * pageSize, (activePage + 1) * pageSize).map(item => <li key={itemKey(item)} className="team-request-row">
          <div className="team-request-identity">
            <RequestAvatar url={item.kind === "join" ? item.request.profileData?.avatarUrl : undefined} />
            <div><h3>{getName(item)}</h3><small>{getStudentId(item) ? `MSSV: ${getStudentId(item)}` : "Chưa có MSSV"} · {getTeamName(item)}</small></div>
          </div>
          <div className="team-request-row-meta"><strong>{kindName(item)}</strong><time dateTime={sentAt(item)}>{teamRequestDate(sentAt(item))}</time></div>
          <RequestStatus status={item.request.status}>{getStatus(item)}</RequestStatus>
          <button type="button" className={item.request.status === "PENDING" ? "primary-button" : "secondary-button"} onClick={() => open(item)}>
            {item.request.status === "PENDING" ? "Xem & xử lý" : "Xem chi tiết"}
          </button>
        </li>)}
      </ul>
      {pageCount > 1 ? <div className="pr-page-actions">
        <button type="button" className="text-button" disabled={!activePage} onClick={() => setPage(activePage - 1)}>Trước</button>
        <span>Trang {activePage + 1}/{pageCount}</span>
        <button type="button" className="text-button" disabled={activePage + 1 >= pageCount} onClick={() => setPage(activePage + 1)}>Sau</button>
      </div> : null}
    </> : !invalidRange && !error ? <div className="pr-empty"><h3>{group === "PENDING" ? "Không có yêu cầu cần xử lý" : "Không có yêu cầu phù hợp"}</h3><p>Đổi nhóm trạng thái hoặc bộ lọc để tra cứu lịch sử.</p></div> : null}

    <Modal open={Boolean(selected)} title={selected ? getName(selected) : "Chi tiết yêu cầu"} description={selected ? `${kindName(selected)} · ${getTeamName(selected)}` : undefined}
      eyebrow="YÊU CẦU THÀNH VIÊN" className="team-request-modal" onClose={() => { if (!submitting) setSelectedKey(null); }}>
      {selected ? <div className="team-request-detail">
        <RequestStatus status={selected.request.status}>{getStatus(selected)}</RequestStatus>
        <section><h3>Cá nhân & sinh viên</h3><RequestFacts items={[
          ["Họ và tên", getName(selected)],
          ["Ngày sinh", teamRequestFact("birthDate", selected.kind === "join" ? selected.request.birthDate : selectedPlayer?.birthDate)],
          ["Giới tính", teamRequestFact("gender", selectedProfile?.gender)],
          ["Mã sinh viên", getStudentId(selected)],
          ["Khoa", selectedProfile?.faculty], ["Ngành học", selectedProfile?.major], ["Niên khóa", selectedProfile?.academicYear],
        ]} /></section>
        <section><h3>Liên hệ</h3><RequestFacts items={[
          ["Email", selected.kind === "join" ? selected.request.contactEmail : selectedPlayer?.contactEmail],
          ["Điện thoại", selectedProfile?.phone],
        ]} /></section>
        <section><h3>Thông tin bóng đá</h3><RequestFacts items={[
          ["Đội bóng", getTeamName(selected)], ["Vị trí", teamRequestFact("playingPosition", selectedProfile?.playingPosition ?? selectedPlayer?.position)],
          ["Chân thuận", teamRequestFact("dominantFoot", selectedProfile?.dominantFoot)], ["Số áo", selectedPlayer?.jerseyNumber],
          ["Chiều cao", teamRequestFact("heightCm", selectedProfile?.heightCm)], ["Cân nặng", teamRequestFact("weightKg", selectedProfile?.weightKg)],
        ]} /></section>
        <section><h3>Nội dung yêu cầu</h3><p>{getMessage(selected) || "Không có lời nhắn kèm theo."}</p></section>
        <section><h3>Lịch sử xử lý</h3><RequestFacts items={[
          ["Thời gian gửi", teamRequestDate(sentAt(selected))], ["Kết quả", getStatus(selected)],
          ["Thời gian xử lý", settledAt ? teamRequestDate(settledAt) : null], ["Phản hồi", selected.request.decisionReason],
        ]} /></section>
        {rosterFull && selected?.request.status === "PENDING" ? (
          <p className="message-banner message-warning">CLB đã đủ {activeMemberCount}/{selectedTeam?.maxPlayers} thành viên. Bạn vẫn có thể từ chối hoặc chờ có chỗ trống.</p>
        ) : null}
        {error || selectedJoinError ? <p className="message-banner message-error" role="alert">{error ?? selectedJoinError}</p> : null}
        {selected.request.status === "PENDING" ? <footer className="team-request-detail-actions">
          {decision ? <form onSubmit={event => void submit(event)}>
            <h3>{decision === "APPROVED" ? `Xác nhận chấp thuận yêu cầu ${kindName(selected).toLowerCase()}?` : "Xác nhận từ chối yêu cầu?"}</h3>
            {selected.kind === "leave" && decision === "APPROVED" ? <p>Cầu thủ sẽ rời đội khi hệ thống áp dụng quyết định.</p> : null}
            <label className="field">{decision === "REJECTED" ? "Lý do từ chối (bắt buộc)" : "Ghi chú phản hồi (không bắt buộc)"}
              <textarea value={reason} onChange={e => setReason(e.target.value)} rows={3} maxLength={2000} required={decision === "REJECTED"} />
            </label>
            <div className="button-row"><button type="button" className="secondary-button" disabled={submitting} onClick={() => { setDecision(null); setReason(""); }}>Hủy</button>
              <button type="submit" className={decision === "APPROVED" ? "primary-button" : "danger-button"}
                disabled={!canDecide || submitting || (decision === "REJECTED" && !reason.trim())}>{submitting ? "Đang xử lý…" : "Xác nhận"}</button>
            </div>
          </form> : <div className="button-row">
            <button type="button" className="primary-button" disabled={!canDecide || submitting} onClick={() => setDecision("APPROVED")}>
              {selected.kind === "leave" ? "Chấp thuận rời đội" : "Chấp thuận gia nhập"}
            </button>
            <button type="button" className="text-button danger-text-button" disabled={!canDecide || submitting} onClick={() => setDecision("REJECTED")}>Từ chối</button>
          </div>}
          {error || selectedJoinError ? <button type="button" className="text-button" onClick={reload} disabled={loading || submitting}>Tải lại hồ sơ</button> : null}
        </footer> : null}
      </div> : null}
    </Modal>
  </section>;
}
