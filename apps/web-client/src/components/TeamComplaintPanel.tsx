import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  createTournamentComplaint,
  getAllMatches,
  getPublishedTournamentTeams,
  getComplaintAppealStatus,
  getTournamentComplaints,
  getMyTeamRegistrations,
  submitComplaintAppeal,
  supplementTournamentComplaint,
  type Match,
  type Team,
  type Tournament,
  type TournamentComplaint,
} from "../api/competition";
import { ComplaintHistory } from "./ComplaintHistory";
import { AppealDecisionSummary } from "./AppealDecisionSummary";
import { useMatchFeedInvalidation } from "../hooks/useMatchFeedInvalidation";
import { dossierTextError } from "./administrationFormValidation";
import "./dossier-forms.css";
import "./team-complaints.css";
import {TeamDisciplineSummary} from './TeamDisciplineSummary';

type Props = {
  userId: string;
  teams: Team[];
  tournaments: Tournament[];
  onNotice: (message: string) => void;
  fixedScope?: { teamId: string; tournamentId: string };
};

const finalMatchStatuses = new Set(["FINISHED", "VERIFIED", "LOCKED", "CANCELLED"]);
const complaintTypes: Record<string, string> = {
  RESULT: "Kết quả trận đấu",
  REFEREE: "Công tác trọng tài",
  ELIGIBILITY: "Tư cách cầu thủ",
  DISCIPLINE: "Kỷ luật",
  OTHER: "Vấn đề khác liên quan đến trận",
};
const complaintStatusLabels: Record<TournamentComplaint["status"], string> = {
  PENDING: "Chờ BTC tiếp nhận",
  UNDER_REVIEW: "Đang xem xét",
  NEEDS_SUPPLEMENT: "Cần bổ sung hồ sơ",
  APPROVED: "Đã chấp thuận",
  REJECTED: "Không chấp thuận",
  CLOSED: "Đã đóng",
};
const appealStatusLabels = { PENDING: "Chờ BTC xem xét", APPROVED: "Chấp thuận xem xét lại", REJECTED: "Không chấp thuận" };
const emptyDraft = { description: "", evidence: "" };
type AppealStatus = Awaited<ReturnType<typeof getComplaintAppealStatus>>;

function formatDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat("vi-VN", {
    dateStyle: "medium", timeStyle: "short",
  }).format(date);
}

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

