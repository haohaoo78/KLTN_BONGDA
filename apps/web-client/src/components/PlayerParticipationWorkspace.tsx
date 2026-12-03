import { useEffect, useMemo, useState } from "react";
import { API_BASE } from "../api/client";
import {
  getMyTournamentInvitations,
  getMyTournamentSuspension,
  getPublicMatchLiveState,
  getPublicTournamentFixtures,
  getPublicTournamentSchedules,
  getPublishedTournamentTeams,
  getPublishedTournamentDraw,
  getPublicFixtureGroupStandings,
  getOfficialTournamentStatistics,
  getMyPlayerTournamentWithdrawals,
  getTournament,
  type OfficialTournamentStatistics,
  type PublicMatchLiveState,
  type Tournament,
  type TournamentPlayerInvitation,
  type PlayerTournamentWithdrawalRequest,
  type Team,
} from "../api/competition";
import type { Institution } from "../api/institutions";
import { ActorTabs, ParticipationProgress, actorTournamentStatus } from "./ActorWorkspaceParts";
import { personalInvitationLabel, personalLineupLabel, personalMatchStatus } from "./playerParticipationPresentation";
import { Modal } from "./Modal";
import { TournamentDetailPanel } from "./TournamentDetailPanel";

type PlayerFixture = {
  match: PublicMatchLiveState["match"];
  state: PublicMatchLiveState | null;
  scheduledDate: string;
  venueName: string;
  opponentName: string;
  score: string;
  suspension: boolean | null;
  suspensionReason?: string;
};
type Participation = { invitation: TournamentPlayerInvitation; fixtures: PlayerFixture[]; groupLabel?: string; statistics?:OfficialTournamentStatistics; error: string };

function competitionFormatLabel(value: Tournament["competitionFormat"]): string {
  if (value === "ROUND_ROBIN") return "Vòng tròn";
  if (value === "KNOCKOUT") return "Loại trực tiếp";
  if (value === "GROUP_AND_KNOCKOUT") return "Vòng bảng và loại trực tiếp";
  return "Thể thức đang cập nhật";
}

function matchResult(item: PlayerFixture, teamId: string): string {
  const result = item.state?.result;
  if (!result) return item.match.status === "IN_PROGRESS" ? "Đang thi đấu" : "Chưa có kết quả chính thức";
  const own = item.match.homeTeamId === teamId ? result.homeScore + (result.homeExtraTimeScore ?? 0) : result.awayScore + (result.awayExtraTimeScore ?? 0);
  const opponent = item.match.homeTeamId === teamId ? result.awayScore + (result.awayExtraTimeScore ?? 0) : result.homeScore + (result.homeExtraTimeScore ?? 0);
  return own > opponent ? "Thắng" : own < opponent ? "Thua" : "Hòa";
}

