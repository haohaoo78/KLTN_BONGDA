import type { EffectiveMatchRules } from "@sfl/shared";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { getEffectiveMatchRules } from "../api/matchOperationRules";
import {
  createMatchAdministrativeCase,
  decideMatchAdministrativeCase,
  getLiveMatches,
  getMatchAdministrationWorkspace,
  getMatchPauseRequests,
  getTournamentOperationsWorkspace,
  reviewMatchPauseRequest,
  type MatchAdministrationCase,
  type MatchAdministrationWorkspaceData,
  type MatchPauseRequest,
  type TournamentOperationsMatch,
  type TournamentOperationsWorkspaceData,
  type TournamentDossier,
} from "../api/competition";
import { useMatchFeedInvalidation } from "../hooks/useMatchFeedInvalidation";
import { NOTIFICATION_REALTIME_EVENT } from "../api/client";
import { MatchDemoTimePanel } from "./referee/MatchDemoTimePanel";
import { BtcPreparationPanel } from "./BtcPreparationPanel";
import { MatchOperationsPanel, type BtcOperationsPanel } from "./MatchOperationsPanel";
import { Modal } from "./Modal";
import { useDialog } from "./DialogProvider";
import { TournamentDisciplineSection } from "./TournamentDisciplineSection";
import {downloadReportCsv,printAdministrationReport} from '../utils/administrationReportExport';

type WorkspaceTab = "matches" | "cases" | "reports" | "discipline" | "history";
type DetailTab = "overview" | "lineups" | "events" | "crew" | "report" | "related";
type MetricFilter = "all" | "unfinished" | "official";
type MatchStageFilter = "GROUP" | "KNOCKOUT";
type CaseQueueRow = {
  key: string;
  match: TournamentOperationsMatch;
  incident: MatchAdministrationCase | null;
  kind: string;
  description: string;
  reportedBy: string;
  createdAt: string | null;
  state: string;
  count?: number;
};
type MatchRoundGroup = {
  key: string;
  title: string;
  matches: TournamentOperationsMatch[];
  completed: number;
  activeOrNeedsAttention: number;
};
import { blockerFocus, blockerText, dateTime, dossierLabels as dossierText, focusDossier, matchTitle, operationRoundLabel, recordLabels as dossierStateText, waitingForDeadline, type Step7Focus } from "./operationsPresentation";
import "./operations-workspace.css";
export type { Step7Focus } from "./operationsPresentation";

const workspaceTabs: Array<[WorkspaceTab, string]> = [
  ["matches", "Trận đấu"],
  ["cases", "Hồ sơ cần xử lý"],
  ["reports", "Biên bản & kết quả"],
  ["discipline", "Kỷ luật"],
  ["history", "Lịch sử xử lý"],
];

const detailTabs: Array<[DetailTab, string]> = [
  ["overview", "Tổng quan"],
  ["lineups", "Đội hình"],
  ["events", "Diễn biến"],
  ["crew", "Tổ trọng tài"],
  ["report", "Biên bản"],
  ["related", "Hồ sơ liên quan"],
];

const statusText: Record<string, string> = {
  UNSCHEDULED: "Chưa xếp lịch",
  SCHEDULED: "Đã lên lịch",
  LINEUP_CONFIRMED: "Đã kiểm tra trước trận",
  IN_PROGRESS: "Đang thi đấu",
  FINISHED: "Kết thúc trên sân",
  VERIFIED: "Kết quả chính thức",
  LOCKED: "Đã khóa",
  POSTPONED: "Đang hoãn",
  CANCELLED: "Đã hủy",
};

const incidentText: Record<string, string> = {
  LATE_ARRIVAL: "Đội đến muộn",
  TEAM_ABSENT: "Đội bỏ cuộc / không có mặt",
  INSUFFICIENT_PLAYERS: "Không đủ cầu thủ tối thiểu",
  LINEUP_NOT_SUBMITTED: "Không nộp đội hình",
  WITHDRAWAL: "Đội bỏ cuộc",
  WEATHER: "Thời tiết",
  VENUE_UNSAFE: "Sân không an toàn",
  SECURITY: "An ninh",
  REGULATION_VIOLATION: "Vi phạm trước trận",
  OTHER: "Sự việc khác",
  PREPARATION_ISSUE: "Vấn đề chuẩn bị trước trận",
  PAUSE_REQUEST: "Yêu cầu tạm dừng / hoãn",
  POSTPONED_MATCH: "Trận đang hoãn",
  PROJECTION_CONFLICT: "Xung đột kết quả / nhánh đấu",
};

const decisionText: Record<string, string> = {
  POSTPONE: "Hoãn trận",
  SUSPEND: "Đình chỉ trận",
  CANCEL: "Hủy trận",
  CONTINUE: "Tiếp tục trận",
  REPLAY: "Đá lại theo quyết định",
  RECOGNIZE: "Công nhận kết quả",
  FORFEIT: "Xử thua theo điều lệ",
  REQUEST_EVIDENCE: "Yêu cầu bổ sung căn cứ",
  DISMISS: "Không chấp thuận / đóng hồ sơ",
  DISCIPLINE: "Ban hành quyết định kỷ luật",
};


const crewPositionText: Record<string, string> = {
  REFEREE: "Trọng tài chính",
  MAIN_REFEREE: "Trọng tài chính",
  ASSISTANT_REFEREE_1: "Trợ lý trọng tài 1",
  ASSISTANT_REFEREE_2: "Trợ lý trọng tài 2",
  FOURTH_OFFICIAL: "Trọng tài thứ tư",
};

const eventText: Record<string, string> = {
  GOAL: "Bàn thắng",
  PENALTY_GOAL: "Phạt đền trong trận",
  OWN_GOAL: "Phản lưới",
  YELLOW_CARD: "Thẻ vàng",
  SECOND_YELLOW_CARD: "Thẻ vàng thứ hai",
  RED_CARD: "Thẻ đỏ",
  SUBSTITUTION_IN: "Vào sân",
  SUBSTITUTION_OUT: "Rời sân",
  INCIDENT: "Sự cố",
  INJURY: "Chấn thương",
  PLAYER_LEAVE: "Rời sân",
  PLAYER_RETURN: "Trở lại sân",
  REPLACEMENT_IN: "Thay thế",
};

function parseEvidence(value: string | null | undefined): Record<string, unknown> | null {
  if (!value) return null;
  try {
    const parsed: unknown = JSON.parse(value);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? parsed as Record<string, unknown>
      : null;
  } catch {
    return null;
  }
}

function evidenceTeamId(incident: MatchAdministrationCase | null | undefined): string | null {
  const parsed = parseEvidence(incident?.evidence);
  if (!parsed) return null;
  const snapshot = parsed.snapshot && typeof parsed.snapshot === "object"
    ? parsed.snapshot as Record<string, unknown>
    : null;
  const id = parsed.teamId ?? snapshot?.teamId;
  return typeof id === "string" ? id : null;
}

function isNoShowEvidence(incident: MatchAdministrationCase | null | undefined): boolean {
  return parseEvidence(incident?.evidence)?.rule === "LINEUP_NOT_SUBMITTED";
}

function isQd11Evidence(incident: MatchAdministrationCase | null | undefined): boolean {
  const parsed = parseEvidence(incident?.evidence);
  const snapshot = parsed?.snapshot && typeof parsed.snapshot === "object"
    ? parsed.snapshot as Record<string, unknown>
    : null;
  return parsed?.rule === "QD11" && snapshot?.rule === "QD11";
}

function bothTeamsNoShow(incident: MatchAdministrationCase | null | undefined): boolean {
  return parseEvidence(incident?.evidence)?.bothTeamsUnsubmitted === true;
}

function integerRule(value: unknown): number | null {
  return typeof value === "number" && Number.isInteger(value) ? value : null;
}

function forfeitScores(rules: EffectiveMatchRules | null): { winner: number; loser: number } | null {
  if (!rules) return null;
  const winner = integerRule(rules.rules.values.forfeitWinnerScore) ?? integerRule(rules.base.rules?.forfeitWinnerScore);
  const loser = integerRule(rules.rules.values.forfeitLoserScore) ?? integerRule(rules.base.rules?.forfeitLoserScore);
  return winner != null && loser != null && winner > loser ? { winner, loser } : null;
}

function evidenceTimeline(incident: MatchAdministrationCase): Array<{ label: string; value: string }> {
  const parsed = parseEvidence(incident.evidence);
  const snapshot = parsed?.snapshot && typeof parsed.snapshot === "object"
    ? parsed.snapshot as Record<string, unknown>
    : parsed;
  if (!snapshot) return [];
  const fields: Array<[string, string]> = [
    ["firstSubmissionDeadline", "Hạn gửi đội hình lần đầu"],
    ["kickoff", "Giờ thi đấu"],
    ["requestedAt", "Thời điểm yêu cầu bổ sung"],
    ["deadlineAt", "Hạn chờ bổ sung"],
    ["deadline", "Hạn chờ theo QĐ11"],
    ["reportedAt", "Thời điểm chuyển hồ sơ"],
  ];
  const request = snapshot.request && typeof snapshot.request === "object"
    ? snapshot.request as Record<string, unknown>
    : null;
  return fields.flatMap(([key, label]) => {
    const value = snapshot[key] ?? request?.[key];
    if (typeof value !== "string" || Number.isNaN(Date.parse(value))) return [];
    return [{ label, value: new Date(value).toLocaleString("vi-VN") }];
  });
}

function displayDate(value: string | null): string {
  return value ? new Date(value).toLocaleString("vi-VN") : "Chưa xếp lịch";
}

type MatchWorkStatus = {
  tone: "warning" | "info" | "success" | "danger";
  title: string;
  detail: string;
  action: "SCHEDULE" | "REFEREE" | null;
};

