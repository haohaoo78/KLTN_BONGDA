import {ProfileLink} from "./ProfileLink";
import { ScheduleMatchRow } from "./ScheduleMatchRow";
import { getSquad, type SquadWorkspace } from "../api/matchSquad";
import { ApiError } from "../api/client";
import { MatchSquadEditor } from "./MatchSquadEditor";
import { PublicMatchDetailView } from "./PublicMatchDetailView";
import { Modal } from "./Modal";
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import {clockElapsedMilliseconds,compareMatchEventTiming,eventTimeLabel} from "../../../../packages/shared/src/matchTiming";
import { API_BASE } from "../api/client";
import { groupPublicSchedule, nearestPublicMatchDay, publicMatchDay } from "./scheduleGroups";
import { groupTeamSchedule, scheduleMatchMeta, teamJourney, teamLineupView, matchesLineupFilter, lineupLabels, type LineupFilter, type TeamScheduleMeta, type TeamLineupView } from "../utils/teamSchedulePresentation";
import "./team-schedule.css";
import "./match-center-filters.css";
import {
  getLiveMatches,
  getPublicTournamentFixtures,
  getPublicTournamentSchedules,
  getPublishedTournamentTeams,
  getPublicMatchLiveState,
  getMatchResult,
  getPublicTeamDetail,
  getPublicFixtureGroupStandings,
  type LiveMatchSummary,
  type Match,
  type PublicMatchLiveState,
  type PublicMatchResult,
  type Tournament,
  type FixtureGroupStandings,
  type PublicFixtureBundle,
  type PublicTeamPlayer,
} from "../api/competition";

type StatusFilter = "ALL" | "LIVE" | "UPCOMING" | "FINISHED";
const publicGroupName = (match: Match) => match.stage !== "KNOCKOUT" ? match.round?.match(/Bảng\s+[^·]+/)?.[0]?.trim() ?? "" : "";

function teamName(teamId: string | null, names: Map<string, string>): string {
  if (!teamId) return "Chưa xác định";
  return names.get(teamId) ?? "Đang cập nhật thông tin đội";
}
function TeamIdentity({ id, names, logos, fallback = false }: { id: string | null; names: Map<string, string>; logos: Map<string, string | null>; fallback?: boolean }) {
  const name = teamName(id, names);
  const logo = id ? logos.get(id) : null;
  return <ProfileLink kind="teams" id={id} className="live-team-identity">{logo ? <img src={logo} alt="" loading="lazy" /> : fallback ? <i className="captain-team-monogram" aria-hidden="true">{name.split(/\s+/).slice(0,2).map(word=>word[0]).join("")}</i> : null}<span>{name}</span></ProfileLink>;
}
function statusText(status: string): string {
  const labels: Record<string, string> = {
    SCHEDULED: "Sắp diễn ra", LINEUP_CONFIRMED: "Đã xác nhận đội hình",
    IN_PROGRESS: "Đang thi đấu", FINISHED: "Chờ công nhận kết quả", VERIFIED: "Đang tải kết quả chính thức",
    LOCKED: "Đang tải kết quả chính thức", POSTPONED: "Tạm hoãn", CANCELLED: "Đã hủy", UNSCHEDULED: "Chưa xếp lịch",
  };
  return labels[status] ?? status.replaceAll("_", " ");
}

function eventLabel(eventType: string): string {
  const labels: Record<string, string> = {
    GOAL: "Bàn thắng", PENALTY_GOAL: "Bàn thắng · phạt đền", OWN_GOAL: "Phản lưới nhà",
    YELLOW_CARD: "Thẻ vàng", SECOND_YELLOW_CARD:"Thẻ vàng thứ hai · truất quyền", RED_CARD: "Thẻ đỏ", SUBSTITUTION_IN: "Vào sân", SUBSTITUTION_OUT: "Thay người",REPLACEMENT_IN:"Bổ sung người sau truất quyền",INJURY:"Chấn thương",PLAYER_LEAVE:"Rời sân tạm thời",PLAYER_RETURN:"Trở lại sân",INCIDENT:"Sự cố",
  };
  return labels[eventType] ?? eventType.replaceAll("_", " ");
}

function positionLabel(position: string | null): string {
  const labels: Record<string, string> = { GK: "Thủ môn", DEF: "Hậu vệ", MID: "Tiền vệ", FWD: "Tiền đạo" };
  return position ? labels[position] ?? position : "";
}

function phaseText(phase: string | null): string {
  const labels: Record<string, string> = {
    FIRST_HALF: "Hiệp 1", HALF_TIME: "Nghỉ giữa hiệp", SECOND_HALF: "Hiệp 2",
    REGULATION_COMPLETE: "Hết giờ", EXTRA_TIME_FIRST_HALF: "Hiệp phụ 1", EXTRA_TIME_HALF_TIME: "Nghỉ hiệp phụ",
    EXTRA_TIME_SECOND_HALF: "Hiệp phụ 2", EXTRA_TIME_COMPLETE: "Hết hiệp phụ", PENALTIES: "Luân lưu", ENDED: "FT",
  };
  return phase ? labels[phase] ?? phase : "Chưa bắt đầu";
}

function formatKickoff(value: string | null): string {
  if (!value) return "Chưa xếp giờ";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Chưa xếp giờ" : date.toLocaleString("vi-VN", { dateStyle: "medium", timeStyle: "short" });
}

function liveScore(state: PublicMatchLiveState | null, summary?: LiveMatchSummary): [number, number] | null {
  if (state?.result) return [state.result.homeScore+(state.result.homeExtraTimeScore??0), state.result.awayScore+(state.result.awayExtraTimeScore??0)];
  if(state?.stageScores&&(state.clock?.actualStartedAt||["IN_PROGRESS","FINISHED","VERIFIED","LOCKED"].includes(state.match.status)))return [state.stageScores.total.home,state.stageScores.total.away];
  if (summary) return [summary.homeScore, summary.awayScore];
  if (!state || state.match.status !== "IN_PROGRESS") return null;
  let home = 0; let away = 0;
  for (const event of state.events) {
    if (event.eventType === "GOAL" || event.eventType === "PENALTY_GOAL") {
      if (event.teamId === state.match.homeTeamId) home++; else if (event.teamId === state.match.awayTeamId) away++;
    } else if (event.eventType === "OWN_GOAL") {
      if (event.teamId === state.match.homeTeamId) away++; else if (event.teamId === state.match.awayTeamId) home++;
    }
  }
  return [home, away];
}

/** Read-only homepage view of the existing published fixtures, results and SSE feed. */
export type PublicMatchCenterPreview = {
  matches: Match[];
  live: Map<string, LiveMatchSummary>;
  results: Map<string, PublicMatchResult>;
  pitchScores: Map<string, { home: number; away: number }>;
  teamNames: Map<string, string>;
  teamLogos: Map<string, string | null>;
  loading: boolean;
  error: string;
  feedConnected: boolean;
  clockNow: number;
  retry: () => void;
};

