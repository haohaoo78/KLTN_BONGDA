import { useEffect, useMemo, useState } from "react";
import {
  getMyTeams,
  getTeamRegistrationHistory,
  type TeamRegistrationVersion,
  getMyManagedTeams,
  getMyTeamTournamentRegistrations,
  getPlayers,
  getTournament,
  getTournamentRosters,
  getPublicTournamentFixtures,
  getPublicTournamentSchedules,
  getPublicFixtureGroupStandings,
  getPublishedTournamentDraw,
  getMatchResult,
  withdrawTeamRegistration,
  requestTeamRegistrationWithdrawal,
  getRegistrationWithdrawalRequests,
  getRegistrationChangeRequests,
  type RegistrationChangeRequest,
  type Player,
  type RosterEntry,
  type Team,
  type TeamRegistration,
  type TeamWithdrawalRequest,
  type Tournament,
} from "../api/competition";
import { Modal } from "./Modal";
import { ActorTabs, ParticipationProgress, actorTournamentStatus } from "./ActorWorkspaceParts";
import { RosterRequestList, isOpenRosterRequest } from "./RegistrationChangeRequests";
import { officialThirdPlaceTeamId } from "../utils/tournamentPodium";
import { NavigationIcon } from "./AccountLayout";
import { TournamentWorkflowPanel } from "./TournamentWorkflowPanel";
import { TournamentDetailPanel } from "./TournamentDetailPanel";
import { LiveMatchCenterPanel } from "./LiveMatchCenterPanel";
import { TeamComplaintPanel } from "./TeamComplaintPanel";
import type { Institution } from "../api/institutions";
import { NOTIFICATION_REALTIME_EVENT } from "../api/client";
import { API_BASE } from "../api/client";

type Entry = { team: Team; registration: TeamRegistration; tournament: Tournament | null };
const noAssignedTournaments: never[] = [];
type TeamTournamentSummary = { groupName: string | null; groupRank: number | null; played: number; remaining: number; won: number; drawn: number; lost: number; goalsFor: number; goalsAgainst: number; points: number; qualification: string; nextMatch: string; lastMatch: string; achievement?: string; error?: string; hasPublishedMatches?: boolean; hasStanding?: boolean };
type Props = { scopeTeamId?: string; institutions?: Institution[]; userId?: string; onNotice?: (message: string) => void; onOpenMatch?: (matchId: string) => void; canManage: boolean; managedOnly?: boolean; onManage: (teamId: string, tournamentId: string) => void; onViewTournament: (tournamentId: string) => void; onOpenMySchedule?: () => void };

const statusLabels: Record<TeamRegistration["status"], string> = {
  PENDING: "Chờ BTC duyệt", APPROVED: "Đã duyệt", REJECTED: "Bị từ chối", APPROVAL_REVOKED: "Đã thu hồi phê duyệt", REVISION_REQUIRED: "Cần bổ sung", NEEDS_SUPPLEMENT: "Cần bổ sung", WITHDRAWN: "Đã rút", WAITLIST: "Chờ suất", CONFLICT_ADJUSTMENT_REQUIRED: "Cần điều chỉnh – Trùng cầu thủ",
};

const formats: Record<NonNullable<Tournament["competitionFormat"]>, string> = {
  ROUND_ROBIN: "Vòng tròn",
  KNOCKOUT: "Loại trực tiếp",
  GROUP_AND_KNOCKOUT: "Vòng bảng và loại trực tiếp",
};

function formatOf(tournament: Tournament | null) {
  return tournament?.competitionFormat ? formats[tournament.competitionFormat] : "Chưa xác định";
}