function matchWorkStatus(match: TournamentOperationsMatch): MatchWorkStatus {
  const crewNames = match.crew.map((official) => official.fullName).filter(Boolean);
  const crewSummary = crewNames.length
    ? `Đã phân công: ${crewNames.join(", ")}.`
    : "Chưa có tổ trọng tài được công bố.";

  if (match.status === "CANCELLED") {
    return { tone: "danger", title: "Trận đã hủy", detail: "Xem chi tiết để theo dõi quyết định và lịch sử xử lý.", action: null };
  }
  if (match.status === "POSTPONED") {
    return { tone: "warning", title: "Đang hoãn · cần lập lịch lại", detail: "Lịch thay thế chưa được công bố cho trận này.", action: "SCHEDULE" };
  }
  if (!match.matchDate || !match.venue || match.status === "UNSCHEDULED" || match.scheduleStatus === "DRAFT") {
    return { tone: "warning", title: "Chưa hoàn tất lịch", detail: "Cần lập và công bố ngày giờ, sân thi đấu.", action: "SCHEDULE" };
  }
  if (!crewNames.length) {
    return { tone: "warning", title: "Chưa phân công trọng tài", detail: "Cần phân công và công bố tổ trọng tài trước khi điều hành trận.", action: "REFEREE" };
  }
  if (match.needsOrganizer) {
    return { tone: "warning", title: "Cần BTC xử lý", detail: `${crewSummary} Có hồ sơ hoặc sự việc đang chờ quyết định.`, action: null };
  }
  if (match.status === "IN_PROGRESS") {
    return { tone: "info", title: "Đang điều hành trận", detail: crewSummary, action: null };
  }
  if (match.missingReport) {
    return { tone: "warning", title: "Chưa hoàn tất biên bản", detail: `${crewSummary} Chờ trọng tài gửi hoặc BTC tiếp nhận biên bản.`, action: null };
  }
  if (["FINISHED", "VERIFIED", "LOCKED"].includes(match.status) && match.resultStatus !== "APPROVED" && !match.resolved) {
    return { tone: "info", title: "Đã thi đấu · chờ công nhận", detail: `${crewSummary} Cần kiểm tra biên bản và kết quả chính thức.`, action: null };
  }
  if (match.resultStatus === "APPROVED" || match.resolved) {
    return { tone: "success", title: "Đã hoàn tất điều hành", detail: `${crewSummary} Kết quả và hồ sơ đã được xử lý.`, action: null };
  }
  return { tone: "info", title: "Sẵn sàng điều hành", detail: `${crewSummary} Chờ đến giờ thi đấu.`, action: null };
}

function teamName(match: TournamentOperationsMatch, side: "home" | "away", names: Map<string, string>): string {
  const team = side === "home" ? match.homeTeam : match.awayTeam;
  const id = side === "home" ? match.homeTeamId : match.awayTeamId;
  const source = side === "home" ? match.homeSource : match.awaySource;
return team?.name ?? (id ? names.get(id) ?? "Đội liên quan" : source ?? "Đội chờ xác định");
}

function TeamIdentity({ match, side, names }: {
  match: TournamentOperationsMatch;
  side: "home" | "away";
  names: Map<string, string>;
}) {
  const team = side === "home" ? match.homeTeam : match.awayTeam;
  const name = teamName(match, side, names);
  return (
    <span className="step7-match-team">
      {team?.logoUrl
        ? <img src={team.logoUrl} alt="" loading="lazy" />
        : <span className="step7-match-team-fallback" aria-hidden="true">{name.slice(0, 2).toLocaleUpperCase("vi")}</span>}
      <strong>{name}</strong>
    </span>
  );
}

function buildCaseRows(data: TournamentOperationsWorkspaceData): CaseQueueRow[] {
  const matchesById = new Map(data.matches.map((match) => [match.id, match]));
  const rows: CaseQueueRow[] = data.matches.flatMap((match) =>
    match.administrativeCases.map((incident) => ({
      key: incident.id,
      match,
      incident,
      kind: incident.kind,
      description: incident.description,
      reportedBy: incident.reported_by,
      createdAt: incident.created_at,
      state: "Đang chờ BTC",
    })),
  );
  for (const match of data.matches) {
    if (match.preparationIssues > 0) rows.push({
      key: `preparation-${match.id}`,
      match,
      incident: null,
      kind: "PREPARATION_ISSUE",
      description: `${match.preparationIssues} vấn đề chuẩn bị chưa được xử lý`,
      reportedBy: "Hồ sơ chuẩn bị trận",
      createdAt: null,
      state: "Đang chờ BTC",
      count: match.preparationIssues,
    });
    if (match.pendingPause > 0) rows.push({
      key: `pause-${match.id}`,
      match,
      incident: null,
      kind: "PAUSE_REQUEST",
      description: `${match.pendingPause} yêu cầu đang chờ xem xét`,
      reportedBy: "Yêu cầu của người dùng",
      createdAt: null,
      state: "Đang chờ BTC",
      count: match.pendingPause,
    });
    if (match.status === "POSTPONED" && !match.administrativeCases.length) rows.push({
      key: `postponed-${match.id}`,
      match,
      incident: null,
      kind: "POSTPONED_MATCH",
      description: "Trận đang hoãn; cần xem lại quyết định và lịch hiện hành",
      reportedBy: "Quyết định BTC",
      createdAt: null,
      state: "Cần theo dõi",
    });
  }
  for (const conflict of data.open.conflicts) {
    const matchId = typeof conflict.match_id === "string" ? conflict.match_id : "";
    const match = matchesById.get(matchId);
    if (!match) continue;
    rows.push({
      key: `conflict-${String(conflict.id ?? matchId)}`,
      match,
      incident: null,
      kind: "PROJECTION_CONFLICT",
      description: typeof conflict.kind === "string" ? conflict.kind : "Cần đối chiếu kết quả / nhánh đấu",
      reportedBy: "Hệ thống đối chiếu",
      createdAt: null,
      state: "Cần xử lý",
    });
  }
  return rows.sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""));
}

