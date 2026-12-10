import {ProfileLink} from "./ProfileLink";
import { useEffect, useMemo, useRef, useState } from "react";
import { getDrawManagement, type DrawCandidate, type FixtureStanding, type KnockoutBracketSlot } from "../api/competition";
import "./public-knockout-tree.css";
import { useDialog } from "./DialogProvider";
import { Modal } from "./Modal";
import { TournamentStandingsTable } from "./TournamentStandingsTable";
import { commitDrawTestState, emptyDrawTestState, readDrawTestState, resetDrawTestRun, subscribeDrawTestState, writeDrawTestState, type DemoFixture, type DemoScheduleEntry, type DrawTestState } from "../utils/drawTestStorage";
import { generateDemoFixtures } from "../utils/drawDemoFixtures";
import type { OfficialFixtureDetail } from "../utils/officialFixtureViewState";
import { useTournamentDemoCapability } from "../utils/useTournamentDemoCapability";

export type OfficialFixtureData = {
  busy?: boolean; error?: string | null; check?: { valid: boolean; messages: string[] } | null;
  legs: 1 | 2; matchCount: number; canGenerate?: boolean; canQualify?: boolean; championTeamId?: string;
  details: Record<string, OfficialFixtureDetail>;
  standings: Record<string, FixtureStanding[]>; qualifiers: Record<string, Record<number, string>>;
  onGenerate?: () => Promise<void>; onCheck?: () => Promise<boolean>; onPublish?: () => Promise<void>; onRefresh?: () => Promise<void>;
  onContinue?: () => void | Promise<void>; onQualify?: () => Promise<void>;
};
type DiagramTeam = Pick<DrawCandidate, "teamId" | "name" | "logoUrl" | "institutionName">;
type Props = { focusTeamId?: string; tournamentId: string; tournamentName: string; onReset?: () => void; onNotice?: (message: string) => void; onFixtureSelect?: (fixture: DemoFixture) => void; onOpenMatch?: (matchId: string) => void; closeGroupOnFixtureSelect?: boolean; selectedFixtureId?: string; editingFixtureId?: string; schedulePublished?: boolean; fixtureFilter?: (fixture: DemoFixture) => boolean; diagramOnly?: boolean; summaryMode?: boolean; showOfficialResults?: boolean; hideFilters?: boolean; scheduleByFixture?: Record<string, DemoScheduleEntry>; scheduleDisplayByFixture?: Record<string, { endLabel: string; venueName: string; status: "LOCKED" | "SCHEDULED" | "PROPOSED" | "UNSCHEDULED" }>; scheduleIssuesByFixture?: Record<string, string[]>; refereeDisplayByFixture?: Record<string, { status: string; assigned: number; required: number; published: boolean; tone?: "unassigned" | "partial" | "complete" | "conflict" | "published"; importance?: string }>; readOnly?: boolean; officialMode?: boolean; publishedState?: DrawTestState; teams?: DiagramTeam[]; officialData?: OfficialFixtureData };
type ViewProps = Props & { publicBracket?: KnockoutBracketSlot[]; publicBracketAction?: React.ReactNode };
type StageFilter = "ALL" | "GROUP" | "KNOCKOUT";
const roundNumber = (fixture: DemoFixture) => fixture.roundNumber ?? Number(fixture.id.match(/-R(\d+)-/)?.[1] ?? fixture.round.match(/Vòng (\d+)/)?.[1] ?? 1);
const groupLetter = (name?: string) => name?.replace("Bảng ", "") ?? "";

export function DrawDemoFixtureWorkspace(props: ViewProps) {
  const allowed = useTournamentDemoCapability(props.tournamentId, !props.officialMode && !props.readOnly);
  return allowed ? <DrawDemoFixtureContent {...props} /> : null;
}