export function TeamComplaintPanel({ userId, teams, tournaments, onNotice, fixedScope }: Props) {
  const fixedTeamId = fixedScope?.teamId;
  const fixedTournamentId = fixedScope?.tournamentId;
  const captainTeams = useMemo(() => teams.filter((team) => team.captainId === userId && team.isActive), [teams, userId]);
  const [chosenTeamId, setTeamId] = useState("");
  const [chosenTournamentId, setTournamentId] = useState("");
  // The modal already has a registration from the signed-in team's list.
  // Still require the same active captain and keep endpoint authorization unchanged.
  const teamId = fixedTeamId ? captainTeams.find(team => team.id === fixedTeamId)?.id ?? "" : chosenTeamId;
  const tournamentId = fixedTournamentId ? (teamId ? fixedTournamentId : "") : chosenTournamentId;
  const [matches, setMatches] = useState<Match[]>([]);
  const [matchById, setMatchById] = useState(new Map<string, Match>());
  const [publishedTeamNames,setPublishedTeamNames]=useState<Record<string,string>>({});
  const [complaints, setComplaints] = useState<TournamentComplaint[]>([]);
  const [matchId, setMatchId] = useState("");
  const [complaintType, setComplaintType] = useState("RESULT");
  const [description, setDescription] = useState("");
  const [evidence, setEvidence] = useState("");
  const [appealDrafts, setAppealDrafts] = useState<Record<string, { description: string; evidence: string }>>({});
  const [supplementDrafts,setSupplementDrafts]=useState<Record<string,{description:string;evidence:string}>>({});
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const [registeredTournamentIds,setRegisteredTournamentIds]=useState<string[]>([]);
  const [scopeLoading,setScopeLoading]=useState(false);
  const [scopeError,setScopeError]=useState('');
  const [scopeRetry,setScopeRetry]=useState(0);
  const [touched,setTouched]=useState<Record<string,boolean>>({});
  const [statusFilter,setStatusFilter]=useState('');
  const [search,setSearch]=useState('');
  const [draftErrors,setDraftErrors]=useState<Record<string,string>>({});
  const [showCreate, setShowCreate] = useState(false);
  const [createError, setCreateError] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const [editMode, setEditMode] = useState<"appeal" | "supplement" | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [appealCheck, setAppealCheck] = useState<{ key: string; data?: AppealStatus; error?: string }>();
  const [appealRetry, setAppealRetry] = useState(0);
  const refreshEpoch=useRef(0);
  const viewHeading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (!fixedTeamId) setTeamId(current => captainTeams.some(team => team.id === current) ? current : captainTeams[0]?.id ?? "");
  }, [captainTeams, fixedTeamId]);

  useEffect(()=>{
    if (fixedTeamId) return;
    let active=true;
    ++refreshEpoch.current;
    setTournamentId('');setRegisteredTournamentIds([]);setMatches([]);setMatchById(new Map());setPublishedTeamNames({});setComplaints([]);setMatchId('');setLoading(false);
    setDescription('');setEvidence('');setTouched({});setAppealDrafts({});setSupplementDrafts({});setDraftErrors({});setError(null);setScopeError('');
    if(!teamId){setScopeLoading(false);return;}
    setScopeLoading(true);
    void getMyTeamRegistrations(teamId).then(data=>{
      if(!active)return;
      // Keep past/withdrawn registrations available for the team's dossier history.
      const ids=[...new Set(data.registrations.filter(item=>item.teamId===teamId).map(item=>item.tournamentId))];
      setRegisteredTournamentIds(ids);
    }).catch(cause=>{if(active)setScopeError(errorMessage(cause,'Không tải được giải đội đã đăng ký.'));}).finally(()=>{if(active)setScopeLoading(false);});
    return()=>{active=false;};
  },[fixedTeamId,teamId,scopeRetry]);

  const availableTournamentKey = tournaments.filter(item => registeredTournamentIds.includes(item.id)).map(item => item.id).join("|");
  useEffect(() => {
    if (fixedTournamentId) return;
    const ids = availableTournamentKey.split("|").filter(Boolean);
    setTournamentId(current => ids.includes(current) ? current : ids[0] ?? "");
  }, [availableTournamentKey, fixedTournamentId]);

  useEffect(() => {
    setDescription(""); setEvidence(""); setTouched({}); setDraftErrors({}); setStatusFilter(""); setSearch("");
    setShowCreate(false); setCreateError(""); setSelectedId(""); setEditMode(null); setShowHistory(false); setAppealCheck(undefined);
  }, [teamId, tournamentId]);

  const refresh = useCallback(async (showLoading=true) => {
    const epoch=++refreshEpoch.current;
    if (!teamId || !tournamentId) {
      setMatches([]); setComplaints([]); setMatchId(""); setLoading(false);
      return;
    }
    if(showLoading)setLoading(true);
    setError(null);
    try {
      const [matchResponse, complaintResponse, teamResponse] = await Promise.all([
        getAllMatches(tournamentId),
        getTournamentComplaints(tournamentId, teamId),
        getPublishedTournamentTeams(tournamentId),
      ]);
      if(epoch!==refreshEpoch.current)return;
      const ownFinalMatches = matchResponse.items
        .filter((match) => finalMatchStatuses.has(match.status) && [match.homeTeamId, match.awayTeamId].includes(teamId))
        .sort((a, b) => (b.matchDate ?? "").localeCompare(a.matchDate ?? ""));
      setMatches(ownFinalMatches);
      setMatchById(new Map(matchResponse.items.map(match => [match.id, match])));
      setPublishedTeamNames(Object.fromEntries(teamResponse.teams.map(team=>[team.id,team.name])));
      setMatchId((current) => ownFinalMatches.some((match) => match.id === current) ? current : ownFinalMatches[0]?.id ?? "");
      setComplaints(complaintResponse.complaints);
    } catch (cause) {
      if(epoch===refreshEpoch.current)setError(errorMessage(cause, "Không tải được khiếu nại của đội. Vui lòng thử lại."));
    } finally {
      if(epoch===refreshEpoch.current)setLoading(false);
    }
  }, [teamId, tournamentId, revision]);

  useEffect(() => { void refresh(); }, [refresh]);
  const refreshLive=useCallback(()=>{void refresh(false);},[refresh]);
  useMatchFeedInvalidation(refreshLive);
  useEffect(()=>{const timer=window.setInterval(refreshLive,30000);return()=>window.clearInterval(timer);},[refreshLive]);

  const selectedComplaint = complaints.find(item => item.id === selectedId && item.teamId === teamId && item.tournamentId === tournamentId);
  const complaintDetailId = selectedComplaint?.id;
  const appealKey = selectedComplaint ? `${selectedComplaint.id}:${selectedComplaint.version}:${appealRetry}` : "";
  const currentAppealCheck = appealCheck?.key === appealKey ? appealCheck : undefined;
  const availability = currentAppealCheck?.data?.availability;
  const appeal = currentAppealCheck?.data?.appeal;

  useEffect(() => {
    if (!complaintDetailId) return;
    let active = true;
    let checking = false;
    async function checkAppeal(id: string) {
      if (checking) return;
      checking = true;
      try {
        const data = await getComplaintAppealStatus(id);
        if (active) setAppealCheck({ key: appealKey, data });
      } catch (cause) {
        if (active) setAppealCheck({ key: appealKey, error: errorMessage(cause, "Không kiểm tra được trạng thái kháng nghị.") });
      } finally {
        checking = false;
      }
    }
    void checkAppeal(complaintDetailId);
    const timer = window.setInterval(() => void checkAppeal(complaintDetailId), 30000);
    return () => { active = false; window.clearInterval(timer); };
  }, [complaintDetailId, appealKey]);

  useEffect(() => {
    if (complaintDetailId || selectedId || showCreate) viewHeading.current?.focus();
  }, [complaintDetailId, selectedId, showCreate]);

  const selectedTeam = captainTeams.find((team) => team.id === teamId);
  const selectedMatch = matches.find((match) => match.id === matchId);
  const availableTournaments=tournaments.filter(item=>registeredTournamentIds.includes(item.id));
  const descriptionError=dossierTextError(description,'Nội dung',5,4000);
  const evidenceError=evidence.length>8000?'Minh chứng tối đa 8000 ký tự.':'';
  const teamName=(id:string|null,fallback:string)=>teams.find(team=>team.id===id)?.name??(id?publishedTeamNames[id]:null)??fallback;
  const matchTeams = (match: Match) => `${teamName(match.homeTeamId, "Đội nhà")} – ${teamName(match.awayTeamId, "Đội khách")}`;
  const complaintMatch = (complaint: TournamentComplaint) => {
    const match = matchById.get(complaint.matchId);
    return match ? matchTeams(match) : `Trận ${complaint.matchId.slice(0, 8)}`;
  };
  const matchLabel=(match:Match)=>`${matchTeams(match)} · ${match.round??'Trận đấu'} · ${formatDate(match.matchDate??'Chưa công bố lịch')}`;
  const scopedComplaints = complaints.filter(item => item.teamId === teamId && item.tournamentId === tournamentId);
  const searchTerm = search.trim().toLocaleLowerCase("vi");
  const visibleComplaints = scopedComplaints.filter(item =>
    (!statusFilter || item.status === statusFilter) &&
    `${complaintMatch(item)} ${complaintTypeLabel(item.complaintType)} ${item.description} ${item.decisionReason ?? ""} ${item.id}`
      .toLocaleLowerCase("vi").includes(searchTerm),
  ).sort((a, b) => Date.parse(b.submittedAt) - Date.parse(a.submittedAt));

  function closeComplaintForm() {
    setDescription(""); setEvidence(""); setTouched({}); setCreateError("");
    setShowCreate(false);
  }

  async function submitComplaint(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setTouched({description:true,evidence:true});
    if (!selectedMatch || !teamId || !tournamentId || descriptionError || evidenceError) return;
    setSubmitting(true); setCreateError("");
    try {
      await createTournamentComplaint({
        matchId, tournamentId, teamId, complaintType,
        description: description.trim(), evidence: evidence.trim() || undefined,
      });
      closeComplaintForm();
      setRevision((value) => value + 1);
      onNotice("Đã gửi khiếu nại đến ban tổ chức giải.");
    } catch (cause) {
      setCreateError(errorMessage(cause, "Không gửi được khiếu nại. Hãy kiểm tra thời hạn và quyền của đội."));
    } finally { setSubmitting(false); }
  }

  async function submitAppeal(complaint: TournamentComplaint) {
    if (!availability?.canSubmit || appeal || submitting) return;
    const draft = appealDrafts[complaint.id];
    const validation=dossierTextError(draft?.description??'','Lý do kháng nghị',1,4000)||(draft?.evidence.length>8000?'Minh chứng tối đa 8000 ký tự.':'');
    setDraftErrors(old=>({...old,[complaint.id]:validation}));
    if (validation || !draft) return;
    setSubmitting(true); setError(null);
    try {
      const result = await submitComplaintAppeal(complaint.id, {
        description: draft.description.trim(), evidence: draft.evidence.trim() || undefined,
      });
      setAppealDrafts((current) => ({ ...current, [complaint.id]: { description: "", evidence: "" } }));
      setAppealCheck({ key: appealKey, data: { appeal: result.appeal } });
      setEditMode(null);
      setAppealRetry(value => value + 1);
      void refresh(false);
      onNotice("Đã gửi kháng nghị đến ban tổ chức.");
    } catch (cause) {
      setDraftErrors(old=>({...old,[complaint.id]:errorMessage(cause, "Không gửi được kháng nghị. Hãy kiểm tra thời hạn kháng nghị.")}));
      setAppealRetry(value => value + 1);
    } finally { setSubmitting(false); }
  }

  async function submitSupplement(complaint:TournamentComplaint){
    const draft=supplementDrafts[complaint.id];const validation=dossierTextError(draft?.description??'','Nội dung bổ sung',5,4000)||(draft?.evidence.length>8000?'Minh chứng tối đa 8000 ký tự.':'');setDraftErrors(old=>({...old,[complaint.id]:validation}));if(validation||!draft)return;
    setSubmitting(true);setError(null);
    try {
      const { complaint: updated } = await supplementTournamentComplaint(complaint.id, {
        expectedVersion: complaint.version, description: draft.description.trim(), evidence: draft.evidence.trim() || undefined,
      });
      setComplaints(items => items.map(item => item.id === updated.id && item.version <= updated.version ? updated : item));
      setSupplementDrafts(old => ({ ...old, [complaint.id]: emptyDraft }));
      setEditMode(null);
      await refresh(false);
      onNotice("Đã gửi bổ sung. Hồ sơ được chuyển lại BTC xem xét.");
    }
    catch(cause){setDraftErrors(old=>({...old,[complaint.id]:errorMessage(cause,"Không gửi được bổ sung. Hãy tải lại yêu cầu hiện tại.")}));}finally{setSubmitting(false);}
  }

  function openComplaint(complaintId: string) {
    setSelectedId(complaintId);
    setEditMode(null);
    setShowHistory(false);
    setAppealRetry(value => value + 1);
  }

  const draftMap = editMode === "appeal" ? appealDrafts : supplementDrafts;
  const setDraftMap = editMode === "appeal" ? setAppealDrafts : setSupplementDrafts;
  const draft = selectedComplaint ? draftMap[selectedComplaint.id] ?? emptyDraft : emptyDraft;
  const canSupplement = selectedComplaint?.status === "NEEDS_SUPPLEMENT";
  const showDossierForm = selectedComplaint && (
    (editMode === "appeal" && !appeal) || (editMode === "supplement" && canSupplement)
  );

  return (
    <section className={`panel data-panel team-complaint-panel${fixedScope ? " participation-complaint-panel" : ""}`}>
      <div className="panel-heading team-complaint-header">
        <div>
          <h2>Khiếu nại và kháng nghị</h2>
          {!selectedComplaint && !showCreate && <p>Gửi khiếu nại về một trận đấu hoặc theo dõi quyết định của ban tổ chức (BTC).</p>}
        </div>
        <div className="form-actions">
          <button className="button-secondary" type="button" disabled={loading || !tournamentId || submitting} onClick={() => {
            setRevision(value => value + 1);
            setAppealRetry(value => value + 1);
          }}>Tải lại</button>
          {!showCreate && !selectedComplaint && teamId && tournamentId && (
            <button className="primary-button" type="button" disabled={loading || !matches.length || submitting} onClick={() => setShowCreate(true)}>
              Gửi khiếu nại
            </button>
          )}
        </div>
      </div>

      {!captainTeams.length ? <div className="empty-state"><h3>Chưa có đội do bạn điều hành</h3><p>Chức năng này chỉ dành cho đội trưởng của đội tham gia giải.</p></div> : <>
        {!fixedScope && <div className="form-grid team-complaint-filters">
          <label className="field">Đội bóng<select value={teamId} disabled={submitting} onChange={event => setTeamId(event.target.value)}>
            {captainTeams.map(team => <option key={team.id} value={team.id}>{team.name}</option>)}
          </select></label>
          <label className="field">Giải đấu<select value={tournamentId} disabled={submitting || scopeLoading} onChange={event => setTournamentId(event.target.value)}>
            <option value="">{scopeLoading ? "Đang tải giải của đội…" : "Chọn giải đấu"}</option>
            {availableTournaments.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select></label>
        </div>}

        {scopeError && <p className="form-error" role="alert">{scopeError} <button type="button" className="text-button" onClick={() => setScopeRetry(value => value + 1)}>Thử tải lại giải của đội</button></p>}
        {!fixedScope && !scopeLoading && !scopeError && teamId && !availableTournamentKey && <p>Đội chưa có hồ sơ đăng ký giải để gửi khiếu nại.</p>}
        {error && <div className="form-error" role="alert">{error}</div>}
        {loading && <p className="team-complaint-meta" role="status">Đang tải hồ sơ và trận đấu…</p>}

        {teamId && tournamentId && (showCreate ? (
          <form className="team-complaint-form dossier-form" onSubmit={submitComplaint} noValidate>
            <h3 ref={viewHeading} tabIndex={-1}>Gửi khiếu nại trận đấu</h3>
            <p>Chọn một trận đã kết thúc hoặc đã hủy của đội. BTC tiếp nhận hồ sơ trong thời hạn quy định tại điều lệ giải.</p>
            <div className="form-grid dossier-form-grid">
              <label className="field">Trận đấu<select value={matchId} onChange={event => setMatchId(event.target.value)} required disabled={!matches.length || submitting}>
                <option value="">{matches.length ? "Chọn trận" : "Chưa có trận để khiếu nại"}</option>
                {matches.map(match => <option key={match.id} value={match.id}>{matchLabel(match)}</option>)}
              </select></label>
              <label className="field">Loại khiếu nại<select value={complaintType} onChange={event => setComplaintType(event.target.value)} disabled={submitting}>
                {Object.entries(complaintTypes).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select></label>
            </div>
            <label className="field">Nội dung <textarea value={description} onBlur={() => setTouched(old => ({ ...old, description: true }))}
              onChange={event => setDescription(event.target.value)} aria-invalid={!!(touched.description && descriptionError)}
              aria-describedby={touched.description && descriptionError ? "complaint-description-error" : undefined}
              minLength={5} maxLength={4000} rows={4} required disabled={submitting} placeholder="Nêu sự việc, thời điểm và đề nghị BTC xem xét…" />
              {touched.description && descriptionError && <small id="complaint-description-error" className="form-error" role="alert">{descriptionError}</small>}
            </label>
            <label className="field">Minh chứng (không bắt buộc)<textarea value={evidence} onChange={event => setEvidence(event.target.value)}
              aria-invalid={!!evidenceError} maxLength={8000} rows={2} disabled={submitting} placeholder="Dán liên kết hoặc mô tả tài liệu, hình ảnh, video liên quan." />
              {evidenceError && <small className="form-error" role="alert">{evidenceError}</small>}
            </label>
            {createError && <div className="form-error" role="alert">{createError}</div>}
            <div className="button-row">
              <span>{selectedTeam?.name} · {description.trim().length}/4000 ký tự</span>
              <div className="form-actions">
                <button className="button-secondary" type="button" disabled={submitting} onClick={closeComplaintForm}>Quay lại danh sách</button>
                <button className="primary-button" type="submit" disabled={submitting || !selectedMatch}>{submitting ? "Đang gửi…" : "Gửi khiếu nại"}</button>
              </div>
            </div>
          </form>
        ) : selectedComplaint ? (
          <article className="team-complaint-detail">
            <button type="button" className="button-secondary" disabled={submitting} onClick={() => openComplaint("")}>← Quay lại danh sách</button>
            <header className="team-complaint-detail-header">
              <div>
                <span className="team-complaint-kind">{complaintTypeLabel(selectedComplaint.complaintType)}</span>
                <h3 ref={viewHeading} tabIndex={-1}>{complaintMatch(selectedComplaint)}</h3>
                <p className="team-complaint-meta">Mã {selectedComplaint.id.slice(0, 8)} · Gửi lúc {formatDate(selectedComplaint.submittedAt)}</p>
              </div>
              <ComplaintStatusBadge status={selectedComplaint.status} />
            </header>

            <section className="team-complaint-section">
              <h4>Nội dung khiếu nại</h4>
              <p>{selectedComplaint.description}</p>
              {selectedComplaint.evidence && <p className="team-complaint-evidence"><strong>Minh chứng:</strong> {selectedComplaint.evidence}</p>}
            </section>

            {(!appeal || canSupplement || !appeal.originalDecision) && (selectedComplaint.decision || selectedComplaint.decisionReason) && (
              <section className="team-complaint-section team-complaint-decision">
                <h4>{canSupplement ? "Nội dung BTC yêu cầu bổ sung" : "Phản hồi của BTC"}</h4>
                {selectedComplaint.decision && <p><strong>{selectedComplaint.decision}</strong></p>}
                {selectedComplaint.decisionReason && <p>{selectedComplaint.decisionReason}</p>}
              </section>
            )}

            {appeal && (
              <section className="team-complaint-section team-complaint-appeal-result">
                <div className="team-complaint-section-title">
                  <h4>Đơn kháng nghị</h4>
                  <span className={`team-complaint-badge is-${appeal.status.toLowerCase()}`}>{appealStatusLabels[appeal.status]}</span>
                </div>
                <p>{appeal.description}</p>
                {appeal.evidence && <p className="team-complaint-evidence"><strong>Minh chứng:</strong> {appeal.evidence}</p>}
                {appeal.decisionReason && appeal.decisionReason !== appeal.finalDecision?.decisionReason && <p><strong>Phản hồi về đơn kháng nghị:</strong> {appeal.decisionReason}</p>}
                <AppealDecisionSummary appeal={appeal} />
              </section>
            )}

            {!!selectedComplaint.reviewHistory?.length && (
              <section className="team-complaint-section">
                <div className="team-complaint-section-title">
                  <h4>Lịch sử xử lý</h4>
                  <button className="button-secondary" type="button" aria-expanded={showHistory} onClick={() => setShowHistory(value => !value)}>
                    {showHistory ? "Ẩn lịch sử" : `Xem lịch sử (${selectedComplaint.reviewHistory.length})`}
                  </button>
                </div>
                {showHistory && <ComplaintHistory complaint={selectedComplaint} inline />}
              </section>
            )}

            <div className="team-complaint-next">
              {currentAppealCheck?.error ? <p className="form-error" role="alert">{currentAppealCheck.error}{" "}
                <button type="button" className="text-button" onClick={() => setAppealRetry(value => value + 1)}>Thử lại</button>
              </p> : !currentAppealCheck && !canSupplement ? <p className="team-complaint-meta" role="status">Đang kiểm tra trạng thái kháng nghị…</p>
                : !appeal && !canSupplement && !availability && <p className="team-complaint-meta">Chưa xác minh được điều kiện kháng nghị. Hãy tải lại hồ sơ.</p>}
              {!appeal && !canSupplement && availability && (
                <div className="team-complaint-next-copy">
                  {availability.reason && <p>{availability.reason}</p>}
                  {availability.deadlineAt && <p>Hạn kháng nghị: <strong>{formatDate(availability.deadlineAt)}</strong></p>}
                </div>
              )}
              {!showDossierForm && canSupplement && <button type="button" className="primary-button" onClick={() => setEditMode("supplement")}>Bổ sung hồ sơ</button>}
              {!showDossierForm && availability?.canSubmit && !appeal && <button type="button" className="primary-button" onClick={() => setEditMode("appeal")}>Gửi kháng nghị</button>}
            </div>

            {showDossierForm && (
              <form className="team-complaint-form dossier-form" noValidate onSubmit={event => {
                event.preventDefault();
                if (editMode === "appeal") void submitAppeal(selectedComplaint);
                else if (!submitting) void submitSupplement(selectedComplaint);
              }}>
                <div>
                  <h4>{editMode === "appeal" ? "Kháng nghị quyết định của BTC" : "Bổ sung hồ sơ khiếu nại"}</h4>
                  <p>{editMode === "appeal" ? "Nêu rõ phần quyết định bạn đề nghị xem lại và căn cứ của mình." : "Trả lời nội dung BTC yêu cầu và gửi kèm minh chứng nếu có."}</p>
                </div>
                <label className="field">{editMode === "appeal" ? "Lý do kháng nghị" : "Nội dung bổ sung"}
                  <textarea rows={4} maxLength={4000} required disabled={submitting} value={draft.description}
                    onChange={event => setDraftMap(items => ({ ...items, [selectedComplaint.id]: { ...draft, description: event.target.value } }))} />
                </label>
                <label className="field">Minh chứng bổ sung (không bắt buộc)
                  <textarea rows={2} maxLength={8000} disabled={submitting} value={draft.evidence}
                    onChange={event => setDraftMap(items => ({ ...items, [selectedComplaint.id]: { ...draft, evidence: event.target.value } }))} />
                </label>
                {draftErrors[selectedComplaint.id] && <small className="form-error" role="alert">{draftErrors[selectedComplaint.id]}</small>}
                <div className="form-actions">
                  <button type="button" className="button-secondary" disabled={submitting} onClick={() => {
                    setDraftMap(items => ({ ...items, [selectedComplaint.id]: emptyDraft }));
                    setDraftErrors(items => ({ ...items, [selectedComplaint.id]: "" }));
                    setEditMode(null);
                  }}>Hủy nhập</button>
                  <button type="submit" className="primary-button" disabled={submitting || (editMode === "appeal" && !availability?.canSubmit)}>
                    {submitting ? "Đang gửi…" : editMode === "appeal" ? "Xác nhận gửi kháng nghị" : "Gửi bổ sung hồ sơ"}
                  </button>
                </div>
              </form>
            )}
          </article>
        ) : <>
          <div className="team-complaint-guide">
            <p><strong>Khiếu nại:</strong> về kết quả, công tác trọng tài, tư cách cầu thủ, kỷ luật hoặc vấn đề khác của một trận đã kết thúc hoặc đã hủy.</p>
            <p><strong>Kháng nghị:</strong> nếu BTC không chấp thuận khiếu nại, mở hồ sơ đó để đề nghị xem lại quyết định. Chỉ người gửi ban đầu được gửi một lần, trong hạn của điều lệ.</p>
            {!loading && !error && !matches.length && <p className="team-complaint-meta">Đội chưa có trận đã kết thúc hoặc đã hủy để gửi khiếu nại.</p>}
          </div>
          <div className="team-complaint-list">
            <div className="team-complaint-section-title">
              <h3 ref={viewHeading} tabIndex={-1}>Hồ sơ đã gửi</h3>
              <span className="team-complaint-meta">{visibleComplaints.length}/{scopedComplaints.length} hồ sơ</span>
            </div>
            {!!scopedComplaints.length && (
              <div className="dossier-toolbar">
                <label className="field">Tìm hồ sơ<input type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Tên đội, loại khiếu nại hoặc mã hồ sơ" /></label>
                <label className="field">Trạng thái<select value={statusFilter} onChange={event => setStatusFilter(event.target.value)}>
                  <option value="">Tất cả trạng thái</option>
                  {Object.entries(complaintStatusLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
                </select></label>
                {(statusFilter || search) && <button type="button" className="button-secondary" onClick={() => { setStatusFilter(""); setSearch(""); }}>Đặt lại</button>}
              </div>
            )}
            {visibleComplaints.length ? (
              <ul className="team-complaint-records">
                {visibleComplaints.map(complaint => <li className="team-complaint-card" key={complaint.id}>
                  <div className="team-complaint-record-main">
                    <span className="team-complaint-kind">{complaintTypeLabel(complaint.complaintType)}</span>
                    <h4>{complaintMatch(complaint)}</h4>
                    <p className="team-complaint-meta">Mã {complaint.id.slice(0, 8)} · Gửi lúc {formatDate(complaint.submittedAt)}</p>
                  </div>
                  <div className="team-complaint-record-actions">
                    <ComplaintStatusBadge status={complaint.status} />
                    <button type="button" className="button-secondary" aria-label={`Xem chi tiết hồ sơ ${complaint.id.slice(0, 8)}`} onClick={() => openComplaint(complaint.id)}>Xem chi tiết</button>
                  </div>
                </li>)}
              </ul>
            ) : !loading && !error && <div className="schedule-empty-state">
              <strong>{scopedComplaints.length ? "Không có hồ sơ phù hợp" : "Chưa có khiếu nại"}</strong>
              <span>{scopedComplaints.length ? "Hãy đổi bộ lọc hoặc từ khóa tìm kiếm." : "Hồ sơ đội gửi và trạng thái xử lý sẽ hiện tại đây."}</span>
            </div>}
          </div>
          <TeamDisciplineSummary teamId={teamId} tournamentId={tournamentId} />
        </>)}
      </>}
    </section>
  );
}

function ComplaintStatusBadge({ status }: { status: TournamentComplaint["status"] }) {
  return <span className={`team-complaint-badge is-${status.toLowerCase()}`}>{complaintStatusLabels[status]}</span>;
}

function complaintTypeLabel(type: string): string {
  return complaintTypes[type] ?? type;
}