export function Step7MatchAdministrationWorkspace({
  tournamentId,
  tournamentName,
  teamNames,
  onNotice,
  onTournamentStart,
  onReschedule,
  onGoToSchedule,
  onGoToReferee,
  initialFocus,
  rosterRequests,
}: {
  tournamentId: string;
  tournamentName: string;
  teamNames: Map<string, string>;
  onNotice: (message: string) => void;
  onTournamentStart: () => Promise<void>;
  onReschedule?: (matchId: string) => void;
  onGoToSchedule?: () => void;
  onGoToReferee?: () => void;
  initialFocus?: Step7Focus | null;
  rosterRequests?: ReactNode;
}) {
  const { confirm, prompt } = useDialog();
  const [data, setData] = useState<TournamentOperationsWorkspaceData | null>(null);
  const [liveScores, setLiveScores] = useState(new Map<string, { homeScore: number; awayScore: number }>());
  const [detail, setDetail] = useState<MatchAdministrationWorkspaceData | null>(null);
  const [effectiveRules, setEffectiveRules] = useState<EffectiveMatchRules | null>(null);
  const [pauseRequests, setPauseRequests] = useState<MatchPauseRequest[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [focusedCaseId, setFocusedCaseId] = useState("");
  const [workspaceTab, setWorkspaceTab] = useState<WorkspaceTab>("matches");
  const [detailTab, setDetailTab] = useState<DetailTab>("overview");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [teamSearch, setTeamSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [roundFilter, setRoundFilter] = useState("");
  const [groupFilter, setGroupFilter] = useState("");
  const [matchStageFilter, setMatchStageFilter] = useState<MatchStageFilter>("GROUP");
  const [venueFilter, setVenueFilter] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [metricFilter, setMetricFilter] = useState<MetricFilter>("all");
  const [kind, setKind] = useState("OTHER");
  const [incidentTeamId, setIncidentTeamId] = useState("");
  const [description, setDescription] = useState("");
  const [evidence, setEvidence] = useState("");
  const [caseAction, setCaseAction] = useState("");
  const [forfeitingTeamId, setForfeitingTeamId] = useState("");
  const [basis, setBasis] = useState("");
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [rulesError, setRulesError] = useState<string | null>(null);
  const [pauseError, setPauseError] = useState<string | null>(null);
  const [historyKind, setHistoryKind] = useState("");
  const [panelFocus, setPanelFocus] = useState<Step7Focus | null>(null);
  const [historyFrom, setHistoryFrom] = useState("");
  const [historyTo, setHistoryTo] = useState("");
  const [recordTeam,setRecordTeam]=useState("");
  const [recordMatch,setRecordMatch]=useState("");
  const [recordState,setRecordState]=useState("");
  const [recordStage,setRecordStage]=useState("");
  const [recordRound,setRecordRound]=useState("");
  const [recordSearch,setRecordSearch]=useState("");
  const [selectedHistory,setSelectedHistory]=useState<TournamentDossier|null>(null);
  const [advancedFiltersOpen,setAdvancedFiltersOpen]=useState(false);
  const [newIncidentOpen,setNewIncidentOpen]=useState(false);

  const selected = data?.matches.find((match) => match.id === selectedId) ?? null;
  const caseRows = useMemo(() => data ? buildCaseRows(data) : [], [data]);
  const dossierQueue = data?.dossiers.queue ?? [];
  const matchById = new Map(data?.matches.map(match => [match.id,match]));
  const waiting = (data?.blockers ?? []).filter(blocker => waitingForDeadline(blocker) && blocker.deadlineAt)
    .sort((a,b) => Date.parse(a.deadlineAt!) - Date.parse(b.deadlineAt!));
  const finalRound = Math.max(0, ...(data?.matches ?? []).filter(match => match.stage === "KNOCKOUT" && match.slotType !== "THIRD_PLACE").map(match => match.roundNumber ?? 0));
  const roundName = (match: TournamentOperationsMatch) => operationRoundLabel(match,finalRound);
  const dossierHistory: TournamentDossier[] = [...(data?.dossiers.history??[]),...(data?.administrativeHistory??[]).map(item=>({id:item.id,kind:"ADMINISTRATIVE",matchId:item.match_id,teamId:null,playerId:null,submittedBy:item.actor_id,createdAt:item.created_at,state:"RECORDED",description:[item.case_description,item.reason].filter(Boolean).join(String.fromCharCode(10)),evidence:item.case_evidence??null,decision:decisionText[item.action]??item.action,basis:item.basis,before:item.before_snapshot,after:item.after_snapshot,panel:"related"}))].sort((a,b)=>(b.createdAt??"").localeCompare(a.createdAt??""));
  const records=workspaceTab==="history"?dossierHistory:dossierQueue;
  const filteredRecords = records.filter(item => {
    const match = matchById.get(item.matchId);
    const date = item.createdAt ? new Date(item.createdAt).toLocaleDateString("en-CA", { timeZone:"Asia/Ho_Chi_Minh" }) : "";
    return (!historyKind || item.kind === historyKind) && (!recordState || item.state === recordState)
      && (!recordTeam || item.teamId === recordTeam || !item.teamId && [match?.homeTeamId,match?.awayTeamId].includes(recordTeam))
      && (!recordMatch || item.matchId === recordMatch) && (!recordStage || match?.stage === recordStage) && (!recordRound || match?.round === recordRound)
      && (!historyFrom || date >= historyFrom) && (!historyTo || date <= historyTo)
      && (!recordSearch || [item.playerId ? data?.dossiers.playerNames[item.playerId] : "", matchTitle(match,teamNames), item.description, item.decision]
        .join(" ").toLocaleLowerCase("vi").includes(recordSearch.trim().toLocaleLowerCase("vi")));
  }).sort((a,b) => workspaceTab !== "history" ? Number(a.state === "NEEDS_SUPPLEMENT") - Number(b.state === "NEEDS_SUPPLEMENT")
    || (a.createdAt ?? "").localeCompare(b.createdAt ?? "") : 0);
  const focusedCase = detail?.administration.cases.find((incident) => incident.id === focusedCaseId) ?? null;

  const refresh = useCallback(async () => {
    setError(null);
    try {
      const next = await getTournamentOperationsWorkspace(tournamentId);
      setData(next);
      setSelectedId((current) => next.matches.some((match) => match.id === current)
        ? current
        : next.matches[0]?.id ?? "");
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Không tải được dữ liệu điều hành giải.");
    } finally {
      setLoading(false);
    }
  }, [tournamentId]);

  const invalidate = useCallback(() => void refresh(), [refresh]);
  useMatchFeedInvalidation(invalidate);

  useEffect(() => {
    if (workspaceTab !== "matches" || !data?.matches.some(match => match.status === "IN_PROGRESS")) return;
    let active = true;
    const ids = new Set(data.matches.map(match => match.id));
    getLiveMatches().then(({ items }) => {
      if (active) setLiveScores(new Map(items.filter(match => ids.has(match.id)).map(match => [match.id,match])));
    }).catch(() => { if (active) setLiveScores(new Map()); });
    return () => { active = false; };
  }, [data, workspaceTab]);

  useEffect(() => {
    setLoading(true);
    void refresh();
    const timer = window.setInterval(() => void refresh(), 30000);
    const notify = () => void refresh();
    window.addEventListener(NOTIFICATION_REALTIME_EVENT, notify);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener(NOTIFICATION_REALTIME_EVENT, notify);
    };
  }, [refresh]);

  useEffect(() => {
    if (!drawerOpen || !selectedId) {
      setDetail(null);
      setEffectiveRules(null);
      setPauseRequests([]);
      return;
    }
    let active = true;
    setDetail(null);
    setDetailError(null);
    setRulesError(null);
    setPauseError(null);
    getMatchAdministrationWorkspace(selectedId)
      .then((value) => { if (active) setDetail(value); })
      .catch((loadError: unknown) => {
        if (active) setDetailError(loadError instanceof Error ? loadError.message : "Không tải được chi tiết trận.");
      });
    getEffectiveMatchRules(selectedId)
      .then((value) => { if (active) setEffectiveRules(value.rules); })
      .catch((loadError: unknown) => {
        if (active) setRulesError(loadError instanceof Error ? loadError.message : "Không tải được điều lệ áp dụng cho trận.");
      });
    getMatchPauseRequests(selectedId)
      .then((value) => { if (active) setPauseRequests(value.requests); })
      .catch((loadError: unknown) => {
        if (active) setPauseError(loadError instanceof Error ? loadError.message : "Không tải được yêu cầu tạm dừng.");
      });
    return () => { active = false; };
  }, [drawerOpen, selectedId, data]);

  useEffect(() => {
    if (initialFocus) visitFocus(initialFocus);
  }, [initialFocus]);

  useEffect(() => {
    const incident = detail?.administration.cases.find((item) => item.id === focusedCaseId);
    const targetTeamId = evidenceTeamId(incident) ?? "";
    setForfeitingTeamId(targetTeamId);
    setCaseAction("");
    setBasis(incident
      ? (parseEvidence(incident.evidence)?.rule === "QD11"
        ? "QĐ11 – hồ sơ ghi nhận thiếu cầu thủ tối thiểu sau thời gian chờ."
        : parseEvidence(incident.evidence)?.rule === "LINEUP_NOT_SUBMITTED"
          ? "Hồ sơ không nộp đội hình; đối chiếu điều lệ riêng, không áp dụng QĐ11."
          : incident.description)
      : "");
    setReason("");
  }, [detail?.match.id, detail?.administration.revision, focusedCaseId]);

  const hasGroupMatches = (data?.matches ?? []).some((match) => match.stage === "GROUP");
  const hasKnockoutMatches = (data?.matches ?? []).some((match) => match.stage === "KNOCKOUT");
  const hasMultipleStages = hasGroupMatches && hasKnockoutMatches;
  const activeMatchStage: MatchStageFilter = hasMultipleStages
    ? matchStageFilter
    : hasKnockoutMatches ? "KNOCKOUT" : "GROUP";
  const stageMatches = (data?.matches ?? []).filter((match) => match.stage === activeMatchStage);
  const rounds = [...new Set(stageMatches.map(roundName))].sort((a,b) => a.localeCompare(b,"vi",{ numeric:true }));
  const groups = useMemo(() => [...new Set(stageMatches.map((match) => match.groupName).filter((value): value is string => Boolean(value)))].sort((a, b) => a.localeCompare(b, "vi", { numeric: true })), [data, activeMatchStage]);
  const venues = useMemo(() => [...new Set((data?.matches ?? []).map((match) => match.venue).filter((value): value is string => Boolean(value)))].sort(), [data]);
  const filteredMatches = useMemo(() => {
    const needle = teamSearch.trim().toLocaleLowerCase("vi");
    const rows = [...stageMatches].filter((match) => {
      const metricMatches = metricFilter === "all"
        || metricFilter === "unfinished" && !match.resolved
        || metricFilter === "official" && match.resultStatus === "APPROVED";
      const matchDate = match.matchDate?.slice(0, 10) ?? "";
      return metricMatches
        && (!statusFilter || match.status === statusFilter)
        && (!roundFilter || roundName(match) === roundFilter)
        && (!groupFilter || match.groupName === groupFilter)
        && (!venueFilter || match.venue === venueFilter)
        && (!dateFilter || matchDate === dateFilter)
        && (!needle || [teamName(match, "home", teamNames), teamName(match, "away", teamNames)].some((name) => name.toLocaleLowerCase("vi").includes(needle)));
    });
    return rows.sort((a, b) => (a.matchDate ?? "9999").localeCompare(b.matchDate ?? "9999"));
  }, [dateFilter, groupFilter, metricFilter, roundFilter, stageMatches, statusFilter, teamNames, teamSearch, venueFilter, finalRound]);
  const roundGroups = useMemo<MatchRoundGroup[]>(() => {
    const grouped = new Map<string, MatchRoundGroup>();
    for (const match of filteredMatches) {
      const groupKey = match.stage === "GROUP" ? match.groupName ?? "" : "";
      const title = roundName(match);
      const key = `${match.stage ?? "UNKNOWN"}:${groupKey}:${title}:${match.leg ?? 1}`;
      const entry = grouped.get(key) ?? { key, title, matches: [], completed: 0, activeOrNeedsAttention: 0 };
      entry.matches.push(match);
      if (match.resolved) entry.completed += 1;
      if (match.status === "IN_PROGRESS" || match.needsOrganizer) entry.activeOrNeedsAttention += 1;
      grouped.set(key, entry);
    }
    return [...grouped.values()].sort((a, b) => {
      const aMatch = a.matches[0], bMatch = b.matches[0];
      return (aMatch.stage === "GROUP" ? 0 : 1) - (bMatch.stage === "GROUP" ? 0 : 1)
        || (aMatch.roundNumber ?? Number.MAX_SAFE_INTEGER) - (bMatch.roundNumber ?? Number.MAX_SAFE_INTEGER)
        || a.title.localeCompare(b.title, "vi", { numeric: true });
    });
  }, [filteredMatches, finalRound]);

  function showMetric(filter: MetricFilter) {
    setWorkspaceTab("matches");
    setMetricFilter(filter);
    setStatusFilter("");
  }

  function openMatch(matchId: string, nextTab: DetailTab = "overview", incidentId = "") {
    setSelectedId(matchId);
    setDetailTab(nextTab);
    setFocusedCaseId(incidentId);
    setDrawerOpen(true);
  }

  function visitFocus(focus: Step7Focus) {
    setPanelFocus(focus);
    setWorkspaceTab(focus.tab ?? "cases");
    setHistoryKind(focus.kind ?? "");
    setRecordMatch("");
    setDrawerOpen(false);
    if (!focus.matchId) return;
    if (focus.tab === "matches") openMatch(focus.matchId, "overview");
    else if (["ADMINISTRATIVE","PREPARATION","PAUSE","CONFLICT"].includes(focus.kind ?? "")) {
      openMatch(focus.matchId, "related", focus.kind === "ADMINISTRATIVE" ? focus.dossierId : "");
    } else if (!focus.kind && focus.tab === "cases") openMatch(focus.matchId, "related");
  }

  async function startOperations() {
    if (!data || data.governance.values.tournamentStartPolicy !== "BTC_CONFIRM") return;
    const accepted = await confirm({
      title: "Bắt đầu điều hành giải?",
      description: "Giải chỉ chuyển sang giai đoạn thi đấu sau khi hệ thống xác nhận sơ đồ, lịch và phân công đã sẵn sàng.",
      confirmLabel: "Bắt đầu",
    });
    if (!accepted) return;
    setBusy(true);
    setError(null);
    try {
      await onTournamentStart();
      await refresh();
      onNotice("Giải đã chuyển sang giai đoạn điều hành.");
    } catch (startError) {
      setError(startError instanceof Error ? startError.message : "Chưa thể bắt đầu điều hành giải.");
    } finally {
      setBusy(false);
    }
  }

  async function addIncident(kindOverride?: string) {
    const incidentKind = kindOverride ?? kind;
    if (!selected || description.trim().length < 5) return;
    if (["TEAM_ABSENT", "WITHDRAWAL"].includes(incidentKind) && !incidentTeamId) {
      setError("Chọn đội liên quan trước khi ghi nhận việc bỏ cuộc hoặc không có mặt.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await createMatchAdministrativeCase(selected.id, {
        kind: incidentKind,
        description: description.trim(),
        evidence: evidence.trim() || undefined,
        ...(incidentTeamId ? { teamId: incidentTeamId } : {}),
      });
      setDescription("");
      setEvidence("");
      setIncidentTeamId("");
      await refresh();
      onNotice("Đã ghi nhận hồ sơ; chưa tự động thay đổi kết quả trận.");
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Không lưu được hồ sơ.");
    } finally {
      setBusy(false);
    }
  }

  async function resolveIncident() {
    if (!selected || !detail || !focusedCase || !caseAction || basis.trim().length < 5 || reason.trim().length < 10) return;
    if (caseAction === "FORFEIT" && !forfeitingTeamId) {
      setError("Hồ sơ chưa xác định đội bị xử lý.");
      return;
    }
    const score = forfeitScores(effectiveRules);
    const scorePreview = caseAction === "FORFEIT" && score
      ? ` Tỷ số dự kiến theo điều lệ: ${forfeitingTeamId === selected.homeTeamId ? score.loser : score.winner}–${forfeitingTeamId === selected.homeTeamId ? score.winner : score.loser}.`
      : "";
    const consequence = caseAction === "REQUEST_EVIDENCE"
      ? " Hồ sơ vẫn mở; yêu cầu này không mở lại quyền nộp hoặc chỉnh sửa đội hình đã hết hạn."
      : caseAction === "FORFEIT"
        ? ` Kết quả chính thức, bảng xếp hạng và nhánh đấu có thể được cập nhật theo quy trình hiện hành.${scorePreview}`
        : caseAction === "CANCEL"
          ? ` Hủy trận không tự đặt tỷ số hay xác định đội thắng.${selected.stage === "KNOCKOUT" && selected.slotType !== "THIRD_PLACE" && selected.roundNumber === finalRound ? " Hủy chung kết sẽ không xác định nhà vô địch. Nếu vẫn tổ chức thi đấu, hãy chọn Hoãn trận." : " Nếu chỉ cần đổi giờ, hãy chọn Hoãn trận."}`
          : caseAction === "REPLAY"
            ? " Quyết định đá lại giữ hồ sơ lượt cũ và chưa tạo trận hay lịch thay thế."
            : " Quyết định được lưu vào lịch sử; các cập nhật tiếp theo tuân theo trạng thái trận và quy trình hiện có.";
    const accepted = await confirm({
      title: decisionText[caseAction] ?? caseAction,
      description: `Hệ thống sẽ lưu căn cứ, lý do và trạng thái trước/sau.${consequence}`,
      confirmLabel: "Ghi quyết định",
      danger: caseAction === "FORFEIT" || caseAction === "CANCEL",
    });
    if (!accepted) return;
    setBusy(true);
    setError(null);
    try {
      await decideMatchAdministrativeCase(selected.id, focusedCase.id, {
        requestId: crypto.randomUUID(),
        expectedVersion: focusedCase.version,
        expectedMatchRevision: detail.administration.revision,
        expectedClockVersion: detail.administration.clockVersion,
        action: caseAction,
        basis: basis.trim(),
        reason: reason.trim(),
        ...(caseAction === "FORFEIT" ? { forfeitingTeamId } : {}),
      });
      setCaseAction("");
      setReason("");
      await refresh();
      onNotice(caseAction === "REQUEST_EVIDENCE"
        ? "Đã yêu cầu bổ sung căn cứ; hồ sơ vẫn mở và quyền nộp đội hình không thay đổi."
        : "Đã lưu quyết định và đưa yêu cầu đồng bộ vào hàng đợi.");
    } catch (decisionError) {
      setError(decisionError instanceof Error ? decisionError.message : "Không ghi được quyết định.");
    } finally {
      setBusy(false);
    }
  }

  async function reviewPause(request: MatchPauseRequest, decision: "APPROVED" | "REJECTED") {
    const note = await prompt({
      title: decision === "APPROVED" ? "Chấp thuận yêu cầu tạm dừng?" : "Từ chối yêu cầu tạm dừng?",
      description: "Lý do xét duyệt được lưu cùng lịch sử. Chấp thuận sẽ tạo quyết định hành chính có audit.",
      label: "Căn cứ và lý do",
      placeholder: "Nhập ít nhất 10 ký tự…",
      required: true,
      confirmLabel: "Tiếp tục",
    });
    if (!note?.trim() || note.trim().length < 10) return;
    if (decision === "APPROVED" && !await confirm({
      title: "Xác nhận hoãn trận",
      description: "Đồng hồ sẽ bị đóng băng; trạng thái lịch sẽ đồng bộ qua hàng đợi hiện có.",
      confirmLabel: "Xác nhận hoãn",
      danger: true,
    })) return;
    setBusy(true);
    setPauseError(null);
    try {
      await reviewMatchPauseRequest(request.id, decision, note.trim());
      const latest = await getMatchPauseRequests(request.matchId);
      setPauseRequests(latest.requests);
      await refresh();
      onNotice(decision === "APPROVED" ? "Đã chấp thuận và ghi nhận quyết định hoãn." : "Đã từ chối yêu cầu tạm dừng.");
    } catch (reviewError) {
      setPauseError(reviewError instanceof Error ? reviewError.message : "Không xử lý được yêu cầu tạm dừng.");
    } finally {
      setBusy(false);
    }
  }

  const currentCaseRows = data ? caseRows.filter((row) => row.match.id === selectedId) : [];
  const activeCaseActions = detail?.administration.actions ?? [];
  const noShowCase = isNoShowEvidence(focusedCase);
  const qd11Case = isQd11Evidence(focusedCase);
  const lockedCaseTeamId = evidenceTeamId(focusedCase);
  const caseAllowedActions = activeCaseActions.filter((action) => {
    if (action !== "FORFEIT") return true;
    if (noShowCase && (detail?.administration.policyMissing.lineupNoShowForfeit || bothTeamsNoShow(focusedCase))) return false;
    if (focusedCase?.kind === "INSUFFICIENT_PLAYERS" && !qd11Case) return false;
    return true;
  });

  function renderDossiers(history: boolean) {
    const quickKinds = [...new Set(dossierQueue.map(item => item.kind))];
    return <section className="step7-queue" aria-label={history ? "Lịch sử xử lý" : "Hồ sơ cần xử lý"}>
      <header className="step7-print-heading"><h2>{tournamentName}</h2><p>{history?'Lịch sử xử lý':'Hồ sơ cần xử lý'} · {filteredRecords.length} bản ghi theo bộ lọc · {new Date().toLocaleString('vi-VN')}</p></header>
      {!history ? <div className="step7-case-quick-filters" aria-label="Lọc nhanh hồ sơ cần xử lý">
        <button type="button" className={!historyKind ? "active" : ""} onClick={() => setHistoryKind("")}>Tất cả <span>{dossierQueue.length}</span></button>
        {quickKinds.map(id => <button type="button" key={id} className={historyKind === id ? "active" : ""} onClick={() => setHistoryKind(historyKind === id ? "" : id)}>{dossierText[id] ?? id} <span>{dossierQueue.filter(item => item.kind === id).length}</span></button>)}
      </div> : null}
      <div className="match-admin-filters">
        <label className="field">Loại hồ sơ<select value={historyKind} onChange={e=>setHistoryKind(e.target.value)}><option value="">Tất cả loại hồ sơ</option>{Object.entries(dossierText).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
        <label className="field">Trạng thái<select value={recordState} onChange={e=>setRecordState(e.target.value)}><option value="">Tất cả trạng thái</option>{[...new Set(records.map(r=>r.state))].map(id=><option key={id} value={id}>{dossierStateText[id]??id}</option>)}</select></label>
        <label className="field">Đội bóng<select value={recordTeam} onChange={e=>setRecordTeam(e.target.value)}><option value="">Tất cả đội</option>{Object.entries(data?.teams??{}).map(([id,team])=><option key={id} value={id}>{team.name}</option>)}</select></label>
      </div>
      <div className="step7-filter-advanced"><button type="button" className="step7-disclosure-button" aria-expanded={advancedFiltersOpen} onClick={()=>setAdvancedFiltersOpen(value=>!value)}><span>Bộ lọc bổ sung · Trận, giai đoạn, vòng và thời gian{[recordMatch,recordStage,recordRound,historyFrom,historyTo,recordSearch].some(Boolean)?" · Đang áp dụng":""}</span><span aria-hidden="true">{advancedFiltersOpen?"Ẩn":"Mở"}</span></button>{advancedFiltersOpen?<div className="match-admin-filters">
        <label className="field">Trận đấu<select value={recordMatch} onChange={e=>setRecordMatch(e.target.value)}><option value="">Tất cả trận</option>{(data?.matches??[]).map(m=><option key={m.id} value={m.id}>{teamName(m,"home",teamNames)} – {teamName(m,"away",teamNames)}</option>)}</select></label>
        <label className="field">Giai đoạn<select value={recordStage} onChange={e=>{setRecordStage(e.target.value);setRecordRound("");}}><option value="">Tất cả giai đoạn</option>{[...new Set((data?.matches??[]).map(m=>m.stage).filter(Boolean))].map(id=><option key={id} value={id!}>{id==="GROUP"?"Vòng bảng / vòng tròn":"Loại trực tiếp"}</option>)}</select></label>
        <label className="field">Vòng đấu<select value={recordRound} onChange={e=>setRecordRound(e.target.value)}><option value="">Tất cả vòng</option>{[...new Set((data?.matches??[]).filter(m=>!recordStage||m.stage===recordStage).map(m=>m.round).filter(Boolean))].map(id=><option key={id} value={id!}>{id}</option>)}</select></label>
        <label className="field">Từ ngày<input type="date" value={historyFrom} onChange={e=>setHistoryFrom(e.target.value)}/></label>
        <label className="field">Đến ngày<input type="date" value={historyTo} onChange={e=>setHistoryTo(e.target.value)}/></label>
        <label className="field">Nội dung / đối tượng<input value={recordSearch} onChange={e=>setRecordSearch(e.target.value)} placeholder="Tên, mã cầu thủ hoặc nội dung…"/></label>
      </div>:null}</div>
      <div className="button-row"><span>{filteredRecords.length}/{records.length} {history?"bản ghi xử lý":"hồ sơ cần xử lý"}</span><button className="text-button" type="button" onClick={()=>{setHistoryKind("");setRecordTeam("");setRecordMatch("");setRecordState("");setRecordStage("");setRecordRound("");setHistoryFrom("");setHistoryTo("");setRecordSearch("");}}>Đặt lại bộ lọc</button><button type="button" className="sc-button sc-button-secondary" disabled={!filteredRecords.length} onClick={()=>downloadReportCsv(`san-co-${history?'lich-su':'ho-so'}-${tournamentId}.csv`,[['Giải đấu','Mã hồ sơ','Loại','Trận','Vòng','Đội','Cầu thủ','Người gửi / xử lý','Thời gian','Trạng thái','Nội dung','Quyết định','Căn cứ'],...filteredRecords.map(item=>{const match=data?.matches.find(m=>m.id===item.matchId);return[tournamentName,item.id,dossierText[item.kind]??item.kind,match?`${teamName(match,'home',teamNames)} – ${teamName(match,'away',teamNames)}`:item.matchId,match?.round,item.teamId?teamNames.get(item.teamId)??item.teamId:'',item.playerId?data?.dossiers.playerNames[item.playerId]??item.playerId:'',item.submittedBy,item.createdAt,dossierStateText[item.state]??item.state,item.description,item.decision,item.basis];})])}>Xuất CSV (Excel)</button><button type="button" className="sc-button sc-button-secondary" disabled={!filteredRecords.length} onClick={printAdministrationReport}>In / lưu PDF</button></div>
      {filteredRecords.length?<div className="match-admin-table-wrap"><table className="data-table step7-queue-table"><thead><tr><th>Loại hồ sơ</th><th>Trận / đối tượng</th><th>Người gửi / xử lý</th><th>Thời gian</th><th>Nội dung</th><th>Trạng thái</th><th/></tr></thead><tbody>{filteredRecords.map(item=>{
        const match=data?.matches.find(m=>m.id===item.matchId);
        return <tr key={`${item.kind}:${item.id}`}><td><strong>{dossierText[item.kind]??item.kind}</strong></td>
          <td>{match?`${teamName(match,"home",teamNames)} – ${teamName(match,"away",teamNames)}`:"Trận liên quan chưa xác định"}<small>{match?.round}{item.teamId?` · ${teamNames.get(item.teamId)??"Đội liên quan"}`:""}{item.playerId?` · ${data?.dossiers.playerNames[item.playerId]??"Cầu thủ liên quan"}`:""}</small></td>
          <td>{history ? (item.decision ?? "Đã ghi nhận") : item.kind === "PAUSE" ? "Quản trị viên" : item.state === "NEEDS_SUPPLEMENT" ? "Chờ người gửi bổ sung" : "Ban tổ chức"}</td><td>{item.createdAt ? displayDate(item.createdAt) : "Chưa ghi nhận"}</td>
          <td><strong>{item.decision??item.description}</strong>{item.decision?<small>{item.description}</small>:null}</td><td>{dossierStateText[item.state]??item.state}</td>
          <td>{history?<button className="sc-button sc-button-secondary" type="button" onClick={()=>setSelectedHistory(item)}>Xem lịch sử</button>:<button className="sc-button sc-button-secondary" type="button" onClick={() => visitFocus(focusDossier(item))}>Mở hồ sơ</button>}</td></tr>;
      })}</tbody></table></div>:<div className="empty-state step7-empty"><p>{history?"Không có lịch sử phù hợp bộ lọc.":"Không có hồ sơ cần xử lý phù hợp bộ lọc."}</p></div>}
    </section>;
  }

  const metrics: Array<{ key: string; value: number; label: string; filter?: MetricFilter; tab?: WorkspaceTab }> = [
    { key: "total", value: data?.stats.total ?? 0, label: "Tổng số trận", filter: "all" },
    { key: "active", value: data ? Math.max(0,data.stats.total - data.stats.resolved) : 0, label: "Trận chưa hoàn tất", filter: "unfinished" },
    { key: "official", value: data?.stats.official ?? 0, label: "Kết quả chính thức", filter: "official" },
    { key: "needsOrganizer", value: dossierQueue.length, label: "Hồ sơ chờ BTC", tab: "cases" },
  ];

  return (
    <section className="panel data-panel match-administration-workspace sc-ui">
      <header className="step7-heading">
        <div>
          <span className="eyebrow">BƯỚC 7 · ĐIỀU HÀNH GIẢI ĐẤU</span>
          <h2>{tournamentName}</h2>
          <p>BTC theo dõi kết quả và xử lý hồ sơ; thao tác chuyên môn và đồng hồ trận thuộc trọng tài.</p>
        </div>
        <div className="button-row">
          {data?.governance.status === "PREPARING" && data.governance.values.tournamentStartPolicy === "BTC_CONFIRM"
            ? <button className="primary-button" type="button" disabled={busy || !data.matches.length} onClick={() => void startOperations()}>Bắt đầu điều hành giải</button>
            : null}
          <button className="text-button" type="button" onClick={() => void refresh()}>Tải lại</button>
        </div>
      </header>

      <div className="match-admin-metrics" aria-label="Thống kê trận đấu">
        {metrics.map((metric) => (
          <button
            className="match-admin-metric"
            key={metric.key}
            type="button"
            aria-pressed={metric.filter ? workspaceTab === "matches" && metricFilter === metric.filter : workspaceTab === metric.tab}
            onClick={() => metric.filter ? showMetric(metric.filter) : metric.tab ? setWorkspaceTab(metric.tab) : undefined}
          >
            <strong>{data ? metric.value : "–"}</strong>
            <span>{metric.label}</span>
          </button>
        ))}
      </div>

      {error ? <div className="message-banner message-error" role="alert">{error}</div> : null}
      {data && (dossierQueue.length > 0 || waiting.length > 0) && <section className="sc-operation-priority" aria-label="Việc cần theo dõi">
        {dossierQueue.length > 0 && <button type="button" className="text-button" onClick={() => visitFocus({ tab:"cases" })}>Mở {dossierQueue.length} hồ sơ cần xử lý →</button>}
        {waiting.slice(0, 2).map((blocker,index) => {
          const match = matchById.get(blocker.matchId ?? "");
          const focus = blockerFocus(blocker,match);
          return <div key={index}><strong>{blockerText(blocker)}</strong> <span>{matchTitle(match,teamNames)} · Hết hạn: {dateTime(blocker.deadlineAt!)}</span>
            {focus && <button type="button" className="text-button" onClick={() => visitFocus(focus)}>Xem →</button>}
          </div>;
        })}
      </section>}

      <nav className="step7-workspace-tabs" aria-label="Phân hệ điều hành giải">
        {workspaceTabs.map(([id, label]) => {
          const count = id === "cases" ? dossierQueue.length
            : id === "reports" ? data?.stats.missingReports ?? 0
              : id === "history" ? dossierHistory.length
                : null;
          return (
            <button type="button" key={id} className={workspaceTab === id ? "active" : ""} aria-current={workspaceTab === id ? "page" : undefined} onClick={() => setWorkspaceTab(id)}>
              {label}{count != null && count > 0 ? <span className="step7-tab-count">{count}</span> : null}
            </button>
          );
        })}
      </nav>

      {loading && !data ? <p className="loading-state">Đang tải dữ liệu điều hành…</p> : null}

      {workspaceTab === "matches" && data ? (
        <section className="step7-match-list" aria-label="Danh sách trận đấu">
          {hasMultipleStages ? (
            <nav className="step7-match-stage-tabs" aria-label="Giai đoạn thi đấu">
              <button type="button" className={activeMatchStage === "GROUP" ? "active" : ""} aria-pressed={activeMatchStage === "GROUP"} onClick={() => { setMatchStageFilter("GROUP"); setGroupFilter(""); setRoundFilter(""); }}>
                Vòng bảng <span>{data.matches.filter((match) => match.stage === "GROUP").length}</span>
              </button>
              <button type="button" className={activeMatchStage === "KNOCKOUT" ? "active" : ""} aria-pressed={activeMatchStage === "KNOCKOUT"} onClick={() => { setMatchStageFilter("KNOCKOUT"); setGroupFilter(""); setRoundFilter(""); }}>
                Vòng loại trực tiếp <span>{data.matches.filter((match) => match.stage === "KNOCKOUT").length}</span>
              </button>
            </nav>
          ) : null}
          <div className="match-admin-filters">
            <label className="field">Tìm đội bóng
              <input value={teamSearch} onChange={(event) => setTeamSearch(event.target.value)} placeholder="Nhập tên đội…" />
            </label>
            <label className="field">Vòng đấu
              <select value={roundFilter} onChange={(event) => setRoundFilter(event.target.value)}>
                <option value="">Tất cả vòng đấu</option>
                {rounds.map((round) => <option key={round} value={round}>{round}</option>)}
              </select>
            </label>
            {activeMatchStage === "GROUP" && groups.length ? (
              <label className="field">Bảng đấu
                <select value={groupFilter} onChange={(event) => setGroupFilter(event.target.value)}>
                  <option value="">Tất cả bảng</option>
                  {groups.map((group) => <option key={group} value={group}>{group}</option>)}
                </select>
              </label>
            ) : null}
            <label className="field">Ngày thi đấu
              <input type="date" value={dateFilter} onChange={(event) => setDateFilter(event.target.value)} />
            </label>
            <label className="field">Sân
              <select value={venueFilter} onChange={(event) => setVenueFilter(event.target.value)}>
                <option value="">Tất cả sân</option>
                {venues.map((venue) => <option key={venue} value={venue}>{venue}</option>)}
              </select>
            </label>
            <label className="field">Trạng thái trận
              <select value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value); setMetricFilter("all"); }}>
                <option value="">Tất cả trạng thái</option>
                {Object.entries(statusText).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
          </div>
          {filteredMatches.length ? (
            <div className="step7-round-groups">
              <p className="step7-match-count">{filteredMatches.length} trận trong {activeMatchStage === "KNOCKOUT" ? "vòng loại trực tiếp" : hasMultipleStages ? "vòng bảng" : "giải đấu"}</p>
              {roundGroups.map((group) => (
                <details className="step7-round-group" key={group.key} open>
                  <summary>
                    <span><strong>{group.title}</strong><small>{activeMatchStage === "KNOCKOUT" ? "Vòng loại trực tiếp" : group.matches[0]?.groupName ?? "Vòng đấu"}</small></span>
                    <span className="step7-round-stats">
                      <b>{group.matches.length} trận</b>
                      <span>{group.completed} hoàn tất</span>
                      {group.activeOrNeedsAttention ? <span className="needs-attention">{group.activeOrNeedsAttention} đang đấu / cần xử lý</span> : null}
                    </span>
                  </summary>
                  <div className="match-admin-table-wrap">
                    <table className="data-table step7-match-table">
                      <thead><tr><th>Vòng đấu</th><th>Hai đội</th><th>Giờ · sân</th><th>Kết quả</th><th>Trạng thái · Việc còn thiếu</th><th>Thao tác</th></tr></thead>
                      <tbody>
                        {group.matches.map((match) => (
                          <tr key={match.id}>
                            <td><strong>{roundName(match)}</strong>{match.leg ? <small>Lượt {match.leg}</small> : null}</td>
                            <td><div className="step7-match-team-pair"><TeamIdentity match={match} side="home" names={teamNames} /><span className="step7-match-vs">vs</span><TeamIdentity match={match} side="away" names={teamNames} /></div></td>
                            <td>{displayDate(match.matchDate)}<small>{match.venue ?? "Chưa xác định sân"}</small></td>
                            <td>{match.status === "IN_PROGRESS" && liveScores.has(match.id)
                              ? <><strong>{liveScores.get(match.id)!.homeScore}–{liveScores.get(match.id)!.awayScore}</strong><small>Tỷ số trên sân</small></>
                              : match.homeScore != null && match.awayScore != null
                              ? <><strong>{match.homeScore + (match.homeExtraTimeScore ?? 0)}–{match.awayScore + (match.awayExtraTimeScore ?? 0)}</strong><small>{match.resultStatus === "APPROVED" ? "Chính thức" : "Chờ công nhận"}</small></>
                              : match.resolved ? "Đã có quyết định" : "Chưa có kết quả"}{match.homePenaltyScore != null && match.awayPenaltyScore != null ? <small>Luân lưu {match.homePenaltyScore}–{match.awayPenaltyScore}</small> : null}</td>
                            <td><span className={`status-pill status-${matchWorkStatus(match).tone}`}>{statusText[match.status] ?? "Chưa cập nhật"}</span>
                              {(() => {
                                const work = matchWorkStatus(match);
                                return <div className={`step7-match-work-status is-${work.tone}`}>
                                  <strong>{work.title}</strong>
                                  <small>{work.detail}</small>
                                  {work.action === "SCHEDULE" && (onGoToSchedule || onReschedule) ? <button type="button" className="text-button" onClick={() => onGoToSchedule ? onGoToSchedule() : onReschedule?.(match.id)}>Quay lại lập lịch →</button> : null}
                                  {work.action === "REFEREE" && onGoToReferee ? <button type="button" className="text-button" onClick={onGoToReferee}>Quay lại phân công trọng tài →</button> : null}
                                </div>;
                              })()}
                            </td>
                            <td><button className="sc-button sc-button-secondary" type="button" onClick={() => openMatch(match.id)}>Xem chi tiết</button></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </details>
              ))}
            </div>
          ) : <div className="empty-state step7-empty"><h3>Không có trận phù hợp</h3><p>Thay đổi bộ lọc để xem lại danh sách trận của giải.</p></div>}
        </section>
      ) : null}

      {workspaceTab === "cases" && data ? <>{renderDossiers(false)}{["REPORT","COMPLAINT","APPEAL","CORRECTION"].includes(historyKind) ? <MatchOperationsPanel key={`${tournamentId}:case:${historyKind}`} mode="btc" initialFocus={panelFocus?.kind === historyKind ? panelFocus : null} activePanel={({REPORT:"reports",COMPLAINT:"complaints",APPEAL:"appeals",CORRECTION:"corrections"} as Record<string,BtcOperationsPanel>)[historyKind]} tournaments={[{ id: tournamentId, name: tournamentName }]} teamNames={teamNames} onNotice={(message)=>{onNotice(message);void refresh();}} matchLookup={new Map((data.matches ?? []).map((match) => [match.id, match]))}/> : null}</> : null}

      {workspaceTab === "cases" ? rosterRequests : null}
      {workspaceTab === "discipline" && data ? <TournamentDisciplineSection data={data} teamNames={teamNames} refresh={refresh} onNotice={onNotice}/> : null}

      {workspaceTab === "reports"
        ? <MatchOperationsPanel
          key={`${tournamentId}:${workspaceTab}`}
          mode="btc"
          activePanel={workspaceTab as BtcOperationsPanel}
          initialFocus={panelFocus?.tab === "reports" ? panelFocus : null}
          tournaments={[{ id: tournamentId, name: tournamentName }]}
          teamNames={teamNames}
          onNotice={(message)=>{onNotice(message);void refresh();}}
          matchLookup={new Map((data?.matches ?? []).map((match) => [match.id, match]))}
        />
        : null}

      {workspaceTab === "history" && data ? renderDossiers(true) : null}

      <Modal open={Boolean(selectedHistory)} title="Hồ sơ và lịch sử quyết định" description={selectedHistory?dossierText[selectedHistory.kind]??selectedHistory.kind:undefined} className="step7-record-modal" eyebrow="LỊCH SỬ XỬ LÝ" onClose={()=>setSelectedHistory(null)}>
        {selectedHistory?<div className="step7-record-detail">
<dl className="step7-overview-grid"><div><dt>Trạng thái bản ghi</dt><dd>{dossierStateText[selectedHistory.state]??selectedHistory.state}</dd></div><div><dt>Người xử lý / gửi</dt><dd>{selectedHistory.submittedBy ? "Đã ghi nhận trong hồ sơ" : "Theo hồ sơ"}</dd></div><div><dt>Thời gian</dt><dd>{selectedHistory.createdAt?displayDate(selectedHistory.createdAt):"—"}</dd></div><div><dt>Trận liên quan</dt><dd>{data?.matches.find(match => match.id === selectedHistory.matchId) ? `${teamName(data.matches.find(match => match.id === selectedHistory.matchId)!,"home",teamNames)} – ${teamName(data.matches.find(match => match.id === selectedHistory.matchId)!,"away",teamNames)}` : "Trận liên quan chưa xác định"}</dd></div></dl>
          <section className="step7-detail-card">
            <h3>Nội dung sự việc</h3>
            <p>{selectedHistory.description || "Xem dữ liệu hồ sơ gốc bên dưới."}</p>
          </section>
          {selectedHistory.evidence?<details><summary>Minh chứng / ghi chú đã tiếp nhận</summary><pre className="step7-evidence-text">{typeof selectedHistory.evidence==="string"?selectedHistory.evidence:JSON.stringify(selectedHistory.evidence,null,2)}</pre></details>:null}
          <section className="step7-detail-card">
            <h3>Quyết định và căn cứ</h3>
            <p><strong>{selectedHistory.decision ?? "Theo trạng thái xử lý"}</strong></p>
            <p>{selectedHistory.basis ?? "Hồ sơ cũ chưa ghi căn cứ riêng."}</p>
          </section>
          <details><summary>Dữ liệu trước và sau khi xử lý</summary><pre className="step7-evidence-text">{JSON.stringify({truoc:selectedHistory.before,sau:selectedHistory.after},null,2)}</pre></details>
          <p className="form-help">Lịch sử được bảo toàn. Bản ghi đã ghi nhận không tự khẳng định mọi ảnh hưởng của quyết định đã hoàn tất.</p>
        </div>:null}
      </Modal>

      {data && selected ? (
        <Modal
          open={drawerOpen}
          title={`${teamName(selected, "home", teamNames)} – ${teamName(selected, "away", teamNames)}`}
          description={`${selected.round ?? selected.groupName ?? "Trận đấu"} · ${statusText[selected.status] ?? selected.status} · ${displayDate(selected.matchDate)}`}
          onClose={() => setDrawerOpen(false)}
          className="step7-match-drawer"
          eyebrow="CHI TIẾT TRẬN ĐẤU"
        >
          <div className="step7-detail-summary">
            <span className={selected.status === "CANCELLED" ? "status-pill step7-match-cancelled" : "status-pill"}>{statusText[selected.status] ?? selected.status}</span>
            <span>{selected.venue ?? "Chưa xác định sân"}</span>
            <span>{selected.crew.length ? selected.crew.map((member) => member.fullName).join(" · ") : "Chưa công bố tổ trọng tài"}</span>
          </div>
          {detailError ? <div className="message-banner message-error" role="alert">{detailError}</div> : null}
          {error ? <div className="message-banner message-error" role="alert">{error}</div> : null}
          {selected.status === "POSTPONED" && detail && !detail.clock.actualStartedAt && onReschedule && detail.administration.decisions[0]?.action !== "REPLAY" ? (
            <section className="step7-case-section">
              <h3>Đã hoãn · Cần rà soát lịch</h3>
              <p>Lưu lịch mới và công bố trước khi các bên sử dụng giờ, sân mới.</p>
              <div><button type="button" className="sc-button sc-button-primary"
                disabled={!detail.administration.synchronization.complete}
                onClick={() => onReschedule(selected.id)}>Lập lịch lại</button></div>
              {!detail.administration.synchronization.complete && <p role="status">Đang chờ đồng bộ quyết định hoãn.</p>}
            </section>
          ) : null}
          <nav className="match-admin-tabs step7-detail-tabs" aria-label="Thông tin chi tiết trận">
            {detailTabs.map(([id, label]) => <button key={id} type="button" className={detailTab === id ? "active" : ""} aria-current={detailTab === id ? "page" : undefined} onClick={() => setDetailTab(id)}>{label}</button>)}
          </nav>

          {!detail && !detailError ? <p className="loading-state">Đang tải chi tiết trận…</p> : null}
          {detail && detailTab === "overview" ? (
            <div className="match-admin-content step7-detail-content">
              <dl className="step7-overview-grid">
                <div><dt>Kết quả chính thức</dt><dd>{selected.resultStatus === "APPROVED" ? `${selected.homeScore ?? 0}–${selected.awayScore ?? 0}` : "Chưa xác nhận"}</dd></div>
                <div><dt>Giải / giai đoạn</dt><dd>{tournamentName} · {selected.groupName ?? selected.stage ?? "—"}</dd></div>
                <div><dt>Sân</dt><dd>{selected.venue ?? "Chưa xác định"}{selected.venueLocation ? ` · ${selected.venueLocation}` : ""}</dd></div>
                <div><dt>Lịch</dt><dd>{selected.scheduleStatus === "PUBLISHED" ? "Đã công bố" : "Chưa công bố"}{selected.hasLockedSchedule ? " · Đã khóa" : ""}</dd></div>
                <div><dt>Đồng hồ</dt><dd>{detail.clock.isRunning ? "Đang chạy" : detail.clock.actualEndedAt ? "Đã dừng" : detail.clock.phase === "NOT_STARTED" ? "Chưa bắt đầu" : "Đang tạm dừng"} · {detail.clock.phase}</dd></div>
                <div><dt>Đồng bộ quyết định</dt><dd>{detail.administration.synchronization.complete ? "Đã đồng bộ" : "Đang chờ xử lý"}</dd></div>
              </dl>
              <p>BTC theo dõi và xử lý ngoại lệ; không điều khiển đồng hồ, diễn biến hoặc xác nhận chuyên môn thay trọng tài.</p>
              {["FINISHED", "VERIFIED", "LOCKED"].includes(selected.status)
                ? <MatchDemoTimePanel matchId={selected.id} organizer refresh={invalidate} disabled={busy} actions={["COMPLAINT_END"]} />
                : null}
              {rulesError ? <div className="message-banner message-error" role="alert">{rulesError}</div> : null}
              {activeCaseActions.includes("FORFEIT") && !focusedCase ? (
                <div className="step7-explicit-action">
                  <h3>Ghi nhận đội bỏ cuộc / không có mặt</h3>
                  <p>Chỉ tạo hồ sơ cho trận đang chọn. Chưa có quyết định xử thua hay thay đổi tỷ số cho đến khi BTC xem xét hồ sơ theo điều lệ.</p>
                  <label className="field">Đội liên quan
                    <select value={incidentTeamId} onChange={(event) => setIncidentTeamId(event.target.value)}>
                      <option value="">Chọn đội</option>
{[selected.homeTeamId, selected.awayTeamId].filter((id): id is string => Boolean(id)).map((id) => <option key={id} value={id}>{teamNames.get(id) ?? "Đội liên quan"}</option>)}
                    </select>
                  </label>
                  <label className="field">Xác minh / lý do
                    <textarea rows={3} maxLength={4000} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Ghi nhận xác minh tại sân và căn cứ liên quan…" />
                  </label>
                  <button className="sc-button sc-button-secondary" type="button" disabled={busy || !incidentTeamId || description.trim().length < 5} onClick={() => void addIncident("TEAM_ABSENT")}>Ghi nhận hồ sơ bỏ cuộc</button>
                </div>
              ) : null}
            </div>
          ) : null}

          {detail && detailTab === "lineups" ? (
            <div className="match-admin-content step7-detail-content">
              <div className="match-admin-two-teams">
                {(["home", "away"] as const).map(side => {
                  const teamId = side === "home" ? selected.homeTeamId : selected.awayTeamId;
                  const lineup = detail.lineups.filter(player => player.teamId === teamId);
                  return <section key={side} className="step7-lineup">
                    <h3>{detail.teams[side]?.name ?? teamName(selected, side, teamNames)}</h3>
                    {!lineup.length && <p>Chưa có đội hình hiển thị.</p>}
                    {[true, false].map(starting => {
                      const players = lineup.filter(player => player.isStarting === starting);
                      return players.length > 0 && <div key={String(starting)}>
                        <h4>{starting ? "Đá chính" : "Dự bị"} <span>{players.length}</span></h4>
                        <ul>{players.map(player => <li key={player.id}>
                          <span className="step7-shirt-number">{player.jerseyNumber ?? "—"}</span>
                          <strong>{player.fullName}</strong>
                          {player.position && <span>{player.position}</span>}
                        </li>)}</ul>
                      </div>;
                    })}
                  </section>;
                })}
              </div>
            </div>
          ) : null}

          {detail && detailTab === "events" ? (
            <div className="match-admin-content step7-detail-content">
              {detail.events.length > 0 && <ol className="step7-event-list">{detail.events.map(event => (
                <li key={event.id}>
                  <span className="step7-event-minute">{event.minute == null ? "—" : `${event.minute}′`}</span>
                  <div>
                    <strong>{eventText[event.eventType] ?? "Diễn biến"}</strong>
                    {event.playerName && <span> · {event.playerName}</span>}
                    {event.description && <p>{event.description}</p>}
                  </div>
                </li>
              ))}</ol>}
              {!detail.events.length ? <p>Chưa có diễn biến được ghi nhận.</p> : null}
            </div>
          ) : null}

          {detail && detailTab === "crew" ? (
            <div className="match-admin-content step7-detail-content">
              <section className="step7-detail-card">
                <h3>Tổ trọng tài</h3>
                {selected.crew.length ? <ul className="step7-crew-list">{selected.crew.map((member, index) => (
                  <li key={`${member.position}-${index}`}>
                    <strong>{member.fullName}</strong>
                    <span>{crewPositionText[member.position] ?? member.position}</span>
                    {member.isFinalAuthority && <span className="step7-crew-authority">Quyền xác nhận cuối</span>}
                  </li>
                ))}</ul> : <p>Chưa công bố tổ trọng tài.</p>}
              </section>
            </div>
          ) : null}

          {detail && detailTab === "report" ? (
            <div className="match-admin-content step7-detail-content">
              {detail.report ? <>
                <dl className="step7-overview-grid">
                  <div><dt>Trạng thái</dt><dd>{dossierStateText[detail.report.status] ?? detail.report.status}</dd></div>
                  <div><dt>Tỷ số hiệp một</dt><dd>{detail.report.homeScoreAtHalfTime ?? "—"}–{detail.report.awayScoreAtHalfTime ?? "—"}</dd></div>
                  <div><dt>Khán giả</dt><dd>{detail.report.attendance ?? "—"}</dd></div>
                  <div><dt>Thời tiết</dt><dd>{detail.report.weather ?? "Chưa ghi nhận"}</dd></div>
                </dl>
                <section className="step7-detail-card"><h3>Ghi chú biên bản</h3><p>{detail.report.notes || "Không có ghi chú."}</p></section>
                {detail.report.submissionSnapshots?.map((snapshot, index) => <details key={`${snapshot.submittedAt}-${index}`}><summary>Lần nộp {index + 1} · {displayDate(snapshot.submittedAt)}</summary><p>Đội hình: {snapshot.lineups.length} · Diễn biến: {snapshot.events.length}</p></details>)}
              </> : <p>Chưa có biên bản. Quyết định hành chính không tạo biên bản thi đấu giả.</p>}
            </div>
          ) : null}

          {detail && detailTab === "related" ? (
            <div className="match-admin-content step7-detail-content">
              {focusedCase ? (
                <section className="step7-case-decision">
                  <div className="step7-case-section">
                    <span className="eyebrow">A · THÔNG TIN VI PHẠM</span>
                    <h3>{incidentText[focusedCase.kind] ?? focusedCase.kind}</h3>
                    <p>{focusedCase.description}</p>
                    <dl className="step7-case-facts">
                      <div><dt>Trận</dt><dd>{teamName(selected, "home", teamNames)} – {teamName(selected, "away", teamNames)}</dd></div>
<div><dt>Đội liên quan</dt><dd>{lockedCaseTeamId ? teamNames.get(lockedCaseTeamId) ?? "Đội liên quan" : "Chưa xác định trong hồ sơ"}</dd></div>
<div><dt>Thời điểm ghi nhận</dt><dd>{displayDate(focusedCase.created_at)}</dd></div>
<div><dt>Người lập hồ sơ</dt><dd>Đã ghi nhận trong hồ sơ</dd></div>
                      <div><dt>Căn cứ hiện có</dt><dd>{String(parseEvidence(focusedCase.evidence)?.rule ?? "Theo mô tả và chứng cứ đính kèm")}</dd></div>
                    </dl>
                    {focusedCase.evidence ? <details><summary>Xem chứng cứ / snapshot</summary><pre>{focusedCase.evidence}</pre></details> : <p>Chưa có chứng cứ đính kèm.</p>}
                    {typeof parseEvidence(focusedCase.evidence)?.playerId==='string'?<p><strong>Cầu thủ liên quan:</strong> {data?.dossiers.playerNames[String(parseEvidence(focusedCase.evidence)?.playerId)]??String(parseEvidence(focusedCase.evidence)?.playerId)}</p>:null}
                    {typeof parseEvidence(focusedCase.evidence)?.occurredAt==='string'?<p><strong>Thời điểm phát sinh:</strong> {displayDate(String(parseEvidence(focusedCase.evidence)?.occurredAt))}</p>:null}
                    {typeof parseEvidence(focusedCase.evidence)?.proposedAction==='string'?<p><strong>Đề xuất của người gửi:</strong> {String(parseEvidence(focusedCase.evidence)?.proposedAction)}</p>:null}
                    {(detail.administration.supplements??[]).filter(item=>item.case_id===focusedCase.id).map(item=><details key={item.id} open><summary>Trọng tài bổ sung · {displayDate(item.created_at)}</summary><p style={{whiteSpace:'pre-wrap'}}>{item.description}</p>{item.evidence?<pre className="step7-evidence-text">{item.evidence}</pre>:null}</details>)}
                    {noShowCase && detail.administration.policyMissing.lineupNoShowForfeit
                      ? <p className="message-banner message-warning">Điều lệ riêng về xử thua khi không nộp đội hình chưa được phê duyệt và công bố. QĐ11 không áp dụng.</p>
                      : null}
                    {noShowCase && bothTeamsNoShow(focusedCase)
                      ? <p className="message-banner message-warning">Cả hai đội đều chưa nộp danh sách; không thể tự suy diễn một đội bị xử thua.</p>
                      : null}
                    {qd11Case ? <p className="message-banner message-info">Đây là hồ sơ QĐ11: danh sách hợp lệ đã được kiểm tra và chuyển sau thời gian chờ. Hệ thống đối chiếu số lượng tối thiểu từ snapshot điều lệ, không dùng căn cứ “không nộp đội hình”.</p> : null}
                  </div>
                  <div className="step7-case-section">
                    <span className="eyebrow">B · LỊCH SỬ VÀ CĂN CỨ</span>
                    <ol className="step7-case-timeline">
                      <li><strong>Giờ thi đấu</strong><span>{displayDate(selected.matchDate)}</span></li>
                      {evidenceTimeline(focusedCase).map((entry) => <li key={`${entry.label}-${entry.value}`}><strong>{entry.label}</strong><span>{entry.value}</span></li>)}
                      <li><strong>Chuyển hồ sơ</strong><span>{displayDate(focusedCase.created_at)}</span></li>
                    </ol>
                  </div>
                  <div className="step7-case-section">
                    <span className="eyebrow">C · QUYẾT ĐỊNH CỦA BTC</span>
                    {caseAllowedActions.length ? <>
                      <label className="field">Phương án phù hợp với hồ sơ và quyền hiện có
                        <select value={caseAction} onChange={(event) => setCaseAction(event.target.value)}>
                          <option value="">Chọn phương án</option>
                          {caseAllowedActions.map((action) => <option key={action} value={action}>{decisionText[action] ?? action}</option>)}
                        </select>
                      </label>
                      {caseAction === "FORFEIT" ? <>
                        {lockedCaseTeamId
? <p><strong>Đội vi phạm:</strong> {teamNames.get(lockedCaseTeamId) ?? "Đội liên quan"} · lấy từ hồ sơ trọng tài</p>
                          : <label className="field">Đội bị xử lý
                            <select value={forfeitingTeamId} onChange={(event) => setForfeitingTeamId(event.target.value)}>
                              <option value="">Chọn đội</option>
{[selected.homeTeamId, selected.awayTeamId].filter((id): id is string => Boolean(id)).map((id) => <option key={id} value={id}>{teamNames.get(id) ?? "Đội liên quan"}</option>)}
                            </select>
                          </label>}
                        {rulesError ? <p className="form-error" role="alert">{rulesError}</p> : null}
                        {forfeitScores(effectiveRules) ? <p className="message-banner message-info">Tỷ số theo điều lệ: {forfeitingTeamId === selected.homeTeamId ? forfeitScores(effectiveRules)!.loser : forfeitScores(effectiveRules)!.winner}–{forfeitingTeamId === selected.homeTeamId ? forfeitScores(effectiveRules)!.winner : forfeitScores(effectiveRules)!.loser}. Không thể sửa tỷ số tại đây.</p>
                          : <p className="message-banner message-warning">Chưa đọc được tỷ số xử thua hợp lệ từ điều lệ áp dụng; không thể ban hành quyết định xử thua.</p>}
                      </> : null}
                      <label className="field">Căn cứ xử lý
                        <textarea rows={2} maxLength={4000} value={basis} onChange={(event) => setBasis(event.target.value)} />
                      </label>
                      <label className="field">{caseAction === "REQUEST_EVIDENCE" ? "Yêu cầu bổ sung / giải trình" : "Lý do quyết định"}
                        <textarea rows={3} maxLength={4000} value={reason} onChange={(event) => setReason(event.target.value)} />
                      </label>
                      <button className="sc-button sc-button-primary" type="button" disabled={busy || !caseAction || basis.trim().length < 5 || reason.trim().length < 10 || caseAction === "FORFEIT" && (!forfeitingTeamId || !forfeitScores(effectiveRules))} onClick={() => void resolveIncident()}>
                        {busy ? "Đang lưu…" : caseAction === "REQUEST_EVIDENCE" ? "Gửi yêu cầu bổ sung" : "Xác nhận quyết định"}
                      </button>
                    </> : <p className="message-banner message-warning">Không có phương án nào được phép theo trạng thái hiện tại hoặc điều lệ đã công bố. Hồ sơ vẫn mở để BTC tiếp tục theo dõi.</p>}
                    {detail.administration.synchronization.pending.length ? <p className="message-banner message-warning">Đồng bộ còn chờ: {detail.administration.synchronization.pending.map((item) => item.target).join(", ")}</p> : null}
                  </div>
                </section>
              ) : null}

              {selected.preparationIssues > 0 ? <BtcPreparationPanel matchId={selected.id} focusIssueId={panelFocus?.kind === "PREPARATION" ? panelFocus.dossierId : undefined}
                onChanged={() => { invalidate(); onNotice("Đã cập nhật hồ sơ chuẩn bị trận."); }} /> : null}
              {pauseError ? <p className="form-error" role="alert">{pauseError}</p> : null}
              {pauseRequests.filter(request => request.status === "PENDING")
                .sort((a,b) => Number(b.id === panelFocus?.dossierId) - Number(a.id === panelFocus?.dossierId)).map((request) => (
                <article className={`step7-pause-request${request.id === panelFocus?.dossierId ? " sc-focused-dossier" : ""}`} key={request.id}>
                  <strong>Yêu cầu tạm dừng · {displayDate(request.createdAt)}</strong>
                  <p>{request.reason}</p>
<small>Yêu cầu đã được ghi nhận trong hồ sơ</small>
                  <div className="button-row">
                    <button className="sc-button sc-button-primary" type="button" disabled={busy} onClick={() => void reviewPause(request, "APPROVED")}>Chấp thuận hoãn</button>
                    <button className="sc-button sc-button-secondary" type="button" disabled={busy} onClick={() => void reviewPause(request, "REJECTED")}>Từ chối</button>
                  </div>
                </article>
              ))}

              <section className="step7-case-section">
                <span className="eyebrow">HỒ SƠ CỦA TRẬN</span>
                {currentCaseRows.map((row) => row.incident ? <button key={row.key} className={`step7-case-list-item ${row.incident.id === focusedCaseId ? "selected" : ""}`} type="button" onClick={() => setFocusedCaseId(row.incident!.id)}>
                  <strong>{incidentText[row.incident.kind] ?? row.incident.kind} · {row.incident.resolved_at ? "Đã xử lý" : "Đang mở"}</strong>
                  <span>{row.incident.description}</span>
                  <small>{displayDate(row.incident.created_at)}</small>
                </button> : null)}
                {!currentCaseRows.some((row) => row.incident) ? <p>Chưa có hồ sơ sự cố chính thức cho trận này.</p> : null}
              </section>

              <section className="step7-new-incident">
                <button type="button" className="step7-disclosure-button" aria-expanded={newIncidentOpen} onClick={()=>setNewIncidentOpen(value=>!value)}><span>Ghi nhận sự việc mới cho trận này</span><span aria-hidden="true">{newIncidentOpen?"Đóng":"Mở form"}</span></button>
                {newIncidentOpen?<div className="step7-new-incident-form">
                <label className="field">Loại hồ sơ
                  <select value={kind} onChange={(event) => setKind(event.target.value)}>
                    {Object.entries(incidentText).filter(([value]) => !["PREPARATION_ISSUE", "PAUSE_REQUEST", "POSTPONED_MATCH", "PROJECTION_CONFLICT"].includes(value)).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </select>
                </label>
                {["TEAM_ABSENT", "WITHDRAWAL"].includes(kind) ? <label className="field">Đội liên quan
                  <select value={incidentTeamId} onChange={(event) => setIncidentTeamId(event.target.value)}>
                    <option value="">Chọn đội</option>
{[selected.homeTeamId, selected.awayTeamId].filter((id): id is string => Boolean(id)).map((id) => <option key={id} value={id}>{teamNames.get(id) ?? "Đội liên quan"}</option>)}
                  </select>
                </label> : null}
                <label className="field">Mô tả / xác minh
                  <textarea rows={3} maxLength={4000} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Ghi nhận sự việc; không tự kết luận xử thua." />
                </label>
                <label className="field">Chứng cứ / ghi chú
                  <textarea rows={2} maxLength={4000} value={evidence} onChange={(event) => setEvidence(event.target.value)} />
                </label>
                <button className="sc-button sc-button-secondary" type="button" disabled={busy || description.trim().length < 5 || ["TEAM_ABSENT", "WITHDRAWAL"].includes(kind) && !incidentTeamId} onClick={() => void addIncident()}>Lưu hồ sơ sự việc</button>
                </div>:null}
              </section>

              {detail.administration.decisions.length ? <section className="step7-case-section">
                <h3>Lịch sử quyết định của trận</h3>
                <ol className="step7-decision-list">{detail.administration.decisions.map(decision => (
                  <li key={decision.id}>
                    <header><strong>{decisionText[decision.action] ?? decision.action}</strong><span>{displayDate(decision.created_at)}</span></header>
                    <p><strong>Căn cứ:</strong> {decision.basis}</p>
                    <p><strong>Lý do:</strong> {decision.reason}</p>
                  </li>
                ))}</ol>
              </section> : null}
            </div>
          ) : null}
        </Modal>
      ) : null}
    </section>
  );
}
