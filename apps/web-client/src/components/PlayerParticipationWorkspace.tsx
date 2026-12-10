import { ScheduleMatchRow } from "./ScheduleMatchRow";
import { groupTeamSchedule, scheduleMatchMeta, teamJourney, type TeamScheduleMeta } from "../utils/teamSchedulePresentation";
import { playerMatchParticipation, matchesParticipation, participationLabels, playerPositionLabel, type ParticipationFilter } from "../utils/playerSchedulePresentation";
import "./team-schedule.css";
import "./player-schedule.css";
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
  type PersonalSanction,
  type PersonalDisciplinaryDecision,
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
type Participation = { decisions?:PersonalDisciplinaryDecision[]; sanctions?:PersonalSanction[]; tournament?:Tournament; metadata?:TeamScheduleMeta; teamNames?:Map<string,string>; teamLogos?:Map<string,string|null>; activeSuspension?:boolean|null; invitation: TournamentPlayerInvitation; fixtures: PlayerFixture[]; groupLabel?: string; statistics?:OfficialTournamentStatistics; error: string };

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

export function PlayerParticipationWorkspace({ tournaments, institutions = [], teams = [], scopeTeamId = "", focusInvitationId = "", onOpenRequests, onOpenMatch, view = "tournaments", playerName }: { tournaments: Tournament[]; institutions?: Institution[]; teams?: Team[]; scopeTeamId?: string; focusInvitationId?: string; onOpenRequests?: (invitationId: string) => void; onOpenMatch?: (matchId: string) => void; view?: "tournaments" | "schedule"; playerName?:string }) {
  const [items, setItems] = useState<Participation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  const [feedConnected,setFeedConnected]=useState(false);
  const [teamFilter, setTeamFilter] = useState(scopeTeamId);
  const [tournamentFilter, setTournamentFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [matchStatusFilter,setMatchStatusFilter]=useState("");
  const [participationFilter,setParticipationFilter]=useState<ParticipationFilter>("");
  const [phaseFilter,setPhaseFilter]=useState("");
  const [legFilter,setLegFilter]=useState("");
  const [roundFilter,setRoundFilter]=useState("");
  const [opponentSearch,setOpponentSearch]=useState("");
  const [reasonMatchId,setReasonMatchId]=useState("");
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
        if (invitation.status !== "ACCEPTED" || invitation.in_approved_roster !== true) {
          return { invitation, fixtures: [], error: "" } satisfies Participation;
        }
        try {
          const [fixtureBundle, scheduleResult, teamResult, publishedDraw, ranking, suspension, actualTournament] = await Promise.all([
            getPublicTournamentFixtures(invitation.tournament_id),
            getPublicTournamentSchedules(invitation.tournament_id),
            getPublishedTournamentTeams(invitation.tournament_id),
            getPublishedTournamentDraw(invitation.tournament_id).catch(() => null),
            getPublicFixtureGroupStandings(invitation.tournament_id).catch(() => null),
            getMyTournamentSuspension(invitation.player_id, invitation.tournament_id).catch(reason=>{if(view!=="schedule")throw reason;return {isSuspended:null};}),
            view==="schedule"?getTournament(invitation.tournament_id).then(row=>row.tournament):Promise.resolve(undefined),
          ]);
          const teamNames = new Map(teamResult.teams.map((team) => [team.id, team.name]));
          const group = publishedDraw?.draw?.groups.find((item) => item.assignments.some((assignment) => assignment.teamId === invitation.team_id));
          const groupRank = group ? ranking?.groups.find((item) => item.groupId === group.id)?.standings.find((row) => row.teamId === invitation.team_id)?.groupRank ?? 0 : 0;
          const groupLabel = group ? `${group.name} · ${groupRank > 0 ? `Hạng ${groupRank}` : "Chưa xếp hạng"}` : "Đang chờ xác định bảng/nhánh";
          const scheduleByMatch = new Map(scheduleResult.schedules.filter((item) => item.status === "PUBLISHED").map((item) => [item.matchId, item]));
          const ownFixtures = fixtureBundle.stages.flatMap(stage=>stage.matches.map(match=>{
            const slot=view==="schedule"?fixtureBundle.bracket.find(slot=>slot.matchId===match.id):undefined;
            return {...match,stage:match.stage??stage.stage,homeTeamId:match.homeTeamId??slot?.homeTeamId??null,awayTeamId:match.awayTeamId??slot?.awayTeamId??null};
          })).filter(match=>(match.homeTeamId===invitation.team_id||match.awayTeamId===invitation.team_id)&&(view==="schedule"||scheduleByMatch.has(match.id)));
          const fixtures = await Promise.all(ownFixtures.map(async (match) => {
            const schedule = scheduleByMatch.get(match.id);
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
            return { match:view==="schedule"?{...match,matchDate:schedule?.scheduledDate??null,venue:schedule?match.venue||schedule.venueName||null:null}:match, state, scheduledDate: schedule?.scheduledDate??"", venueName: match.venue || schedule?.venueName || "Chưa cập nhật sân", opponentName: opponentId ? teamNames.get(opponentId) ?? "Đối thủ đang cập nhật" : "Chưa xác định đối thủ", score, suspension: matchSuspension.isSuspended, suspensionReason:matchSuspension.reason } satisfies PlayerFixture;
          }));
          const statisticsResult=await getOfficialTournamentStatistics(invitation.tournament_id).catch(()=>null);
          return { invitation, fixtures, groupLabel, tournament:actualTournament, metadata:{fixtures:fixtureBundle,standings:ranking},teamNames,teamLogos:new Map(teamResult.teams.map(team=>[team.id,team.logoUrl])),activeSuspension:suspension.isSuspended,sanctions:'sanctions' in suspension?suspension.sanctions:[],decisions:'decisions' in suspension?suspension.decisions:[], statistics:statisticsResult?.statistics, error: "" } satisfies Participation;
        } catch (reason) {
          return { invitation, fixtures: [], error: reason instanceof Error ? reason.message : "Không tải được dữ liệu thi đấu của cầu thủ." } satisfies Participation;
        }
      }));
      if (active) setItems(rows);
    }).catch((reason: unknown) => {
      if (active) setError(reason instanceof Error ? reason.message : "Không tải được dữ liệu tham gia giải.");
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [revision,view]);

  const approvedParticipations = items.filter((item) => item.invitation.status === "ACCEPTED" && item.invitation.in_approved_roster === true);
  const uniqueParticipations=[...new Map(approvedParticipations.map(item=>[`${item.invitation.tournament_id}:${item.invitation.team_id}:${item.invitation.player_id}`,item])).values()];
  const scheduleTeamId=uniqueParticipations.some(item=>item.invitation.team_id===teamFilter)?teamFilter:uniqueParticipations[0]?.invitation.team_id??"";
  const scheduleTeams=[...new Map(uniqueParticipations.map(item=>[item.invitation.team_id,item.invitation.team_name])).entries()];
  const scheduleTournaments=uniqueParticipations.filter(item=>item.invitation.team_id===scheduleTeamId);
  const scheduleTournamentId=scheduleTournaments.some(item=>item.invitation.tournament_id===tournamentFilter)?tournamentFilter:scheduleTournaments[0]?.invitation.tournament_id??"";
  const personal=scheduleTournaments.find(item=>item.invitation.tournament_id===scheduleTournamentId);
  const personalTournament=personal?.tournament??tournamentById.get(scheduleTournamentId);
  const scheduleMatches=personal?.fixtures.map(fixture=>fixture.match)??[];
  const personalNames=personal?.teamNames??new Map<string,string>(),personalLogos=personal?.teamLogos??new Map<string,string|null>();
  const personalMetas=scheduleMatches.map(match=>scheduleMatchMeta(match,personalTournament,personal?.metadata));
  const nextPersonalMatch=[...scheduleMatches].sort((a,b)=>(a.matchDate??"9999").localeCompare(b.matchDate??"9999")).find(match=>["SCHEDULED","LINEUP_CONFIRMED","UNSCHEDULED"].includes(match.status));
  const currentPersonalMatch=scheduleMatches.find(match=>match.status==="IN_PROGRESS")??nextPersonalMatch??scheduleMatches.at(-1);
  const participationFor=(fixture:PlayerFixture)=>playerMatchParticipation(fixture.state,personal!.invitation.team_id,personal!.invitation.player_id,fixture.suspension);
  const personalFiltered=personal?.fixtures.filter(fixture=>{
    const match=fixture.match,meta=scheduleMatchMeta(match,personalTournament,personal.metadata),opponentId=match.homeTeamId===scheduleTeamId?match.awayTeamId:match.homeTeamId;
    const inStatus=!matchStatusFilter||matchStatusFilter==="LIVE"&&match.status==="IN_PROGRESS"||matchStatusFilter==="UPCOMING"&&["SCHEDULED","LINEUP_CONFIRMED","UNSCHEDULED","POSTPONED"].includes(match.status)||matchStatusFilter==="FINISHED"&&["FINISHED","VERIFIED","LOCKED"].includes(match.status);
    return inStatus&&matchesParticipation(participationFor(fixture),participationFilter)&&(!phaseFilter||meta.stage===phaseFilter)&&(!legFilter||String(meta.leg)===legFilter)&&(!roundFilter||meta.round===roundFilter)&&(!opponentSearch||(personalNames.get(opponentId??"")??(opponentId?"":`${meta.homeSource} ${meta.awaySource}`)).toLocaleLowerCase("vi").includes(opponentSearch.trim().toLocaleLowerCase("vi")));
  })??[];
  const personalGroups=groupTeamSchedule(personalFiltered.map(fixture=>fixture.match),new Map(personalTournament?[[personalTournament.id,personalTournament]]:[]),new Map(personal?.metadata?[[scheduleTournamentId,personal.metadata]]:[]));
  const reasonFixture=personal?.fixtures.find(fixture=>fixture.match.id===reasonMatchId);
  const ownCardHistory=personal?.fixtures.flatMap(fixture=>participationFor(fixture).events.filter(event=>["YELLOW_CARD","SECOND_YELLOW_CARD","RED_CARD"].includes(event.eventType)).map(event=>({fixture,event})))??[];
  const resetPersonalFilters=()=>{setMatchStatusFilter("");setParticipationFilter("");setPhaseFilter("");setLegFilter("");setRoundFilter("");setOpponentSearch("");};
  useEffect(()=>{resetPersonalFilters();setReasonMatchId("");},[scheduleTeamId,scheduleTournamentId]);
  useEffect(()=>{if(reasonMatchId==="active"&&personal?.activeSuspension===false)setReasonMatchId("");},[personal?.activeSuspension,reasonMatchId]);
  const statisticsComplete = uniqueParticipations.length > 0 && uniqueParticipations.every(item => item.statistics?.players.some(player => player.playerId === item.invitation.player_id && player.teamId === item.invitation.team_id));
  const goalsComplete = statisticsComplete && uniqueParticipations.every(item => !item.statistics?.goalReconciliationMatchIds.length);
  const official = uniqueParticipations.flatMap(item => item.statistics?.players.filter(player => player.playerId === item.invitation.player_id && player.teamId === item.invitation.team_id) ?? []);
  const goals = official.reduce((sum, player) => sum + player.goals, 0), yellowCards = official.reduce((sum, player) => sum + player.yellowCards, 0);
  const visibleItems = items.filter(({invitation}) => (!teamFilter || invitation.team_id === teamFilter) && (!tournamentFilter || invitation.tournament_id === tournamentFilter) && (!statusFilter || invitation.status === statusFilter));
  const dayOf = (date: string) => new Intl.DateTimeFormat("en-CA", {timeZone:"Asia/Ho_Chi_Minh",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date(date));
  function renderSchedule(item: Participation) {
    const {invitation, fixtures} = item;
    if (item.error) return <div role="alert" className="message-banner message-error">{item.error}<button type="button" className="text-button" onClick={()=>setRevision(value=>value+1)}>Thử lại</button></div>;
    if (invitation.status !== "ACCEPTED" || invitation.in_approved_roster !== true) return <p className="actor-context-note">{personalInvitationLabel(invitation)}. Lịch cá nhân được đối chiếu khi bạn có tên trong danh sách dự giải chính thức.</p>;
    const filtered = fixtures.filter(fixture => !dateFilter || dayOf(fixture.scheduledDate) === dateFilter).sort((a,b)=>a.scheduledDate.localeCompare(b.scheduledDate));
    if (!filtered.length) return <div className="empty-state"><p>{dateFilter ? "Không có trận đã công bố trong ngày đã chọn." : "Đội chưa có lịch thi đấu được công bố."}</p></div>;
    const groups = [...new Set(filtered.map(fixture=>dayOf(fixture.scheduledDate)))];
    return <div className="actor-personal-fixtures">{groups.map(day=><section className="actor-fixture-day" key={day}><h4>{new Date(`${day}T12:00:00+07:00`).toLocaleDateString("vi-VN", {weekday:"long",day:"2-digit",month:"2-digit",year:"numeric"})}</h4><div className="player-fixture-list">{filtered.filter(fixture=>dayOf(fixture.scheduledDate)===day).map(fixture=><article key={fixture.match.id}>
      <div className="actor-fixture-time"><strong>{new Date(fixture.scheduledDate).toLocaleTimeString("vi-VN",{hour:"2-digit",minute:"2-digit",timeZone:"Asia/Ho_Chi_Minh"})}</strong><small>{fixture.match.round ?? "Trận đấu"}</small></div>
      <div><strong>{invitation.team_name ?? "Đội của bạn"} – {fixture.opponentName}</strong><span>{fixture.venueName}</span>{onOpenMatch ? <button type="button" className="text-button" onClick={()=>onOpenMatch(fixture.match.id)}>Xem chi tiết trận →</button> : null}</div>
      <div><strong>{fixture.score}</strong><span className="status-pill">{personalMatchStatus(fixture.state?.match.status ?? fixture.match.status, fixture.state?.result?.status === "APPROVED")}</span><small>{matchResult(fixture, invitation.team_id)}</small><span className="status-pill">{personalLineupLabel(fixture.state, invitation.team_id, invitation.player_id)}</span><small className={fixture.suspension === true ? "form-error" : "muted"}>{fixture.suspension === true ? "Không đủ điều kiện trận này · án treo giò đang hiệu lực" : fixture.suspension === false ? "Không có án treo giò hiệu lực" : fixture.suspensionReason ?? "Chưa xác minh kỷ luật trận"}</small></div>
    </article>)}</div></section>)}</div>;
  }
  const selectedTeam = teams.find(team=>team.id===selected?.invitation.team_id);
  const selectedHistory = withdrawals.filter(request=>request.invitationId===selectedId);
  const requestStatus:Record<string,string> = {PENDING:"Chờ đội trưởng xử lý",PROCESSING:"Đang đồng bộ quyết định",APPROVED:"Đã chấp thuận",REJECTED:"Đã từ chối"};

  if(view==="schedule")return <section className="team-personal-schedule player-personal-schedule">
    <div className="actor-filter-bar"><label className="field">Đội bóng tham gia<select value={scheduleTeamId} onChange={event=>{setTeamFilter(event.target.value);setTournamentFilter("");}}>{!scheduleTeams.length?<option value="">Chưa có đội trong giải đã duyệt</option>:null}{scheduleTeams.map(([id,name])=><option key={id} value={id}>{name??"Đội bóng"}</option>)}</select></label><label className="field">Giải đấu đăng ký hợp lệ<select value={scheduleTournamentId} onChange={event=>setTournamentFilter(event.target.value)}>{!scheduleTournaments.length?<option value="">Chưa có đăng ký hợp lệ</option>:null}{scheduleTournaments.map(item=><option key={item.invitation.id} value={item.invitation.tournament_id}>{item.invitation.tournament_name??item.tournament?.name??"Giải đấu"}</option>)}</select></label></div>
    <div className="captain-schedule">
      <header className="captain-schedule-overview"><div className="player-personal-overview"><span className="player-avatar-fallback" aria-hidden="true">{(playerName??personal?.invitation.full_name??"Cầu thủ").split(/\s+/).slice(-2).map(word=>word[0]).join("")}</span><div><strong>{playerName??personal?.invitation.full_name??"Thông tin cầu thủ"}</strong>{personal?<><p>{personal.invitation.team_name} · <span title="Thông tin đăng ký giải, không phải số áo/vị trí của từng trận">Đăng ký: {playerPositionLabel(personal.invitation.position_snapshot)} · Số áo {personal.invitation.proposed_jersey_number??"chưa có"}</span></p><p>{competitionFormatLabel(personalTournament?.competitionFormat)}{[...new Set(personalMetas.map(meta=>meta.group).filter(Boolean))].map(group=>` · ${group}`)}{currentPersonalMatch?` · Hiện tại: ${scheduleMatchMeta(currentPersonalMatch,personalTournament,personal.metadata).stageLabel}`:""}</p><p>Đã xác nhận tham gia · Hồ sơ đội đã duyệt{personalTournament?` · ${teamJourney(scheduleTeamId,personalTournament,scheduleMatches,personal.metadata)}`:""}</p></>:null}</div></div><div className="captain-sync"><small>{feedConnected?"● Đang đồng bộ trực tiếp":"○ Đang kết nối lại"}</small><button className="button-secondary" type="button" disabled={loading} onClick={()=>setRevision(value=>value+1)}>Tải lại</button></div></header>
      {personal?<button type="button" className="text-button" onClick={()=>setReasonMatchId("history")}>Thẻ phạt & quyết định của tôi</button>:null}
      {personal?.activeSuspension===true?<div className="player-suspension-notice" role="status"><span>▰ Bạn đang có án treo giò còn hiệu lực trong giải.</span><button type="button" className="text-button" onClick={()=>setReasonMatchId(personal.fixtures.find(fixture=>fixture.suspension===true)?.match.id??"active")}>Xem chi tiết</button></div>:null}
      {personal?.activeSuspension===false&&personal.fixtures.some(fixture=>fixture.suspension===true)?<p className="player-schedule-source-note">Hiện không có án treo giò còn hiệu lực. Các trận từng bị treo giò vẫn được giữ trong lịch sử.</p>:null}
      <div className="captain-lineup-stats" aria-label="Thống kê thi đấu cá nhân">{([["SELECTED","Trận được chọn"],["PLAYED","Trận đã thi đấu"],["SUSPENDED","Trận bị treo giò"]] as const).map(([key,label])=><button key={key} type="button" aria-pressed={participationFilter===key} onClick={()=>setParticipationFilter(participationFilter===key?"":key)}><strong>{loading?"…":key==="SUSPENDED"&&personal?.fixtures.some(fixture=>fixture.suspension===null)?"—":personal?.fixtures.filter(fixture=>participationFor(fixture).flags[key]).length??0}</strong><span>{label}</span></button>)}</div>
      <div className="captain-filter-heading"><div className="live-center-tabs" role="tablist" aria-label="Trạng thái trận">{([["","Tất cả"],["LIVE","Đang diễn ra"],["UPCOMING","Sắp diễn ra"],["FINISHED","Đã kết thúc"]] as const).map(([key,label])=><button key={key} type="button" role="tab" aria-selected={matchStatusFilter===key} className={matchStatusFilter===key?"active":""} onClick={()=>setMatchStatusFilter(key)}>{label}</button>)}</div><label className="field">Tình trạng tham gia<select value={participationFilter} onChange={event=>setParticipationFilter(event.target.value as ParticipationFilter)}><option value="">Tất cả tình trạng tham gia</option>{Object.entries(participationLabels).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label></div>
      <div className="captain-extra-filters">{new Set(personalMetas.map(meta=>meta.stage)).size>1?<label className="field">Giai đoạn<select value={phaseFilter} onChange={event=>{setPhaseFilter(event.target.value);setLegFilter("");setRoundFilter("");}}><option value="">Tất cả giai đoạn</option><option value="GROUP">Vòng bảng</option><option value="KNOCKOUT">Vòng loại trực tiếp</option></select></label>:null}{personalMetas.some(meta=>meta.leg!==null)?<label className="field">Lượt thi đấu<select value={legFilter} onChange={event=>setLegFilter(event.target.value)}><option value="">Tất cả lượt</option>{[...new Set(personalMetas.filter(meta=>!phaseFilter||meta.stage===phaseFilter).map(meta=>meta.leg).filter((leg):leg is number=>leg!==null))].sort((a,b)=>a-b).map(leg=><option key={leg} value={leg}>Lượt {leg}</option>)}</select></label>:null}<label className="field">Vòng đấu<select value={roundFilter} onChange={event=>setRoundFilter(event.target.value)}><option value="">Tất cả vòng</option>{[...new Set(personalMetas.filter(meta=>!phaseFilter||meta.stage===phaseFilter).sort((a,b)=>a.roundNumber-b.roundNumber).map(meta=>meta.round))].map(round=><option key={round} value={round}>{round}</option>)}</select></label><label className="field captain-opponent-search">Tìm đối thủ<input type="search" value={opponentSearch} onChange={event=>setOpponentSearch(event.target.value)} placeholder="Tên đội đối thủ"/></label><button type="button" className="text-button" onClick={resetPersonalFilters}>Đặt lại bộ lọc</button></div>
      <div className="captain-result-count" role="status">{loading?"Đang tải lịch cá nhân…":`${personalFiltered.length}/${scheduleMatches.length} trận phù hợp`}</div>{error||personal?.error?<p className="inline-error" role="alert">{error||personal?.error}</p>:null}
      {!loading?personalGroups.map(group=><details key={group.key} className="captain-stage-group" open><summary><strong>{group.title}</strong><span>{group.matches.length} trận{group.matches.every(match=>["FINISHED","VERIFIED","LOCKED"].includes(match.status))?" · Đã hoàn thành":""}</span></summary>{group.matches.map(match=>{
        const fixture=personal!.fixtures.find(fixture=>fixture.match.id===match.id)!,participation=participationFor(fixture),meta=scheduleMatchMeta(match,personalTournament,personal?.metadata),state=fixture.state;
        const score=state?.result?[state.result.homeScore+(state.result.homeExtraTimeScore??0),state.result.awayScore+(state.result.awayExtraTimeScore??0)]:state?.stageScores&&["IN_PROGRESS","FINISHED"].includes(match.status)?[state.stageScores.total.home,state.stageScores.total.away]:null;
        const ended=["FINISHED","VERIFIED","LOCKED"].includes(match.status);
        return <ScheduleMatchRow key={match.id} match={match} round={meta.round} next={nextPersonalMatch?.id===match.id} ownedTeam={scheduleTeamId} teamNames={personalNames} teamLogos={personalLogos} homeSource={meta.homeSource} awaySource={meta.awaySource} score={score} penalties={state?.result?.homePenaltyScore!=null&&state.result.awayPenaltyScore!=null?[state.result.homePenaltyScore,state.result.awayPenaltyScore]:null} isLive={match.status==="IN_PROGRESS"} onOpenMatch={id=>onOpenMatch?.(id)} state={<><strong>{personalMatchStatus(match.status,state?.result?.status==="APPROVED")}</strong><span className={fixture.suspension===true?"captain-warning":""}>{participation.label}</span>{participation.entry?<small>Số áo trận: {participation.entry.jerseyNumber??"chưa có"} · {playerPositionLabel(participation.entry.position)}</small>:null}{fixture.suspension===true&&participation.entry&&!ended?<small className="captain-warning">Danh sách còn tên bạn; đội hình cần được cập nhật theo tư cách thi đấu hiện tại.</small>:null}{fixture.suspension===null?<small className="captain-warning">{fixture.suspensionReason??"Chưa xác minh được điều kiện thi đấu."}</small>:null}{participation.events.length?<small>{participation.goals} bàn · ▰ {participation.yellow} thẻ vàng · ▰ {participation.red} thẻ đỏ{participation.events.some(event=>["SUBSTITUTION_IN","SUBSTITUTION_OUT","REPLACEMENT_IN"].includes(event.eventType))?" · Có thay người":""}</small>:null}{!state?<small className="captain-warning">Chưa tải được dữ liệu trận. Hãy tải lại.</small>:null}</>} actions={<><button type="button" className="button-secondary" onClick={()=>onOpenMatch?.(match.id)}>{ended?"Xem kết quả":"Xem chi tiết"}</button>{state?.lineups.some(row=>row.teamId===scheduleTeamId)?<button type="button" className="text-button" onClick={()=>onOpenMatch?.(match.id)}>Xem đội hình</button>:null}{fixture.suspension===true||participation.events.length?<button type="button" className="text-button" onClick={()=>setReasonMatchId(match.id)}>{fixture.suspension===true?"Xem lý do":"Thông tin cá nhân"}</button>:null}</>}/>;
      })}</details>):null}
      {!loading&&!personalFiltered.length?<p className="captain-empty">{personal?"Không có trận phù hợp. Hãy thay đổi hoặc đặt lại bộ lọc.":"Chưa có đăng ký giải hợp lệ của bạn để hiển thị lịch."}</p>:null}
      <p className="player-schedule-source-note">Số áo và vị trí đăng ký được tách khỏi thông tin từng trận. Chỉ danh sách được phép công khai và sự kiện đã ghi nhận được dùng cho thống kê; dự bị chưa vào sân không được tính là đã thi đấu.</p>
    </div>
    <Modal open={Boolean(reasonMatchId)} title={reasonMatchId==="history"?"Thẻ phạt & quyết định của tôi":reasonFixture?.suspension?"Tư cách thi đấu · Treo giò":"Thông tin thi đấu cá nhân"} onClose={()=>setReasonMatchId("")} className="player-match-reason-modal">
      {reasonFixture?<><p><strong>{scheduleMatchMeta(reasonFixture.match,personalTournament,personal?.metadata).round}</strong> · {reasonFixture.opponentName}{reasonFixture.match.matchDate?` · ${new Date(reasonFixture.match.matchDate).toLocaleString("vi-VN")}`:" · Chưa công bố lịch"}</p>{reasonFixture.suspension===true?<p className="player-suspension-notice">Không được thi đấu – Treo giò trận này. {reasonFixture.suspensionReason??"Hệ thống kỷ luật xác nhận án phạt áp dụng đối với trận này."}</p>:null}<p>{participationFor(reasonFixture).label}</p>{participationFor(reasonFixture).events.length?<ul>{participationFor(reasonFixture).events.map(event=><li key={event.id}>{({GOAL:"Bàn thắng",PENALTY_GOAL:"Bàn thắng phạt đền",OWN_GOAL:"Phản lưới nhà",YELLOW_CARD:"Thẻ vàng",SECOND_YELLOW_CARD:"Thẻ vàng thứ hai",RED_CARD:"Thẻ đỏ",SUBSTITUTION_IN:"Vào sân",SUBSTITUTION_OUT:"Rời sân",REPLACEMENT_IN:"Bổ sung vào sân"} as Record<string,string>)[event.eventType]??event.eventType}{event.minute!=null?` · Phút ${event.minute}`:""}{event.description?` · ${event.description}`:""}</li>)}</ul>:null}</>:reasonMatchId==="active"?<p>Bạn đang có án treo giò còn hiệu lực trong giải. Chưa có trận áp dụng được công bố trong lịch của đội.</p>:<p>{personal?.invitation.team_name} · Các quyết định và án phạt liên quan đến chính bạn trong giải đang chọn.</p>}
      {reasonFixture?.suspension===true||["active","history"].includes(reasonMatchId)?<><p>Án phạt được xác minh theo từng trận; không tự xóa khi chuyển giai đoạn.</p>{personal?.sanctions?.length?<ul>{personal.sanctions.map(s=><li key={s.id}><strong>{s.reason??"Án treo giò theo quyết định"}</strong> · {s.origin==="AUTOMATIC"?"Tự động theo điều lệ":"Quyết định bổ sung"}<p>Trận phát sinh: {personal.fixtures.find(f=>f.match.id===s.matchId)?.opponentName??s.matchId?.slice(0,8)??"Theo hồ sơ"} · {s.statusReason==="COMPLETED"?"Đã chấp hành xong":s.statusReason==="MANUALLY_LIFTED"?"Đã được gỡ án":s.isActive?"Còn hiệu lực":"Không còn hiệu lực"}</p><p>{s.matchesSuspended!==null?`Đã chấp hành ${s.servedMatchIds.length}/${s.matchesSuspended} trận · Còn ${s.remainingMatches} trận`:`Hiệu lực ${new Date(s.startDate).toLocaleString("vi-VN")} – ${s.endDate?new Date(s.endDate).toLocaleString("vi-VN"):"Theo quyết định"}`}</p></li>)}</ul>:<small>{personal?.activeSuspension===null?"Chưa xác minh được kỷ luật. Hãy tải lại để đối chiếu.":"Không có án treo giò được ghi nhận trong dữ liệu đã tải."}</small>}</>:null}
      {["active","history"].includes(reasonMatchId)||reasonFixture?.suspension===true?<section className="actor-history"><h3>Quyết định kỷ luật liên quan đến bạn</h3>{personal?.decisions?.length?<ol>{personal.decisions.map(d=><li key={d.id}><strong>{d.action}</strong><time>{new Date(d.issuedAt).toLocaleString("vi-VN")}</time><p style={{whiteSpace:"pre-wrap"}}>{d.notes}</p><small>Mã quyết định: {d.id}</small></li>)}</ol>:<p>Không có quyết định kỷ luật bổ sung được ghi nhận.</p>}</section>:null}
      {(reasonFixture?.suspension===true||["active","history"].includes(reasonMatchId))&&ownCardHistory.length?<><h3>Lịch sử thẻ của bạn trong giải</h3><ul>{ownCardHistory.map(({fixture,event})=><li key={event.id}>{event.eventType==="RED_CARD"?"Thẻ đỏ":event.eventType==="SECOND_YELLOW_CARD"?"Thẻ vàng thứ hai":"Thẻ vàng"} · {scheduleMatchMeta(fixture.match,personalTournament,personal?.metadata).round} · {fixture.opponentName}{event.minute!=null?` · Phút ${event.minute}`:""}{event.description?` · ${event.description}`:""}</li>)}</ul></>:null}
    </Modal>
  </section>;

  return <>
    <section className="panel data-panel player-participation-workspace">
      <div className="panel-heading"><div><span className="eyebrow">KHÔNG GIAN CẦU THỦ</span><h2>Giải đấu của tôi</h2><p>Theo dõi lời mời, hồ sơ đội và lịch đã công bố trong phạm vi tham gia của bạn.</p>{feedConnected ? <small role="status">Đang nhận cập nhật trực tiếp</small> : null}</div><button className="button-secondary" type="button" disabled={loading} onClick={()=>setRevision(value=>value+1)}>Tải lại</button></div>
      <div className="actor-filter-bar">
        <label className="field">Đội liên quan<select value={teamFilter} onChange={event=>setTeamFilter(event.target.value)}><option value="">Tất cả đội có lời mời</option>{[...new Map(items.map(item=>[item.invitation.team_id,item.invitation.team_name])).entries()].map(([id,name])=><option key={id} value={id}>{name ?? "Đội bóng"}</option>)}</select></label>
        <label className="field">Giải của tôi<select value={tournamentFilter} onChange={event=>setTournamentFilter(event.target.value)}><option value="">Tất cả giải liên quan</option>{[...new Map(items.map(item=>[item.invitation.tournament_id,item.invitation.tournament_name])).entries()].map(([id,name])=><option key={id} value={id}>{name ?? tournamentById.get(id)?.name ?? "Giải đấu"}</option>)}</select></label>
        <label className="field">Tình trạng lời mời<select value={statusFilter} onChange={event=>setStatusFilter(event.target.value)}><option value="">Tất cả / lịch sử</option><option value="PENDING">Chờ phản hồi</option><option value="ACCEPTED">Đã xác nhận</option><option value="DECLINED">Đã từ chối</option><option value="WITHDRAWN">Đã rút</option><option value="INVALIDATED">Không còn hiệu lực</option><option value="EXPIRED">Hết hạn</option><option value="CANCELLED">Đã hủy</option></select></label>
      </div>
      {error ? <div className="message-banner message-error" role="alert">{error}<button type="button" className="text-button" onClick={()=>setRevision(value=>value+1)}>Thử lại</button></div> : null}
      {view === "tournaments" && !error && !loading ? <><div className="actor-fact-strip"><span>Lời mời đã xác nhận <strong>{items.filter(item=>item.invitation.status==="ACCEPTED").length}</strong></span><span>Bàn thắng chính thức <strong>{goalsComplete ? goals : "—"}</strong></span><span>Thẻ vàng chính thức <strong>{statisticsComplete ? yellowCards : "—"}</strong></span></div>{!statisticsComplete ? <p className="actor-context-note">Thành tích chỉ hiển thị khi có thống kê chính thức đầy đủ của cầu thủ.</p> : null}</> : null}
      {loading ? <div className="loading-state" role="status">Đang tải giải và lịch cá nhân…</div> : error ? null : visibleItems.length ? <div className="player-competition-list">{visibleItems.map(item=>{
        const invitation = item.invitation, tournament = tournamentById.get(invitation.tournament_id);
        const next = item.fixtures.filter(fixture=>["SCHEDULED","LINEUP_CONFIRMED"].includes(fixture.match.status)).sort((a,b)=>a.scheduledDate.localeCompare(b.scheduledDate))[0];
        return <article className="player-competition-card actor-participation-row" key={invitation.id}><div><span className={`status-pill ${invitation.status==="ACCEPTED" ? "status-info" : "status-warning"}`}>{personalInvitationLabel(invitation)}</span><h3>{invitation.tournament_name ?? tournament?.name ?? "Giải đấu"}</h3><p>{invitation.team_name ?? "Đội bóng"} · {competitionFormatLabel(tournament?.competitionFormat)}</p><small>{actorTournamentStatus[tournament?.status ?? ""] ?? "Xem tiến độ trong chi tiết giải"}{next ? ` · Trận kế tiếp ${new Date(next.scheduledDate).toLocaleString("vi-VN")}` : ""}</small></div><button type="button" className="button-secondary" onClick={()=>{setSelectedId(invitation.id);setDetailTab("overview");}}>Xem tham gia</button></article>;
      })}</div> : <div className="empty-state"><h3>{items.length ? "Không có dữ liệu phù hợp bộ lọc" : "Chưa có giải đấu mời bạn tham gia"}</h3><p>Lời mời của đội trưởng và các giải liên quan sẽ xuất hiện tại đây.</p></div>}

    </section>
    <Modal open={Boolean(selected)} title={selected?.invitation.tournament_name ?? detailTournament?.name ?? "Tham gia giải"} description={selected?.invitation.team_name} onClose={()=>setSelectedId("")} className="modal-wide actor-detail-modal actor-workspace" eyebrow="KHÔNG GIAN CẦU THỦ">
      {selected ? <>
        <ActorTabs label="Chi tiết giải của cầu thủ" value={detailTab} onChange={setDetailTab} items={[["overview","Tổng quan giải"],["team","Đội của mình"],["participation","Tình trạng cá nhân"],["matches","Lịch & kết quả"],["standings",detailTournament?.competitionFormat==="KNOCKOUT" ? "Sơ đồ thi đấu" : "BXH / Sơ đồ"],["requests","Yêu cầu & lịch sử"]]} />
        <div hidden={detailTab!=="overview"}><ParticipationProgress tournament={detailTournament} registration={selected.invitation.registration_status} invitation={selected.invitation.status} rosterKnown={selected.invitation.in_approved_roster} scheduleKnown={selected.error ? undefined : selected.invitation.status==="ACCEPTED" && selected.invitation.in_approved_roster===true ? selected.fixtures.length>0 : undefined} /><dl className="actor-details"><div><dt>Thể thức</dt><dd>{competitionFormatLabel(detailTournament?.competitionFormat)}</dd></div><div><dt>Thời gian giải</dt><dd>{selected.invitation.tournament_start_date ? new Date(selected.invitation.tournament_start_date).toLocaleDateString("vi-VN") : "Chưa cập nhật"}{selected.invitation.tournament_end_date ? ` – ${new Date(selected.invitation.tournament_end_date).toLocaleDateString("vi-VN")}` : ""}</dd></div><div><dt>Bảng / nhánh của đội</dt><dd>{selected.groupLabel ?? "Xem dữ liệu đã công bố trong BXH / Sơ đồ"}</dd></div></dl></div>
        <div hidden={detailTab!=="team"}><h3>{selected.invitation.team_name ?? "Đội mời bạn"}</h3><dl className="actor-details"><div><dt>Trường trực thuộc</dt><dd>{selectedTeam?.institutionName ?? institutions.find(item=>item.id===selectedTeam?.institutionId)?.name ?? "Chưa có thông tin trong hồ sơ được cấp"}</dd></div><div><dt>Người đại diện</dt><dd>{selectedTeam?.representativeName ?? "Chưa cập nhật"}</dd></div><div><dt>Thành viên CLB</dt><dd>{selectedTeam?.isPlayer ? "Bạn đang là thành viên của đội" : "Lời mời dự giải không xác nhận tư cách thành viên CLB"}</dd></div></dl><p className="actor-context-note">Yêu cầu gia nhập hoặc rời CLB được quản lý riêng trong Lời mời & yêu cầu.</p></div>
        <div hidden={detailTab!=="participation"}><h3>{personalInvitationLabel(selected.invitation)}</h3><dl className="actor-details"><div><dt>Vai trò trong hồ sơ giải</dt><dd>{selected.invitation.competition_role==="PLAYING_CAPTAIN" ? "Đội trưởng thi đấu" : selected.invitation.competition_role==="VICE_CAPTAIN" ? "Đội phó" : "Cầu thủ"}{selected.invitation.is_goalkeeper ? " · Thủ môn" : ""}</dd></div><div><dt>Số áo đề xuất</dt><dd>{selected.invitation.proposed_jersey_number ?? "Chưa có"}</dd></div><div><dt>Xác nhận lời mời</dt><dd>{selected.invitation.responded_at ? new Date(selected.invitation.responded_at).toLocaleString("vi-VN") : "Chưa phản hồi"}</dd></div><div><dt>Roster chính thức</dt><dd>Chưa xác minh được danh sách chính thức của bạn. Vui lòng đối chiếu với đội trưởng.</dd></div></dl>{selected.invitation.status_reason ? <p className="message-banner message-info">{selected.invitation.status_reason}</p> : null}<p className="actor-context-note">Vị trí xuất phát / dự bị trong hồ sơ giải là dự kiến đăng ký, không phải đội hình trận hay xác nhận đã ra sân.</p></div>
        <div hidden={detailTab!=="matches"}>{renderSchedule(selected)}</div>
        <div hidden={detailTab!=="standings"}>{detailTab==="standings" ? <TournamentDetailPanel tournamentId={selected.invitation.tournament_id} institutions={institutions} publicTabs initialPublicTab="standings" onClose={()=>setSelectedId("")} onOpenMatch={onOpenMatch} /> : null}</div>
        <div hidden={detailTab!=="requests"}><h3>Lời mời và lịch sử yêu cầu</h3>{selected.invitation.message ? <p>{selected.invitation.message}</p> : null}<p>{personalInvitationLabel(selected.invitation)} · Hạn phản hồi: {new Date(selected.invitation.expires_at).toLocaleString("vi-VN")}</p>{historyError ? <p role="alert" className="form-error">{historyError}</p> : selectedHistory.length ? <ol className="actor-history-list">{selectedHistory.map(request=><li key={request.id}><strong>{requestStatus[request.status]}</strong><p>{request.reason}</p><time>{new Date(request.createdAt).toLocaleString("vi-VN")}</time>{request.decisionNote ? <p>Phản hồi: {request.decisionNote}</p> : null}</li>)}</ol> : <p>Chưa có yêu cầu rút giải được trả về cho lời mời này.</p>}{onOpenRequests ? <button type="button" className="primary-button" onClick={()=>onOpenRequests(selected.invitation.id)}>Mở lời mời và xử lý yêu cầu</button> : null}</div>
      </> : null}
    </Modal>
  </>;
}
