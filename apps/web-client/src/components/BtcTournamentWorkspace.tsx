import { TournamentDemoTimeButton } from "./TournamentDemoTimeButton";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  getTournament,
  getTournaments,
  getTournamentWorkflowState,
  updateTournamentWorkflowStep,
  getTournamentRegistrations,
  getTournamentWithdrawalRequests,
  getTournamentRegistrationReviewSummary,
  getDrawManagement,
  getManagedTournamentFixtures,
  getAllMatches,
  getManagedTournamentSchedules,
  getTournamentOperationsSummary,
  updateTournament,
  startTournamentOperations,
  completeTournamentOperations,
  type Tournament,
  type TournamentCreateInput,
} from "../api/competition";
import type { Institution } from "../api/institutions";
import { NOTIFICATION_REALTIME_EVENT } from "../api/client";
import { TournamentCreateForm } from "./TournamentCreateForm";
import { MatchAdministrationWorkspace } from "./MatchAdministrationWorkspace";
import type { Step7Focus } from "./Step7MatchAdministrationWorkspace";
import { DrawWorkflowPanel } from "./DrawWorkflowPanel";
import { FixtureDiagramPanel } from "./FixtureDiagramPanel";
import { Step6RefereeWorkspace } from "./Step6RefereeWorkspace";
import { TournamentDetailPanel } from "./TournamentDetailPanel";
import { TournamentWorkflowPanel } from "./TournamentWorkflowPanel";
import { BtcRosterRequests } from "./RegistrationChangeRequests";
import { RosterLockStep } from "./TournamentProgressSteps";
import { TournamentWrapUpStep } from "./TournamentWrapUpStep";
import { useDialog } from "./DialogProvider";
import { OfficialScheduleWorkspace } from "./OfficialScheduleWorkspace";
import { Modal } from "./Modal";
import { NavigationIcon } from "./AccountLayout";
import { getTournamentOperationReadiness } from "../api/matchOperationReadiness";
import type { TournamentOperationReadiness } from "@sfl/shared";

type AssignedTournament = { id: string; name: string; status: string; competitionFormat?: Tournament["competitionFormat"] };
type Tab = "current" | "mine";

type Props = {
  view?: Tab;
  onOpenMatch?: (matchId: string) => void;
  assignedTournaments: AssignedTournament[];
  institutions: Institution[];
  userInstitutionId: string | null;
  creating: boolean;
  onCreateTournament: (input: TournamentCreateInput) => Promise<void>;
  teamNames: Map<string, string>;
  onNotice: (message: string) => void;
  operatorName?: string;
  onOpenSection: (tournamentId: string, section: "matches" | "standings") => void;
};

const visibleStatuses = [
  "OPEN_REGISTRATION",
  "REGISTRATION_CLOSED",
  "ROSTER_LOCKED",
  "PREPARING",
  "IN_PROGRESS",
  "PAUSED",
  "COMPLETED",
  "CANCELLED",
];
const statusNames: Record<string, string> = {
  OPEN_REGISTRATION: "Mở đăng ký",
  REGISTRATION_CLOSED: "Đóng đăng ký",
  ROSTER_LOCKED: "Khóa danh sách",
  PREPARING: "Chuẩn bị",
  IN_PROGRESS: "Đang diễn ra",
  PAUSED: "Tạm dừng",
  COMPLETED: "Đã kết thúc",
  CANCELLED: "Đã hủy",
  DRAFT: "Bản nháp",
};

function tournamentDate(value: string | null): number {
  if (!value) return 0;
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? 0 : parsed;
}

function maximumStepForStatus(status: string): number {
  if (status === "DRAFT") return 1;
  if (status === "OPEN_REGISTRATION") return 2;
  if (status === "REGISTRATION_CLOSED") return 2;
  if (status === "ROSTER_LOCKED") return 5;
  if (status === "PREPARING") return 7;
  if (["IN_PROGRESS", "PAUSED", "COMPLETED"].includes(status)) return 8;
  return 1;
}

export function visibleWorkflowStep(step: number): number {
  if (step <= 1) return 1;
  if (step <= 3) return 2; // Legacy workflow position 3 is intentionally hidden.
  if (step === 4) return 3;
  if (step === 5) return 4;
  if (step === 6) return 5;
  if (step === 7) return 7;
  return 8;
}

function visibleDrawTestStep(step: number): number {
  return step >= 4 ? step - 1 : step;
}

function apiWorkflowStepForVisibleStep(step: number): number {
  if (step <= 2) return step;
  if (step === 3) return 4;
  if (step === 4) return 5;
  if (step === 5 || step === 6) return 6;
  return step;
}

async function getCompletedWorkflowSteps(tournament: Tournament): Promise<{
  completed: boolean[];
  registrationCount: number;
  pendingApplicationCount: number;
  pendingWithdrawalCount: number;
  pendingApprovalReviewCount: number;
  operationReadiness: TournamentOperationReadiness;
}> {
  const [registrationResult, withdrawalResult, reviewSummary] = await Promise.all([
    getTournamentRegistrations(tournament.id),
    getTournamentWithdrawalRequests(tournament.id),
    getTournamentRegistrationReviewSummary(tournament.id),
  ]);
  const pendingApplicationCount = registrationResult.registrations.filter((item) => ["PENDING", "NEEDS_SUPPLEMENT", "REVISION_REQUIRED", "WAITLIST", "CONFLICT_ADJUSTMENT_REQUIRED"].includes(item.status)).length;
  const step1 = tournament.status !== "DRAFT";
  const step2 = ["ROSTER_LOCKED", "PREPARING", "IN_PROGRESS", "PAUSED", "COMPLETED"].includes(tournament.status);
  const draw = await getDrawManagement(tournament.id);
  const step3 = draw.latestVersion?.status === "PUBLISHED";
  const fixtureResult = await getManagedTournamentFixtures(tournament.id);
  const latestDrawStages = fixtureResult.stages.filter((stage) => stage.drawVersionId === draw.latestVersion?.id);
  const step4 = latestDrawStages.length > 0 && latestDrawStages.every((stage) => stage.status === "PUBLISHED" && stage.matches.length > 0);
  const matchResult = await getAllMatches(tournament.id);
  const scheduleResult = await getManagedTournamentSchedules(tournament.id);
  const publishedSchedules = scheduleResult.schedules.filter((item) => item.status === "PUBLISHED");
  const scheduledMatchIds = new Set(publishedSchedules.map((item) => item.matchId));
  const step5 = matchResult.items.length > 0 && latestDrawStages.length > 0 && latestDrawStages.every((stage) => stage.status === "PUBLISHED")
    && matchResult.items.every((item) => scheduledMatchIds.has(item.id))
    && publishedSchedules.length >= matchResult.items.length;
  const { readiness: operationReadiness } = await getTournamentOperationReadiness(tournament.id);
  const step6 = operationReadiness.allAssignmentsPublished;
  const operations=await getTournamentOperationsSummary(tournament.id);
  const step7 = operations.stats.total > 0 && operations.stats.resolved===operations.stats.total && operations.stats.needsOrganizer===0 && operations.synchronization.pending===0 && operations.synchronization.disciplinePending===0;
  const step8 = tournament.status === "COMPLETED";
  return {
    completed: [step1, step2, step3, step4, step5, step6, step7, step8],
    registrationCount: registrationResult.registrations.length,
    pendingApplicationCount,
    pendingWithdrawalCount: withdrawalResult.withdrawalRequests.filter((item) => item.status === "PENDING" || item.status === "PROCESSING").length,
    pendingApprovalReviewCount: reviewSummary.pendingApprovalReviewCount,
    operationReadiness,
  };
}