function DrawDemoFixtureContent({ focusTeamId, tournamentId, tournamentName, onReset, onNotice, onFixtureSelect, onOpenMatch, closeGroupOnFixtureSelect = false, selectedFixtureId, editingFixtureId, schedulePublished = false, fixtureFilter, diagramOnly = false, summaryMode = false, showOfficialResults = false, hideFilters = false, scheduleByFixture, scheduleDisplayByFixture, scheduleIssuesByFixture, refereeDisplayByFixture, readOnly = false, officialMode = false, publishedState, teams: suppliedTeams, officialData, publicBracket, publicBracketAction }: ViewProps) {
  const { confirm } = useDialog();
  const [state, setState] = useState(() => readOnly ? publishedState ?? emptyDrawTestState(tournamentId) : readDrawTestState(tournamentId));
  const [teams, setTeams] = useState<DiagramTeam[]>(suppliedTeams ?? []);
  const [teamsError, setTeamsError] = useState("");
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState("");
  const [stageFilter, setStageFilter] = useState<StageFilter>(summaryMode ? "KNOCKOUT" : "ALL");
  const [groupFilter, setGroupFilter] = useState("ALL");
  const [roundFilter, setRoundFilter] = useState("ALL");
  const [legFilter, setLegFilter] = useState<"ALL" | "1" | "2">("ALL");
  const [scheduleDateFilter, setScheduleDateFilter] = useState("ALL");
  const [scheduleVenueFilter, setScheduleVenueFilter] = useState("ALL");
  const [scheduleStatusFilter, setScheduleStatusFilter] = useState("ALL");
  const [refereeStatusFilter, setRefereeStatusFilter] = useState("ALL");
  const [selectedGroup, setSelectedGroup] = useState("");
  const [selectedRound, setSelectedRound] = useState(1);
  const [viewMode, setViewMode] = useState<"PAIRINGS" | "ALL_ROUNDS">("PAIRINGS");
  const [selectedFixture, setSelectedFixture] = useState<DemoFixture | null>(null);
  const [groupTab, setGroupTab] = useState<"TEAMS" | "ROUNDS" | "STANDINGS" | "QUALIFIERS">("TEAMS");
  const [groupDetailOpen, setGroupDetailOpen] = useState(false);
  const [zoom, setZoom] = useState(100);
  const diagramRef = useRef<HTMLDivElement>(null);
  const publicScrollRef = useRef<HTMLDivElement>(null);
  const publicTreeRef = useRef<HTMLElement>(null);
  const thirdPlaceRef = useRef<HTMLElement>(null);
  const [fullScreen, setFullScreen] = useState(false);

  useEffect(() => {
    if (readOnly) {
      setState(publishedState ?? emptyDrawTestState(tournamentId));
      return;
    }
    return subscribeDrawTestState(tournamentId, () => setState(readDrawTestState(tournamentId)));
  }, [publishedState, readOnly, tournamentId]);
  useEffect(() => {
    if (suppliedTeams) { setTeams(suppliedTeams); setTeamsError(""); return; }
    let active = true;
    setTeamsError("");
    void getDrawManagement(tournamentId).then((result) => { if (active) setTeams(result.eligibleTeams); }).catch((error: unknown) => {
      if (!active) return;
      setTeams([]);
      setTeamsError(error instanceof Error ? error.message : "Không tải được danh sách đội từ Tournament Service.");
    });
    return () => { active = false; };
  }, [suppliedTeams, tournamentId]);
  useEffect(() => {
    if (readOnly || !state.publication) return;
    const fixtures = generateDemoFixtures(state);
    if (JSON.stringify(fixtures) !== JSON.stringify(state.fixtures)) writeDrawTestState(tournamentId, { fixtures });
  }, [readOnly, state.publication, state.configuration, state.fixtures, tournamentId]);
  useEffect(() => {
    const listener = () => setFullScreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", listener);
    return () => document.removeEventListener("fullscreenchange", listener);
  }, []);

  const teamById = useMemo(() => new Map(teams.map((team) => [team.teamId, team])), [teams]);
  if (!state.publication) return <section className="panel workflow-phase-panel"><h2>Bước 4 · Sơ đồ thi đấu</h2>{teamsError ? <p className="form-error" role="alert">Không tải được dữ liệu đội: {teamsError}</p> : <p>{officialMode ? "Chưa có sơ đồ trận đã công bố từ Bước 3." : "Chưa có kết quả Bước 3 được công bố trong kịch bản thử nghiệm này."}</p>}</section>;
  const allocation = state.publication;
  const groups = allocation.teamsPerGroup.map((capacity, groupIndex) => {
    const start = allocation.teamsPerGroup.slice(0, groupIndex).reduce((sum, value) => sum + value, 0);
    return { name: `Bảng ${String.fromCharCode(65 + groupIndex)}`, ids: allocation.slots.slice(start, start + capacity).filter((id): id is string => Boolean(id)) };
  });
  const groupFixtures = state.fixtures.filter((item) => item.stage === "GROUP");
  const groupRounds = (name: string) => [...new Set(groupFixtures.filter((item) => item.groupName === name).map((item) => roundNumber(item)))].sort((a, b) => a - b);
  const filteredFixtures = state.fixtures.filter((item) => {
    const names = [teamById.get(item.homeTeamId ?? "")?.name, teamById.get(item.awayTeamId ?? "")?.name, item.id, item.homeSource, item.awaySource].join(" ").toLocaleLowerCase("vi");
    const matchesGroup = groupFilter === "ALL" || item.stage === "KNOCKOUT" || item.groupName === groupFilter;
    const entry = scheduleByFixture?.[item.id];
    const display = scheduleDisplayByFixture?.[item.id];
    const matchesDate = scheduleDateFilter === "ALL" || entry?.scheduledAt.slice(0, 10) === scheduleDateFilter;
    const matchesVenue = scheduleVenueFilter === "ALL" || display?.venueName === scheduleVenueFilter;
    const status = display?.status ?? (entry?.scheduledAt && entry.venue ? "SCHEDULED" : "UNSCHEDULED");
    const matchesScheduleStatus = scheduleStatusFilter === "ALL" || scheduleStatusFilter.startsWith("REF_") || status === scheduleStatusFilter;
    const refereeStatus = refereeDisplayByFixture?.[item.id];
    const matchesRefereeStatus = !refereeDisplayByFixture || refereeStatusFilter === "ALL" || (refereeStatusFilter === "UNASSIGNED" ? refereeStatus?.status === "Chưa phân công" : refereeStatusFilter === "DRAFT_PARTIAL" ? refereeStatus?.status === "Phân công nháp chưa đầy đủ" : refereeStatusFilter === "DRAFT_COMPLETE" ? refereeStatus?.status === "Phân công nháp đầy đủ" : refereeStatusFilter === "PUBLISHED" ? Boolean(refereeStatus?.published) : refereeStatus?.status === "Cần xác minh lại");
    return (!fixtureFilter || fixtureFilter(item)) && (!query || names.includes(query.toLocaleLowerCase("vi"))) && (stageFilter === "ALL" || item.stage === stageFilter) && matchesGroup && (roundFilter === "ALL" || roundNumber(item) === Number(roundFilter)) && (legFilter === "ALL" || String(item.leg ?? 1) === legFilter) && matchesDate && matchesVenue && matchesScheduleStatus && matchesRefereeStatus;
  });
  const visibleGroupFixtures = filteredFixtures.filter((item) => item.stage === "GROUP");
  const knockoutFixtures = filteredFixtures.filter((item) => item.stage === "KNOCKOUT");
  const visibleGroups = groups.filter((group) => groupFilter === "ALL" || group.name === groupFilter)
    .filter((group) => !query || visibleGroupFixtures.some((fixture) => fixture.groupName === group.name));
    const selectedGroupName = groupFilter !== "ALL"
      ? groupFilter
      : query && !visibleGroupFixtures.some((fixture) => fixture.groupName === selectedGroup)
        ? visibleGroups[0]?.name ?? selectedGroup ?? groups[0]?.name ?? ""
        : selectedGroup || groups[0]?.name || "";
    const selectedGroupData = groups.find((group) => group.name === selectedGroupName);
    const selectedGroupRoundNumbers = groupRounds(selectedGroupName);
    const selectedGroupLegs = [...new Set(groupFixtures.filter((item) => item.groupName === selectedGroupName).map((item) => item.leg ?? 1))].sort();
  const roundOptions = [...new Set(state.fixtures.map(roundNumber))].sort((a, b) => a - b);
  const scheduleDates = [...new Set(Object.values(scheduleByFixture ?? {}).filter((entry) => entry.scheduledAt).map((entry) => entry.scheduledAt.slice(0, 10)))].sort();
  const scheduleVenues = [...new Set(Object.values(scheduleDisplayByFixture ?? {}).filter((item) => item.status !== "UNSCHEDULED").map((item) => item.venueName))].sort();
  const fixtureCountByGroup = (groupName: string) => groupFixtures.filter((item) => item.groupName === groupName).length;
  const activeRound = roundFilter === "ALL" ? selectedRound : Number(roundFilter);
  const roundFixtures = visibleGroupFixtures.filter((item) => item.groupName === selectedGroupName && roundNumber(item) === activeRound && (legFilter === "ALL" || String(item.leg ?? 1) === legFilter));
  const idleTeam = selectedGroupData?.ids.find((id) => !groupFixtures.some((item) => item.groupName === selectedGroupName && roundNumber(item) === activeRound && (legFilter === "ALL" || String(item.leg ?? 1) === legFilter) && (item.homeTeamId === id || item.awayTeamId === id)));
  const groupAllRoundColumns = [...new Set(visibleGroupFixtures.filter((item) => item.groupName === selectedGroupName).map(roundNumber))].sort((a, b) => a - b).map((round) => ({ round, fixtures: visibleGroupFixtures.filter((item) => item.groupName === selectedGroupName && roundNumber(item) === round && (legFilter === "ALL" || String(item.leg ?? 1) === legFilter)) }));
  const format = allocation.format === "ROUND_ROBIN" ? "Vòng tròn" : allocation.format === "KNOCKOUT" ? "Loại trực tiếp" : "Kết hợp · vòng bảng + loại trực tiếp";
  const maximumRounds = Math.max(0, ...state.fixtures.map(roundNumber));
  const byes = Math.max(0, (allocation.slots.length || allocation.teamIds.length) - allocation.teamIds.length);

  async function publishFixtures() {
    if (state.fixturesPublishedAt || !state.fixtures.length) return;
    if (!await confirm({ title: "Công bố sơ đồ thi đấu thử nghiệm?", description: "Sơ đồ thử nghiệm được lưu trong kho kiểm thử phía máy chủ, tách khỏi dữ liệu giải chính thức; người xem chỉ nhận phần đã công bố.", confirmLabel: "Công bố sơ đồ" })) return;
    setBusy(true);
    const latest = readDrawTestState(tournamentId);
    try {
      await commitDrawTestState(tournamentId, {
        fixtures: generateDemoFixtures(latest),
        fixturesPublishedAt: new Date().toISOString(),
        completedSteps: { ...latest.completedSteps, step3: true, step4: true },
        currentStep: 6,
      });
      onNotice?.("Đã lưu sơ đồ thử nghiệm trên máy chủ; giao diện xem giải sẽ tải đúng phần đã công bố.");
    } catch (error) {
      onNotice?.(error instanceof Error ? `Không thể công bố do chưa lưu được snapshot máy chủ: ${error.message}` : "Không thể công bố sơ đồ vì chưa đồng bộ được snapshot máy chủ.");
    } finally { setBusy(false); }
  }
  async function reset() {
    if (!await confirm({ title: "Reset dữ liệu kiểm thử?", description: "Xóa snapshot kiểm thử riêng từ Bước 3 trở đi trên máy chủ, giữ cấu hình giải và đội đã chốt; không thay đổi các bảng nghiệp vụ chính thức.", confirmLabel: "Reset dữ liệu kiểm thử", danger: true })) return;
    resetDrawTestRun(tournamentId); onNotice?.("Đã xóa dữ liệu thử nghiệm và quay lại Bước 3."); onReset?.();
  }
  const teamCard = (teamId: string | null, source?: string, compact = false, score?: number, isWinner = false) => {
    const found = teamId ? teamById.get(teamId) : undefined;
    if (!found) return <div className={`draw-viz-team draw-viz-source${compact ? " is-compact" : ""}`}><span className="draw-viz-team-mark">↗</span><span><strong>{source ?? "Chờ xác định"}</strong><small>Nguồn đội · chưa thi đấu</small></span></div>;
    const showResult = summaryMode || showOfficialResults;
    const isTeamOfViewer = teamId === focusTeamId;
    return <div className={`draw-viz-team${isTeamOfViewer ? " is-participating-team" : ""}${compact ? " is-compact" : ""}${showResult && isWinner ? " is-result-winner" : ""}${showResult && score !== undefined ? " has-result-score" : ""}`}><span className="draw-viz-logo">{found.logoUrl ? <img src={found.logoUrl} alt="" /> : found.name.slice(0, 1)}</span><span><strong title={found.name}>{readOnly?<ProfileLink kind="teams" id={teamId}>{found.name}</ProfileLink>:found.name}</strong><small title={found.institutionName ?? ""}>{isTeamOfViewer ? "Đội của bạn" : found.institutionName ?? ""}</small></span>{showResult && score !== undefined ? <b className="draw-viz-team-score">{score}</b> : null}</div>;
  };
  const matchCard = (fixture: DemoFixture, compact = false) => {
    const schedule = scheduleByFixture?.[fixture.id];
    const isScheduled = Boolean(schedule?.scheduledAt && schedule.venue.trim());
    const status = scheduleDisplayByFixture?.[fixture.id]?.status ?? (isScheduled ? "SCHEDULED" : "UNSCHEDULED");
    const scheduleIssues = scheduleIssuesByFixture?.[fixture.id] ?? [];
    const endLabel = scheduleDisplayByFixture?.[fixture.id]?.endLabel;
    const venueName = scheduleDisplayByFixture?.[fixture.id]?.venueName ?? schedule?.venue;
    const isEditing = editingFixtureId === fixture.id;
    const detail = officialData?.details[fixture.id];
    const result = detail?.result;
    const matchStatus = detail?.status;
    const winnerTeamId = detail?.winnerTeamId;
    const homeScore = result?.homeScore != null ? result.homeScore + (result.homeExtraTimeScore ?? 0) : undefined;
    const awayScore = result?.awayScore != null ? result.awayScore + (result.awayExtraTimeScore ?? 0) : undefined;
    const isBye = fixture.bye || matchStatus === "BYE";
    const showResult = summaryMode || showOfficialResults;
    const resultNote = result?.homePenaltyScore != null && result.awayPenaltyScore != null
      ? `Luân lưu ${result.homePenaltyScore} – ${result.awayPenaltyScore}`
      : result?.homeExtraTimeScore != null && result.awayExtraTimeScore != null
        ? "Tỷ số sau hiệp phụ"
        : null;
    const statusLabel = (() => {
      if (isBye) return "↗ BYE · miễn đấu";
      if ((summaryMode || showOfficialResults) && detail?.forfeit && result) return "Xử thua · kết quả chính thức";
      if (showOfficialResults) {
        const officialStatusLabels: Record<string, string> = {
          VERIFIED: "✓ Kết quả chính thức", LOCKED: "✓ Kết quả chính thức", IN_PROGRESS: "⚽ Đang thi đấu",
          FINISHED: "Chờ công nhận kết quả", POSTPONED: "Tạm hoãn", CANCELLED: "Đã hủy",
          LINEUP_CONFIRMED: "Đã xác nhận đội hình", SCHEDULED: "Chưa bắt đầu", UNSCHEDULED: "Chưa bắt đầu",
        };
        if (matchStatus && officialStatusLabels[matchStatus]) return officialStatusLabels[matchStatus];
      }
      if (!scheduleByFixture) return result ? "✓ Kết quả chính thức" : matchStatus === "IN_PROGRESS" ? "⚽ Đang thi đấu" : matchStatus === "FINISHED" || matchStatus === "COMPLETED" ? "Chờ công nhận kết quả" : matchStatus === "CANCELLED" ? "Đã hủy" : "◷ Chưa thi đấu";
      if (isEditing) return "🟠 Đang điều chỉnh · chưa lưu";
      if (status === "LOCKED") return schedulePublished ? "📣 Đã công bố · 🔒 Đã khóa" : "🔒 Đã khóa";
      if (isScheduled) return schedulePublished ? "📣 Đã công bố · chưa khóa" : "Đã xếp · chưa công bố";
      if (status === "PROPOSED") return "🟠 Phương án · chưa lưu";
      return "🔴 Chưa xếp lịch";
    })();
    const dateLabel = isScheduled ? ` · ${new Date(schedule!.scheduledAt).toLocaleDateString("vi-VN")} · ${new Date(schedule!.scheduledAt).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}${endLabel ? `–${endLabel}` : ""}` : "";
    return <div key={fixture.id} role="button" tabIndex={0} onKeyDown={event=>{if(event.target===event.currentTarget&&["Enter"," "].includes(event.key)){event.preventDefault();event.currentTarget.click()}}} style={officialMode ? { display: "block" } : undefined} className={`draw-viz-match${compact ? " is-compact" : ""}${isScheduled ? " is-scheduled" : ""}${status === "LOCKED" ? " is-schedule-locked" : ""}${status === "PROPOSED" ? " is-auto-proposed" : ""}${!isScheduled && scheduleByFixture ? " is-unscheduled" : ""}${isEditing ? " is-editing-fixture" : ""}${schedulePublished ? " is-published-fixture" : ""}${scheduleIssues.length ? " has-schedule-error" : ""}${selectedFixtureId === fixture.id ? " is-selected-fixture" : ""}`} onClick={() => { if (onFixtureSelect) { onFixtureSelect(fixture); if (closeGroupOnFixtureSelect) setGroupDetailOpen(false); } else setSelectedFixture(fixture); }} aria-label={`Chi tiết trận ${fixture.id}${statusLabel ? ` · ${statusLabel}` : ""}${scheduleIssues.length ? ` · ${scheduleIssues.length} vấn đề lịch` : ""}`}>
    <span className="draw-viz-match-meta"><b title={fixture.id}>{officialMode ? fixture.id.slice(0, 8).toUpperCase() : fixture.id}</b><small>{fixture.round}{fixture.leg ? ` · Lượt ${fixture.leg}` : ""}</small></span>
    {scheduleIssues.length ? <span className="draw-viz-schedule-error" title={scheduleIssues.join(" · ")}><b aria-hidden="true">!</b><span>{scheduleIssues.length} vấn đề lịch</span></span> : null}
    <span className="draw-viz-match-teams">{teamCard(fixture.homeTeamId, fixture.homeSource, true, homeScore, winnerTeamId === fixture.homeTeamId)}{!showResult || !result ? <em>VS</em> : null}{teamCard(fixture.awayTeamId, fixture.awaySource, true, awayScore, winnerTeamId === fixture.awayTeamId)}</span>
    <span className="draw-viz-match-status">
      <span>{statusLabel}{dateLabel}</span>
      {isBye ? <span>Miễn thi đấu · không có tỷ số</span> : <>
        {scheduleByFixture ? <span>{isScheduled ? venueName : "Chưa chọn sân"}</span> : null}
        {showResult ? resultNote ? <span>{resultNote}</span> : null : !scheduleByFixture ? <span>{result ? `${result.homeScore} : ${result.awayScore}` : "— : —"}</span> : null}
      </>}
      {refereeDisplayByFixture?.[fixture.id] ? <span className={`draw-viz-referee-status${refereeDisplayByFixture[fixture.id].tone ? ` is-${refereeDisplayByFixture[fixture.id].tone}` : ""}${refereeDisplayByFixture[fixture.id].published ? " is-published" : refereeDisplayByFixture[fixture.id].status === "Cần xác minh lại" ? " needs-check" : ""}`}>{refereeDisplayByFixture[fixture.id].assigned}/{refereeDisplayByFixture[fixture.id].required} vị trí · {refereeDisplayByFixture[fixture.id].status}{refereeDisplayByFixture[fixture.id].importance ? ` · ${refereeDisplayByFixture[fixture.id].importance}` : ""}</span> : null}
    </span>
  </div>;
  };
  const slots = new Map(publicBracket?.map(slot => [slot.matchId ?? slot.id, slot]));
  const slotsById = new Map(publicBracket?.map(slot => [slot.id, slot]));
  const isThirdPlace = (fixture: DemoFixture) => slots.get(fixture.id)?.slotType === "THIRD_PLACE";
  const treeFixtures = publicBracket ? knockoutFixtures.filter(fixture => !isThirdPlace(fixture)) : knockoutFixtures;
  const thirdPlaceFixtures = publicBracket ? knockoutFixtures.filter(isThirdPlace) : [];
  const knockoutRounds = [...new Set(treeFixtures.map(roundNumber))].sort((a, b) => a - b);
  const knockoutRoundLabel = (round: number) => {
    const games = (officialData ? state.fixtures.filter((item) => item.stage === "KNOCKOUT" && !isThirdPlace(item)) : treeFixtures).filter((item) => roundNumber(item) === round);
    if (games.some((game) => game.round.includes("Chung kết"))) return "Chung kết";
    if (games.some((game) => game.round.includes("Bán kết"))) return "Bán kết";
    if (games.some((game) => game.round.includes("Tứ kết"))) return "Tứ kết";
    const teamCount = Math.max(2, games.length * 2);
    return publicBracket ? games[0]?.round.replace(/^Vòng (\d+)$/, "Vòng $1 đội") ?? `Vòng ${teamCount} đội` : `Vòng ${teamCount}`;
  };
  const winnerSources = (fixture: DemoFixture) => officialData ? [officialData.details[fixture.id]?.homeSourceId, officialData.details[fixture.id]?.awaySourceId].filter(Boolean) as string[] : [fixture.homeSource, fixture.awaySource].filter(Boolean) as string[];
  // Result cards also contain the school, date, venue and penalty notes.
  // Reserve their full height so adjacent fixtures do not overlap.
  const treeCardHeight = publicBracket ? 200 : showOfficialResults ? 220 : summaryMode ? 180 : 146;
  const treeStep = summaryMode || showOfficialResults ? treeCardHeight + 24 : 180;
  const treeColumnWidth = publicBracket ? 254 : 322;
  const treeColumnGap = publicBracket ? 36 : 42;
  const treeHeight = Math.max(treeCardHeight, ((officialData ? state.fixtures.filter((item) => item.stage === "KNOCKOUT") : knockoutFixtures).filter((item) => roundNumber(item) === 1).length - 1) * treeStep + treeCardHeight);
  const sourceFixtureId = (source?: string) => source?.match(/(TEST-(?:KO|PO)-R\d+-M\d+|[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12})/i)?.[1];
  const fixtureCenter = (fixture: DemoFixture) => {
    const roundIndex = Math.max(0, roundNumber(fixture) - 1);
    const index = (officialData?.details[fixture.id]?.position ?? 0) > 0 ? officialData!.details[fixture.id].position! - 1 : knockoutFixtures.filter((item) => roundNumber(item) === roundNumber(fixture)).findIndex((item) => item.id === fixture.id);
    return ((2 ** roundIndex) * index + ((2 ** roundIndex) - 1) / 2) * treeStep + treeCardHeight / 2;
  };
  const columnIndex = (fixture: DemoFixture) => publicBracket ? knockoutRounds.indexOf(roundNumber(fixture)) : roundNumber(fixture) - 1;
  const treeEdges = treeFixtures.flatMap((target) => [target.homeSource, target.awaySource].flatMap((source, side) => {
    const explicitId = side === 0 ? officialData?.details[target.id]?.homeSourceId : officialData?.details[target.id]?.awaySourceId;
    const parent = treeFixtures.find((fixture) => fixture.id === (explicitId ?? sourceFixtureId(source)));
    if (!parent) return [];
    const startX = columnIndex(parent) * (treeColumnWidth + treeColumnGap) + treeColumnWidth - (publicBracket ? 0 : 16);
    const endX = columnIndex(target) * (treeColumnWidth + treeColumnGap) + (publicBracket ? 0 : 2);
    const middleX = (startX + endX) / 2;
    return [{ key: `${parent.id}-${target.id}`, d: `M ${startX} ${fixtureCenter(parent)} H ${middleX} V ${fixtureCenter(target)} H ${endX}` }];
  }));
  const treeWidth = Math.max(treeColumnWidth, knockoutRounds.length * (treeColumnWidth + treeColumnGap) + (publicBracket ? -treeColumnGap : 230));

  const publicMatchCard = (fixture: DemoFixture) => {
    const slot = slots.get(fixture.id);
    const result = officialData?.details[fixture.id]?.result;
    const schedule = scheduleByFixture?.[fixture.id];
    const bye = slot?.status === "BYE";
    const status = slot?.matchStatus ?? (slot?.matchId ? officialData?.details[fixture.id]?.status : null);
    const winner = result || bye || slot?.status === "COMPLETED" ? slot?.winnerTeamId : null;
    const statusLabel = bye ? "BYE · Miễn đấu" : result ? "Kết quả chính thức"
      : status === "IN_PROGRESS" ? "Đang thi đấu" : status === "FINISHED" ? "Chờ công nhận kết quả"
      : status === "POSTPONED" ? "Tạm hoãn" : status === "CANCELLED" ? "Đã hủy"
      : status === "VERIFIED" || status === "LOCKED" ? "Đã công nhận kết quả"
      : !schedule ? "Chưa lập lịch" : "Chưa bắt đầu";
    return <article className="public-ko-match" key={fixture.id}>
      <div className="public-ko-match-teams">
        {(["home", "away"] as const).map(side => {
          const teamId = side === "home" ? fixture.homeTeamId : fixture.awayTeamId;
          const team = teamId ? teamById.get(teamId) : undefined;
          const parentId = side === "home" ? slot?.homeSourceSlotId : slot?.awaySourceSlotId;
          const parent = parentId ? slotsById.get(parentId) : undefined;
          const outcome = side === "home" ? slot?.homeSourceOutcome : slot?.awaySourceOutcome;
          const qualification = side === "home" ? slot?.homeQualification : slot?.awayQualification;
          const source = parent ? `${outcome === "LOSER" ? "Thua" : "Thắng"} trận ${parent.position} · ${knockoutRoundLabel(parent.roundNumber)}`
            : qualification ? side === "home" ? fixture.homeSource : fixture.awaySource : null;
          const score = side === "home" ? result?.homeScore : result?.awayScore;
          const extra = side === "home" ? result?.homeExtraTimeScore : result?.awayExtraTimeScore;
          const wins = teamId != null && teamId === winner;
          const name = team?.name ?? (teamId ? "Đang cập nhật tên đội" : bye ? "BYE" : "Đội chờ xác định");
          return <div className={`public-ko-team${wins ? " is-winner" : ""}`} key={side}>
            <span className="public-ko-mark" aria-hidden="true">{team?.logoUrl ? <img src={team.logoUrl} alt="" /> : team?.name.trim().split(/\s+/).slice(-2).map(word => word[0]).join("") ?? "–"}</span>
            <div className="public-ko-name"><strong><ProfileLink kind="teams" id={teamId}>{name}</ProfileLink></strong>
              {wins ? <small>{bye ? "Đi tiếp" : "Thắng"}</small> : !teamId && source ? <small>{source}</small> : null}</div>
            <b className="public-ko-score">{score == null ? "–" : score + (extra ?? 0)}</b>
          </div>;
        })}
      </div>
      <div className="public-ko-meta">
        <span className={result ? "is-official" : undefined}>{statusLabel}</span>
        {result?.homePenaltyScore != null && result.awayPenaltyScore != null ? <span>Luân lưu <b>{result.homePenaltyScore}–{result.awayPenaltyScore}</b></span>
          : result?.homeExtraTimeScore != null && result.awayExtraTimeScore != null ? <span>Sau hiệp phụ</span> : null}
        {!result && !bye && schedule ? <time dateTime={schedule.scheduledAt}>{new Date(schedule.scheduledAt).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", dateStyle: "short", timeStyle: "short" })}</time> : null}
      </div>
      {slot?.matchId && onOpenMatch ? <button className="text-button public-ko-details" type="button" onClick={() => onOpenMatch(slot.matchId!)}>Chi tiết trận <span aria-hidden="true">↗</span></button> : null}
    </article>;
  };

  const knockoutTreeContent = <div className="draw-viz-knockout" style={{ "--round-count": Math.max(1, knockoutRounds.length), "--tree-width": `${treeWidth}px`, "--tree-height": `${treeHeight}px` } as React.CSSProperties}>
    {knockoutRounds.map((round) => {
      const roundGames = treeFixtures.filter((item) => roundNumber(item) === round);
      return <section className="draw-viz-ko-column" key={round} data-public-round={publicBracket ? round : undefined}><h4>{knockoutRoundLabel(round)}<small>{roundGames.length} {publicBracket ? "cặp" : "trận"}</small></h4><div className="draw-viz-ko-games">{roundGames.map(fixture => { const top = fixtureCenter(fixture) - treeCardHeight / 2; return <div className="draw-viz-ko-game" key={fixture.id} style={{ top: `${top}px` }}>{publicBracket ? publicMatchCard(fixture) : matchCard(fixture, true)}</div>; })}</div></section>;
    })}
    {!publicBracket && knockoutRounds.length > 0 ? <section className="draw-viz-champion"><div className="draw-viz-trophy">🏆</div><strong>Nhà vô địch</strong>{summaryMode && officialData?.championTeamId ? teamCard(officialData.championTeamId) : <span>{officialData?.championTeamId ? teamById.get(officialData.championTeamId)?.name : "Chờ kết quả chính thức"}</span>}</section> : null}
    <svg className="draw-viz-connectors" aria-hidden="true" width={treeWidth} height={treeHeight} viewBox={`0 0 ${treeWidth} ${treeHeight}`}>{treeEdges.map((edge) => <path key={edge.key} d={edge.d} />)}</svg>
  </div>;
  const knockoutTree = <div className="draw-viz-scroll">{knockoutTreeContent}</div>;
  const publicKnockoutTree = <section className="public-knockout-tree" ref={publicTreeRef}>
    <div className="public-ko-header">
      <div><h3>Cây thi đấu loại trực tiếp</h3>{knockoutRounds.length > 1 && <p>Cuộn ngang hoặc chọn vòng để xem nhánh tiếp theo.</p>}</div>
      {knockoutRounds.length > 0 && <div className="public-ko-controls">
        <select aria-label="Đến vòng đấu" value="" onChange={event => {
          if (event.target.value === "third") {
            thirdPlaceRef.current?.scrollIntoView({ block: "nearest" });
            return;
          }
          const viewport = publicScrollRef.current;
          const round = viewport?.querySelector<HTMLElement>(`[data-public-round="${event.target.value}"]`);
          if (!viewport || !round) return;
          const bounds = viewport.getBoundingClientRect();
          const firstMatch = round.querySelector(".draw-viz-ko-game");
          viewport.scrollTo({
            left: viewport.scrollLeft + round.getBoundingClientRect().left - bounds.left - 9,
            top: firstMatch ? viewport.scrollTop + firstMatch.getBoundingClientRect().top - bounds.top - 42 : 0,
          });
        }}><option value="" disabled>Đến vòng đấu</option>{knockoutRounds.map(round => <option key={round} value={round}>{knockoutRoundLabel(round)}</option>)}{thirdPlaceFixtures.length > 0 && <option value="third">Tranh hạng ba</option>}</select>
        <div className="public-ko-zoom" aria-label="Thu phóng sơ đồ">
          <button type="button" aria-label="Thu nhỏ sơ đồ" disabled={zoom <= 80} onClick={() => setZoom(value => Math.max(80, value - 10))}>−</button>
          <button type="button" aria-label="Đặt lại mức thu phóng" onClick={() => setZoom(100)}>{zoom}%</button>
          <button type="button" aria-label="Phóng to sơ đồ" disabled={zoom >= 130} onClick={() => setZoom(value => Math.min(130, value + 10))}>+</button>
        </div>
        {document.fullscreenEnabled && <button type="button" className="public-ko-fullscreen" onClick={() => {
          const tree = publicTreeRef.current;
          if (!tree) return;
          const toggle = document.fullscreenElement === tree ? document.exitFullscreen() : tree.requestFullscreen();
          void toggle.catch(() => {});
        }}>{fullScreen ? "Thoát toàn màn hình" : "Toàn màn hình"}</button>}
        {publicBracketAction}
      </div>}
    </div>
    {treeFixtures.length ? <div className="public-ko-viewport" ref={publicScrollRef} tabIndex={0} role="region" aria-label="Sơ đồ các vòng đấu có thể cuộn" style={{ "--diagram-zoom": zoom / 100 } as React.CSSProperties}>{knockoutTreeContent}</div> : <p className="draw-viz-empty">Không có trận khớp bộ lọc.</p>}
    {thirdPlaceFixtures.length > 0 && <section className="public-ko-third" ref={thirdPlaceRef}><h4>Tranh hạng ba</h4>{thirdPlaceFixtures.map(publicMatchCard)}</section>}
  </section>;

  const tools = <div className="draw-viz-toolbar">
    <label className="draw-viz-search"><span>⌕</span><input value={query} onChange={(event) => { const value = event.target.value; setQuery(value); if (value.trim() && allocation.format !== "KNOCKOUT") setGroupTab("ROUNDS"); }} placeholder="Tìm tên đội hoặc mã trận" aria-label="Tìm tên đội hoặc mã trận" /></label>
    <select value={stageFilter} onChange={(event) => setStageFilter(event.target.value as StageFilter)} aria-label="Lọc giai đoạn"><option value="ALL">Tất cả giai đoạn</option><option value="GROUP">Vòng bảng</option><option value="KNOCKOUT">Loại trực tiếp</option></select>
    <select value={groupFilter} onChange={(event) => { setGroupFilter(event.target.value); if (event.target.value !== "ALL") setGroupTab("ROUNDS"); }} aria-label="Lọc bảng"><option value="ALL">Tất cả bảng</option>{groups.map((group) => <option key={group.name}>{group.name}</option>)}</select>
    <select value={roundFilter} onChange={(event) => { setRoundFilter(event.target.value); if (event.target.value !== "ALL" && allocation.format !== "KNOCKOUT") setGroupTab("ROUNDS"); }} aria-label="Lọc vòng"><option value="ALL">Tất cả vòng</option>{roundOptions.map((round) => <option key={round} value={round}>Vòng {round}</option>)}</select>
    {scheduleByFixture !== undefined ? <>
      <select value={scheduleDateFilter} onChange={(event) => setScheduleDateFilter(event.target.value)} aria-label="Lọc ngày thi đấu"><option value="ALL">Mọi ngày</option>{scheduleDates.map((date) => <option key={date} value={date}>{new Date(`${date}T12:00:00`).toLocaleDateString("vi-VN")}</option>)}</select>
      <select value={scheduleVenueFilter} onChange={(event) => setScheduleVenueFilter(event.target.value)} aria-label="Lọc sân"><option value="ALL">Mọi sân</option>{scheduleVenues.map((venue) => <option key={venue} value={venue}>{venue}</option>)}</select>
      <select value={scheduleStatusFilter.startsWith("REF_") ? "ALL" : scheduleStatusFilter} onChange={(event) => setScheduleStatusFilter(event.target.value)} aria-label="Lọc trạng thái lịch"><option value="ALL">Mọi trạng thái lịch</option><option value="UNSCHEDULED">Chưa lập lịch</option><option value="PROPOSED">Đề xuất chưa áp dụng</option><option value="SCHEDULED">Đã lập lịch</option><option value="LOCKED">Đã khóa lịch</option></select>
      {refereeDisplayByFixture ? <select value={refereeStatusFilter} onChange={(event) => setRefereeStatusFilter(event.target.value)} aria-label="Lọc trạng thái phân công"><option value="ALL">Mọi trạng thái trọng tài</option><option value="UNASSIGNED">Chưa phân công</option><option value="DRAFT_PARTIAL">Nháp chưa đầy đủ</option><option value="DRAFT_COMPLETE">Nháp đầy đủ</option><option value="RECHECK">Cần xác minh lại</option><option value="PUBLISHED">Đã công bố</option></select> : null}
    </> : null}
    {!(publicBracket && allocation.format === "KNOCKOUT") && <div className="draw-viz-zoom"><button type="button" aria-label="Thu nhỏ sơ đồ" onClick={() => setZoom((value) => Math.max(65, value - 10))}>−</button><span>{zoom}%</span><button type="button" aria-label="Phóng to sơ đồ" onClick={() => setZoom((value) => Math.min(140, value + 10))}>＋</button><button type="button" onClick={() => setZoom(100)}>Mặc định</button><button type="button" onClick={() => void (fullScreen ? document.exitFullscreen?.() : diagramRef.current?.requestFullscreen?.())}>{fullScreen ? "Thoát toàn màn hình" : "Toàn màn hình"}</button></div>}
  </div>;

  return <section className={`draw-demo-fixture-workspace draw-fixture-visual-workspace${diagramOnly ? " step5-diagram-only" : ""}${summaryMode ? " is-results-summary" : ""}${showOfficialResults ? " is-official-results" : ""}`} ref={allocation.format === "ROUND_ROBIN" ? diagramRef : undefined} aria-label={officialMode ? "Sơ đồ thi đấu chính thức" : "Sơ đồ thi đấu thử nghiệm"}>
    {!diagramOnly && !summaryMode ? <header className="draw-demo-fixture-head"><div><span className="draw-dev-badge">{officialMode ? state.fixturesPublishedAt ? "SƠ ĐỒ ĐÃ CÔNG BỐ · CHỈ ĐỌC" : "BƯỚC 4 · BẢN NHÁP CHÍNH THỨC" : readOnly ? "SƠ ĐỒ ĐÃ CÔNG BỐ · CHỈ ĐỌC" : "BƯỚC 4 · TEST RIÊNG · LƯU SNAPSHOT MÁY CHỦ"}</span><h2>Sơ đồ thi đấu</h2><p>{tournamentName} · {format} · {allocation.teamIds.length} đội · Bước 3 đã công bố {new Date(allocation.publishedAt).toLocaleString("vi-VN")}</p></div>{officialData?.onRefresh ? <button className="button button-secondary" type="button" disabled={Boolean(officialData.busy)} onClick={() => void officialData.onRefresh?.()}>Tải lại dữ liệu</button> : !readOnly ? <button className="button button-secondary" type="button" onClick={() => void reset()}>Reset dữ liệu kiểm thử</button> : null}</header> : null}
    {teamsError ? <p className="form-error" role="alert">Không tải được dữ liệu đội: {teamsError}</p> : null}
    {!diagramOnly && !summaryMode ? <div className="draw-demo-fixture-summary"><article><strong>{allocation.teamIds.length}</strong><span>Tổng số đội</span></article>{groups.length ? <article><strong>{groups.length}</strong><span>Bảng đấu</span></article> : null}<article><strong>{maximumRounds}</strong><span>Vòng đấu tối đa</span></article><article><strong>{officialData?.matchCount ?? state.fixtures.length}</strong><span>Tổng số trận / nguồn trận</span></article>{allocation.format !== "KNOCKOUT" ? <article><strong>{allocation.format === "ROUND_ROBIN" ? allocation.teamsPerGroup.some((count) => count % 2) ? "1 / bảng" : "0" : allocation.qualifiersPerGroup * groups.length + allocation.extraQualificationSlots}</strong><span>{allocation.format === "ROUND_ROBIN" ? "BYE mỗi vòng" : "Suất đi tiếp"}</span></article> : <article><strong>{byes}</strong><span>Suất BYE</span></article>}<article><strong>{allocation.format === "KNOCKOUT" ? "1" : allocation.format === "ROUND_ROBIN" ? (officialData?.legs ?? state.configuration?.roundRobinLegs ?? 1) : (officialData?.legs ?? state.configuration?.roundRobinLegs ?? 1)}</strong><span>Lượt đấu</span></article></div> : null}
    {officialData?.error ? <p className="form-error" role="alert">{officialData.error}</p> : null}
    {officialData?.check ? <div className={`fixture-check-result ${officialData.check.valid ? "is-valid" : "is-invalid"}`} role="status"><strong>{officialData.check.valid ? "Cấu trúc hợp lệ" : "Cần kiểm tra cấu trúc"}</strong>{officialData.check.messages.map((message) => <span key={message}>{message}</span>)}</div> : null}
    {!summaryMode && !hideFilters ? tools : null}
    {!summaryMode && !(publicBracket && allocation.format === "KNOCKOUT") ? <div className="draw-viz-legend"><span><i className="draw-viz-legend-team" />Đội đã phân bổ</span><span><i className="draw-viz-legend-source" />Nguồn đội chưa xác định</span><span><i className="draw-viz-legend-line" />Quan hệ trận đấu</span><span><i className="draw-viz-legend-wait" />Chưa thi đấu</span></div> : null}

    {publicBracket && allocation.format === "KNOCKOUT" && stageFilter !== "GROUP" ? publicKnockoutTree : allocation.format === "KNOCKOUT" && stageFilter !== "GROUP" ? <section className="draw-viz-section"><div className="draw-viz-section-title"><div><h3>Cây thi đấu loại trực tiếp</h3><p>Nhánh được sắp từ vòng đầu đến chung kết; nguồn thắng nối theo mã trận.</p></div></div><div className="draw-viz-canvas" ref={diagramRef} style={{ "--diagram-zoom": zoom / 100 } as React.CSSProperties}>{knockoutTree}</div>{!knockoutFixtures.length ? <p className="draw-viz-empty">Không có trận khớp bộ lọc.</p> : null}</section> : null}

    {allocation.format !== "KNOCKOUT" && stageFilter !== "KNOCKOUT" ? <section className="draw-viz-section"><div className="draw-viz-section-title"><div><h3>{allocation.format === "ROUND_ROBIN" ? "Sơ đồ bảng đấu" : "Sơ đồ vòng bảng & suất đi tiếp"}</h3><p>Từ {allocation.teamIds.length} đội chính thức đến các bảng; vị trí không đại diện cho thứ hạng.</p></div></div>
      <div className="draw-viz-scroll"><div className="draw-viz-group-flow">
        <div className="draw-viz-team-origin"><strong>{allocation.teamIds.length}</strong><span>Đội chính thức</span></div>
        <div className="draw-viz-groups-grid">
          {visibleGroups.map((group) => {
            const card = <div role="button" tabIndex={0} onKeyDown={event=>{if(event.target===event.currentTarget&&["Enter"," "].includes(event.key)){event.preventDefault();event.currentTarget.click()}}} className={`draw-viz-group-card${selectedGroupName === group.name ? " is-selected" : ""}`} key={group.name} onClick={() => { setSelectedGroup(group.name); setSelectedRound(1); setGroupTab("TEAMS"); }}><header><strong>{group.name}</strong><span>{group.ids.length} đội</span></header><div className="draw-viz-group-team-list">{group.ids.map((id, index) => <div key={id}><b>{groupLetter(group.name)}{index + 1}</b>{teamCard(id, undefined, true)}</div>)}</div><footer>{groupRounds(group.name).length} vòng · {fixtureCountByGroup(group.name)} trận{allocation.format === "GROUP_AND_KNOCKOUT" ? ` · ${allocation.qualifiersPerGroup} suất đi tiếp` : ""}</footer></div>;
            const detailsButton = <button type="button" className="button button-secondary draw-viz-group-details-button" onClick={() => { setSelectedGroup(group.name); setSelectedRound(1); setGroupTab("TEAMS"); setGroupDetailOpen(true); }}>Xem chi tiết</button>;
            if (allocation.format !== "GROUP_AND_KNOCKOUT") return <div className="draw-viz-group-card-wrap" key={group.name}>{card}{detailsButton}</div>;

            const sourceGroupName = group.name.replace(/^Bảng\s*/, "bảng ");
            return <div className="draw-viz-group-pathway" key={group.name}>
              <div className="draw-viz-group-card-wrap">{card}{detailsButton}</div>
              <div className="draw-viz-group-qualifiers" aria-label={`Suất đi tiếp ${group.name}`} style={{ "--qualifier-count": Math.max(1, allocation.qualifiersPerGroup) } as React.CSSProperties}>
                {Array.from({ length: allocation.qualifiersPerGroup }, (_, rankIndex) => {
                  const rank = rankIndex + 1;
                  const label = `${rank === 1 ? "Nhất" : rank === 2 ? "Nhì" : `Hạng ${rank}`} ${sourceGroupName}`;
                  return <article className="draw-viz-group-qualifier" key={label}><span>{rank}</span><strong>{label}</strong><small>{officialData?.qualifiers[group.name]?.[rank] ? teamById.get(officialData.qualifiers[group.name][rank])?.name : "Chờ kết quả vòng bảng"}</small></article>;
                })}
              </div>
            </div>;
          })}
          {!visibleGroups.length ? <p className="draw-viz-empty">Không có bảng phù hợp bộ lọc hiện tại.</p> : null}
        </div>
        {allocation.format === "GROUP_AND_KNOCKOUT" && allocation.extraQualificationSlots > 0 ? <section className="draw-viz-extra-qualifiers"><h4>Suất đi tiếp bổ sung theo điều lệ</h4><div>{Array.from({ length: allocation.extraQualificationSlots }, (_, index) => <article key={index}><strong>Suất bổ sung {index + 1}</strong><small>Chờ điều lệ xác định</small></article>)}</div></section> : null}
      </div></div>
    </section> : null}

    {allocation.format !== "KNOCKOUT" && selectedGroupData && stageFilter !== "KNOCKOUT" ? <Modal open={groupDetailOpen} title={`${selectedGroupName} · Chi tiết`} description={`${selectedGroupData.ids.length} đội · ${fixtureCountByGroup(selectedGroupName)} trận`} eyebrow="CHI TIẾT BẢNG ĐẤU" className="draw-viz-group-detail-modal" onClose={() => setGroupDetailOpen(false)}><section className="draw-viz-section draw-viz-group-detail"><div className="draw-viz-section-title"><div><h3>{selectedGroupName} · Chi tiết</h3><p>{selectedGroupData.ids.length} đội · {fixtureCountByGroup(selectedGroupName)} trận được sinh từ vị trí phân bổ</p></div><div className="draw-viz-detail-tabs" role="tablist" aria-label="Chi tiết bảng">{([["TEAMS", "Đội bóng"], ["ROUNDS", "Vòng đấu"], ["STANDINGS", "BXH"], ["QUALIFIERS", "Đi tiếp"]] as const).map(([key, label]) => <button type="button" role="tab" aria-selected={groupTab === key} className={groupTab === key ? "is-active" : ""} key={key} onClick={() => setGroupTab(key)}>{label}</button>)}</div></div>
    {groupTab === "TEAMS" ? <div className="draw-viz-roster-grid">{selectedGroupData.ids.map((id, index) => <article key={id}><b>{groupLetter(selectedGroupName)}{index + 1}</b>{teamCard(id)}</article>)}</div> : null}
    {groupTab === "ROUNDS" ? <>
      <div className="draw-viz-round-controls"><button type="button" disabled={selectedGroupRoundNumbers.indexOf(selectedRound) <= 0} onClick={() => setSelectedRound((round) => selectedGroupRoundNumbers[Math.max(0, selectedGroupRoundNumbers.indexOf(round) - 1)] ?? 1)}>← Vòng trước</button><div className="draw-viz-round-track" aria-label="Hành trình vòng đấu">{selectedGroupRoundNumbers.map((round, index) => <span key={round}><button type="button" className={selectedRound === round ? "is-active" : ""} onClick={() => setSelectedRound(round)}>Vòng {round}<small>{groupFixtures.filter((item) => item.groupName === selectedGroupName && roundNumber(item) === round).length} trận</small></button>{index < selectedGroupRoundNumbers.length - 1 ? <i>→</i> : null}</span>)}</div><button type="button" disabled={selectedGroupRoundNumbers.indexOf(selectedRound) >= selectedGroupRoundNumbers.length - 1} onClick={() => setSelectedRound((round) => selectedGroupRoundNumbers[Math.min(selectedGroupRoundNumbers.length - 1, selectedGroupRoundNumbers.indexOf(round) + 1)] ?? round)}>Vòng tiếp →</button></div>
      {selectedGroupLegs.length > 1 ? <div className="draw-viz-leg-toggle"><span>Lượt đấu</span>{selectedGroupLegs.map((leg) => <button type="button" className={legFilter === String(leg) ? "is-active" : ""} key={leg} onClick={() => setLegFilter(String(leg) as "1" | "2")}>Lượt {leg}</button>)}<button type="button" className={legFilter === "ALL" ? "is-active" : ""} onClick={() => setLegFilter("ALL")}>Cả hai lượt</button></div> : null}
      <div className="draw-viz-mode-toggle"><button type="button" className={viewMode === "PAIRINGS" ? "is-active" : ""} onClick={() => setViewMode("PAIRINGS")}>Sơ đồ ghép cặp</button><button type="button" className={viewMode === "ALL_ROUNDS" ? "is-active" : ""} onClick={() => setViewMode("ALL_ROUNDS")}>Toàn bộ vòng đấu</button></div>
      {viewMode === "PAIRINGS" ? <div className="draw-viz-pairing-list">{roundFixtures.map((fixture) => <div className="draw-viz-pairing-row" key={fixture.id}>{teamCard(fixture.homeTeamId, fixture.homeSource)}<span className="draw-viz-match-connector" aria-hidden="true" /><div className="draw-viz-pairing-match">{matchCard(fixture)}</div><span className="draw-viz-match-connector" aria-hidden="true" />{teamCard(fixture.awayTeamId, fixture.awaySource)}</div>)}{idleTeam ? <div className="draw-viz-idle">⏸ Nghỉ vòng này: {teamCard(idleTeam)}</div> : null}{!roundFixtures.length ? <p className="draw-viz-empty">Không có cặp đấu khớp bộ lọc.</p> : null}</div> : <div className="draw-viz-scroll"><div className="draw-viz-round-columns">{groupAllRoundColumns.map(({ round, fixtures }) => <section className={activeRound === round ? "is-selected" : ""} key={round}><button type="button" onClick={() => { setSelectedRound(round); setViewMode("PAIRINGS"); }}>Vòng {round}<small>{fixtures.length} trận</small></button>{fixtures.map((fixture) => matchCard(fixture, true))}</section>)}</div></div>}
    </> : null}
    {groupTab === "STANDINGS" ? <div className="draw-viz-standings"><p>BXH sẽ được cập nhật khi có kết quả chính thức ở bước điều hành.</p><TournamentStandingsTable rows={officialData?.standings[selectedGroupName] ?? []} teamById={teamById} /></div> : null}
    {groupTab === "QUALIFIERS" ? <div className="draw-viz-qualifier-detail">{allocation.format === "GROUP_AND_KNOCKOUT" ? Array.from({ length: allocation.qualifiersPerGroup }, (_, index) => <article key={index}><strong>{index + 1 === 1 ? "Nhất" : index + 1 === 2 ? "Nhì" : `Hạng ${index + 1}`} {selectedGroupName}</strong><span>{officialData?.qualifiers[selectedGroupName]?.[index + 1] ? teamById.get(officialData.qualifiers[selectedGroupName][index + 1])?.name : "Chờ kết quả chính thức · chưa xác định đội"}</span></article>) : <p>Thể thức vòng tròn không có suất loại trực tiếp.</p>}</div> : null}
    </section></Modal> : null}

    {allocation.format === "GROUP_AND_KNOCKOUT" && stageFilter !== "GROUP" && knockoutFixtures.length ? publicBracket ? publicKnockoutTree : <section className="draw-viz-section"><div className="draw-viz-section-title"><div><h3>Nhánh loại trực tiếp</h3><p>Nguồn lấy theo thứ hạng vòng bảng, không theo mã vị trí A1/A2.</p></div></div><div className="draw-viz-canvas" ref={diagramRef} style={{ "--diagram-zoom": zoom / 100 } as React.CSSProperties}>{knockoutTree}</div></section> : null}
    {allocation.format === "GROUP_AND_KNOCKOUT" && stageFilter !== "GROUP" && !knockoutFixtures.length ? <p className="draw-viz-empty">Không có trận loại trực tiếp khớp bộ lọc.</p> : null}

    {selectedFixture && !onFixtureSelect ? (() => {
      const detail = officialData?.details[selectedFixture.id];
      const result = detail?.result;
      const totalHome = result && result.homeScore != null ? result.homeScore + (result.homeExtraTimeScore ?? 0) : null;
      const totalAway = result && result.awayScore != null ? result.awayScore + (result.awayExtraTimeScore ?? 0) : null;
      return <div className="draw-viz-modal-backdrop" style={officialMode ? { zIndex: 1600 } : undefined} role="presentation" onClick={() => setSelectedFixture(null)}><section className="draw-viz-match-detail" role="dialog" aria-modal="true" aria-labelledby="draw-viz-detail-title" onClick={(event) => event.stopPropagation()}><button type="button" className="draw-viz-modal-close" aria-label="Đóng chi tiết" onClick={() => setSelectedFixture(null)}>×</button><span className="draw-dev-badge">CHI TIẾT TRẬN · CHẾ ĐỘ CHỈ ĐỌC</span><h3 id="draw-viz-detail-title">{selectedFixture.id}</h3><p>{selectedFixture.groupName ? `${selectedFixture.groupName} · ` : ""}{selectedFixture.round}{selectedFixture.leg ? ` · Lượt ${selectedFixture.leg}` : ""}</p><div className="draw-viz-detail-contestants">{teamCard(selectedFixture.homeTeamId, selectedFixture.homeSource)}<strong>VS</strong>{teamCard(selectedFixture.awayTeamId, selectedFixture.awaySource)}</div><div className="draw-viz-next-source"><b>Trạng thái:</b> {selectedFixture.bye || detail?.status === "BYE" ? "BYE · miễn đấu, không có tỷ số" : detail?.forfeit && result ? "Xử thua · kết quả chính thức" : result ? "Kết quả chính thức" : detail?.status === "IN_PROGRESS" ? "Đang thi đấu" : "Chưa có kết quả chính thức"}</div>{result && totalHome !== null && totalAway !== null ? <section className="draw-viz-result-detail"><h4>Tỷ số chính thức</h4><strong>{totalHome} – {totalAway}</strong>{result.homeExtraTimeScore != null && result.awayExtraTimeScore != null ? <p>Hiệp phụ: {result.homeExtraTimeScore} – {result.awayExtraTimeScore}</p> : null}{result.homePenaltyScore != null && result.awayPenaltyScore != null ? <p>Luân lưu: {result.homePenaltyScore} – {result.awayPenaltyScore}</p> : null}{detail?.winnerTeamId ? <p>Đội thắng: <b>{teamById.get(detail.winnerTeamId)?.name ?? "Đang cập nhật"}</b></p> : null}</section> : null}{detail?.report ? <section className="draw-viz-result-report"><h4>Biên bản trận đấu · {detail.report.status}</h4><p>Hiệp một: {detail.report.homeScoreAtHalfTime ?? "—"} – {detail.report.awayScoreAtHalfTime ?? "—"} · Số người xem: {detail.report.attendance ?? "—"} · Thời tiết: {detail.report.weather || "—"}</p>{detail.report.notes ? <p>{detail.report.notes}</p> : <p>Không có ghi chú biên bản.</p>}{detail.report.reviewNote ? <p>Ghi chú rà soát: {detail.report.reviewNote}</p> : null}{detail.report.submittedAt ? <small>Gửi lúc {new Date(detail.report.submittedAt).toLocaleString("vi-VN")}</small> : null}</section> : selectedFixture.bye ? null : <section className="draw-viz-result-report"><h4>Biên bản trận đấu</h4><p>{onOpenMatch ? "Mở chi tiết trận để xem biên bản đã công bố, nếu có." : "Chưa có biên bản được lưu."}</p></section>}<div className="draw-viz-next-source"><b>Trận tiếp theo:</b> {state.fixtures.find((item) => item.id !== selectedFixture.id && winnerSources(item).some((source) => source.includes(selectedFixture.id)))?.id ?? "Không có trận tiếp theo xác định"}</div>{officialMode && onOpenMatch && !selectedFixture.bye ? <button className="button button-secondary" type="button" onClick={() => onOpenMatch(selectedFixture.id)}>Mở chi tiết trận và biên bản</button> : null}</section></div>;
    })() : null}

    {!diagramOnly && officialData ? <div className="draw-demo-fixture-publish">
      <span className={state.fixturesPublishedAt ? "status-pill status-success" : "status-pill status-warning"} role="status">{state.fixturesPublishedAt ? "Đã công bố · " + new Date(state.fixturesPublishedAt).toLocaleString("vi-VN") : officialData.busy && !state.fixtures.length ? "Đang chuẩn bị sơ đồ…" : state.fixtures.length ? "Bản nháp đã lưu tại Match Service" : "Chưa có sơ đồ trận"}</span>
      <p>{state.fixturesPublishedAt ? "Sơ đồ và mã trận đã công bố được giữ nguyên. Bước 5 nhận danh sách trận chính thức này." : "Sơ đồ được tự động chuẩn bị và lưu từ kết quả Bước 3. Xác nhận để kiểm tra và công bố sơ đồ, giữ nguyên kết quả bốc thăm."}</p>
      <div className="button-row">
        {!state.fixturesPublishedAt && officialData.onPublish ? <button type="button" className="button button-primary" disabled={Boolean(officialData.busy) || !state.fixtures.length} onClick={() => void officialData.onPublish?.()}>Xác nhận & công bố sơ đồ thi đấu</button> : officialData.onContinue ? <button type="button" className="button button-primary" disabled={Boolean(officialData.busy)} onClick={() => void officialData.onContinue?.()}>Tiếp tục đến Lập lịch thi đấu</button> : null}
        {officialData.canQualify && officialData.onQualify ? <button type="button" className="button button-secondary" disabled={Boolean(officialData.busy)} onClick={() => void officialData.onQualify?.()}>Xác định đội đi tiếp</button> : null}
      </div>
    </div> : !diagramOnly ? !readOnly ? <div className="draw-demo-fixture-publish"><span className={state.fixturesPublishedAt ? "status-pill status-success" : "status-pill status-warning"}>{state.fixturesPublishedAt ? `Đã công bố thử nghiệm · ${new Date(state.fixturesPublishedAt).toLocaleString("vi-VN")}` : "Bản xem trước thử nghiệm"}</span>{state.fixturesPublishedAt ? <p>Sơ đồ đã khóa cho kịch bản này và đồng bộ sang các tab xem giải.</p> : <><p>Sơ đồ kiểm thử chỉ lưu cục bộ trên trình duyệt; không ghi fixtures vào match-service hoặc database.</p><button className="button button-primary" type="button" disabled={busy} onClick={() => void publishFixtures()}>{busy ? "Đang công bố…" : "Xác nhận & công bố sơ đồ thử nghiệm"}</button></>}</div> : <p className="draw-demo-fixture-publish"><span className="status-pill status-success">Đã công bố thử nghiệm · {state.fixturesPublishedAt ? new Date(state.fixturesPublishedAt).toLocaleString("vi-VN") : ""}</span></p> : null}
  </section>;
}