export function MyTeamTournamentsPanel({ canManage, managedOnly = false, scopeTeamId = "", institutions = [], userId = "", onNotice, onOpenMatch, onOpenMySchedule }: Props) {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [teamFilter, setTeamFilter] = useState(scopeTeamId);
  const [tournamentFilter, setTournamentFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [detailTab, setDetailTab] = useState<"overview" | "registration" | "matches" | "standings" | "requests" | "complaints">("overview");
  const [registrationOpened, setRegistrationOpened] = useState(false);
  const [history, setHistory] = useState<TeamRegistrationVersion[]>([]);
  const [historyError, setHistoryError] = useState("");
  const [historyLoading, setHistoryLoading] = useState(false);
  const [detailError, setDetailError] = useState("");
  useEffect(() => { setTeamFilter(scopeTeamId); }, [scopeTeamId]);
  const [managedTeamIds, setManagedTeamIds] = useState<Set<string>>(new Set());
  const [selected, setSelected] = useState<Entry | null>(null);
  const [rosters, setRosters] = useState<RosterEntry[]>([]);
  const [players, setPlayers] = useState<Player[]>([]);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [withdrawReason, setWithdrawReason] = useState("");
  const [withdrawing, setWithdrawing] = useState(false);
  const [withdrawalRequestSent, setWithdrawalRequestSent] = useState(false);
  const [withdrawalRequests, setWithdrawalRequests] = useState<TeamWithdrawalRequest[]>([]);
  const [realtimeRevision, setRealtimeRevision] = useState(0);
  const [summaries, setSummaries] = useState<Map<string, TeamTournamentSummary>>(new Map());
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [rosterRequests, setRosterRequests] = useState(new Map<string, RegistrationChangeRequest[]>());
  const [rosterRequestErrors, setRosterRequestErrors] = useState(new Set<string>());
  const selectedCanManage = Boolean(selected && canManage && managedTeamIds.has(selected.team.id));
  const selectedTournamentEnded = selected?.tournament?.status === "COMPLETED" || selected?.tournament?.status === "CANCELLED";

  useEffect(() => {
    const refresh = () => setRealtimeRevision((revision) => revision + 1);
    window.addEventListener(NOTIFICATION_REALTIME_EVENT, refresh);
    return () => window.removeEventListener(NOTIFICATION_REALTIME_EVENT, refresh);
  }, []);

  useEffect(() => {
    const stream = new EventSource(`${API_BASE.replace(/\/$/, "")}/matches/live/stream`, { withCredentials: true });
    let timer = 0;
    const refresh = () => { window.clearTimeout(timer); timer = window.setTimeout(() => setRealtimeRevision((revision) => revision + 1), 400); };
    stream.addEventListener("match-update", refresh);
    stream.addEventListener("sync-required", refresh);
    return () => { window.clearTimeout(timer); stream.close(); };
  }, []);

  async function handleWithdraw(entry: Entry) {
    if (withdrawReason.trim().length < 10) { setError("Nhập lý do rút hồ sơ (ít nhất 10 ký tự)."); return; }
    setWithdrawing(true); setError(null);
    try {
      const result = await withdrawTeamRegistration(entry.registration.id, withdrawReason);
      setEntries((current) => current.map((item) => item.registration.id === result.registration.id ? { ...item, registration: result.registration } : item));
      setSelected((current) => current?.registration.id === result.registration.id ? { ...current, registration: result.registration } : current);
      setWithdrawReason("");
    } catch (withdrawError) {
      setError(withdrawError instanceof Error ? withdrawError.message : "Không thể rút hồ sơ lúc này.");
    } finally { setWithdrawing(false); }
  }

  async function handleApprovedWithdrawalRequest(entry: Entry) {
    if (withdrawReason.trim().length < 10) { setError("Nhập lý do xin rút đội (ít nhất 10 ký tự)."); return; }
    setWithdrawing(true); setError(null);
    try {
      const { withdrawalRequest } = await requestTeamRegistrationWithdrawal(entry.registration.id, withdrawReason);
      setWithdrawalRequests((current) => [withdrawalRequest, ...current]);
      setWithdrawalRequestSent(true);
      setWithdrawReason("");
    } catch (withdrawError) {
      setError(withdrawError instanceof Error ? withdrawError.message : "Không thể gửi yêu cầu rút đội.");
    } finally { setWithdrawing(false); }
  }

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    Promise.all([getMyTeams(), getMyTeamTournamentRegistrations(), canManage ? getMyManagedTeams() : Promise.resolve({ teams: [] as Team[] })])
      .then(async ([membership, teamRegistrationResult, management]) => {
        const teamsById = new Map([...membership.teams, ...management.teams].filter(team => !managedOnly || management.teams.some(managed => managed.id === team.id)).map((team) => [team.id, team]));
        const allRegistrations = teamRegistrationResult.registrations.flatMap((registration) => {
          const team = teamsById.get(registration.teamId);
          return team ? [{ team, registration }] : [];
        });
        const result = await Promise.all(allRegistrations.map(async (item) => {
          try { return { ...item, tournament: (await getTournament(item.registration.tournamentId)).tournament }; }
          catch { return { ...item, tournament: null }; }
        }));
        if (!active) return;
        setEntries(result.sort((a, b) => b.registration.registeredAt.localeCompare(a.registration.registeredAt)));
        setManagedTeamIds(new Set(management.teams.map((team) => team.id)));
      })
      .catch((loadError: unknown) => { if (active) setError(loadError instanceof Error ? loadError.message : "Không tải được giải đội bạn tham gia."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [canManage, managedOnly, realtimeRevision]);

  useEffect(() => {
    let active = true;
    const ids = new Set(entries.filter(entry => entry.registration.status === "APPROVED" && managedTeamIds.has(entry.team.id)).map(entry => entry.registration.id));
    if (selectedCanManage && detailTab === "requests" && selected) ids.add(selected.registration.id);
    void Promise.all([...ids].map(async id => {
      try { return { id, requests: (await getRegistrationChangeRequests(id)).changeRequests }; }
      catch { return { id, requests: null }; }
    })).then(results => {
      if (!active) return;
      setRosterRequests(new Map(results.flatMap(({ id, requests }) => requests ? [[id, requests] as const] : [])));
      setRosterRequestErrors(new Set(results.filter(item => !item.requests).map(item => item.id)));
    });
    return () => { active = false; };
  }, [entries, managedTeamIds, selectedCanManage, selected?.registration.id, detailTab, realtimeRevision]);

  useEffect(() => {
    let active = true;
    setSummaryLoading(true);
    void Promise.all(entries.filter((entry) => entry.registration.status === "APPROVED" && entry.tournament?.status !== "DRAFT").map(async (entry) => {
      try {
        const [fixtureBundle, scheduleResult, ranking, draw] = await Promise.all([
          getPublicTournamentFixtures(entry.registration.tournamentId),
          getPublicTournamentSchedules(entry.registration.tournamentId),
          getPublicFixtureGroupStandings(entry.registration.tournamentId).catch(() => null),
          getPublishedTournamentDraw(entry.registration.tournamentId).catch(() => null),
        ]);
        const scheduleByMatch = new Map(scheduleResult.schedules.filter((item) => item.status === "PUBLISHED").map((item) => [item.matchId, item]));
        const matches = fixtureBundle.stages.flatMap((stage) => stage.matches)
          .filter((match) => (match.homeTeamId === entry.team.id || match.awayTeamId === entry.team.id) && scheduleByMatch.has(match.id));
        const results = await Promise.all(matches.map(async (match) => {
          const [{ result }] = await Promise.all([getMatchResult(match.id)]);
          return result?.status === "APPROVED" ? { match, result } : null;
        }));
        const approvedResults = results.filter((item): item is NonNullable<typeof item> => item !== null);
        let groupName: string | null = null;
        let groupRank: number | null = null;
        let groupRow: NonNullable<NonNullable<typeof ranking>["groups"][number]["standings"][number]> | null = null;
        if (draw?.draw) {
          const group = draw.draw.groups.find((item) => item.assignments.some((assignment) => assignment.teamId === entry.team.id));
          if (group) {
            groupName = group.name;
            groupRow = ranking?.groups.find((item) => item.groupId === group.id)?.standings.find((row) => row.teamId === entry.team.id) ?? null;
            groupRank = groupRow?.groupRank && groupRow.groupRank > 0 ? groupRow.groupRank : null;
          }
        }
        const knockoutPublished = fixtureBundle.stages.some((stage) => stage.stage === "KNOCKOUT");
        const knockoutSlots = fixtureBundle.bracket.filter((slot) => slot.homeTeamId === entry.team.id || slot.awayTeamId === entry.team.id);
        const qualified = knockoutSlots.length > 0;
        const groupComplete = groupName ? ranking?.groups.find((item) => item.name === groupName)?.complete === true : false;
        const qualification = qualified ? "Đã có tên trong nhánh loại trực tiếp đã công bố" : groupComplete && knockoutPublished ? "Đã xác định không có suất trong nhánh đã công bố" : "Chưa xác định · chờ kết quả và cấu trúc đi tiếp chính thức";
        const sortedMatches = [...matches].sort((a, b) => (scheduleByMatch.get(a.id)?.scheduledDate ?? "9999").localeCompare(scheduleByMatch.get(b.id)?.scheduledDate ?? "9999"));
        const next = sortedMatches.find((match) => !approvedResults.some((item) => item.match.id === match.id));
        const last = [...approvedResults].sort((a, b) => (scheduleByMatch.get(b.match.id)?.scheduledDate ?? "").localeCompare(scheduleByMatch.get(a.match.id)?.scheduledDate ?? ""))[0];
        const totalScores = approvedResults.reduce((acc, item) => {
          const ownHome = item.match.homeTeamId === entry.team.id;
          const own = ownHome ? item.result.homeScore + (item.result.homeExtraTimeScore ?? 0) : item.result.awayScore + (item.result.awayExtraTimeScore ?? 0);
          const against = ownHome ? item.result.awayScore + (item.result.awayExtraTimeScore ?? 0) : item.result.homeScore + (item.result.homeExtraTimeScore ?? 0);
          acc.goalsFor += own; acc.goalsAgainst += against;
          if (own > against) acc.won += 1; else if (own < against) acc.lost += 1; else acc.drawn += 1;
          return acc;
        }, { goalsFor: 0, goalsAgainst: 0, won: 0, drawn: 0, lost: 0 });
        const standing = groupRow;
        const officialResults = new Map(approvedResults.map(item => [item.match.id, item.result]));
        const final = fixtureBundle.bracket.filter(slot => slot.slotType !== "THIRD_PLACE").sort((a, b) => b.roundNumber - a.roundNumber || a.position - b.position)[0];
        const third = fixtureBundle.bracket.find(slot => slot.slotType === "THIRD_PLACE");
        let achievement: string | undefined;
        if (entry.tournament?.status === "COMPLETED") {
          if (entry.tournament.competitionFormat === "ROUND_ROBIN") {
            const table = ranking?.groups.length === 1 ? ranking.groups[0] : undefined;
            const rank = table?.complete ? table.standings.find(row => row.teamId === entry.team.id)?.groupRank : undefined;
            if (rank && rank > 0) achievement = table?.championTeamId === entry.team.id ? "Vô địch" : `Hạng ${rank}`;
          } else if (final?.matchId && final.winnerTeamId && officialResults.has(final.matchId)) {
            if (final.winnerTeamId === entry.team.id) achievement = "Vô địch";
            else if (final.homeTeamId === entry.team.id || final.awayTeamId === entry.team.id) achievement = "Á quân";
          }
          if (!achievement && third?.matchId && officialThirdPlaceTeamId(third, officialResults.get(third.matchId)) === entry.team.id) achievement = "Hạng ba";
        }
        const summary: TeamTournamentSummary = {
          achievement,
          hasPublishedMatches: matches.length > 0, hasStanding: Boolean(standing), groupName, groupRank, played: approvedResults.length, remaining: Math.max(0, matches.length - approvedResults.length),
          won: standing?.won ?? totalScores.won, drawn: standing?.drawn ?? totalScores.drawn, lost: standing?.lost ?? totalScores.lost,
          goalsFor: standing?.goalsFor ?? totalScores.goalsFor, goalsAgainst: standing?.goalsAgainst ?? totalScores.goalsAgainst,
          points: standing?.points ?? 0, qualification,
          nextMatch: next ? `${next.round ?? "Trận đấu"} · ${new Date(scheduleByMatch.get(next.id)!.scheduledDate).toLocaleString("vi-VN")}` : "Không còn trận đã xếp lịch",
          lastMatch: last ? `${last.match.round ?? "Trận đấu"} · ${last.result.homeScore}–${last.result.awayScore}` : "Chưa có trận hoàn tất chính thức",
        };
        return [entry.registration.id, summary] as const;
      } catch (cause) {
        return [entry.registration.id, { groupName: null, groupRank: null, played: 0, remaining: 0, won: 0, drawn: 0, lost: 0, goalsFor: 0, goalsAgainst: 0, points: 0, qualification: "Chưa có dữ liệu công bố", nextMatch: "", lastMatch: "", error: cause instanceof Error ? cause.message : "Không tải được tiến độ giải." }] as const;
      }
    })).then((rows) => { if (active) setSummaries(new Map(rows)); }).finally(() => { if (active) setSummaryLoading(false); });
    return () => { active = false; };
  }, [entries]);

  useEffect(() => {
    if (!selected) { setRosters([]); setPlayers([]); return; }
    let active = true;
    setDetailLoading(true);
    setDetailError("");
    const withdrawalRequestQuery = canManage && managedTeamIds.has(selected.team.id)
      ? getRegistrationWithdrawalRequests(selected.registration.id)
      : Promise.resolve({ withdrawalRequests: [] as TeamWithdrawalRequest[] });
    Promise.all([getTournamentRosters(selected.registration.tournamentId, selected.team.id), getPlayers(selected.team.id), withdrawalRequestQuery])
      .then(([rosterResult, playerResult, withdrawalResult]) => {
        if (!active) return;
        setRosters(rosterResult.rosters);
        setPlayers(playerResult.players);
        setWithdrawalRequests(withdrawalResult.withdrawalRequests);
        setWithdrawalRequestSent(withdrawalResult.withdrawalRequests.some((request) => request.status === "PENDING" || request.status === "PROCESSING"));
      })
      .catch((cause: unknown) => { if (active) setDetailError(cause instanceof Error ? cause.message : "Không tải được danh sách cầu thủ giải."); })
      .finally(() => { if (active) setDetailLoading(false); });
    return () => { active = false; };
  }, [selected, canManage, managedTeamIds, realtimeRevision]);

  useEffect(() => { let active = true; setHistory([]); setHistoryError(""); setHistoryLoading(Boolean(selected)); if(selected) getTeamRegistrationHistory(selected.registration.id).then(result => { if(active) setHistory(result.versions); }).catch(() => { if(active) setHistoryError("Chưa tải được lịch sử xét duyệt. Hãy tải lại hồ sơ."); }).finally(()=>{if(active)setHistoryLoading(false);}); return () => { active=false; }; }, [selected?.registration.id, realtimeRevision]);
  useEffect(() => { setSelected(current => current ? entries.find(entry=>entry.registration.id===current.registration.id) ?? current : null); }, [entries]);
  const visibleEntries = entries.filter(entry => (!teamFilter || entry.team.id === teamFilter) && (!tournamentFilter || entry.registration.tournamentId === tournamentFilter) && (!statusFilter || entry.registration.status === statusFilter));
  const detailTournaments = useMemo(() => selected?.tournament ? [selected.tournament] : [], [selected?.tournament]);
  const detailTeams = useMemo(() => selected ? [selected.team] : [], [selected?.team]);
  const detailTeamIds = useMemo(() => selected ? [selected.team.id] : [], [selected?.team.id]);
  const detailNames = useMemo(() => new Map(entries.map(entry => [entry.team.id, entry.team.name])), [entries]);
  const selectedSummary = selected ? summaries.get(selected.registration.id) : undefined;
  function openEntry(entry: Entry, tab: typeof detailTab = "overview") { setError(null); setSelected(entry); setWithdrawReason(""); setRegistrationOpened(tab === "registration"); setDetailTab(tab); }
  return (
    <>
      <section className="panel data-panel my-team-tournaments">
        <div className="panel-heading"><div><span className="eyebrow">THEO DÕI ĐỘI BÓNG</span><h2>Giải đấu đội tôi tham gia</h2><p>Xem trạng thái hồ sơ, danh sách cầu thủ dự giải và lịch sử tham gia của các đội bạn.</p></div></div>
        <div className="actor-filter-bar"><label className="field">Đội bóng<select value={teamFilter} onChange={event=>setTeamFilter(event.target.value)}><option value="">Tất cả đội quản lý</option>{[...new Map(entries.map(entry=>[entry.team.id,entry.team])).values()].map(team=><option key={team.id} value={team.id}>{team.name}</option>)}</select></label><label className="field">Giải đấu của đội<select value={tournamentFilter} onChange={event=>setTournamentFilter(event.target.value)}><option value="">Tất cả giải đã đăng ký</option>{[...new Map(entries.map(entry=>[entry.registration.tournamentId,entry.tournament])).entries()].map(([id,t])=><option key={id} value={id}>{t?.name??"Giải chưa tải được tên"}</option>)}</select></label><label className="field">Trạng thái hồ sơ<select value={statusFilter} onChange={event=>setStatusFilter(event.target.value)}><option value="">Tất cả trạng thái</option>{Object.entries(statusLabels).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label></div>
        {error ? <div className="message-banner message-error" role="alert">{error}<button type="button" className="button-secondary" onClick={()=>setRealtimeRevision(value=>value+1)}>Thử lại</button></div> : null}
        {loading ? <div className="loading-state">Đang tải hồ sơ tham gia giải…</div> : error && !entries.length ? null : visibleEntries.length ? (
          <div className="my-tournament-list">
            {visibleEntries.map((entry) => (
              <article className="my-tournament-row" key={entry.registration.id}>
                <div className="my-tournament-icon"><NavigationIcon name="trophy" /></div>
                <div className="my-tournament-copy">
                  <h3>{entry.tournament?.name ?? "Giải đấu"}</h3>
                  <p>{entry.team.name} · {formatOf(entry.tournament)}</p>
                  <div className="team-tournament-statuses">
                    <span className="status-pill">Giải: {actorTournamentStatus[entry.tournament?.status ?? ""] ?? "Chưa tải được trạng thái"}</span>
                    <span className={`status-pill status-${entry.registration.status.toLowerCase()}`}>Hồ sơ: {statusLabels[entry.registration.status]}</span>
                  </div>
                  {["REVISION_REQUIRED", "NEEDS_SUPPLEMENT", "CONFLICT_ADJUSTMENT_REQUIRED"].includes(entry.registration.status)
                    ? <p className="actor-context-note">Đội trưởng cần cập nhật hồ sơ.</p> : null}
                  {rosterRequests.get(entry.registration.id)?.some(isOpenRosterRequest)
                    ? <p className="actor-context-note">Yêu cầu thay đổi danh sách đang chờ BTC.</p> : null}
                  {summaries.get(entry.registration.id)?.achievement
                    ? <p><strong>{summaries.get(entry.registration.id)?.achievement}</strong></p>
                    : summaries.get(entry.registration.id)?.hasPublishedMatches
                      ? <p>{summaries.get(entry.registration.id)?.played} trận có kết quả chính thức</p> : null}
                </div>
                <div className="button-row"><button className="button-secondary" type="button" onClick={() => openEntry(entry)}>Xem chi tiết</button></div>
              </article>
            ))}
          </div>
        ) : <div className="empty-state"><h3>{entries.length ? "Không có hồ sơ phù hợp bộ lọc" : "Chưa có đội nào đăng ký giải"}</h3><p>Khi đội do bạn tham gia gửi hồ sơ dự giải, lịch sử và roster sẽ hiện tại đây.</p></div>}
      </section>
      <Modal open={Boolean(selected)} eyebrow="Chi tiết tham gia giải" title={selected?.tournament?.name ?? "Hồ sơ tham gia giải"}
        description={selected ? `${selected.team.name} · Hồ sơ: ${statusLabels[selected.registration.status]} · Giải: ${actorTournamentStatus[selected.tournament?.status ?? ""] ?? "Chưa tải được trạng thái"}` : undefined}
        onClose={() => { setSelected(null); setWithdrawalRequestSent(false); }} className="modal-wide actor-detail-modal actor-workspace team-participation-modal">
        {selected ? <div className="my-tournament-detail">{error || detailError ? <div className="message-banner message-error" role="alert">{error || detailError}<button type="button" className="text-button" onClick={()=>setRealtimeRevision(value=>value+1)}>Thử tải lại hồ sơ</button></div> : null}
          <ActorTabs label="Chi tiết tham gia giải của đội" value={detailTab} onChange={tab => { setDetailTab(tab); if (tab === "registration") setRegistrationOpened(true); }}
            items={[["overview", "Tổng quan"], ["registration", "Hồ sơ & danh sách cầu thủ"], ["matches", "Lịch & kết quả"], ["standings", "Sơ đồ thi đấu"], ["requests", "Yêu cầu & lịch sử"], ["complaints", "Khiếu nại / Kháng nghị"]]} />
          <div hidden={detailTab !== "overview"}><ParticipationProgress tournament={selected.tournament} registration={selected.registration.status} rosterKnown={detailLoading || detailError ? undefined : rosters.length > 0} />
          <div className="my-tournament-facts">
            <div><span>Thể thức</span><strong>{formatOf(selected.tournament)}</strong></div>
            {selected.tournament?.footballFormat ? <div><span>Hình thức thi đấu</span><strong>Bóng đá {selected.tournament.footballFormat} người</strong></div> : null}
            <div><span>Thời điểm gửi hồ sơ</span><strong>{new Date(selected.registration.submittedAt).toLocaleString("vi-VN")}</strong></div>
          </div>
          {selected.tournament?.rules?.publishedVersion ? <details className="actor-history">
            <summary>Điều lệ đã công bố · Phiên bản {selected.tournament.rules.publishedVersion}</summary>
            <p>Danh sách đội: {selected.tournament.minPlayers}–{selected.tournament.maxPlayersPerTeam} cầu thủ
              {selected.tournament.minGoalkeepers ? `, tối thiểu ${selected.tournament.minGoalkeepers} thủ môn` : ""}.</p>
            <p>Điểm xếp hạng: thắng {selected.tournament.rules.pointsForWin}, hòa {selected.tournament.rules.pointsForDraw}, thua {selected.tournament.rules.pointsForLoss}.</p>
          </details> : null}
          {selectedSummary?.hasPublishedMatches ? <section className="actor-history">
            <h3>{selectedTournamentEnded ? "Thành tích của đội" : "Tiến độ thi đấu"}</h3>
            {selectedSummary.achievement ? <p><strong>{selectedSummary.achievement}</strong></p> : null}
            <p>{selectedSummary.played} trận có kết quả chính thức · {selectedSummary.won} thắng, {selectedSummary.drawn} hòa, {selectedSummary.lost} thua</p>
            {selectedSummary.hasStanding ? <p>{selectedSummary.groupName}{selectedSummary.groupRank ? ` · Hạng ${selectedSummary.groupRank}` : ""} · {selectedSummary.points} điểm</p> : null}
            {!selectedTournamentEnded ? <p>Trận tiếp theo: {selectedSummary.nextMatch}</p> : null}
          </section> : selectedSummary?.error ? <p role="alert">Chưa tải được tiến độ thi đấu của đội.</p>
            : selected.registration.status === "APPROVED" && summaryLoading ? <p role="status">Đang tải tiến độ thi đấu…</p> : null}
          </div>
          <div hidden={detailTab !== "registration"}>
          <section><div className="panel-heading"><div><h3>{selected.registration.status === "APPROVED" ? "Danh sách cầu thủ chính thức" : "Danh sách cầu thủ đã đăng ký"}</h3><p>Hồ sơ: {statusLabels[selected.registration.status]}</p></div><span className="status-pill">{rosters.length} cầu thủ</span></div>
            {selected.registration.notes ? <p><strong>Phản hồi của BTC:</strong> {selected.registration.notes}</p> : null}
            {detailLoading ? <div className="loading-state">Đang tải roster…</div> : rosters.length ? <div className="my-tournament-roster">{rosters.map((roster) => { const player = players.find((item) => item.id === roster.playerId); return <article className="institution-row" key={roster.id}><div><strong>{roster.playerNameSnapshot ?? player?.fullName ?? "Cầu thủ"}</strong><p>MSSV: {roster.studentIdSnapshot ?? player?.studentId ?? "—"} · Số áo {roster.jerseyNumberSnapshot ?? "—"} · {roster.positionSnapshot ?? player?.position ?? "Chưa rõ vị trí"} · {roster.lineupRole === "STARTER" ? "Đá chính" : "Dự bị"}{roster.isGoalkeeper ? " · Thủ môn" : ""} · {roster.competitionRole === "PLAYING_CAPTAIN" ? "Đội trưởng thi đấu" : roster.competitionRole === "VICE_CAPTAIN" ? "Đội phó" : "Cầu thủ"}</p></div></article>; })}</div> : <div className="empty-state"><p>Đội chưa gửi danh sách cầu thủ cho giải này.</p></div>}
          </section>
          {registrationOpened && selectedCanManage && !selectedTournamentEnded && selected.tournament ? <div className="protected-workspace">
            <TournamentWorkflowPanel embedded key={selected.registration.id} mode="captain" assignedTournaments={noAssignedTournaments}
              initialTeamId={selected.team.id} initialTournamentId={selected.registration.tournamentId}
              onNotice={message => { onNotice?.(message); setRealtimeRevision(value => value + 1); }} />
          </div> : selectedTournamentEnded ? <p>Giải đã đóng thao tác cập nhật danh sách. Bạn vẫn có thể xem danh sách và lịch sử.</p> : null}
          </div>
          <div hidden={detailTab !== "matches"}>{detailTab === "matches" ? <>
            {onOpenMySchedule && selected.registration.status === "APPROVED" ? <button className="text-button" type="button" onClick={onOpenMySchedule}>Lịch đội tôi</button> : null}
            <LiveMatchCenterPanel showSquadPreparation readOnlySchedule={selectedTournamentEnded} tournaments={detailTournaments} teamNames={detailNames}
              returnPath="/team?section=myTeamTournaments" scopeTeamIds={detailTeamIds} captainTeamIds={selectedCanManage ? detailTeamIds : undefined} onOpenMatch={onOpenMatch} />
          </> : null}</div>
          <div hidden={detailTab !== "standings"}>{detailTab === "standings" ? <TournamentDetailPanel tournamentId={selected.registration.tournamentId}
            institutions={institutions} publicTabs hidePublicNavigation initialPublicTab="standings" focusTeamId={selected.team.id} onClose={() => setSelected(null)} onOpenMatch={onOpenMatch} /> : null}</div>
          <div hidden={detailTab !== "complaints"}>{detailTab === "complaints" && canManage && userId ? <TeamComplaintPanel userId={userId} teams={detailTeams} tournaments={detailTournaments} onNotice={message=>onNotice?.(message)} /> : null}</div>
          <div hidden={detailTab !== "requests"}>
          {selectedCanManage ? <section className="actor-history"><h3>Yêu cầu thay đổi danh sách</h3>
            {rosterRequestErrors.has(selected.registration.id) ? <p role="alert">Không tải được yêu cầu. <button type="button" className="text-button" onClick={() => setRealtimeRevision(value => value + 1)}>Thử lại</button></p>
              : rosterRequests.has(selected.registration.id) ? <RosterRequestList requests={rosterRequests.get(selected.registration.id) ?? []} /> : <p role="status">Đang tải yêu cầu…</p>}
          </section> : null}
          <section className="actor-history"><h3>Lịch sử xét duyệt hồ sơ</h3>{historyLoading ? <p role="status">Đang tải lịch sử hồ sơ…</p> : historyError ? <p role="alert">{historyError}<button type="button" className="text-button" onClick={()=>setRealtimeRevision(value=>value+1)}>Thử lại</button></p> : history.length ? <ol>{history.map(version=><li key={version.version}><strong>Phiên bản {version.version}</strong><span>{version.note || "Cập nhật hồ sơ đăng ký"}</span><time>{new Date(version.createdAt).toLocaleString("vi-VN")}</time></li>)}</ol> : <p>Chưa có lịch sử được trả về.</p>}</section>
          {canManage && managedTeamIds.has(selected.team.id) && ["PENDING", "REVISION_REQUIRED", "NEEDS_SUPPLEMENT"].includes(selected.registration.status) ? <section className="withdraw-registration-box"><label>Lý do rút hồ sơ<textarea value={withdrawReason} onChange={(event) => setWithdrawReason(event.target.value)} rows={3} minLength={10} maxLength={1000} placeholder="Cho BTC biết vì sao đội xin rút hồ sơ" /></label><button className="button-secondary" type="button" disabled={withdrawing || withdrawReason.trim().length < 10} onClick={() => void handleWithdraw(selected)}>{withdrawing ? "Đang gửi yêu cầu…" : "Rút hồ sơ đang chờ duyệt"}</button><p>Đội đã được duyệt cần gửi yêu cầu rút đội để BTC xử lý theo điều lệ.</p></section> : null}
          {canManage && managedTeamIds.has(selected.team.id) && selected.registration.status === "APPROVED" ? <section className="withdraw-registration-box"><h3>Xin rút đội đã được duyệt</h3>{withdrawalRequestSent ? <p className="message-banner message-info">Đã gửi yêu cầu rút đội. Đội vẫn được xem là đã đăng ký cho tới khi BTC quyết định và đồng bộ xong.</p> : <><label>Lý do gửi BTC<textarea value={withdrawReason} onChange={(event) => setWithdrawReason(event.target.value)} rows={3} minLength={10} maxLength={2000} placeholder="Nêu lý do và các ảnh hưởng đã biết đến giải" /></label><button className="button-secondary" type="button" disabled={withdrawing || withdrawReason.trim().length < 10} onClick={() => void handleApprovedWithdrawalRequest(selected)}>{withdrawing ? "Đang gửi…" : "Gửi yêu cầu rút đội cho BTC"}</button><p>Yêu cầu cần BTC quyết định; hệ thống không tự xóa kết quả hoặc lịch đã công bố.</p></>}{withdrawalRequests.map((request) => <article className="institution-row" key={request.id}><div><strong>{request.status === "PENDING" ? "Đang chờ BTC" : request.status === "PROCESSING" ? "BTC đang đồng bộ quyết định" : request.status === "APPROVED" ? "BTC đã chấp thuận" : "BTC đã từ chối"}</strong><p>{new Date(request.createdAt).toLocaleString("vi-VN")} · {request.reason}</p>{request.decisionNote ? <p>Phản hồi BTC: {request.decisionNote}</p> : null}</div></article>)}</section> : null}
          </div>
        </div> : null}
      </Modal>
    </>
  );
}