export function BtcTournamentWorkspace({
  view,
  onOpenMatch,
  assignedTournaments,
  institutions,
  userInstitutionId,
  creating,
  onCreateTournament,
  teamNames,
  onNotice,
  operatorName,
  onOpenSection,
}: Props) {
  const [internalTab, setTab] = useState<Tab>("mine");
  const tab = view ?? internalTab;
  const [search, setSearch] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [scope, setScope] = useState<Tournament["scope"] | "">("");
  const [status, setStatus] = useState("");
  const [sortBy, setSortBy] = useState<"CREATED_AT" | "NAME" | "START_DATE">("CREATED_AT");
  const [institutionId, setInstitutionId] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [page, setPage] = useState(0);
  const [currentTournaments, setCurrentTournaments] = useState<Tournament[]>([]);
  const [currentTotal, setCurrentTotal] = useState(0);
  const [currentLoading, setCurrentLoading] = useState(false);
  const [currentError, setCurrentError] = useState<string | null>(null);
  const [managedTournaments, setManagedTournaments] = useState<Tournament[]>([]);
  const [managedLoading, setManagedLoading] = useState(false);
  const [managedError, setManagedError] = useState<string | null>(null);
  const [selectedCurrentId, setSelectedCurrentId] = useState("");
  const [selectedManagedId, setSelectedManagedId] = useState("");
  const [manageTournamentId, setManageTournamentId] = useState(() => new URLSearchParams(window.location.search).get("manageTournament") ?? "");
  const managedContext = useRef(manageTournamentId);
  managedContext.current = manageTournamentId;
  const workflowLoadSequence = useRef(0);
  const schedulingTransitionTarget = useRef<string | null>(null);
  const assignmentPublicationTarget = useRef("");
  const [managedSummaries, setManagedSummaries] = useState<Record<string, { registrationCount: number; currentStep: number }>>({});
  const [createOpen, setCreateOpen] = useState(false);
  const [workflowStep, setWorkflowStep] = useState(1);
  // The API stores the same step number for scheduling and referee assignment.
  // Keep those views separate so a progress refresh cannot change the open tab.
  const [schedulingView, setSchedulingView] = useState<{ tournamentId: string; step: 5 | 6 } | null>(null);
  const [rescheduleTarget, setRescheduleTarget] = useState<{ tournamentId: string; matchId: string } | null>(null);
const [step7Focus, setStep7Focus] = useState<Step7Focus | null>(null);
  const [returnToWrapUp, setReturnToWrapUp] = useState(false);
  useEffect(() => { setStep7Focus(null); setReturnToWrapUp(false); setSchedulingView(null); }, [manageTournamentId]);
  const [workflowLoading, setWorkflowLoading] = useState(false);
  const [completedSteps, setCompletedSteps] = useState<boolean[]>(Array(8).fill(false));
  const [operationReadiness, setOperationReadiness] = useState<TournamentOperationReadiness | null>(null);
  const [maxUnlockedStep, setMaxUnlockedStep] = useState(1);
  const currentStep = schedulingView?.tournamentId === manageTournamentId
    ? Math.min(schedulingView.step, maxUnlockedStep)
    : workflowStep;
  const viewedWorkflowStep = useRef(currentStep);
  viewedWorkflowStep.current = currentStep;
  const [workflowRevision, setWorkflowRevision] = useState(0);
  const [workflowLoadedTournamentId, setWorkflowLoadedTournamentId] = useState("");
  const [registrationCount, setRegistrationCount] = useState(0);
  const [approvedRosterOpen, setApprovedRosterOpen] = useState(false);
  const [workflowBlockers, setWorkflowBlockers] = useState({ pendingApplications: 0, pendingWithdrawals: 0, pendingApprovalReviews: 0 });

  const managedTournament = managedTournaments.find((item) => item.id === manageTournamentId) ?? null;

  useEffect(() => {
    if (view === "current") { setManageTournamentId(""); setCreateOpen(false); }
    if (view === "mine") setManageTournamentId(new URLSearchParams(window.location.search).get("manageTournament") ?? "");
  }, [view]);

  useEffect(() => {
    const refresh = () => setWorkflowRevision((revision) => revision + 1);
    window.addEventListener(NOTIFICATION_REALTIME_EVENT, refresh);
    return () => window.removeEventListener(NOTIFICATION_REALTIME_EVENT, refresh);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => setAppliedSearch(search.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    if (tab !== "current") return;
    let active = true;
    setCurrentLoading(true);
    setCurrentError(null);
    getTournaments({
      statuses: status ? [status] : visibleStatuses,
      search: appliedSearch || undefined,
      scope: scope || undefined,
      institutionId: institutionId || undefined,
      fromDate: fromDate || undefined,
      toDate: toDate || undefined,
      sortBy,
      sortOrder: sortBy === "CREATED_AT" ? "DESC" : "ASC",
      limit: 20,
      offset: page * 20,
    }).then(({ items, total }) => {
      if (!active) return;
      setCurrentTournaments(items);
      setCurrentTotal(total);
      setSelectedCurrentId((current) =>
        items.some((tournament) => tournament.id === current) ? current : "",
      );
    }).catch((error: unknown) => {
      if (active) setCurrentError(error instanceof Error ? error.message : "Không tải được giải hiện hành.");
    }).finally(() => {
      if (active) setCurrentLoading(false);
    });
    return () => { active = false; };
  }, [appliedSearch, fromDate, institutionId, page, scope, sortBy, status, tab, toDate, workflowRevision]);

  useEffect(() => {
    let active = true;
    setManagedLoading(true);
    setManagedError(null);
    Promise.all(assignedTournaments.map(async (item) =>
      (await getTournament(item.id)).tournament,
    )).then((items) => {
      if (!active) return;
      setManagedTournaments(items);
      setSelectedManagedId((current) =>
        items.some((tournament) => tournament.id === current) ? current : items[0]?.id ?? "",
      );
    }).catch((error: unknown) => {
      if (active) setManagedError(error instanceof Error ? error.message : "Không tải được giải do bạn quản lý.");
    }).finally(() => {
      if (active) setManagedLoading(false);
    });
    return () => { active = false; };
  }, [assignedTournaments, workflowRevision]);

  useEffect(() => {
    let active = true;
    Promise.all(managedTournaments.map(async (tournament) => {
      const [registrationResult, workflowResult] = await Promise.all([
        getTournamentRegistrations(tournament.id),
        getTournamentWorkflowState(tournament.id),
      ]);
      return [tournament.id, { registrationCount: registrationResult.registrations.length, currentStep: workflowResult.workflow.currentStep }] as const;
    })).then((entries) => { if (active) setManagedSummaries(Object.fromEntries(entries)); })
      .catch(() => { if (active) setManagedSummaries({}); });
    return () => { active = false; };
  }, [managedTournaments, workflowRevision]);

  const selectedCurrent = currentTournaments.find((item) => item.id === selectedCurrentId) ?? null;
  const filteredManaged = useMemo(() => managedTournaments.filter((tournament) => {
    const query = appliedSearch.toLocaleLowerCase("vi");
    const matchesSearch = !query ||
      tournament.name.toLocaleLowerCase("vi").includes(query) ||
      (tab === "current" && (tournament.organizerName ?? "").toLocaleLowerCase("vi").includes(query));
    const matchesScope = !scope || tournament.scope === scope;
    const matchesStatus = !status || tournament.status === status;
    const matchesInstitution = !institutionId || tournament.organizingInstitutionId === institutionId;
    const start = tournamentDate(tournament.startDate);
    const matchesFrom = !fromDate || (start > 0 && start >= Date.parse(`${fromDate}T00:00:00`));
    const matchesTo = !toDate || (start > 0 && start <= Date.parse(`${toDate}T23:59:59`));
    return matchesSearch && matchesScope && matchesStatus && matchesInstitution && matchesFrom && matchesTo;
  }).sort((a, b) => {
    if (sortBy === "NAME") return a.name.localeCompare(b.name, "vi");
    if (sortBy === "START_DATE") return tournamentDate(a.startDate) - tournamentDate(b.startDate);
    return 0;
  }), [appliedSearch, fromDate, institutionId, managedTournaments, scope, sortBy, status, toDate]);

  useEffect(() => {
    if (selectedManagedId && !filteredManaged.some((item) => item.id === selectedManagedId)) {
      setSelectedManagedId("");
    }
  }, [filteredManaged, selectedManagedId]);

  useEffect(() => {
    if (!manageTournamentId || managedTournament?.status !== "OPEN_REGISTRATION") return;
    let active = true;
    const refreshRegistrationState = async () => {
      try {
        const { tournament } = await getTournament(manageTournamentId);
        if (active && tournament.status !== "OPEN_REGISTRATION") {
          setManagedTournaments((items) => items.map((item) => item.id === tournament.id ? tournament : item));
        }
      } catch { /* A transient refresh failure must not interrupt ongoing review work. */ }
    };
    const timer = window.setInterval(() => void refreshRegistrationState(), 15_000);
    return () => { active = false; window.clearInterval(timer); };
  }, [manageTournamentId, managedTournament?.status]);

  const pageCount = Math.max(1, Math.ceil(currentTotal / 20));
  useEffect(() => {
    if (!manageTournamentId || !managedTournament) return;
    let active = true;
    const sequence = ++workflowLoadSequence.current;
    const isCurrent = () => active && sequence === workflowLoadSequence.current && managedContext.current === manageTournamentId;
    // Refresh progress in place for the same tournament. Unmounting an already
    // loaded step would discard its selected match, tab and in-progress form.
    setWorkflowLoadedTournamentId((loadedId) => loadedId === manageTournamentId ? loadedId : "");
    setWorkflowLoading(true);
    setManagedError(null);
    Promise.all([getTournamentWorkflowState(manageTournamentId), getCompletedWorkflowSteps(managedTournament)])
      .then(async ([{ workflow }, completion]) => {
        if (!isCurrent()) return;
        const workflowCompletion = [...completion.completed];
        const prerequisiteMaximum = !workflowCompletion[2] ? 3 : !workflowCompletion[3] ? 4 : workflowCompletion[6] ? 8 : completion.operationReadiness.canOpenOperations ? 7 : !workflowCompletion[4] ? 5 : 6;
        const maxUnlocked = Math.min(maximumStepForStatus(managedTournament.status), prerequisiteMaximum);
        setCompletedSteps(workflowCompletion);
        setOperationReadiness(completion.operationReadiness);
        setRegistrationCount(completion.registrationCount);
        setWorkflowBlockers({
          pendingApplications: completion.pendingApplicationCount,
          pendingWithdrawals: completion.pendingWithdrawalCount,
          pendingApprovalReviews: completion.pendingApprovalReviewCount,
        });
        setMaxUnlockedStep(maxUnlocked);
        // A successful publication owns navigation until its fresh readiness
        // and workflow write finish. A notification refresh must not undo it.
        if (assignmentPublicationTarget.current === manageTournamentId || schedulingTransitionTarget.current === manageTournamentId) return;
        let nextStep = visibleWorkflowStep(workflow.currentStep);
        // Step 3 used to be a standalone roster-lock screen. Roster lock now
        // lives inside registration review (step 2), so normalize saved state.
        if (managedTournament.status === "REGISTRATION_CLOSED" && nextStep >= 3) nextStep = 2;
        if (workflow.currentStep === 3) nextStep = managedTournament.status === "ROSTER_LOCKED" ? 3 : 2;
        if (workflow.currentStep === 6 && workflowCompletion[4]) nextStep = 6;
        const selectedStep = Math.min(nextStep, maxUnlocked);
        const selectedApiStep = apiWorkflowStepForVisibleStep(selectedStep);
        if (selectedApiStep > workflow.currentStep) await updateTournamentWorkflowStep(manageTournamentId, selectedApiStep);
        if (!isCurrent()) return;
        setWorkflowStep(selectedStep);
        setWorkflowLoadedTournamentId(manageTournamentId);
      })
      .catch((error: unknown) => { if (isCurrent()) setManagedError(error instanceof Error ? error.message : "Không tải được tiến độ quy trình."); })
      .finally(() => { if (isCurrent()) setWorkflowLoading(false); });
    return () => { active = false; };
  }, [manageTournamentId, managedTournament?.status, workflowRevision]);

  function noticeAndRefreshWorkflow(message: string) {
    onNotice(message);
    setWorkflowRevision((revision) => revision + 1);
  }

  function noticeAndRefreshAssignments(message: string) {
    onNotice(message);
    if (!manageTournamentId) return;
    void getTournamentOperationReadiness(manageTournamentId).then(({ readiness }) => {
      if (managedContext.current !== manageTournamentId) return;
      setOperationReadiness(readiness);
      setCompletedSteps(current => current.map((value, index) => index === 5 ? readiness.allAssignmentsPublished : value));
      setMaxUnlockedStep(current => readiness.canOpenOperations ? Math.max(current, 7) : Math.min(current, 6));
    }).catch(error => { if (managedContext.current === manageTournamentId) setManagedError(error instanceof Error ? error.message : "Không tải được trạng thái phân công."); });
  }

  async function assignmentsPublished() {
    if (!manageTournamentId) return;
    ++workflowLoadSequence.current;
    assignmentPublicationTarget.current = manageTournamentId;
    const isCurrent = () => assignmentPublicationTarget.current === manageTournamentId && managedContext.current === manageTournamentId;
    setWorkflowLoading(true);
    setManagedError(null);
    onNotice("Đã công bố phân công trọng tài. Đang cập nhật tiến độ giải.");
    try {
      const { readiness } = await getTournamentOperationReadiness(manageTournamentId);
      if (!isCurrent()) return;
      setOperationReadiness(readiness);
      setCompletedSteps(current => current.map((value, index) => index === 5 ? readiness.allAssignmentsPublished : value));
      setMaxUnlockedStep(current => readiness.canOpenOperations ? Math.max(current, 7) : Math.min(current, 6));
      if (readiness.canOpenOperations) {
        await updateTournamentWorkflowStep(manageTournamentId, apiWorkflowStepForVisibleStep(7));
        if (!isCurrent()) return;
        setWorkflowStep(7);
        setSchedulingView(null);
      }
      // Reconcile every workflow indicator from the persisted server state.
      assignmentPublicationTarget.current = "";
      setWorkflowRevision(revision => revision + 1);
    } catch (error) {
      if (isCurrent()) setManagedError(`Phân công đã công bố, nhưng chưa cập nhật được tiến độ: ${error instanceof Error ? error.message : "Vui lòng tải lại tiến độ giải."}`);
    } finally {
      if (managedContext.current === manageTournamentId) setWorkflowLoading(false);
      if (assignmentPublicationTarget.current === manageTournamentId) assignmentPublicationTarget.current = "";
    }
  }

  async function changeTournamentStatus(status: string) {
    if (!managedTournament) return;
    const { tournament } = status === "IN_PROGRESS"
      ? await startTournamentOperations(managedTournament.id)
      : status === "COMPLETED"
        ? await completeTournamentOperations(managedTournament.id,crypto.randomUUID())
        : await updateTournament(managedTournament.id, { status });
    setManagedTournaments((items) => items.map((item) => item.id === tournament.id ? tournament : item));
  }

  function showSchedulingStep(step: 5 | 6) {
    setSchedulingView({ tournamentId: manageTournamentId, step });
  }

  async function selectWorkflowStep(step: number) {
    if (!manageTournamentId || workflowLoadedTournamentId !== manageTournamentId || step < 1) return;
    if (step > maxUnlockedStep) return;
    if (step === 5) return advanceToSchedulingStep();
    if (step === 6) { showSchedulingStep(6); return; }
    setWorkflowLoading(true);
    setManagedError(null);
    try {
      const { workflow } = await updateTournamentWorkflowStep(manageTournamentId, apiWorkflowStepForVisibleStep(step));
      if (managedContext.current !== manageTournamentId) return;
      setWorkflowStep(visibleWorkflowStep(workflow.currentStep));
      setSchedulingView(null);
    } catch (error) {
      setManagedError(error instanceof Error ? error.message : "Không lưu được bước đang chọn.");
    } finally { setWorkflowLoading(false); }
  }

  function returnToCompletion() {
    setStep7Focus(null);
    setReturnToWrapUp(false);
    void selectWorkflowStep(8);
  }

  async function openFixturesAfterLiveDraw() {
    if (!manageTournamentId) return;
    setWorkflowLoading(true);
    setManagedError(null);
    try {
      // Persist the destination before reload so the refreshed workspace reads
      // Step 4 back and revalidates the published draw through the backend.
      await updateTournamentWorkflowStep(manageTournamentId, apiWorkflowStepForVisibleStep(4));
      window.location.reload();
    } catch (error) {
      setManagedError(error instanceof Error
        ? `Kết quả đã công bố, nhưng chưa chuyển được sang Sơ đồ thi đấu: ${error.message}`
        : "Kết quả đã công bố, nhưng chưa chuyển được sang Sơ đồ thi đấu. Hãy thử nút chuyển bước.");
      setWorkflowLoading(false);
    }
  }

  async function advanceToSchedulingStep() {
    const tournamentId = manageTournamentId;
    if (!tournamentId || schedulingTransitionTarget.current === tournamentId) return;
    if (completedSteps[4]) {
      showSchedulingStep(5);
      return;
    }
    schedulingTransitionTarget.current = tournamentId;
    ++workflowLoadSequence.current;
    setWorkflowLoading(true);
    setManagedError(null);
    try {
      // Publication may have succeeded on another tab, or the previous attempt
      // may have changed the status but failed before saving the workflow step.
      const { tournament } = await getTournament(tournamentId);
      if (managedContext.current !== tournamentId) return;
      const readyTournament = tournament.status === "ROSTER_LOCKED"
        ? (await updateTournament(tournamentId, { status: "PREPARING" })).tournament
        : tournament;
      if (managedContext.current !== tournamentId) return;
      await updateTournamentWorkflowStep(tournamentId, apiWorkflowStepForVisibleStep(5));
      if (managedContext.current !== tournamentId) return;
      ++workflowLoadSequence.current;
      setManagedTournaments(items => items.map(item => item.id === tournamentId ? readyTournament : item));
      showSchedulingStep(5);
      setMaxUnlockedStep((current) => Math.max(current, 5));
      setCompletedSteps((current) => {
        const next = [...current];
        next[3] = true;
        return next;
      });
      setWorkflowRevision((revision) => revision + 1);
    } catch (error) {
      if (managedContext.current !== tournamentId) return;
      ++workflowLoadSequence.current;
      setMaxUnlockedStep((current) => Math.max(current, 5));
      setManagedError(error instanceof Error ? `Sơ đồ đã công bố, nhưng chưa hoàn tất chuyển sang Lập lịch: ${error.message}` : "Sơ đồ đã công bố, nhưng chưa hoàn tất chuyển sang Lập lịch.");
    } finally {
      if (schedulingTransitionTarget.current === tournamentId) schedulingTransitionTarget.current = null;
      if (managedContext.current === tournamentId) setWorkflowLoading(false);
    }
  }

  function markSchedulePublished() {
    if (!manageTournamentId || managedContext.current !== manageTournamentId) return;
    ++workflowLoadSequence.current;
    setCompletedSteps((values) => values.map((value, index) => index === 4 ? true : value));
    setMaxUnlockedStep((value) => Math.max(value, 6));
    if (viewedWorkflowStep.current === 5) showSchedulingStep(6);
    setWorkflowRevision((revision) => revision + 1);
  }

  const workflowSteps = [
    { number: 1, workflowStep: 1, completionIndex: 0, icon: "✦", title: "Thông tin & điều lệ" },
    { number: 2, workflowStep: 2, completionIndex: 1, icon: "♧", title: "Xét duyệt & chốt danh sách" },
    { number: 3, workflowStep: 3, completionIndex: 2, icon: "⚄", title: "Bốc thăm & chia bảng" },
    { number: 4, workflowStep: 4, completionIndex: 3, icon: "⌗", title: "Sơ đồ thi đấu" },
    { number: 5, workflowStep: 5, completionIndex: 4, icon: "◷", title: "Lập lịch thi đấu" },
    { number: 6, workflowStep: 6, completionIndex: 5, icon: "⚑", title: "Phân công trọng tài" },
    { number: 7, workflowStep: 7, completionIndex: 6, icon: "▣", title: "Điều hành giải đấu" },
    { number: 8, workflowStep: 8, completionIndex: 7, icon: "★", title: "Tổng kết giải đấu" },
  ];
  if (tab === "mine" && manageTournamentId && managedTournament) {
    const workflowReady = workflowLoadedTournamentId === manageTournamentId;
    const currentManaged = [{ id: managedTournament.id, name: managedTournament.name, status: managedTournament.status, competitionFormat: managedTournament.competitionFormat, rules: managedTournament.rules }];
    const completedThrough = workflowSteps.filter((step) => completedSteps[step.completionIndex] ?? false).length;
    const registrationPeriod = (managedTournament.registrationPeriods ?? []).slice().sort((a, b) => a.startDate.localeCompare(b.startDate))[0];
    const registrationStart = registrationPeriod?.startDate;
    const registrationEnd = registrationPeriod?.endDate;
    const competitionFormatName = managedTournament.competitionFormat === "ROUND_ROBIN" ? "Vòng tròn"
      : managedTournament.competitionFormat === "KNOCKOUT" ? "Loại trực tiếp"
        : managedTournament.competitionFormat === "GROUP_AND_KNOCKOUT" ? "Vòng bảng · loại trực tiếp" : "Chưa thiết lập thể thức";
    return <div className={`btc-managed-tournament ${currentStep === 7 ? "btc-managed-tournament-step7" : ""}${currentStep === 8 ? " btc-managed-tournament-step8" : ""}`}>
      <div className="btc-managed-toolbar">
        <button type="button" className="text-button" onClick={() => { setManageTournamentId(""); const url = new URL(window.location.href); url.searchParams.delete("manageTournament"); window.history.replaceState({}, "", url); }}>← Quay lại Giải đấu của tôi</button>
        <span className="status-pill">{statusNames[managedTournament.status] ?? managedTournament.status}</span>
      </div>
      <section className="panel data-panel btc-managed-overview">
        <header className="btc-overview-header">
          <div className="btc-overview-title"><span className="eyebrow">KHÔNG GIAN ĐIỀU HÀNH GIẢI</span><h1>{managedTournament.name}</h1><p>{managedTournament.location ?? "Địa điểm chưa cập nhật"} <span aria-hidden="true">·</span> {managedTournament.startDate ? new Date(managedTournament.startDate).toLocaleDateString("vi-VN") : "Chưa có ngày bắt đầu"}{managedTournament.endDate ? ` — ${new Date(managedTournament.endDate).toLocaleDateString("vi-VN")}` : ""}</p></div>
          <div className="btc-overview-completion"><strong>{completedThrough}<span> / 8</span></strong><span>giai đoạn hoàn thành</span><div className="btc-workflow-progress" role="progressbar" aria-label="Tiến độ quy trình" aria-valuemin={0} aria-valuemax={8} aria-valuenow={completedThrough}><span style={{ width: `${completedThrough * (100 / 8)}%` }} /></div><small>{Math.round(completedThrough * (100 / 8))}% hoàn tất</small></div>
        </header>
        <div className="btc-overview-facts" aria-label="Thông tin giải đấu">
          <div><span aria-hidden="true"><NavigationIcon name="teams" /></span><strong>{registrationCount}</strong><small>Đội đăng ký</small></div>
          <div><span aria-hidden="true"><NavigationIcon name="teams" /></span><strong>{managedTournament.maxTeams}</strong><small>Tối đa đội</small></div>
          <div><span aria-hidden="true"><NavigationIcon name="teams" /></span><strong>{managedTournament.minTeams ?? 2}</strong><small>Tối thiểu đội</small></div>
          <div><span aria-hidden="true"><NavigationIcon name="trophy" /></span><strong>{competitionFormatName}</strong><small>Thể thức thi đấu</small></div>
          {registrationStart || registrationEnd ? <div><span aria-hidden="true"><NavigationIcon name="calendar" /></span><strong>{registrationStart ? new Date(registrationStart).toLocaleDateString("vi-VN") : "—"} – {registrationEnd ? new Date(registrationEnd).toLocaleDateString("vi-VN") : "—"}</strong><small>Thời gian đăng ký</small></div> : null}
        </div>
        <nav className="btc-workflow-stepper" aria-label="Quy trình quản lý giải đấu">
          {workflowSteps.map((step, index) => {
            const locked = !workflowReady || step.workflowStep > maxUnlockedStep;
            const complete = completedSteps[step.completionIndex] ?? false;
            const active = currentStep === step.workflowStep;
            const lastUnlockedNumber = workflowSteps.filter((item) => item.workflowStep <= maxUnlockedStep).at(-1)?.number ?? 1;
            const destinationStep = step.workflowStep;
            return <button key={step.workflowStep} type="button" className={`btc-workflow-step ${active ? "active" : ""} ${complete ? "complete" : ""} ${locked ? "locked" : ""}`} disabled={locked || workflowLoading} title={locked ? `Đang khóa: hoàn tất bước ${lastUnlockedNumber} trước` : step.title} aria-current={active ? "step" : undefined} onClick={() => void selectWorkflowStep(destinationStep)}>
              <span className="btc-workflow-step-icon">{locked ? "🔒" : complete ? "✓" : step.number}</span><strong>{step.title}</strong><small>{locked ? "Đang khóa" : complete ? "Hoàn thành" : step.number === 6 && operationReadiness ? `Đã công bố ${operationReadiness.stats.published}/${operationReadiness.stats.total}` : step.number === 7 && operationReadiness ? `${operationReadiness.stats.ready} chuẩn bị · ${operationReadiness.stats.inProgress} đang thi đấu` : active ? "Đang thực hiện" : "Chưa hoàn thành"}</small>
              {index < workflowSteps.length - 1 ? <i className="btc-workflow-connector" aria-hidden="true" /> : null}
            </button>;
          })}
        </nav>
        {workflowReady && operationReadiness && (currentStep === 6 || currentStep === 7) ? <p className="message-banner message-info" role="status">
          {operationReadiness.stats.unassigned} chưa phân công · {operationReadiness.stats.draft} bản nháp · {operationReadiness.stats.published} đã công bố · {operationReadiness.stats.needsReview} cần kiểm tra · {operationReadiness.stats.ready} đủ điều kiện chuẩn bị · {operationReadiness.stats.inProgress} đang thi đấu · {operationReadiness.stats.finished} đã kết thúc trận.
        </p> : null}
        {workflowLoading ? <p className="muted">Đang tải hoặc lưu bước hiện tại…</p> : null}
        {managedError ? <p className="form-error" role="alert">{managedError}</p> : null}
        {workflowReady && ["OPEN_REGISTRATION", "REGISTRATION_CLOSED"].includes(managedTournament.status) && !completedSteps[1] ? <p className="message-banner message-info" role="status">
          Bước <strong>Duyệt đội</strong> chưa sẵn sàng chốt danh sách:
          {managedTournament.status === "OPEN_REGISTRATION" ? " đăng ký vẫn đang mở; hãy đóng đăng ký trước." : ""}
          {workflowBlockers.pendingApplications > 0 ? ` Còn ${workflowBlockers.pendingApplications} hồ sơ chưa có quyết định cuối.` : ""}
          {workflowBlockers.pendingWithdrawals ? ` Còn ${workflowBlockers.pendingWithdrawals} yêu cầu rút đội.` : ""}
          {workflowBlockers.pendingApprovalReviews ? ` Còn ${workflowBlockers.pendingApprovalReviews} yêu cầu xem xét lại.` : ""}
          {" "}Vào mục <strong>Duyệt đội</strong> để xử lý hồ sơ. Khi còn suất, cần hoàn tất xét duyệt hàng chờ trước khi chốt; chỉ chốt dưới mức tối đa khi không còn hồ sơ chưa xử lý.
        </p> : null}
      </section>
      <section className="btc-workflow-content" aria-live="polite">
        {!workflowReady ? <p className={managedError ? "form-error" : "loading-state"} role={managedError ? "alert" : "status"}>{managedError ? `Không tải được dữ liệu quy trình: ${managedError}` : "Đang xác minh quyền và tải tiến độ của giải này…"}</p> : null}
        {workflowReady ? <>
        {currentStep === 1 ? <><TournamentDemoTimeButton tournamentId={managedTournament.id} action="REGISTRATION_OPEN" revision={managedTournament.status} onChanged={() => noticeAndRefreshWorkflow("Đã đến mốc nhận đăng ký. Dùng nút công bố giải nếu giải còn là bản nháp.")} /><WorkflowStatusAction tournament={managedTournament} targetStatus="OPEN_REGISTRATION" label="Công bố giải và mở đăng ký" disabled={managedTournament.status !== "DRAFT"} onStatusChange={changeTournamentStatus} onNotice={noticeAndRefreshWorkflow} /><TournamentDetailPanel key={`step1-${managedTournament.id}`} tournamentId={managedTournament.id} institutions={institutions} canManage onNotice={noticeAndRefreshWorkflow} onClose={() => setManageTournamentId("")} /></> : null}
        {currentStep === 2 ? <><RegistrationControlTest tournament={managedTournament} onTournamentChange={(tournament) => setManagedTournaments((items) => items.map((item) => item.id === tournament.id ? tournament : item))} onNotice={noticeAndRefreshWorkflow} /><TournamentWorkflowPanel key={`step2-${managedTournament.id}`} mode="btc" assignedTournaments={currentManaged} onNotice={noticeAndRefreshWorkflow} onViewApprovedRoster={() => setApprovedRosterOpen(true)} /><RosterLockStep tournament={managedTournament} open={approvedRosterOpen} onClose={() => setApprovedRosterOpen(false)} teamNames={teamNames} pendingWorkflowRequestCount={workflowBlockers.pendingWithdrawals + workflowBlockers.pendingApprovalReviews} onNotice={noticeAndRefreshWorkflow} onStatusChange={changeTournamentStatus} /></> : null}
          {currentStep === 3 ? <DrawWorkflowPanel key={`step3-${managedTournament.id}`} tournaments={[managedTournament]} onNotice={noticeAndRefreshWorkflow} onContinue={() => void selectWorkflowStep(4)} onLivePublished={openFixturesAfterLiveDraw} /> : null}
          {currentStep === 4 ? <FixtureDiagramPanel key={`step4-${managedTournament.id}`} tournaments={currentManaged} teamNames={teamNames} onNotice={noticeAndRefreshWorkflow} onContinue={advanceToSchedulingStep} onOpenPublicView={() => onOpenSection(managedTournament.id, "matches")} /> : null}
          {currentStep === 5 ? <OfficialScheduleWorkspace key={`step5-official-${managedTournament.id}`} tournamentId={managedTournament.id} tournamentName={managedTournament.name} competitionFormat={managedTournament.competitionFormat ?? "ROUND_ROBIN"} footballFormat={managedTournament.footballFormat ?? 7} startDate={managedTournament.startDate} endDate={managedTournament.endDate} regulation={managedTournament.rules ?? null} teamNames={teamNames} onNotice={onNotice} onPublished={markSchedulePublished}
            initialMatchId={rescheduleTarget?.tournamentId === managedTournament.id ? rescheduleTarget.matchId : undefined}
            onInitialMatchOpened={() => setRescheduleTarget(null)} /> : null}
          {currentStep === 6 ? <Step6RefereeWorkspace key={`step6-referees-${managedTournament.id}`} tournamentId={managedTournament.id} tournamentName={managedTournament.name} onNotice={noticeAndRefreshAssignments} onPublished={assignmentsPublished} onGoToSchedule={() => showSchedulingStep(5)} /> : null}
        {currentStep === 7 && returnToWrapUp ? <button className="text-button sc-operation-return" type="button" disabled={workflowLoading || maxUnlockedStep < 8} onClick={returnToCompletion}>← Quay lại kiểm tra điều kiện kết thúc</button> : null}
        {currentStep === 7 ? <MatchAdministrationWorkspace key={`step7-${managedTournament.id}`} tournamentId={managedTournament.id} tournamentName={managedTournament.name} teamNames={teamNames} onNotice={noticeAndRefreshWorkflow} onTournamentStart={()=>changeTournamentStatus("IN_PROGRESS")} initialFocus={step7Focus}
          onReschedule={(matchId) => { setRescheduleTarget({ tournamentId: managedTournament.id, matchId }); showSchedulingStep(5); }}
          onGoToSchedule={() => showSchedulingStep(5)}
          onGoToReferee={() => showSchedulingStep(6)}
          rosterRequests={<BtcRosterRequests tournamentId={managedTournament.id} teamNames={teamNames} onNotice={noticeAndRefreshWorkflow} />} /> : null}
        {currentStep === 8 ? <TournamentWrapUpStep tournament={managedTournament} onNotice={noticeAndRefreshWorkflow} onStatusChange={changeTournamentStatus} onGoToStep={(step, focus) => { setStep7Focus(focus ?? null); setReturnToWrapUp(step === 7); void selectWorkflowStep(step); }} /> : null}
        </> : null}
      </section>
    </div>;
  }

  function resetFilters() {
    setSearch("");
    setAppliedSearch("");
    setScope("");
    setStatus("");
    setInstitutionId("");
    setFromDate("");
    setToDate("");
    setPage(0);
  }

  return (
    <>
      <section className="panel data-panel btc-tournament-workspace">
        <div className="panel-heading panel-heading-wrap">
          <div>
            <p className="eyebrow">KHÔNG GIAN BAN TỔ CHỨC</p>
            <h2>{tab === "current" ? "Tất cả giải đấu" : "Giải đấu của tôi"}</h2>
          </div>
          <span className="muted">{tab === "mine" ? `${managedTournaments.length} giải của bạn` : `${currentTotal} giải đã công bố`}</span>
          {tab === "mine" ? <button type="button" className="primary-button" onClick={() => setCreateOpen((open) => !open)}>＋ Tạo giải đấu</button> : null}
        </div>

        {!view ? <div className="btc-tournament-tabs" role="tablist" aria-label="Danh sách giải đấu">
          <button
            type="button"
            role="tab"
            aria-selected={tab === "current"}
            className={tab === "current" ? "selected" : ""}
            onClick={() => { setTab("current"); setPage(0); setSelectedManagedId(""); }}
          >
            Tất cả giải đấu
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "mine"}
            className={tab === "mine" ? "selected" : ""}
            onClick={() => { setTab("mine"); setSelectedCurrentId(""); }}
          >
            Giải đấu của tôi
          </button>
        </div> : null}

        <div className="btc-tournament-filters">
          <label>
            <span>Tìm giải</span>
            <input value={search} onChange={(event) => { setSearch(event.target.value); setPage(0); }} placeholder={tab === "mine" ? "Tìm theo tên giải" : "Tên giải hoặc ban tổ chức"} />
          </label>
          <label>
            <span>Trường tổ chức</span>
            <select value={institutionId} onChange={(event) => { setInstitutionId(event.target.value); setPage(0); }}>
              <option value="">Tất cả trường</option>
              {institutions.map((institution) => (
                <option key={institution.id} value={institution.id}>{institution.name}</option>
              ))}
            </select>
          </label>
          <label>
            <span>Loại giải</span>
            <select value={scope} onChange={(event) => { setScope(event.target.value as Tournament["scope"] | ""); setPage(0); }}>
              <option value="">Tất cả</option>
              <option value="SINGLE_INSTITUTION">Cấp trường</option>
              <option value="INTER_SCHOOL">Liên trường</option>
            </select>
          </label>
          <label>
            <span>Trạng thái</span>
            <select value={status} onChange={(event) => { setStatus(event.target.value); setPage(0); }}>
              <option value="">Tất cả trạng thái</option>
              {Object.entries(statusNames).map(([value, label]) => (
                visibleStatuses.includes(value) ? <option key={value} value={value}>{label}</option> : null
              ))}
            </select>
          </label>
          <label>
            <span>Sắp xếp</span>
            <select value={sortBy} onChange={(event) => { setSortBy(event.target.value as typeof sortBy); setPage(0); }}>
              <option value="CREATED_AT">Mới cập nhật</option>
              <option value="NAME">Tên giải A–Z</option>
              <option value="START_DATE">Ngày thi đấu gần nhất</option>
            </select>
          </label>
          <label>
            <span>Từ ngày bắt đầu</span>
            <input type="date" value={fromDate} onChange={(event) => { setFromDate(event.target.value); setPage(0); }} />
          </label>
          <label>
            <span>Đến ngày bắt đầu</span>
            <input type="date" value={toDate} onChange={(event) => { setToDate(event.target.value); setPage(0); }} />
          </label>
          <button type="button" className="button button-secondary" onClick={resetFilters}>Đặt lại bộ lọc</button>
        </div>

        {tab === "mine" && createOpen ? <TournamentCreateForm
          institutions={institutions}
          userInstitutionId={userInstitutionId}
          isAdmin={false}
          disabled={creating}
          onSubmit={async (input) => { await onCreateTournament(input); setCreateOpen(false); }}
          onClose={() => setCreateOpen(false)}
        /> : null}

        {tab === "current" ? (
          <>
            <p className="btc-tournament-hint">Khu vực tra cứu công khai của BTC. Mở chi tiết để xem điều lệ, đội tham gia, lịch, kết quả và bảng xếp hạng; các thao tác điều hành nằm trong “Giải đấu của tôi”.</p>
            {currentError ? <p className="form-error" role="alert">{currentError}</p> : null}
            {currentLoading ? <p className="muted">Đang tải danh sách giải…</p> : currentTournaments.length ? (
              <div className="btc-tournament-list">
                {currentTournaments.map((tournament) => {
                  const school = institutions.find((item) => item.id === tournament.organizingInstitutionId);
                  return (
                    <button
                      type="button"
                      key={tournament.id}
                      className={`btc-tournament-row ${selectedCurrentId === tournament.id ? "selected" : ""}`}
                      onClick={() => setSelectedCurrentId(tournament.id)}
                    >
                      <span><strong>{tournament.name}</strong><small>{school?.name ?? "Trường tổ chức chưa ghi nhận"} · {tournament.scope === "SINGLE_INSTITUTION" ? "Cấp trường" : "Liên trường"}</small></span>
                      <span className="status-pill">{statusNames[tournament.status] ?? tournament.status}</span>
                      <span>{tournament.startDate ? new Date(tournament.startDate).toLocaleDateString("vi-VN") : "Chưa có ngày"}</span>
                      <span className="btc-view-action">Xem chi tiết →</span>
                    </button>
                  );
                })}
              </div>
            ) : !currentLoading ? <p className="muted">Không tìm thấy giải hiện hành phù hợp bộ lọc.</p> : null}
            {pageCount > 1 ? (
              <div className="btc-tournament-pagination">
                <button type="button" className="button button-secondary" disabled={page === 0} onClick={() => setPage((value) => Math.max(0, value - 1))}>Trước</button>
                <span>Trang {page + 1}/{pageCount}</span>
                <button type="button" className="button button-secondary" disabled={page + 1 >= pageCount} onClick={() => setPage((value) => value + 1)}>Tiếp</button>
              </div>
            ) : null}
            {selectedCurrent ? (
              <Modal open title="Chi tiết giải đấu" eyebrow="TRA CỨU GIẢI ĐẤU" className="public-tournament-modal shared-screen" onClose={() => setSelectedCurrentId("")}><TournamentDetailPanel
                publicTabs
                onOpenMatch={onOpenMatch}
                key={`current-${selectedCurrent.id}`}
                tournamentId={selectedCurrent.id}
                institutions={institutions}
                onClose={() => setSelectedCurrentId("")}
              /></Modal>
            ) : null}
          </>
        ) : (
          <>
            <p className="btc-tournament-hint">Các giải bạn tổ chức hoặc được phân công quản lý. Chọn “Quản lý giải đấu” để mở không gian của giải.</p>
            {managedError ? <p className="form-error" role="alert">{managedError}</p> : null}
            {managedLoading ? <p className="muted">Đang tải các giải được phân công…</p> : filteredManaged.length ? (
              <div className="btc-tournament-list">
                  {filteredManaged.map((tournament) => {
                  const school = institutions.find((item) => item.id === tournament.organizingInstitutionId);
                  return (
                    <article key={tournament.id} className={`btc-tournament-row ${selectedManagedId === tournament.id ? "selected" : ""}`}>
                      <span><strong>{tournament.name}</strong><small>{school?.name ?? "Trường tổ chức chưa ghi nhận"} · {tournament.scope === "SINGLE_INSTITUTION" ? "Cấp trường" : "Liên trường"}</small></span>
                      <span className="status-pill">{statusNames[tournament.status] ?? tournament.status}</span>
                      <span>{tournament.startDate ? new Date(tournament.startDate).toLocaleDateString("vi-VN") : "Chưa có ngày"}</span>
              <span className="btc-view-action">{managedSummaries[tournament.id]?.registrationCount ?? "—"} đội đăng ký · Bước {visibleWorkflowStep(managedSummaries[tournament.id]?.currentStep ?? 1)}/8</span>
                      <button type="button" className="button button-secondary" onClick={() => { setSelectedManagedId(tournament.id); setManageTournamentId(tournament.id); const url = new URL(window.location.href); url.searchParams.set("manageTournament", tournament.id); window.history.replaceState({}, "", url); }}>Quản lý giải đấu →</button>
                    </article>
                  );
                })}
              </div>
            ) : !managedLoading ? <p className="muted">{managedTournaments.length ? "Không tìm thấy giải do bạn tổ chức phù hợp bộ lọc." : "Bạn chưa được phân công quản lý giải đấu nào."}</p> : null}
          </>
        )}
      </section>
    </>
  );
}

