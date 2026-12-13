import { useEffect, useState } from "react";
import { getPublicTeamDetail, getTeamTournamentInvitations, type Player, type RosterEntry, type TournamentPlayerInvitation } from "../api/competition";
import { lineupPositionLabel } from "../utils/matchLineupPresentation";
import { PublicSportImage } from "./TeamPublicProfile";

const lineupLabels = { STARTER: "Đá chính", SUBSTITUTE: "Dự bị" };
const competitionLabels = { PLAYING_CAPTAIN: "Đội trưởng", VICE_CAPTAIN: "Đội phó", PLAYER: "Cầu thủ" };
const confirmationLabels: Record<TournamentPlayerInvitation["status"], string> = {
  PENDING: "Chờ xác nhận", ACCEPTED: "Đã xác nhận", DECLINED: "Đã từ chối", EXPIRED: "Đã hết hạn",
  CANCELLED: "Đã hủy", INVALIDATED: "Không còn hiệu lực", WITHDRAWN: "Đã rút xác nhận",
};
const normalized = (value: string) => value.trim().toLocaleLowerCase("vi").normalize("NFD").replace(/\p{M}/gu, "").replace(/đ/g, "d");

export function ParticipationRoster({ teamId, tournamentId, official, status, captainNote, organizerNote, roster, players, canManage, loading, error, revision }: {
  teamId: string; tournamentId: string; official: boolean; status: string; captainNote?: string | null; organizerNote?: string | null;
  roster: RosterEntry[]; players: Player[]; canManage: boolean; loading: boolean; error: string; revision: number;
}) {
  const [search, setSearch] = useState("");
  const [position, setPosition] = useState("");
  const [lineup, setLineup] = useState("");
  const [sort, setSort] = useState<"ascending" | "descending">("ascending");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const [avatars, setAvatars] = useState(new Map<string, string>());
  const [invitations, setInvitations] = useState<TournamentPlayerInvitation[]>([]);
  const [invitationError, setInvitationError] = useState(false);
  useEffect(() => {
    let active = true;
    void getPublicTeamDetail(teamId).then(({players}) => {
      if (active) setAvatars(new Map(players.flatMap(player => player.avatarUrl ? [[player.id, player.avatarUrl] as const] : [])));
    }).catch(() => { if (active) setAvatars(new Map()); });
    return () => { active = false; };
  }, [teamId]);
  useEffect(() => {
    if (!canManage) return;
    let active = true;
    void getTeamTournamentInvitations(teamId, tournamentId).then(result => {
      if (active) { setInvitations(result.invitations); setInvitationError(false); }
    }).catch(() => { if (active) { setInvitations([]); setInvitationError(true); } });
    return () => { active = false; };
  }, [canManage, teamId, tournamentId, revision]);

  const playerById = new Map(players.map(player => [player.id, player]));
  // The API returns newest invitations first. Do not use roster approval as an invitation status.
  const invitationByPlayer = new Map<string, TournamentPlayerInvitation["status"]>();
  if (canManage) for (const invitation of invitations) {
    if (!invitationByPlayer.has(invitation.player_id)) invitationByPlayer.set(invitation.player_id, invitation.status);
  }
  const rows = roster.map(entry => {
    const player = playerById.get(entry.playerId);
    const registeredPosition = entry.positionSnapshot ?? player?.position ?? null;
    return { entry, name: entry.playerNameSnapshot ?? player?.fullName ?? "Chưa cập nhật tên",
      studentId: entry.studentIdSnapshot ?? player?.studentId, shirt: entry.jerseyNumberSnapshot,
      position: registeredPosition ? lineupPositionLabel(registeredPosition) : entry.isGoalkeeper ? "Thủ môn" : lineupPositionLabel(null),
      confirmation: invitationByPlayer.get(entry.playerId) };
  });
  const positions = [...new Set(rows.map(row => row.position))].sort((a, b) => a.localeCompare(b, "vi"));
  const hasConfirmation = rows.some(row => row.confirmation);
  const query = normalized(search);
  const filtered = rows.filter(row => (!position || row.position === position) && (!lineup || row.entry.lineupRole === lineup)
    && (!query || normalized(row.name).includes(query) || normalized(row.studentId ?? "").includes(query) || (row.shirt != null && String(row.shirt) === query)))
    .sort((a,b) => Number(a.shirt == null) - Number(b.shirt == null)
      || (sort === "ascending" ? 1 : -1) * ((a.shirt ?? 0) - (b.shirt ?? 0)) || a.name.localeCompare(b.name,"vi"));
  const counts = [
    ["Đăng ký", rows.length],
    ["Đá chính", rows.filter(row => row.entry.lineupRole === "STARTER").length],
    ["Dự bị", rows.filter(row => row.entry.lineupRole === "SUBSTITUTE").length],
    ["Thủ môn", rows.filter(row => row.position === "Thủ môn").length],
  ] as const;
  const filterCount = Number(Boolean(position)) + Number(Boolean(lineup)) + Number(sort !== "ascending");

  return <section className="participation-roster" aria-label="Hồ sơ và danh sách cầu thủ">
    <div className="participation-section-heading">
      <h3>{official ? "Danh sách cầu thủ chính thức" : "Danh sách cầu thủ đã đăng ký"}</h3>
      {!loading && !error && <span className="participation-roster-status">{rows.length} cầu thủ</span>}
    </div>
    <p className="participation-roster-scope">Hồ sơ dự giải · {status}. Không phải đội hình từng trận.</p>
    {(captainNote || organizerNote) && <section className="participation-notes">
      <button className="button-secondary" type="button" aria-expanded={notesOpen} onClick={() => setNotesOpen(open => !open)}>
        {notesOpen ? "Ẩn phản hồi" : organizerNote ? "Xem phản hồi của BTC" : "Xem ghi chú của đội trưởng"}
      </button>
      {notesOpen ? <dl>
        {captainNote && <div><dt>Ghi chú của đội trưởng</dt><dd>{captainNote}</dd></div>}
        {organizerNote && <div><dt>Phản hồi của BTC</dt><dd>{organizerNote}</dd></div>}
      </dl> : null}
    </section>}
    {loading ? <div className="loading-state" role="status">Đang tải danh sách dự giải…</div> : error ? null : !rows.length
      ? <div className="empty-state"><p>Chưa có danh sách cầu thủ trong hồ sơ dự giải.</p></div> : <>
        <dl className="participation-counts">{counts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
        <div className="participation-roster-filters">
          <label className="field participation-roster-search"><span className="sr-only">Tìm cầu thủ</span><input type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Tên, MSSV hoặc số áo" /></label>
          <button className="button-secondary participation-filter-toggle" type="button" aria-expanded={filtersOpen} aria-controls="participation-roster-advanced" onClick={() => setFiltersOpen(open => !open)}>
            Bộ lọc{filterCount > 0 ? ` (${filterCount})` : ""}
          </button>
          <div className={`participation-roster-advanced${filtersOpen ? " is-open" : ""}`} id="participation-roster-advanced">
            <label className="field">Vị trí<select value={position} onChange={e => setPosition(e.target.value)}><option value="">Tất cả vị trí</option>{positions.map(value => <option key={value}>{value}</option>)}</select></label>
            <label className="field">Vai trò đăng ký<select value={lineup} onChange={e => setLineup(e.target.value)}><option value="">Tất cả vai trò</option>{Object.entries(lineupLabels).map(([key,label]) => <option key={key} value={key}>{label}</option>)}</select></label>
            <label className="field">Sắp xếp số áo<select value={sort} onChange={e => setSort(e.target.value === "descending" ? "descending" : "ascending")}><option value="ascending">Tăng dần</option><option value="descending">Giảm dần</option></select></label>
          </div>
        </div>
        {invitationError && <p className="participation-result-count" role="status">Chưa tải được trạng thái xác nhận lời mời.</p>}
        <p className="participation-result-count" aria-live="polite">{query || position || lineup ? `Hiển thị ${filtered.length}/${rows.length} cầu thủ` : ""}</p>
        {filtered.length ? <div className="participation-table-wrap">
          <table className="participation-table" aria-label="Danh sách cầu thủ đăng ký giải" role="table">
            <thead role="rowgroup"><tr role="row">
              <th scope="col" role="columnheader" aria-sort={sort}>Số áo</th><th scope="col" role="columnheader">Cầu thủ</th><th scope="col" role="columnheader">Vị trí</th>
              <th scope="col" role="columnheader">Vai trò đăng ký</th><th scope="col" role="columnheader">Chức danh</th>
              {hasConfirmation && <th scope="col" role="columnheader">Xác nhận lời mời</th>}
            </tr></thead>
            <tbody role="rowgroup">{filtered.map(row => <tr key={row.entry.id} role="row">
              <td role="cell" className="participation-shirt"><span>{row.shirt ?? "—"}</span></td>
              <th scope="row" role="rowheader" className="participation-person"><div>
                <PublicSportImage name={row.name} url={avatars.get(row.entry.playerId)} person />
                <span><strong>{row.name}</strong><small>{row.studentId ? "MSSV " + row.studentId : "Chưa có MSSV"}</small></span>
              </div></th>
              <td role="cell" data-label="Vị trí">{row.position}</td>
              <td role="cell" data-label="Vai trò đăng ký">{lineupLabels[row.entry.lineupRole] ?? "Chưa ghi nhận"}</td>
              <td role="cell" data-label="Chức danh">{row.entry.competitionRole ? competitionLabels[row.entry.competitionRole] : "Chưa ghi nhận"}</td>
              {hasConfirmation && <td role="cell" data-label="Xác nhận lời mời"><span className={row.confirmation === "ACCEPTED" ? "participation-confirmed" : undefined}>{row.confirmation ? confirmationLabels[row.confirmation] : "Chưa ghi nhận"}</span></td>}
            </tr>)}</tbody>
          </table>
        </div> : <div className="empty-state"><p>Không có cầu thủ phù hợp bộ lọc.</p><button className="text-button" type="button" onClick={() => { setSearch(""); setPosition(""); setLineup(""); }}>Xóa bộ lọc</button></div>}
      </>}
  </section>;
}