export function PlayerParticipationWorkspace({ tournaments, institutions = [], teams = [], scopeTeamId = "", focusInvitationId = "", onOpenRequests, onOpenMatch, view = "tournaments" }: { tournaments: Tournament[]; institutions?: Institution[]; teams?: Team[]; scopeTeamId?: string; focusInvitationId?: string; onOpenRequests?: (invitationId: string) => void; onOpenMatch?: (matchId: string) => void; view?: "tournaments" | "schedule" }) {
  const [items, setItems] = useState<Participation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  const [feedConnected,setFeedConnected]=useState(false);
  const [teamFilter, setTeamFilter] = useState(scopeTeamId);
  const [tournamentFilter, setTournamentFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const [detailTab, setDetailTab] = useState<"overview" | "team" | "participation" | "matches" | "standings" | "requests">("overview");
  const [detailTournament, setDetailTournament] = useState<Tournament | null>(null);
  const [withdrawals, setWithdrawals] = useState<PlayerTournamentWithdrawalRequest[]>([]);
  const [historyError, setHistoryError] = useState("");
  const tournamentById = useMemo(() => new Map(tournaments.map((item) => [item.id, item])), [tournaments]);
  const selected = items.find(item => item.invitation.id === selectedId);
  useEffect(() => { setTeamFilter(scopeTeamId); }, [scopeTeamId]);
  useEffect(() => { if (focusInvitationId) { setSelectedId(focusInvitationId); setDetailTab("overview"); } }, [focusInvitationId]);
  useEffect(() => {
    let active = true;
    const id = selected?.invitation.tournament_id;
    setDetailTournament(id ? tournamentById.get(id) ?? null : null);
    if (id && !tournamentById.has(id)) getTournament(id).then(result => { if (active) setDetailTournament(result.tournament); }).catch(() => { /* Names and participation remain available from the invitation. */ });
    return () => { active = false; };
  }, [selected?.invitation.tournament_id, tournamentById]);
  useEffect(() => {
    let active = true;
    if (!selectedId) return;
    setHistoryError(""); setWithdrawals([]);
    getMyPlayerTournamentWithdrawals().then(result => { if (active) setWithdrawals(result.withdrawalRequests); }).catch(() => { if (active) setHistoryError("Chưa tải được lịch sử yêu cầu rút giải. Hãy tải lại."); });
    return () => { active = false; };
  }, [selectedId, revision]);

  useEffect(() => {
    const stream = new EventSource(`${API_BASE.replace(/\/$/, "")}/matches/live/stream`, { withCredentials: true });
    let timer = 0;
    const refresh = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setRevision((value) => value + 1), 400);
    };
    stream.onopen=()=>{setFeedConnected(true);refresh();};
    stream.addEventListener("match-update", refresh);
    stream.addEventListener("sync-required", refresh);
    stream.onerror=()=>setFeedConnected(false);
    const fallback=window.setInterval(()=>{if(stream.readyState!==EventSource.OPEN)refresh();},30000);
    return () => { window.clearTimeout(timer);window.clearInterval(fallback); stream.close(); };
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true); setError("");
    void getMyTournamentInvitations().then(async ({ invitations }) => {
      const rows = await Promise.all(invitations.map(async (invitation) => {
        if (invitation.status !== "ACCEPTED" || invitation.registration_status !== "APPROVED") {
          return { invitation, fixtures: [], error: "" } satisfies Participation;
        }
        try {
          const [fixtureBundle, scheduleResult, teamResult, publishedDraw, ranking, suspension] = await Promise.all([
            getPublicTournamentFixtures(invitation.tournament_id),
            getPublicTournamentSchedules(invitation.tournament_id),
            getPublishedTournamentTeams(invitation.tournament_id),
            getPublishedTournamentDraw(invitation.tournament_id).catch(() => null),
            getPublicFixtureGroupStandings(invitation.tournament_id).catch(() => null),
            getMyTournamentSuspension(invitation.player_id, invitation.tournament_id),
          ]);
          const teamNames = new Map(teamResult.teams.map((team) => [team.id, team.name]));
          const group = publishedDraw?.draw?.groups.find((item) => item.assignments.some((assignment) => assignment.teamId === invitation.team_id));
          const groupRank = group ? ranking?.groups.find((item) => item.groupId === group.id)?.standings.find((row) => row.teamId === invitation.team_id)?.groupRank ?? 0 : 0;
          const groupLabel = group ? `${group.name} · ${groupRank > 0 ? `Hạng ${groupRank}` : "Chưa xếp hạng"}` : "Đang chờ xác định bảng/nhánh";
          const scheduleByMatch = new Map(scheduleResult.schedules.filter((item) => item.status === "PUBLISHED").map((item) => [item.matchId, item]));
          const ownFixtures = fixtureBundle.stages.flatMap((stage) => stage.matches)
            .filter((match) => (match.homeTeamId === invitation.team_id || match.awayTeamId === invitation.team_id) && scheduleByMatch.has(match.id));
          const fixtures = await Promise.all(ownFixtures.map(async (match) => {
            const schedule = scheduleByMatch.get(match.id)!;
            const state = await getPublicMatchLiveState(match.id).catch(() => null);
            const matchSuspension = await getMyTournamentSuspension(invitation.player_id, invitation.tournament_id, match.id).catch(() => ({ isSuspended: null, reason:'Chưa xác minh được kỷ luật của trận; hãy tải lại.' }));
            const opponentId = match.homeTeamId === invitation.team_id ? match.awayTeamId : match.homeTeamId;
            const result = state?.result;
            const ownHome = match.homeTeamId === invitation.team_id;
            const score = result
              ? ownHome
                ? `${result.homeScore + (result.homeExtraTimeScore ?? 0)} – ${result.awayScore + (result.awayExtraTimeScore ?? 0)}`
                : `${result.awayScore + (result.awayExtraTimeScore ?? 0)} – ${result.homeScore + (result.homeExtraTimeScore ?? 0)}`
              : state?.stageScores && ["IN_PROGRESS", "FINISHED"].includes(state.match.status)
                ? ownHome ? `${state.stageScores.total.home} – ${state.stageScores.total.away}` : `${state.stageScores.total.away} – ${state.stageScores.total.home}`
                : state?.match.status === "IN_PROGRESS" ? "Đang thi đấu" : "Chưa có kết quả";
            return { match, state, scheduledDate: schedule.scheduledDate, venueName: match.venue || schedule.venueName || "Chưa cập nhật sân", opponentName: opponentId ? teamNames.get(opponentId) ?? "Đối thủ đang cập nhật" : "Chưa xác định đối thủ", score, suspension: matchSuspension.isSuspended, suspensionReason:matchSuspension.reason } satisfies PlayerFixture;
          }));
          const statisticsResult=await getOfficialTournamentStatistics(invitation.tournament_id).catch(()=>null);
          return { invitation, fixtures, groupLabel, statistics:statisticsResult?.statistics, error: "" } satisfies Participation;
        } catch (reason) {
          return { invitation, fixtures: [], error: reason instanceof Error ? reason.message : "Không tải được dữ liệu thi đấu của cầu thủ." } satisfies Participation;
        }
      }));
      if (active) setItems(rows);
    }).catch((reason: unknown) => {
      if (active) setError(reason instanceof Error ? reason.message : "Không tải được dữ liệu tham gia giải.");
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [revision]);

  const approvedParticipations = items.filter((item) => item.invitation.status === "ACCEPTED" && item.invitation.registration_status === "APPROVED");
  const uniqueParticipations=[...new Map(approvedParticipations.map(item=>[`${item.invitation.tournament_id}:${item.invitation.team_id}:${item.invitation.player_id}`,item])).values()];
  const statisticsComplete = uniqueParticipations.length > 0 && uniqueParticipations.every(item => item.statistics?.players.some(player => player.playerId === item.invitation.player_id && player.teamId === item.invitation.team_id));
  const goalsComplete = statisticsComplete && uniqueParticipations.every(item => !item.statistics?.goalReconciliationMatchIds.length);
  const official = uniqueParticipations.flatMap(item => item.statistics?.players.filter(player => player.playerId === item.invitation.player_id && player.teamId === item.invitation.team_id) ?? []);
  const goals = official.reduce((sum, player) => sum + player.goals, 0), yellowCards = official.reduce((sum, player) => sum + player.yellowCards, 0);
  const visibleItems = items.filter(({invitation}) => (!teamFilter || invitation.team_id === teamFilter) && (!tournamentFilter || invitation.tournament_id === tournamentFilter) && (!statusFilter || invitation.status === statusFilter));
  const dayOf = (date: string) => new Intl.DateTimeFormat("en-CA", {timeZone:"Asia/Ho_Chi_Minh",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date(date));
  function renderSchedule(item: Participation) {
    const {invitation, fixtures} = item;
    if (item.error) return <div role="alert" className="message-banner message-error">{item.error}<button type="button" className="text-button" onClick={()=>setRevision(value=>value+1)}>Thử lại</button></div>;
    if (invitation.status !== "ACCEPTED" || invitation.registration_status !== "APPROVED") return <p className="actor-context-note">{personalInvitationLabel(invitation)}. Lịch cá nhân được đối chiếu khi bạn đã xác nhận và hồ sơ đội được duyệt.</p>;
    const filtered = fixtures.filter(fixture => !dateFilter || dayOf(fixture.scheduledDate) === dateFilter).sort((a,b)=>a.scheduledDate.localeCompare(b.scheduledDate));
    if (!filtered.length) return <div className="empty-state"><p>{dateFilter ? "Không có trận đã công bố trong ngày đã chọn." : "Đội chưa có lịch thi đấu được công bố."}</p></div>;
    const groups = [...new Set(filtered.map(fixture=>dayOf(fixture.scheduledDate)))];
    return <div className="actor-personal-fixtures">{groups.map(day=><section className="actor-fixture-day" key={day}><h4>{new Date(`${day}T12:00:00+07:00`).toLocaleDateString("vi-VN", {weekday:"long",day:"2-digit",month:"2-digit",year:"numeric"})}</h4><div className="player-fixture-list">{filtered.filter(fixture=>dayOf(fixture.scheduledDate)===day).map(fixture=><article key={fixture.match.id}>
      <div className="actor-fixture-time"><strong>{new Date(fixture.scheduledDate).toLocaleTimeString("vi-VN",{hour:"2-digit",minute:"2-digit",timeZone:"Asia/Ho_Chi_Minh"})}</strong><small>{fixture.match.round ?? "Trận đấu"}</small></div>
      <div><strong>{invitation.team_name ?? "Đội của bạn"} – {fixture.opponentName}</strong><span>{fixture.venueName}</span>{onOpenMatch ? <button type="button" className="text-button" onClick={()=>onOpenMatch(fixture.match.id)}>Xem chi tiết trận →</button> : null}</div>
      <div><strong>{fixture.score}</strong><span className="status-pill">{personalMatchStatus(fixture.state?.match.status ?? fixture.match.status, fixture.state?.result?.status === "APPROVED")}</span><small>{matchResult(fixture, invitation.team_id)}</small><span className="status-pill">{personalLineupLabel(fixture.state, invitation.team_id, invitation.player_id)}</span><small className={fixture.suspension === true ? "form-error" : "muted"}>{fixture.suspension === true ? "Có án treo giò hiệu lực trong trận" : fixture.suspension === false ? "Không có án treo giò hiệu lực" : fixture.suspensionReason ?? "Chưa xác minh kỷ luật trận"}</small></div>
    </article>)}</div></section>)}</div>;
  }
  const selectedTeam = teams.find(team=>team.id===selected?.invitation.team_id);
  const selectedHistory = withdrawals.filter(request=>request.invitationId===selectedId);
  const requestStatus:Record<string,string> = {PENDING:"Chờ đội trưởng xử lý",PROCESSING:"Đang đồng bộ quyết định",APPROVED:"Đã chấp thuận",REJECTED:"Đã từ chối"};

  return <>
    <section className="panel data-panel player-participation-workspace">
      <div className="panel-heading"><div><span className="eyebrow">KHÔNG GIAN CẦU THỦ</span><h2>{view === "schedule" ? "Lịch thi đấu của tôi" : "Giải đấu của tôi"}</h2><p>Theo dõi lời mời, hồ sơ đội và lịch đã công bố trong phạm vi tham gia của bạn.</p>{feedConnected ? <small role="status">Đang nhận cập nhật trực tiếp</small> : null}</div><button className="button-secondary" type="button" disabled={loading} onClick={()=>setRevision(value=>value+1)}>Tải lại</button></div>
      <div className="actor-filter-bar">
        <label className="field">Đội liên quan<select value={teamFilter} onChange={event=>setTeamFilter(event.target.value)}><option value="">Tất cả đội có lời mời</option>{[...new Map(items.map(item=>[item.invitation.team_id,item.invitation.team_name])).entries()].map(([id,name])=><option key={id} value={id}>{name ?? "Đội bóng"}</option>)}</select></label>
        <label className="field">Giải của tôi<select value={tournamentFilter} onChange={event=>setTournamentFilter(event.target.value)}><option value="">Tất cả giải liên quan</option>{[...new Map(items.map(item=>[item.invitation.tournament_id,item.invitation.tournament_name])).entries()].map(([id,name])=><option key={id} value={id}>{name ?? tournamentById.get(id)?.name ?? "Giải đấu"}</option>)}</select></label>
        {view === "schedule" ? <label className="field">Ngày thi đấu<input type="date" value={dateFilter} onChange={event=>setDateFilter(event.target.value)} /></label> : <label className="field">Tình trạng lời mời<select value={statusFilter} onChange={event=>setStatusFilter(event.target.value)}><option value="">Tất cả / lịch sử</option><option value="PENDING">Chờ phản hồi</option><option value="ACCEPTED">Đã xác nhận</option><option value="DECLINED">Đã từ chối</option><option value="WITHDRAWN">Đã rút</option><option value="INVALIDATED">Không còn hiệu lực</option><option value="EXPIRED">Hết hạn</option><option value="CANCELLED">Đã hủy</option></select></label>}
      </div>
      {error ? <div className="message-banner message-error" role="alert">{error}<button type="button" className="text-button" onClick={()=>setRevision(value=>value+1)}>Thử lại</button></div> : null}
      {view === "tournaments" && !error && !loading ? <><div className="actor-fact-strip"><span>Lời mời đã xác nhận <strong>{items.filter(item=>item.invitation.status==="ACCEPTED").length}</strong></span><span>Bàn thắng chính thức <strong>{goalsComplete ? goals : "—"}</strong></span><span>Thẻ vàng chính thức <strong>{statisticsComplete ? yellowCards : "—"}</strong></span></div>{!statisticsComplete ? <p className="actor-context-note">Thành tích chỉ hiển thị khi có thống kê chính thức đầy đủ của cầu thủ.</p> : null}</> : null}
      {loading ? <div className="loading-state" role="status">Đang tải giải và lịch cá nhân…</div> : error ? null : visibleItems.length ? <div className="player-competition-list">{view === "schedule" ? [...new Set(visibleItems.map(item=>item.invitation.tournament_id))].map(id=><section className="actor-schedule-tournament" key={id}><header><h3>{visibleItems.find(item=>item.invitation.tournament_id===id)?.invitation.tournament_name ?? tournamentById.get(id)?.name ?? "Giải đấu"}</h3></header>{visibleItems.filter(item=>item.invitation.tournament_id===id).map(item=><div key={item.invitation.id}><p className="actor-schedule-team">{item.invitation.team_name ?? "Đội của bạn"}</p>{renderSchedule(item)}</div>)}</section>) : visibleItems.map(item=>{
        const invitation = item.invitation, tournament = tournamentById.get(invitation.tournament_id);
        const next = item.fixtures.filter(fixture=>["SCHEDULED","LINEUP_CONFIRMED"].includes(fixture.match.status)).sort((a,b)=>a.scheduledDate.localeCompare(b.scheduledDate))[0];
        return <article className="player-competition-card actor-participation-row" key={invitation.id}><div><span className={`status-pill ${invitation.status==="ACCEPTED" ? "status-info" : "status-warning"}`}>{personalInvitationLabel(invitation)}</span><h3>{invitation.tournament_name ?? tournament?.name ?? "Giải đấu"}</h3><p>{invitation.team_name ?? "Đội bóng"} · {competitionFormatLabel(tournament?.competitionFormat)}</p><small>{actorTournamentStatus[tournament?.status ?? ""] ?? "Xem tiến độ trong chi tiết giải"}{next ? ` · Trận kế tiếp ${new Date(next.scheduledDate).toLocaleString("vi-VN")}` : ""}</small></div><button type="button" className="button-secondary" onClick={()=>{setSelectedId(invitation.id);setDetailTab("overview");}}>Xem tham gia</button></article>;
      })}</div> : <div className="empty-state"><h3>{items.length ? "Không có dữ liệu phù hợp bộ lọc" : "Chưa có giải đấu mời bạn tham gia"}</h3><p>Lời mời của đội trưởng và các giải liên quan sẽ xuất hiện tại đây.</p></div>}
      {view === "schedule" ? <p className="actor-context-note">Xác nhận lời mời, roster của giải, đội hình từng trận và việc đã ra sân là những thông tin riêng. Chỉ đội hình công khai của trận được dùng để hiển thị đá chính hoặc dự bị.</p> : null}
    </section>
    <Modal open={Boolean(selected)} title={selected?.invitation.tournament_name ?? detailTournament?.name ?? "Tham gia giải"} description={selected?.invitation.team_name} onClose={()=>setSelectedId("")} className="modal-wide actor-detail-modal actor-workspace" eyebrow="KHÔNG GIAN CẦU THỦ">
      {selected ? <>
        <ActorTabs label="Chi tiết giải của cầu thủ" value={detailTab} onChange={setDetailTab} items={[["overview","Tổng quan giải"],["team","Đội của mình"],["participation","Tình trạng cá nhân"],["matches","Lịch & kết quả"],["standings",detailTournament?.competitionFormat==="KNOCKOUT" ? "Sơ đồ thi đấu" : "BXH / Sơ đồ"],["requests","Yêu cầu & lịch sử"]]} />
        <div hidden={detailTab!=="overview"}><ParticipationProgress tournament={detailTournament} registration={selected.invitation.registration_status} invitation={selected.invitation.status} scheduleKnown={selected.error ? undefined : selected.invitation.status==="ACCEPTED" && selected.invitation.registration_status==="APPROVED" ? selected.fixtures.length>0 : undefined} /><dl className="actor-details"><div><dt>Thể thức</dt><dd>{competitionFormatLabel(detailTournament?.competitionFormat)}</dd></div><div><dt>Thời gian giải</dt><dd>{selected.invitation.tournament_start_date ? new Date(selected.invitation.tournament_start_date).toLocaleDateString("vi-VN") : "Chưa cập nhật"}{selected.invitation.tournament_end_date ? ` – ${new Date(selected.invitation.tournament_end_date).toLocaleDateString("vi-VN")}` : ""}</dd></div><div><dt>Bảng / nhánh của đội</dt><dd>{selected.groupLabel ?? "Xem dữ liệu đã công bố trong BXH / Sơ đồ"}</dd></div></dl></div>
        <div hidden={detailTab!=="team"}><h3>{selected.invitation.team_name ?? "Đội mời bạn"}</h3><dl className="actor-details"><div><dt>Trường trực thuộc</dt><dd>{selectedTeam?.institutionName ?? institutions.find(item=>item.id===selectedTeam?.institutionId)?.name ?? "Chưa có thông tin trong hồ sơ được cấp"}</dd></div><div><dt>Người đại diện</dt><dd>{selectedTeam?.representativeName ?? "Chưa cập nhật"}</dd></div><div><dt>Thành viên CLB</dt><dd>{selectedTeam?.isPlayer ? "Bạn đang là thành viên của đội" : "Lời mời dự giải không xác nhận tư cách thành viên CLB"}</dd></div></dl><p className="actor-context-note">Yêu cầu gia nhập hoặc rời CLB được quản lý riêng trong Lời mời & yêu cầu.</p></div>
        <div hidden={detailTab!=="participation"}><h3>{personalInvitationLabel(selected.invitation)}</h3><dl className="actor-details"><div><dt>Vai trò trong hồ sơ giải</dt><dd>{selected.invitation.competition_role==="PLAYING_CAPTAIN" ? "Đội trưởng thi đấu" : selected.invitation.competition_role==="VICE_CAPTAIN" ? "Đội phó" : "Cầu thủ"}{selected.invitation.is_goalkeeper ? " · Thủ môn" : ""}</dd></div><div><dt>Số áo đề xuất</dt><dd>{selected.invitation.proposed_jersey_number ?? "Chưa có"}</dd></div><div><dt>Xác nhận lời mời</dt><dd>{selected.invitation.responded_at ? new Date(selected.invitation.responded_at).toLocaleString("vi-VN") : "Chưa phản hồi"}</dd></div><div><dt>Roster chính thức</dt><dd>Chưa xác minh được danh sách chính thức của bạn. Vui lòng đối chiếu với đội trưởng.</dd></div></dl>{selected.invitation.status_reason ? <p className="message-banner message-info">{selected.invitation.status_reason}</p> : null}<p className="actor-context-note">Vị trí xuất phát / dự bị trong hồ sơ giải là dự kiến đăng ký, không phải đội hình trận hay xác nhận đã ra sân.</p></div>
        <div hidden={detailTab!=="matches"}>{renderSchedule(selected)}</div>
        <div hidden={detailTab!=="standings"}>{detailTab==="standings" ? <TournamentDetailPanel tournamentId={selected.invitation.tournament_id} institutions={institutions} publicTabs hidePublicNavigation initialPublicTab="standings" onClose={()=>setSelectedId("")} onOpenMatch={onOpenMatch} /> : null}</div>
        <div hidden={detailTab!=="requests"}><h3>Lời mời và lịch sử yêu cầu</h3>{selected.invitation.message ? <p>{selected.invitation.message}</p> : null}<p>{personalInvitationLabel(selected.invitation)} · Hạn phản hồi: {new Date(selected.invitation.expires_at).toLocaleString("vi-VN")}</p>{historyError ? <p role="alert" className="form-error">{historyError}</p> : selectedHistory.length ? <ol className="actor-history-list">{selectedHistory.map(request=><li key={request.id}><strong>{requestStatus[request.status]}</strong><p>{request.reason}</p><time>{new Date(request.createdAt).toLocaleString("vi-VN")}</time>{request.decisionNote ? <p>Phản hồi: {request.decisionNote}</p> : null}</li>)}</ol> : <p>Chưa có yêu cầu rút giải được trả về cho lời mời này.</p>}{onOpenRequests ? <button type="button" className="primary-button" onClick={()=>onOpenRequests(selected.invitation.id)}>Mở lời mời và xử lý yêu cầu</button> : null}</div>
      </> : null}
    </Modal>
  </>;
}