export function LiveMatchCenterPanel(props: { tournaments: Tournament[]; teamNames: Map<string, string>; returnPath: string; captainTeamIds?: string[]; showSquadPreparation?: boolean; readOnlySchedule?: boolean; hideScheduleTitle?: boolean; scopeTeamIds?: string[]; onOpenMatch?: (id: string) => void; renderPreview?: (view: PublicMatchCenterPreview) => ReactNode }) {
  const [squadTarget,setSquadTarget]=useState<{matchId:string;teamId:string}|null>(null);
  const [squadPreparation, setSquadPreparation] = useState<Map<string,string>>(new Map());
  const [captainSquads,setCaptainSquads]=useState<Map<string,{data?:SquadWorkspace;received:number;error?:string}>>(new Map());
  const [scheduleMetadata,setScheduleMetadata]=useState<Map<string,TeamScheduleMeta>>(new Map());
  const [lineupFilter,setLineupFilter]=useState<LineupFilter>("");
  const [stageFilter,setStageFilter]=useState("");
  const [legFilter,setLegFilter]=useState("");
  const captainScopeKey = (props.captainTeamIds ?? []).join("|");
  const [matches, setMatches] = useState<Match[]>([]);
  const [live, setLive] = useState<LiveMatchSummary[]>([]);
  const [approvedResults, setApprovedResults] = useState<Map<string, PublicMatchResult>>(new Map());
  const [pitchScores,setPitchScores]=useState<Map<string,{home:number;away:number}>>(new Map());
  const [officialTeamNames, setOfficialTeamNames] = useState<Map<string, string>>(new Map());
  const [officialTeamLogos, setOfficialTeamLogos] = useState<Map<string, string | null>>(new Map());
  const [publicPlayers, setPublicPlayers] = useState<Map<string, PublicTeamPlayer>>(new Map());
  const [selectedId, setSelectedId] = useState(() => window.location.pathname.match(/^\/matches\/([^/]+)\/?$/)?.[1] ?? "");
  const [detail, setDetail] = useState<PublicMatchLiveState | null>(null);
  const detailRef=useRef<PublicMatchLiveState|null>(null);
  useEffect(()=>{detailRef.current=detail;},[detail]);
  const [detailFixtures,setDetailFixtures]=useState<PublicFixtureBundle|null>(null);
  const [detailStandings,setDetailStandings]=useState<FixtureGroupStandings|null>(null);
  const [highlightEventId,setHighlightEventId]=useState<string|null>(null);
  const [detailRetry,setDetailRetry]=useState(0);
  const [detailError, setDetailError] = useState("");
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [error, setError] = useState("");
  const [connected, setConnected] = useState(false);
  const [liveFeedConnected, setLiveFeedConnected] = useState(false);
  const initialFilters = props.showSquadPreparation || props.scopeTeamIds ? {} : window.history.state?.publicScheduleFilters ?? {};
  const [search, setSearch] = useState<string>(initialFilters.search ?? "");
  const [advancedFiltersOpen, setAdvancedFiltersOpen] = useState(false);
  const advancedFiltersId = useId();
  const [tournamentFilter, setTournamentFilter] = useState<string>(initialFilters.tournamentFilter ?? "");
  const [teamFilter, setTeamFilter] = useState<string>(initialFilters.teamFilter ?? "");
  const [dateFilter, setDateFilter] = useState<string>(initialFilters.dateFilter ?? "");
  const [groupFilter, setGroupFilter] = useState<string>(initialFilters.groupFilter ?? "");
  const [roundFilter, setRoundFilter] = useState<string>(initialFilters.roundFilter ?? "");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>(initialFilters.statusFilter ?? "ALL");
  const [allDays, setAllDays] = useState<boolean>(initialFilters.allDays ?? false);
  const [clockNow, setClockNow] = useState(Date.now());
  const refreshTimer = useRef<number | null>(null);
  const feedRefreshTimer = useRef<number | null>(null);
  const detailRequest = useRef(0);
  function canOpenSquad(matchId:string,teamId:string){
    if(!props.showSquadPreparation)return true;
    const label=squadPreparation.get(matchId+":"+teamId);
    return Boolean(label)&&!["Đang tải tình trạng chuẩn bị…","Chưa phân công trọng tài · chưa thể lập đội hình","Chưa xác minh được tình trạng đội hình"].includes(label!);
  }

  useEffect(() => {
    if (!props.showSquadPreparation || props.readOnlySchedule || squadTarget) return;
    let active = true;
    const ids = captainScopeKey ? captainScopeKey.split("|") : [];
    const targets = matches.flatMap(match=>ids.filter(id=>id===match.homeTeamId||id===match.awayTeamId).map(id=>({matchId:match.id,teamId:id})));
    setCaptainSquads(previous=>new Map(targets.map(target=>{const key=target.matchId+":"+target.teamId;return [key,previous.get(key)??{received:Date.now()}];})));
    Promise.all(targets.map(async target=>{
      const key=target.matchId+":"+target.teamId;
      const match=matches.find(match=>match.id===target.matchId);
      const source=match?scheduleMetadata.get(match.tournamentId)?.fixtures.stages.flatMap(stage=>stage.matches).find(match=>match.id===target.matchId):undefined;
      if(source&&source.homeTeamId!==target.teamId&&source.awayTeamId!==target.teamId)return [key,{data:undefined,received:Date.now(),error:"Chưa mở chuẩn bị · đội đã giành quyền tham gia; chờ xác định đủ hai đội và hoàn tất thông tin trận."}] as const;
      try { const data=await getSquad(target.matchId,target.teamId);return [key,{data,received:Date.now(),error:undefined}] as const; }
      catch(reason) {return [key,{data:undefined,received:Date.now(),error:reason instanceof ApiError && reason.code==="SQUAD_REFEREE_ASSIGNMENT_REQUIRED"?"Chưa phân công trọng tài · chưa thể lập đội hình":reason instanceof ApiError && reason.code==="SQUAD_TEAM_MISMATCH"?"Chưa mở chuẩn bị · đội đã được xác định trên sơ đồ; chờ BTC hoàn tất thông tin trận.":"Chưa xác minh được tình trạng đội hình. Tải lại để kiểm tra."}] as const;}
    })).then(rows=>{if(active){setCaptainSquads(new Map<string,{data?:SquadWorkspace;received:number;error?:string}>(rows));setSquadPreparation(new Map(rows.map(([key,value])=>[key,value.data?teamLineupView(value.data,Date.parse(value.data.demoTime?.effectiveNow??new Date().toISOString())).label:value.error??"Đang tải tình trạng chuẩn bị…"])));}});
    return ()=>{active=false;};
  }, [props.showSquadPreparation, props.readOnlySchedule, captainScopeKey, matches, scheduleMetadata, squadTarget]);

  useEffect(()=>{if(!props.showSquadPreparation)return;setSearch("");setRoundFilter("");setStageFilter("");setLegFilter("");setLineupFilter("");setStatusFilter("ALL");},[captainScopeKey,props.tournaments,props.showSquadPreparation]);

  function openMatch(matchId: string) {
    if (props.onOpenMatch) { props.onOpenMatch(matchId); return; }
    if (!/^\/[a-z]+\/?$/i.test(window.location.pathname) && window.location.pathname !== "/") return;
    window.history.replaceState({ ...window.history.state, section: "matches", publicScheduleFilters: { search, tournamentFilter, teamFilter, dateFilter, groupFilter, roundFilter, statusFilter, allDays } }, "", window.location.href);
    window.history.pushState({ returnPath: props.returnPath }, "", `/matches/${encodeURIComponent(matchId)}`);
    setSelectedId(matchId);
  }

  function closeMatch() {
    if (window.history.state?.returnPath) window.history.back();
    else {
      const url = new URL(props.returnPath, window.location.origin);
      url.searchParams.set("section", "matches");
      window.history.replaceState({ section: "matches" }, "", url);
    }
    setSelectedId("");
  }

  useEffect(() => {
    const onPopState = () => {
      setSelectedId(window.location.pathname.match(/^\/matches\/([^/]+)\/?$/)?.[1] ?? "");
      const filters = window.history.state?.publicScheduleFilters;
      if (!filters || props.showSquadPreparation || props.scopeTeamIds) return;
      setSearch(filters.search); setTournamentFilter(filters.tournamentFilter); setTeamFilter(filters.teamFilter);
      setDateFilter(filters.dateFilter); setGroupFilter(filters.groupFilter); setRoundFilter(filters.roundFilter);
      setStatusFilter(filters.statusFilter); setAllDays(filters.allDays);
    };
    const tick = window.setInterval(() => setClockNow(Date.now()), 1000);
    window.addEventListener("popstate", onPopState);
    return () => { window.clearInterval(tick); window.removeEventListener("popstate", onPopState); };
  }, []);

  async function loadTournamentSchedule(tournament: Tournament) {
    const [fixtures, scheduleResult, teamResult, standings] = await Promise.all([
      getPublicTournamentFixtures(tournament.id), getPublicTournamentSchedules(tournament.id), getPublishedTournamentTeams(tournament.id),
      props.showSquadPreparation && tournament.competitionFormat!=="KNOCKOUT" ? getPublicFixtureGroupStandings(tournament.id).catch(()=>null) : Promise.resolve(null),
    ]);
    const schedules=new Map(scheduleResult.schedules.filter(item=>item.status==="PUBLISHED").map(item=>[item.matchId,item]));
    const items=fixtures.stages.filter(stage=>stage.status==="PUBLISHED").flatMap(stage=>stage.matches.map(match=>{
      const slot=fixtures.bracket.find(slot=>slot.matchId===match.id);
      return {...match,stage:match.stage??stage.stage,homeTeamId:match.homeTeamId??slot?.homeTeamId??null,awayTeamId:match.awayTeamId??slot?.awayTeamId??null};
    })).filter(match=>(props.showSquadPreparation||schedules.has(match.id))
      &&(props.scopeTeamIds===undefined||props.scopeTeamIds.includes(match.homeTeamId??"")||props.scopeTeamIds.includes(match.awayTeamId??"")))
      .map(match=>({...match,matchDate:schedules.get(match.id)?.scheduledDate??null,venue:schedules.has(match.id)?match.venue||schedules.get(match.id)?.venueName||null:null}));
    return {items,teams:teamResult.teams,metadata:{fixtures,standings},tournamentId:tournament.id};
  }

  async function reloadMatches() {
    const visibleTournaments = props.tournaments.filter((tournament) => tournament.status !== "DRAFT");
    const listResults = await Promise.allSettled(visibleTournaments.map(loadTournamentSchedule));
    setScheduleMetadata(new Map(listResults.flatMap(result=>result.status==="fulfilled"?[[result.value.tournamentId,result.value.metadata] as const]:[])));
    setError(listResults.some(result => result.status === "rejected") ? "Một số lịch đã công bố chưa tải được. Vui lòng thử lại." : "");
    const all = listResults.flatMap((result) => result.status === "fulfilled" ? result.value.items : []);
    const teams = listResults.flatMap((result) => result.status === "fulfilled" ? result.value.teams : []);
    setOfficialTeamNames(new Map(teams.map((team) => [team.id, team.name])));
    setOfficialTeamLogos(new Map(teams.map((team) => [team.id, team.logoUrl])));
    setMatches(all.sort((a, b) => (a.matchDate ?? "9999").localeCompare(b.matchDate ?? "9999")));
    const officialResults = await Promise.all(all.filter((item) => ["FINISHED", "VERIFIED", "LOCKED"].includes(item.status)).map(async (item) => {
      const projection = await getMatchResult(item.id).catch(() => {
        setError("Không tải được đầy đủ kết quả trận đấu. Vui lòng thử lại.");
        return { result: null, pitchScore: null };
      });
      return {id:item.id,result:projection.result,pitchScore:projection.pitchScore??null};
    }));
    const approvedMap=new Map<string,PublicMatchResult>(),pitchMap=new Map<string,{home:number;away:number}>();
    for(const item of officialResults){if(item.result?.status==="APPROVED")approvedMap.set(item.id,item.result);else if(item.pitchScore)pitchMap.set(item.id,item.pitchScore);}
    setApprovedResults(approvedMap);setPitchScores(pitchMap);
    const liveResult = await getLiveMatches();
    const publishedMatchIds = new Set(all.map((item) => item.id));
    setLive(liveResult.items.filter((item) => publishedMatchIds.has(item.id)));
  }

  useEffect(() => {
    let active = true;
    setLoading(true); setError("");
    Promise.all([
      Promise.allSettled(props.tournaments.filter(tournament=>tournament.status!=="DRAFT").map(loadTournamentSchedule)),
      getLiveMatches(),
    ]).then(([results, currentLive]) => {
      if (!active) return;
      setScheduleMetadata(new Map(results.flatMap(result=>result.status==="fulfilled"?[[result.value.tournamentId,result.value.metadata] as const]:[])));
      const all = results.flatMap((result) => result.status === "fulfilled" ? result.value.items : []);
      const teams = results.flatMap((result) => result.status === "fulfilled" ? result.value.teams : []);
      setOfficialTeamNames(new Map(teams.map((team) => [team.id, team.name])));
      setOfficialTeamLogos(new Map(teams.map((team) => [team.id, team.logoUrl])));
      setMatches(all.sort((a, b) => (a.matchDate ?? "9999").localeCompare(b.matchDate ?? "9999")));
      void Promise.all(all.filter((item) => ["FINISHED", "VERIFIED", "LOCKED"].includes(item.status)).map(async (item) => {
        const projection=await getMatchResult(item.id).catch(()=>{
          if (active) setError("Không tải được đầy đủ kết quả trận đấu. Vui lòng thử lại.");
          return {result:null,pitchScore:null};
        });return{id:item.id,result:projection.result,pitchScore:projection.pitchScore??null};
      })).then((loaded) => { if (active){const approvedMap=new Map<string,PublicMatchResult>(),pitchMap=new Map<string,{home:number;away:number}>();for(const item of loaded){if(item.result?.status==="APPROVED")approvedMap.set(item.id,item.result);else if(item.pitchScore)pitchMap.set(item.id,item.pitchScore);}setApprovedResults(approvedMap);setPitchScores(pitchMap);} });
      const publishedMatchIds = new Set(all.map((item) => item.id));
      setLive(currentLive.items.filter((item) => publishedMatchIds.has(item.id)));
      if (results.length && results.every((result) => result.status === "rejected")) setError("Không tải được lịch thi đấu. Vui lòng thử tải lại.");
      else if (results.some((result) => result.status === "rejected")) setError("Một số giải chưa tải được lịch đã công bố. Các giải còn lại vẫn hiển thị theo dữ liệu máy chủ.");
    }).catch((reason: unknown) => {
      if (active) setError(reason instanceof Error ? reason.message : "Không tải được trận đang diễn ra.");
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [props.tournaments, props.scopeTeamIds]);

  useEffect(() => {
    const stream = new EventSource(`${API_BASE}/matches/live/stream`, { withCredentials: true });
    const scheduleRefresh = () => {
      if (feedRefreshTimer.current !== null) window.clearTimeout(feedRefreshTimer.current);
      feedRefreshTimer.current = window.setTimeout(() => {
        feedRefreshTimer.current = null;
        void reloadMatches().catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "Không đồng bộ được bảng trận đang diễn ra."));
      }, 300);
    };
    stream.onopen = () => { setLiveFeedConnected(true); scheduleRefresh(); };
    stream.addEventListener("match-update", scheduleRefresh);
    stream.addEventListener("sync-required", scheduleRefresh);
    stream.onerror = () => setLiveFeedConnected(false);
    const poll=window.setInterval(()=>{if(stream.readyState!==EventSource.OPEN)scheduleRefresh();},30000);
    return () => { stream.close();window.clearInterval(poll); if (feedRefreshTimer.current !== null) window.clearTimeout(feedRefreshTimer.current); };
  }, [props.tournaments, props.scopeTeamIds]);

  useEffect(() => {
    if (!selectedId) { setDetail(null); setDetailError(""); setConnected(false); return; }
    let active = true,stream:EventSource|null=null,detailPoll:number|null=null;
    setDetailError("");
    const connect=(cursor:string)=>{
      stream?.close();const url=new URL(`${API_BASE}/matches/${encodeURIComponent(selectedId)}/stream`,window.location.origin);url.searchParams.set("after",cursor);
      stream=new EventSource(url.toString(),{withCredentials:true});
      const schedule=()=>{if(refreshTimer.current!==null)window.clearTimeout(refreshTimer.current);refreshTimer.current=window.setTimeout(()=>{refreshTimer.current=null;void refreshDetail(false);void reloadMatches().catch(()=>undefined);},180);};
      stream.onopen=()=>setConnected(true);stream.addEventListener("match-update",schedule);stream.addEventListener("sync-required",()=>void refreshDetail(true));
      stream.addEventListener("access-revoked",()=>{setConnected(false);setDetailError("Trận không còn được công khai.");stream?.close();});stream.onerror=()=>setConnected(false);
    };
    const refreshDetail = async (reopen:boolean) => {
      const request=++detailRequest.current;
      try {
        const state=await getPublicMatchLiveState(selectedId),tournamentId=state.match.tournamentId;
        const tournament=props.tournaments.find(t=>t.id===tournamentId);
        const [fixtures,standings]=await Promise.all([
          getPublicTournamentFixtures(tournamentId).catch(()=>null),
          tournament&&tournament.competitionFormat!=="KNOCKOUT"?getPublicFixtureGroupStandings(tournamentId).catch(()=>null):Promise.resolve(null),
        ]);
        if (active&&request===detailRequest.current) {
          const prior=detailRef.current,priorIds=new Set(prior?.events.map(e=>e.id)??[]),added=state.events.filter(e=>!priorIds.has(e.id));
          setDetail(state);setDetailFixtures(fixtures);setDetailStandings(standings);setDetailError("");
          if(added.length)setHighlightEventId(added.at(-1)!.id);
          if(reopen)connect(state.realtimeCursor);
        }
      } catch (reason) {
        if (active&&request===detailRequest.current) setDetailError(reason instanceof Error ? reason.message : "Không tải được chi tiết trận.");
      } finally { if (active && request === detailRequest.current) setDetailLoading(false); }
    };
    setDetailLoading(true);void refreshDetail(true);
    detailPoll=window.setInterval(()=>{if(!stream||stream.readyState!==EventSource.OPEN)void refreshDetail(true);},30000);
    return () => { active = false;stream?.close();if(detailPoll!==null)window.clearInterval(detailPoll); if (refreshTimer.current !== null) window.clearTimeout(refreshTimer.current); };
  }, [selectedId,detailRetry]);

  const tournamentById = useMemo(() => new Map(props.tournaments.map((tournament) => [tournament.id, tournament])), [props.tournaments]);
  const identityNames = useMemo(() => new Map([...props.teamNames, ...officialTeamNames]), [props.teamNames, officialTeamNames]);
  const identityLogos = officialTeamLogos;
  const liveById = useMemo(() => new Map(live.map((item) => [item.id, item])), [live]);
  const filtered = useMemo(() => matches.filter((match) => {
    const query = search.trim().toLocaleLowerCase("vi-VN");
    const tournamentName = tournamentById.get(match.tournamentId)?.name ?? "";
    const home = teamName(match.homeTeamId, identityNames);
    const away = teamName(match.awayTeamId, identityNames);
    const matchesQuery = !query || `${tournamentName} ${home} ${away} ${match.round ?? ""}`.toLocaleLowerCase("vi-VN").includes(query);
    const inStatus = statusFilter === "ALL" || statusFilter === "LIVE" && match.status === "IN_PROGRESS" || statusFilter === "UPCOMING" && ["SCHEDULED", "LINEUP_CONFIRMED"].includes(match.status) || statusFilter === "FINISHED" && ["FINISHED", "VERIFIED", "LOCKED"].includes(match.status);
    return matchesQuery && inStatus && (!tournamentFilter || match.tournamentId === tournamentFilter)
      && (!teamFilter || match.homeTeamId === teamFilter || match.awayTeamId === teamFilter)
      && (!dateFilter || publicMatchDay(match.matchDate) === dateFilter)
      && (!groupFilter || publicGroupName(match) === groupFilter)
      && (!roundFilter || match.round === roundFilter);
  }), [matches, search, statusFilter, tournamentFilter, teamFilter, dateFilter, groupFilter, roundFilter, tournamentById, identityNames]);

  const hasFilters = Boolean(search || tournamentFilter || teamFilter || dateFilter || groupFilter || roundFilter || statusFilter !== "ALL");
  const preferredDay = !hasFilters && !allDays && !props.scopeTeamIds ? nearestPublicMatchDay(filtered, clockNow) : "";
  const shown = preferredDay ? filtered.filter(match => publicMatchDay(match.matchDate) === preferredDay) : filtered;
  const scheduleDays = groupPublicSchedule(shown);
  const teamOptions = useMemo(() => [...new Set(matches.flatMap((match) => [match.homeTeamId, match.awayTeamId]).filter((id): id is string => Boolean(id)))], [matches]);
  const listedMatch = matches.find(match => match.id === selectedId);
  const currentDetail = detail?.match.id === selectedId ? detail : null;
  const selectedMatch = currentDetail?.match ? {
    ...currentDetail.match,
    matchDate: listedMatch?.matchDate ?? currentDetail.match.matchDate,
    venue: listedMatch?.venue ?? currentDetail.match.venue,
  } : listedMatch ?? null;
  const approvedResult = selectedId ? approvedResults.get(selectedId) : undefined;
  const score = liveScore(detail, selectedId ? liveById.get(selectedId) : undefined)
    ?? (approvedResult ? [approvedResult.homeScore + (approvedResult.homeExtraTimeScore ?? 0), approvedResult.awayScore + (approvedResult.awayExtraTimeScore ?? 0)] as [number, number] : null);

  useEffect(() => {
    if (!selectedMatch) { setPublicPlayers(new Map()); return; }
    let active = true;
    const teamIds = [...new Set([selectedMatch.homeTeamId, selectedMatch.awayTeamId].filter((id): id is string => Boolean(id)))];
    setPublicPlayers(new Map());
    void Promise.allSettled(teamIds.map(id => getPublicTeamDetail(id))).then(results => {
      const details = results.flatMap(result => result.status === "fulfilled" ? [result.value] : []);
      if (!active) return;
      const players = details.flatMap((detail) => detail.players.map((player) => [player.id, player] as const));
      setPublicPlayers(new Map(players));
      setOfficialTeamNames((current) => new Map([...current, ...details.map((detail) => [detail.team.id, detail.team.name] as const)]));
      setOfficialTeamLogos((current) => new Map([...current, ...details.map((detail) => [detail.team.id, detail.team.logoUrl] as const)]));
    }).catch(() => { if (active) setPublicPlayers(new Map()); });
    return () => { active = false; };
  }, [selectedMatch?.id, selectedMatch?.homeTeamId, selectedMatch?.awayTeamId, detailRetry]);

  const ownedTeam = props.captainTeamIds?.[0];
  const currentTournament = props.tournaments[0];
  const ownSquadView = (match: Match): TeamLineupView | undefined => {
    const id=(props.captainTeamIds??[]).find(id=>id===match.homeTeamId||id===match.awayTeamId);
    const row=captainSquads.get(`${match.id}:${id}`);
    if(row?.data)return teamLineupView(row.data,Date.parse(row.data.demoTime?.effectiveNow??new Date(row.received).toISOString())+Math.max(0,clockNow-row.received));
    if(row?.error?.startsWith("Chưa phân công")||row?.error?.startsWith("Chưa mở chuẩn bị"))return {key:"UNOPENED",label:lineupLabels.UNOPENED,action:"Chưa mở chuẩn bị",editable:false,invalidPlayers:[],warning:row.error};
    return undefined;
  };
  const captainFiltered=matches.filter(match=>{
    const meta=scheduleMatchMeta(match,tournamentById.get(match.tournamentId),scheduleMetadata.get(match.tournamentId));
    const opponent=match.homeTeamId===ownedTeam?match.awayTeamId:match.homeTeamId;
    const status=statusFilter==="ALL"||statusFilter==="LIVE"&&match.status==="IN_PROGRESS"||statusFilter==="UPCOMING"&&["SCHEDULED","LINEUP_CONFIRMED","UNSCHEDULED","POSTPONED"].includes(match.status)||statusFilter==="FINISHED"&&["FINISHED","VERIFIED","LOCKED"].includes(match.status);
    return status&&matchesLineupFilter(ownSquadView(match),lineupFilter)&&(!stageFilter||meta.stage===stageFilter)&&(!legFilter||String(meta.leg)===legFilter)&&(!roundFilter||meta.round===roundFilter)&&(!search||teamName(opponent,identityNames).toLocaleLowerCase("vi").includes(search.trim().toLocaleLowerCase("vi")));
  });
  const captainGroups=groupTeamSchedule(captainFiltered,tournamentById,scheduleMetadata);
  const matchMetas=matches.map(match=>scheduleMatchMeta(match,tournamentById.get(match.tournamentId),scheduleMetadata.get(match.tournamentId)));
  const nextMatch=matches.find(match=>["SCHEDULED","LINEUP_CONFIRMED","UNSCHEDULED"].includes(match.status));
  const finishedCount=matches.filter(match=>["FINISHED","VERIFIED","LOCKED"].includes(match.status)).length;
  const activeMatch=matches.find(match=>match.status==="IN_PROGRESS")??nextMatch??matches.at(-1);
  const currentStage=activeMatch?scheduleMatchMeta(activeMatch,tournamentById.get(activeMatch.tournamentId),scheduleMetadata.get(activeMatch.tournamentId)):null;
  const groupNames=[...new Set(matchMetas.map(meta=>meta.group).filter(Boolean))];
  const preparationPending=matches.some(match=>{const row=captainSquads.get(`${match.id}:${ownedTeam}`);return !row?.data&&!row?.error;});
  const resetCaptainFilters=()=>{setSearch("");setLineupFilter("");setStageFilter("");setLegFilter("");setRoundFilter("");setStatusFilter("ALL");};
  const filterToggle = <button type="button" className="button-secondary schedule-filter-toggle"
    aria-expanded={advancedFiltersOpen} aria-controls={advancedFiltersId}
    onClick={()=>setAdvancedFiltersOpen(open=>!open)}>{advancedFiltersOpen?"Thu gọn bộ lọc":"Bộ lọc"}</button>;

  if (props.renderPreview) return <>{props.renderPreview({
    matches, live: liveById, results: approvedResults, pitchScores, teamNames: identityNames,
    teamLogos: identityLogos, loading, error, feedConnected: liveFeedConnected, clockNow,
    retry: () => {
      setLoading(true);
      void reloadMatches().catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "Không tải được lịch thi đấu.")).finally(() => setLoading(false));
    },
  })}</>;

  return <section className="live-match-center">
    {!selectedId && props.showSquadPreparation ? <div className="captain-schedule">
      <header className="captain-schedule-overview">
        <div className="captain-team-overview"><TeamIdentity fallback id={ownedTeam??null} names={identityNames} logos={identityLogos}/><p>{({ROUND_ROBIN:"Vòng tròn",KNOCKOUT:"Loại trực tiếp",GROUP_AND_KNOCKOUT:"Vòng bảng + loại trực tiếp"})[currentTournament?.competitionFormat??"ROUND_ROBIN"]}{groupNames.length?` · ${groupNames.join(", ")}`:""}{currentStage?` · Hiện tại: ${currentStage.stageLabel}`:""}<br/>{finishedCount}/{matches.length} trận đã hoàn thành{ownedTeam&&currentTournament?` · ${teamJourney(ownedTeam,currentTournament,matches,scheduleMetadata.get(currentTournament.id))}`:""}</p></div>
        <div className="captain-sync"><small>{liveFeedConnected?"● Đang đồng bộ trực tiếp":"○ Đang kết nối lại"}</small><button type="button" className="button-secondary" disabled={loading} onClick={()=>{setLoading(true);void reloadMatches().catch(()=>setError("Chưa tải được lịch. Hãy thử lại.")).finally(()=>setLoading(false));}}>Tải lại</button></div>
      </header>
      {!props.readOnlySchedule ? <div className="captain-lineup-stats" aria-label="Lọc nhanh đội hình">{(["EMPTY","UPDATE","SUBMITTED"] as const).map(key=>{
        const count=matches.filter(match=>ownSquadView(match)?.key===key).length;
        return <button key={key} type="button" aria-pressed={lineupFilter===key} onClick={()=>setLineupFilter(lineupFilter===key?"":key)}><strong>{preparationPending?"…":count}</strong><span>{lineupLabels[key]}</span></button>;
      })}</div> : null}
      <div className="captain-filter-heading"><div className="live-center-tabs" role="tablist" aria-label="Lọc trạng thái trận">{([["ALL","Tất cả"],["LIVE","Đang diễn ra"],["UPCOMING","Sắp diễn ra"],["FINISHED","Đã kết thúc"]] as const).map(([value,label])=><button key={value} type="button" role="tab" aria-selected={statusFilter===value} className={statusFilter===value?"active":""} onClick={()=>setStatusFilter(value)}>{label}</button>)}</div>{!props.readOnlySchedule ? <label className="field">Trạng thái đội hình<select value={lineupFilter} onChange={event=>setLineupFilter(event.target.value as LineupFilter)}><option value="">Tất cả trạng thái đội hình</option>{Object.entries(lineupLabels).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label> : null}</div>
      <div className="match-center-filters">
        <div className="match-center-filter-bar">
          <div className="schedule-filter-primary">
            <label className="field captain-opponent-search">Tìm đối thủ<input type="search" value={search} onChange={event=>setSearch(event.target.value)} placeholder="Tên đội đối thủ"/></label>
            {filterToggle}
          </div>
          <div id={advancedFiltersId} className="schedule-filter-fields" data-expanded={advancedFiltersOpen}>
          {new Set(matchMetas.map(meta=>meta.stage)).size>1?<label className="field">Giai đoạn<select value={stageFilter} onChange={event=>{setStageFilter(event.target.value);setLegFilter("");setRoundFilter("");}}><option value="">Tất cả giai đoạn</option><option value="GROUP">Vòng bảng</option><option value="KNOCKOUT">Vòng loại trực tiếp</option></select></label>:null}
          {matchMetas.some(meta=>meta.leg!==null)?<label className="field">Lượt thi đấu<select value={legFilter} onChange={event=>setLegFilter(event.target.value)}><option value="">Tất cả lượt</option>{[...new Set(matchMetas.filter(meta=>!stageFilter||meta.stage===stageFilter).map(meta=>meta.leg).filter((leg):leg is number=>leg!==null))].sort((a,b)=>a-b).map(leg=><option key={leg} value={leg}>Lượt {leg}</option>)}</select></label>:null}
          <label className="field">Vòng đấu<select value={roundFilter} onChange={event=>setRoundFilter(event.target.value)}><option value="">Tất cả vòng</option>{[...new Set(matchMetas.filter(meta=>!stageFilter||meta.stage===stageFilter).sort((a,b)=>a.roundNumber-b.roundNumber).map(meta=>meta.round))].map(round=><option key={round} value={round}>{round}</option>)}</select></label>
            <button type="button" className="text-button" onClick={resetCaptainFilters}>Đặt lại bộ lọc</button>
          </div>
        </div>
      </div>
      <div className="captain-result-count" role="status">{loading?"Đang tải lịch thi đấu…":`${captainFiltered.length}/${matches.length} trận phù hợp`}{preparationPending&&!loading?" · Đang kiểm tra đội hình…":""}</div>
      {error?<p role="alert" className="inline-error">{error}</p>:null}
      {!loading?captainGroups.map(group=><details key={group.key} className="captain-stage-group" open><summary><strong>{group.title}</strong><span>{group.matches.length} trận{group.matches.every(match=>["FINISHED","VERIFIED","LOCKED"].includes(match.status))?" · Đã hoàn thành":""}</span></summary>
        {group.matches.map(match=>{
          const meta=scheduleMatchMeta(match,tournamentById.get(match.tournamentId),scheduleMetadata.get(match.tournamentId));
          const currentLive=liveById.get(match.id),approved=approvedResults.get(match.id),pitch=pitchScores.get(match.id);
          const currentScore=currentLive?[currentLive.homeScore,currentLive.awayScore]:approved?[approved.homeScore+(approved.homeExtraTimeScore??0),approved.awayScore+(approved.awayExtraTimeScore??0)]:pitch?[pitch.home,pitch.away]:null;
          const view=ownSquadView(match),ended=["FINISHED","VERIFIED","LOCKED","CANCELLED"].includes(match.status);
          const row=captainSquads.get(`${match.id}:${ownedTeam}`);
          return <ScheduleMatchRow key={match.id} match={match} round={meta.round} next={nextMatch?.id===match.id} ownedTeam={ownedTeam} teamNames={identityNames} teamLogos={identityLogos} homeSource={meta.homeSource} awaySource={meta.awaySource} score={currentScore} penalties={approved?.homePenaltyScore!=null&&approved.awayPenaltyScore!=null?[approved.homePenaltyScore,approved.awayPenaltyScore]:null} isLive={Boolean(currentLive)} onOpenMatch={openMatch} state={<><strong className={currentLive?"is-live":""}>{approved?"Kết quả chính thức":pitch?"Kết thúc · chờ công nhận":statusText(match.status)}</strong>{!props.readOnlySchedule ? <><span className={view?.key==="UPDATE"?"captain-warning":""}>{view?.label??(row?.error?"Chưa xác minh đội hình":"Đang kiểm tra đội hình…")}</span>{!ended?<>{view?.deadline!==undefined?<small>Hạn {row?.data?.squad.submittedAt?"cập nhật":"gửi"}: {formatKickoff(new Date(view.deadline).toISOString())}</small>:null}{view?.warning?<small className="captain-warning">{view.warning}</small>:null}{!view&&row?.error?<small className="captain-warning">{row.error}</small>:null}{view?.invalidPlayers.length?<details><summary>Xem cầu thủ không đủ điều kiện ({view.invalidPlayers.length})</summary><ul>{view.invalidPlayers.map((player,index)=><li key={index}><b>{player.name}</b> · {player.reasons.join("; ")}</li>)}</ul></details>:null}</>:null}</> : null}</>} actions={<>{props.readOnlySchedule || ended || match.status==="IN_PROGRESS"?<button type="button" className="button-secondary" onClick={()=>openMatch(match.id)}>{(ended || props.readOnlySchedule)?"Xem kết quả":"Chi tiết trận"}</button>:<button type="button" className={view?.editable?"primary-button":"button-secondary"} disabled={!row?.data} onClick={()=>ownedTeam&&setSquadTarget({matchId:match.id,teamId:ownedTeam})}>{view?.action??"Chưa thể chuẩn bị"}</button>}</>}/>;
        })}
      </details>):null}
      {!loading&&!captainFiltered.length?<p className="captain-empty">{matches.length?"Không có trận phù hợp. Hãy thay đổi hoặc đặt lại bộ lọc.":"Chưa có trận đã xác định đội tham gia trong sơ đồ chính thức."}</p>:null}
    </div>:null}
    {!selectedId && !props.showSquadPreparation ? <>
    <div className={props.hideScheduleTitle ? "live-center-heading is-compact" : "live-center-heading"}>
      <div>
        {!props.hideScheduleTitle && <>
          <span className="eyebrow">THEO DÕI MÙA GIẢI</span>
          <h2>{props.scopeTeamIds !== undefined ? "LỊCH & KẾT QUẢ ĐỘI TÔI" : "LỊCH THI ĐẤU & KẾT QUẢ"}</h2>
          <p>{props.scopeTeamIds !== undefined ? "Chỉ hiển thị các trận đã công bố có đội của bạn tham gia." : "Theo dõi lịch đã công bố và phân biệt kết quả trên sân với kết quả chính thức."}</p>
        </>}
        <span className={liveFeedConnected ? "live-feed-status connected" : "live-feed-status"}>{liveFeedConnected ? "● Dữ liệu trực tiếp đang kết nối" : "○ Đang kết nối dữ liệu trực tiếp…"}</span>
      </div>
      <button className="button button-secondary" type="button" disabled={loading} onClick={() => { setLoading(true); void reloadMatches().catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "Không tải được lịch.")).finally(() => setLoading(false)); }}>Tải lại</button>
    </div>
    <div className="live-center-tabs" role="tablist" aria-label="Lọc trạng thái trận">{([["ALL", "Tất cả"], ["LIVE", "Đang diễn ra"], ["UPCOMING", "Sắp diễn ra"], ["FINISHED", "Đã kết thúc"]] as const).map(([value, label]) => <button key={value} type="button" role="tab" aria-selected={statusFilter === value} className={statusFilter === value ? "active" : ""} onClick={() => setStatusFilter(value)}>{label}</button>)}</div>
      {live.length && !hasFilters ? <section className="live-now-section"><div className="panel-heading"><div><span className="live-now-indicator">● LIVE NOW</span><h3>Trận đang diễn ra</h3></div><span className="status-pill">{live.length} trận</span></div><div className="live-match-grid">{live.map((match) => { const tournament = tournamentById.get(match.tournamentId); const delta=match.clockSnapshotAt?Math.max(0,clockNow-new Date(match.clockSnapshotAt).getTime()):0;const elapsed=(match.clockDisplaySeconds??match.elapsedSeconds)+(match.isClockRunning?Math.floor(delta/1000):0),breakRemaining=Math.max(0,(match.clockBreakRemainingSeconds??0)-Math.floor(delta/1000)),lost=Math.floor(((match.interruptionMilliseconds??0)+(match.interruptionReason?delta:0))/1000),officialEnd=match.clockOfficialEndSeconds,announcedEnd=match.clockAnnouncedEndSeconds;const clockLabel=match.clockPhase==="HALF_TIME"||match.clockPhase==="EXTRA_TIME_HALF_TIME"?`Nghỉ · ${Math.floor(breakRemaining/60)}:${String(breakRemaining%60).padStart(2,"0")}`:match.interruptionReason?`Tạm dừng · ${match.interruptionReason} · ${Math.floor(lost/60)}:${String(lost%60).padStart(2,"0")}`:match.clockPhase&&["FIRST_HALF","SECOND_HALF","EXTRA_TIME_FIRST_HALF","EXTRA_TIME_SECOND_HALF"].includes(match.clockPhase)&&officialEnd!=null&&elapsed>=officialEnd&&!match.addedTimeDeclared?"Chờ công bố bù giờ":announcedEnd!=null&&elapsed>=announcedEnd?`+${Math.floor((match.addedTimeSeconds??0)/60)} · Chờ kết thúc hiệp`:announcedEnd!=null&&elapsed>=officialEnd! ?`+${Math.floor((match.addedTimeSeconds??0)/60)} · còn ${Math.floor(Math.max(0,announcedEnd-elapsed)/60)}′`:match.clockPhase?`${Math.floor(elapsed/60)}′ · ${phaseText(match.clockPhase)}`:phaseText(match.clockPhase); return <div className="live-match-card" role="button" tabIndex={0} onKeyDown={event=>{if(event.target===event.currentTarget&&["Enter"," "].includes(event.key)){event.preventDefault();event.currentTarget.click()}}} key={match.id} onClick={() => openMatch(match.id)}><div className="live-match-card-meta"><span>{tournament?.name ?? "Giải đấu"}</span><b>LIVE</b></div><span className="live-match-round">{match.round || "Trận đấu"} · {clockLabel}</span><div className="live-match-score"><span><TeamIdentity id={match.homeTeamId} names={identityNames} logos={identityLogos} /></span><strong>{match.homeScore} : {match.awayScore}</strong><span><TeamIdentity id={match.awayTeamId} names={identityNames} logos={identityLogos} /></span></div><small>{match.venue || "Sân chưa cập nhật"} · Theo dõi trực tiếp ↗</small></div>; })}</div></section> : null}
    <div className="match-center-filters match-center-filters--public">
      <div className="match-center-filter-bar">
        <div className="schedule-filter-primary">
          <label className="field">Tìm giải, đội hoặc vòng<input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Nhập tên cần tìm" /></label>
          {filterToggle}
        </div>
        <div id={advancedFiltersId} className="schedule-filter-fields" data-expanded={advancedFiltersOpen}>
          <label className="field">Giải đấu<select value={tournamentFilter} onChange={(event) => setTournamentFilter(event.target.value)}><option value="">Tất cả giải</option>{props.tournaments.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
          <label className="field">Đội bóng<select value={teamFilter} onChange={(event) => setTeamFilter(event.target.value)}><option value="">Tất cả đội</option>{teamOptions.map((id) => <option key={id} value={id}>{teamName(id, identityNames)}</option>)}</select></label>
          <label className="field">Ngày<input type="date" value={dateFilter} onChange={(event) => setDateFilter(event.target.value)} /></label>
          <label className="field">Bảng<input value={groupFilter} onChange={(event) => setGroupFilter(event.target.value)} list={`${advancedFiltersId}-groups`} placeholder="Tất cả bảng" /><datalist id={`${advancedFiltersId}-groups`}>{[...new Set(matches.map((match) => publicGroupName(match)).filter((value) => value.startsWith("Bảng")))].map((value) => <option key={value} value={value} />)}</datalist></label>
          <label className="field">Vòng<input value={roundFilter} onChange={(event) => setRoundFilter(event.target.value)} list={`${advancedFiltersId}-rounds`} placeholder="Tất cả vòng" /><datalist id={`${advancedFiltersId}-rounds`}>{[...new Set(matches.map((match) => match.round ?? "").filter(Boolean))].map((value) => <option key={value} value={value} />)}</datalist></label>
          <button type="button" className="text-button" onClick={() => { setSearch(""); setTournamentFilter(""); setTeamFilter(""); setDateFilter(""); setGroupFilter(""); setRoundFilter(""); setStatusFilter("ALL"); setAllDays(false); }}>Xóa bộ lọc</button>
        </div>
      </div>
    </div>
    {error ? <div className="inline-error" role="alert">{error}</div> : null}
    {!loading && !hasFilters && !props.scopeTeamIds && (preferredDay || allDays) && <div className="public-schedule-day-control">
      <span>{preferredDay ? "Đang hiển thị ngày thi đấu gần nhất" : "Đang hiển thị tất cả ngày thi đấu"}</span>
      <button type="button" className="text-button" onClick={() => setAllDays(!allDays)}>{allDays ? "Ngày gần nhất" : "Xem tất cả ngày"}</button>
    </div>}
    {loading ? <div className="live-center-loading" role="status">Đang tải lịch thi đấu…</div> : shown.length ? <div className="shared-schedule-groups">
      {scheduleDays.map(([day, tournaments]) => <section className="shared-schedule-day public-schedule-day" key={day}>
        <h3>{day ? new Date(day + "T12:00:00+07:00").toLocaleDateString("vi-VN", { weekday: "long", day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Asia/Ho_Chi_Minh" }) : "Chưa xếp ngày"}</h3>
        {[...tournaments].map(([id, fixtures]) => <section className="shared-schedule-tournament" key={id}>
          <h4>{tournamentById.get(id)?.name ?? "Giải đấu"}</h4>
          <div className="live-fixture-list">{fixtures.map(match => {
            const currentLive = liveById.get(match.id);
            const result = approvedResults.get(match.id);
            const pitch = pitchScores.get(match.id);
            const score = result ? [result.homeScore + (result.homeExtraTimeScore ?? 0), result.awayScore + (result.awayExtraTimeScore ?? 0)]
              : currentLive ? [currentLive.homeScore, currentLive.awayScore] : pitch ? [pitch.home, pitch.away] : null;
            const label = result ? "Kết quả chính thức" : currentLive ? "Tỷ số trên sân · Đang thi đấu"
              : pitch ? "Tỷ số trên sân · Chờ công nhận" : statusText(match.status);
            return <ScheduleMatchRow key={match.id} match={match} variant="public"
              round={match.round || (match.stage === "KNOCKOUT" ? "Loại trực tiếp" : "Chưa công bố vòng")}
              teamNames={identityNames} teamLogos={identityLogos} score={score}
              penalties={result?.homePenaltyScore != null && result.awayPenaltyScore != null ? [result.homePenaltyScore, result.awayPenaltyScore] : null}
              isLive={Boolean(currentLive)} onOpenMatch={openMatch}
              state={<span className={"status-pill status-" + match.status.toLowerCase()}>{label}</span>}
              actions={<>
                <button type="button" className="button-secondary" onClick={() => openMatch(match.id)}>Xem trận</button>
                {["SCHEDULED", "LINEUP_CONFIRMED"].includes(match.status) && (props.captainTeamIds ?? []).some(id => id === match.homeTeamId || id === match.awayTeamId) &&
                <div className="squad-fixture-actions">{(props.captainTeamIds ?? []).filter(id => id === match.homeTeamId || id === match.awayTeamId).map(id =>
                  <button key={id} type="button" className="button-secondary" onClick={() => setSquadTarget({matchId:match.id,teamId:id})}>
                    Chuẩn bị đội hình{(props.captainTeamIds?.length ?? 0) > 1 ? " · " + teamName(id,identityNames) : ""}
                  </button>)}</div>}
              </>}
            />;
          })}</div>
        </section>)}
      </section>)}
    </div> : !error && <div className="live-empty-banner"><b>Không có trận phù hợp</b><span>Hãy đổi trạng thái, ngày hoặc bộ lọc tìm kiếm.</span></div>}
    </> : null}
    {selectedId ? (selectedMatch ? <PublicMatchDetailView key={selectedId} match={selectedMatch} tournament={tournamentById.get(selectedMatch.tournamentId)??null} state={currentDetail} teamNames={identityNames} teamLogos={identityLogos} players={publicPlayers} fixtures={detailFixtures} standings={detailStandings} connected={connected} loading={detailLoading || (!currentDetail && !detailError)} error={detailError} onBack={closeMatch} onRetry={()=>setDetailRetry(value=>value+1)} highlightEventId={highlightEventId}/>:<section className="live-match-detail-page"><button className="button button-secondary" type="button" onClick={closeMatch}>← Quay lại lịch</button><p role={detailError?'alert':'status'}>{detailError||'Đang tải thông tin trận đấu…'}</p>{detailError && <button className="button button-secondary" type="button" onClick={() => setDetailRetry(value => value + 1)}>Thử lại</button>}</section>) : null}
    <Modal open={squadTarget!==null} className="squad-modal protected-workspace" title="Chuẩn bị đội hình trận" onClose={()=>setSquadTarget(null)}>{squadTarget?<MatchSquadEditor key={squadTarget.matchId+squadTarget.teamId} {...squadTarget}/>:null}</Modal>
  </section>;
}