function RegistrationControlTest(props: {
  tournament: Tournament;
  onTournamentChange: (tournament: Tournament) => void;
  onNotice: (message: string) => void;
}) {
  return <div className="button-row"><TournamentDemoTimeButton tournamentId={props.tournament.id} action="REGISTRATION_OPEN" revision={props.tournament.status} onChanged={() => props.onNotice("Đã đến mốc nhận đăng ký. Tiếp tục thao tác nghiệp vụ hiện có.")} /><TournamentDemoTimeButton tournamentId={props.tournament.id} action="REGISTRATION_CLOSE" revision={props.tournament.status} onChanged={() => props.onNotice("Đã hết hạn đăng ký. BTC tiếp tục xét duyệt hồ sơ và chốt danh sách theo điều kiện hiện có.")} /></div>;
}

function WorkflowStatusAction(props: {
  tournament: Tournament;
  targetStatus: string;
  label: string;
  disabled: boolean;
  onStatusChange: (status: string) => Promise<void>;
  onNotice: (message: string) => void;
}) {
  const copy: Record<string, { step: string; title: string; description: string }> = {
    OPEN_REGISTRATION: { step: "1", title: "Sẵn sàng công bố", description: "Kiểm tra thông tin, thời gian và điều lệ trước khi mở đăng ký." },
    PREPARING: { step: "4", title: "Chốt phương án thi đấu", description: "Chỉ chuyển sang xếp lịch sau khi đã công bố phương án chia bảng." },
    IN_PROGRESS: { step: "6", title: "Sẵn sàng khai mạc", description: "Chỉ bắt đầu khi mọi trận đã có lịch công bố và trọng tài được phân công." },
  };
  const actionCopy = copy[props.targetStatus] ?? { step: "", title: "Cập nhật trạng thái giải", description: "" };
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function submit() {
    setSaving(true); setError(null);
    try {
      await props.onStatusChange(props.targetStatus);
      props.onNotice(props.targetStatus === "OPEN_REGISTRATION" ? "Giải đã được công bố và mở đăng ký." : "Trạng thái giải đã được cập nhật.");
    } catch (err) { setError(err instanceof Error ? err.message : "Không cập nhật được trạng thái giải."); }
    finally { setSaving(false); }
  }
  if (props.tournament.status === "COMPLETED" || props.tournament.status === "CANCELLED") return null;
  if (props.targetStatus === "OPEN_REGISTRATION" && props.tournament.status !== "DRAFT") return null;
  if (props.targetStatus === "PREPARING" && props.tournament.status !== "ROSTER_LOCKED") return null;
  if (props.targetStatus === "IN_PROGRESS" && props.tournament.status !== "PREPARING") return null;
  const actionDisabled = props.disabled || saving;
  return <section className="panel data-panel workflow-phase-panel">
    <div className="panel-heading"><div><span className="eyebrow">BƯỚC {actionCopy.step}</span><h2>{actionCopy.title}</h2><p>{actionCopy.description}</p></div></div>
    {error ? <p className="form-error" role="alert">{error}</p> : null}
    <button type="button" className="primary-button" disabled={actionDisabled} onClick={() => void submit()}>{saving ? "Đang cập nhật…" : props.label}</button>
  </section>;
}
