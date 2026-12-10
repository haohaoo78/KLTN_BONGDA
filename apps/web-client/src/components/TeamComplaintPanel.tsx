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
  type ComplaintAppeal,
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
import {TeamDisciplineSummary} from './TeamDisciplineSummary';

type Props = {
  userId: string;
  teams: Team[];
  tournaments: Tournament[];
  onNotice: (message: string) => void;
  fixedScope?: { teamId: string; tournamentId: string };
};

const finalMatchStatuses = new Set(["FINISHED", "VERIFIED", "LOCKED"]);
const complaintStatusLabels: Record<TournamentComplaint["status"], string> = {
  PENDING: "Chờ BTC tiếp nhận",
  UNDER_REVIEW: "Đang xem xét",
  NEEDS_SUPPLEMENT: "Cần bổ sung hồ sơ",
  APPROVED: "Đã chấp thuận",
  REJECTED: "Không chấp thuận",
  CLOSED: "Đã đóng",
};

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
  const [appeals, setAppeals] = useState<Record<string, ComplaintAppeal | null>>({});
  const [appealStatusErrors, setAppealStatusErrors] = useState<Record<string, string>>({});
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
  const refreshEpoch=useRef(0);

  useEffect(() => {
    if (!fixedTeamId) setTeamId(current => captainTeams.some(team => team.id === current) ? current : captainTeams[0]?.id ?? "");
  }, [captainTeams, fixedTeamId]);

  useEffect(()=>{
    if (fixedTeamId) return;
    let active=true;
    ++refreshEpoch.current;
    setTournamentId('');setRegisteredTournamentIds([]);setMatches([]);setMatchById(new Map());setPublishedTeamNames({});setComplaints([]);setAppeals({});setAppealStatusErrors({});setMatchId('');setLoading(false);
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

  useEffect(()=>{setDescription('');setEvidence('');setTouched({});setDraftErrors({});setStatusFilter('');setSearch('');},[tournamentId]);

  const refresh = useCallback(async (showLoading=true) => {
    const epoch=++refreshEpoch.current;
    if (!teamId || !tournamentId) {
      setMatches([]); setComplaints([]); setAppeals({}); setAppealStatusErrors({}); setMatchId("");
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
      const appealStatuses = await Promise.all(complaintResponse.complaints.map(async (complaint) => {
        try {
          const response = await getComplaintAppealStatus(complaint.id);
          return { complaintId: complaint.id, appeal: response.appeal, error: null };
        } catch (cause) {
          return {
            complaintId: complaint.id,
            appeal: null,
            error: errorMessage(cause, "Không kiểm tra được trạng thái kháng nghị."),
          };
        }
      }));
      if(epoch!==refreshEpoch.current)return;
      setAppeals(Object.fromEntries(appealStatuses.map(({ complaintId, appeal }) => [complaintId, appeal])));
      setAppealStatusErrors(Object.fromEntries(appealStatuses
        .filter((item): item is typeof item & { error: string } => item.error !== null)
        .map(({ complaintId, error: statusError }) => [complaintId, statusError])));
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

  const selectedTeam = captainTeams.find((team) => team.id === teamId);
  const selectedMatch = matches.find((match) => match.id === matchId);
  const availableTournaments=tournaments.filter(item=>registeredTournamentIds.includes(item.id));
  const descriptionError=dossierTextError(description,'Nội dung',5,4000);
  const evidenceError=evidence.length>8000?'Minh chứng tối đa 8000 ký tự.':'';
  const visibleComplaints=complaints.filter(item=>(!statusFilter||item.status===statusFilter)&&(!search||`${item.description} ${item.decisionReason??''} ${item.id}`.toLocaleLowerCase('vi').includes(search.trim().toLocaleLowerCase('vi'))));
  const teamName=(id:string|null,fallback:string)=>teams.find(team=>team.id===id)?.name??(id?publishedTeamNames[id]:null)??fallback;
  const matchLabel=(match:Match)=>`${teamName(match.homeTeamId,'Chưa xác định đội nhà')} – ${teamName(match.awayTeamId,'Chưa xác định đội khách')} · ${match.round??'Trận đấu'} · ${formatDate(match.matchDate??'Chưa công bố lịch')}`;

  function closeComplaintForm() {
    setDescription(""); setEvidence(""); setTouched({}); setError(null);
    setShowCreate(false);
  }

  async function submitComplaint(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setTouched({description:true,evidence:true});
    if (!selectedMatch || !teamId || !tournamentId || descriptionError || evidenceError) return;
    setSubmitting(true); setError(null);
    try {
      await createTournamentComplaint({
        matchId, tournamentId, teamId, complaintType,
        description: description.trim(), evidence: evidence.trim() || undefined,
      });
      closeComplaintForm();
      setRevision((value) => value + 1);
      onNotice("Đã gửi khiếu nại đến ban tổ chức giải.");
    } catch (cause) {
      setError(errorMessage(cause, "Không gửi được khiếu nại. Hãy kiểm tra thời hạn và quyền của đội."));
    } finally { setSubmitting(false); }
  }

  async function submitAppeal(complaint: TournamentComplaint) {
    const draft = appealDrafts[complaint.id];
    const validation=dossierTextError(draft?.description??'','Lý do kháng nghị',1,4000)||(draft?.evidence.length>8000?'Minh chứng tối đa 8000 ký tự.':'');
    setDraftErrors(old=>({...old,[complaint.id]:validation}));
    if (validation) return;
    setSubmitting(true); setError(null);
    try {
      await submitComplaintAppeal(complaint.id, {
        description: draft.description.trim(), evidence: draft.evidence.trim() || undefined,
      });
      setAppealDrafts((current) => ({ ...current, [complaint.id]: { description: "", evidence: "" } }));
      setRevision((value) => value + 1);
      onNotice("Đã gửi kháng nghị đến ban tổ chức.");
    } catch (cause) {
      setDraftErrors(old=>({...old,[complaint.id]:errorMessage(cause, "Không gửi được kháng nghị. Hãy kiểm tra thời hạn khiếu nại.")}));
    } finally { setSubmitting(false); }
  }

  async function submitSupplement(complaint:TournamentComplaint){
    const draft=supplementDrafts[complaint.id];const validation=dossierTextError(draft?.description??'','Nội dung bổ sung',5,4000)||(draft?.evidence.length>8000?'Minh chứng tối đa 8000 ký tự.':'');setDraftErrors(old=>({...old,[complaint.id]:validation}));if(validation||!draft)return;
    setSubmitting(true);setError(null);
    try{await supplementTournamentComplaint(complaint.id,{expectedVersion:complaint.version,description:draft.description.trim(),evidence:draft.evidence.trim()||undefined});setSupplementDrafts(old=>({...old,[complaint.id]:{description:"",evidence:""}}));await refresh(false);onNotice("Đã gửi bổ sung. Hồ sơ được chuyển lại BTC xem xét.");}
    catch(cause){setDraftErrors(old=>({...old,[complaint.id]:errorMessage(cause,"Không gửi được bổ sung. Hãy tải lại yêu cầu hiện tại.")}));}finally{setSubmitting(false);}
  }

  return (
    <section className={`panel data-panel team-complaint-panel${fixedScope ? " participation-complaint-panel" : ""}`}>
      <div className="panel-heading">
        <div>{!fixedScope && <span className="eyebrow">ĐỘI TRƯỞNG</span>}<h2>Khiếu nại và kháng nghị</h2>
          {!fixedScope && <p>Theo dõi quyết định của BTC và gửi khiếu nại trong thời hạn quy định của giải.</p>}</div>
        {fixedScope ? <div className="form-actions">
          <button className="button-secondary" type="button" onClick={() => setRevision(value => value + 1)} disabled={loading || !tournamentId || submitting}>Tải lại</button>
          {!showCreate && !loading && tournamentId && <button className="primary-button" type="button" onClick={() => setShowCreate(true)}>Gửi khiếu nại</button>}
        </div> : <button className="button-secondary" type="button" onClick={() => setRevision(value => value + 1)} disabled={loading}>Tải lại</button>}
      </div>

      {captainTeams.length === 0 ? <div className="empty-state"><h3>Chưa có đội do bạn điều hành</h3><p>Chức năng này chỉ dành cho đội trưởng của đội tham gia giải.</p></div> : (
        <>
          {!fixedScope && <div className="form-grid team-complaint-filters">
            <label className="field">Đội bóng<select value={teamId} disabled={submitting} onChange={(event) => setTeamId(event.target.value)}>
              {captainTeams.map((team) => <option key={team.id} value={team.id}>{team.name}</option>)}
            </select></label>
            <label className="field">Giải đấu<select value={tournamentId} disabled={submitting||scopeLoading} onChange={(event) => setTournamentId(event.target.value)}>
              <option value="">{scopeLoading?'Đang tải giải của đội…':'Chọn giải đấu'}</option>{availableTournaments.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select></label>
          </div>}

          {scopeError?<p className="form-error" role="alert">{scopeError}<button type="button" className="text-button" onClick={()=>setScopeRetry(value=>value+1)}>Thử tải lại giải của đội</button></p>:null}
          {!fixedScope&&!scopeLoading&&!scopeError&&teamId&&!availableTournamentKey?<p>Đội chưa có hồ sơ đăng ký giải để gửi khiếu nại.</p>:null}
          {error ? <div className="form-error" role="alert">{error}</div> : null}
          {loading ? <div className="schedule-empty-state"><span>Đang tải khiếu nại và trận đấu…</span></div> : null}

          {!loading && teamId && tournamentId ? <>
            {!fixedScope && <TeamDisciplineSummary teamId={teamId} tournamentId={tournamentId}/>}
            {(!fixedScope || showCreate) && <form className="team-complaint-form dossier-form" onSubmit={submitComplaint} noValidate>
              <h3>Gửi khiếu nại trận đấu</h3>
              <p>Chỉ các trận của đội đã kết thúc mới hiện ở đây. Máy chủ vẫn kiểm tra quyền và thời hạn theo điều lệ.</p>
              <div className="form-grid">
                <label className="field">Trận đấu<select value={matchId} onChange={(event) => setMatchId(event.target.value)} required disabled={!matches.length}>
                  <option value="">{matches.length ? "Chọn trận" : "Chưa có trận đã kết thúc đủ điều kiện"}</option>
                  {matches.map((match) => <option key={match.id} value={match.id}>{matchLabel(match)}</option>)}
                </select></label>
                <label className="field">Nội dung khiếu nại<select value={complaintType} onChange={(event) => setComplaintType(event.target.value)}>
                  <option value="RESULT">Kết quả trận đấu</option><option value="REFEREE">Công tác trọng tài</option>
                  <option value="ELIGIBILITY">Tư cách cầu thủ</option><option value="DISCIPLINE">Kỷ luật</option><option value="OTHER">Nội dung khác</option>
                </select></label>
              </div>
              <label className="field">Nội dung<textarea value={description} onBlur={()=>setTouched(old=>({...old,description:true}))} onChange={(event) => setDescription(event.target.value)} aria-invalid={!!(touched.description&&descriptionError)} aria-describedby="complaint-description-error" minLength={5} maxLength={4000} rows={3} required placeholder="Mô tả sự việc, thời điểm và căn cứ đề nghị BTC xem xét…" />{touched.description&&descriptionError?<small id="complaint-description-error" className="form-error" role="alert">{descriptionError}</small>:null}</label>
              <label className="field">Minh chứng (nếu có)<textarea value={evidence} onBlur={()=>setTouched(old=>({...old,evidence:true}))} onChange={(event) => setEvidence(event.target.value)} aria-invalid={!!evidenceError} maxLength={8000} rows={2} placeholder="Liên kết hoặc mô tả tài liệu/video liên quan" />{evidenceError?<small className="form-error">{evidenceError}</small>:<small>Liên kết hoặc nội dung minh chứng được lưu cùng hồ sơ gốc.</small>}</label>
              <div className="button-row"><span>{selectedTeam?.name} · {description.trim().length}/4000 ký tự</span><div className="form-actions"><button className="button-secondary" type="button" disabled={submitting} onClick={closeComplaintForm}>{fixedScope ? "Quay lại hồ sơ" : "Hủy nhập"}</button><button className="primary-button" type="submit" disabled={submitting || !selectedMatch}>{submitting ? "Đang gửi…" : "Gửi khiếu nại"}</button></div></div>
            </form>}

            {(!fixedScope || !showCreate) && <div className="team-complaint-list" role={fixedScope ? "region" : undefined} aria-label={fixedScope ? "Theo dõi hồ sơ" : undefined}>
              <div className="section-heading"><div><h3>Hồ sơ đã gửi</h3>{(!fixedScope || complaints.length > 0) && <p>{visibleComplaints.length}/{complaints.length} khiếu nại của đội trong giải này</p>}</div></div>
              {(!fixedScope || complaints.length > 0) && <div className="dossier-toolbar"><label className="field">Trạng thái<select value={statusFilter} onChange={e=>setStatusFilter(e.target.value)}><option value="">Tất cả trạng thái</option>{Object.entries(complaintStatusLabels).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label><label className="field">Tìm hồ sơ<input type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Nội dung, phản hồi hoặc mã hồ sơ"/></label>{statusFilter||search?<button type="button" className="text-button" onClick={()=>{setStatusFilter('');setSearch('');}}>Đặt lại</button>:null}</div>}
              {visibleComplaints.length === 0 ? fixedScope && error ? null : <div className="schedule-empty-state"><strong>{complaints.length?'Không có hồ sơ phù hợp':'Chưa có khiếu nại'}</strong><span>Các hồ sơ đội gửi sẽ xuất hiện tại đây cùng quyết định của BTC.</span></div> : visibleComplaints.map((complaint) => {
                const appeal = appeals[complaint.id];
                const appealStatusError = appealStatusErrors[complaint.id];
                const canAppeal = ["APPROVED", "REJECTED", "CLOSED"].includes(complaint.status)
                  && complaint.submittedBy === userId && !appeal && !appealStatusError;
                const draft = appealDrafts[complaint.id] ?? { description: "", evidence: "" };
                const match = matchById.get(complaint.matchId);
                return <article className="team-complaint-card" key={complaint.id}>
                  {fixedScope ? <div className="team-complaint-card-heading">
                    <div><h4>{match ? `${teamName(match.homeTeamId, "Đội nhà")} – ${teamName(match.awayTeamId, "Đội khách")}` : "Trận đấu chưa có thông tin hiển thị"}</h4>
                      <p>{complaintTypeLabel(complaint.complaintType)} · Gửi lúc {formatDate(complaint.submittedAt)}{match?.round ? ` · ${match.round}` : ""}</p></div>
                    <span className={`status-badge status-${complaint.status.toLowerCase()}`}>{complaintStatusLabels[complaint.status]}</span>
                  </div> : <div className="team-complaint-card-heading"><div><span className={`status-badge status-${complaint.status.toLowerCase()}`}>{complaintStatusLabels[complaint.status]}</span>
                    <h4>{complaintTypeLabel(complaint.complaintType)} · {formatDate(complaint.submittedAt)}</h4></div><span>Trận {complaint.matchId.slice(0, 8)}</span></div>}
                  {fixedScope && canAppeal && <p className="participation-deadline">Hạn kháng nghị theo điều lệ giải; hồ sơ chưa cung cấp mốc hạn cụ thể.</p>}
                  <p>{complaint.description}</p>{complaint.evidence ? <p className="team-complaint-evidence"><strong>Minh chứng:</strong> {complaint.evidence}</p> : null}
                  {complaint.decisionReason ? <div className="team-complaint-decision"><strong>Phản hồi của BTC</strong><p>{complaint.decisionReason}</p>{complaint.decision ? <span>{complaint.decision}</span> : null}</div> : null}
                  <ComplaintHistory complaint={complaint}/>
                  {appeal?<AppealDecisionSummary appeal={appeal}/>:null}
                  {complaint.status==="NEEDS_SUPPLEMENT"?(()=>{const supplement=supplementDrafts[complaint.id]??{description:"",evidence:""};return <div className="team-complaint-appeal"><label className="field">Nội dung bổ sung<textarea rows={3} maxLength={4000} value={supplement.description} onChange={e=>setSupplementDrafts(old=>({...old,[complaint.id]:{...supplement,description:e.target.value}}))}/>{draftErrors[complaint.id]?<small className="form-error" role="alert">{draftErrors[complaint.id]}</small>:null}</label><label className="field">Minh chứng bổ sung<textarea rows={2} maxLength={8000} value={supplement.evidence} onChange={e=>setSupplementDrafts(old=>({...old,[complaint.id]:{...supplement,evidence:e.target.value}}))}/></label><div className="form-actions"><button className="button-secondary" type="button" disabled={submitting} onClick={()=>{setSupplementDrafts(old=>({...old,[complaint.id]:{description:'',evidence:''}}));setDraftErrors(old=>({...old,[complaint.id]:''}));}}>Hủy nhập</button><button className="primary-button" type="button" disabled={submitting} onClick={()=>void submitSupplement(complaint)}>Gửi bổ sung hồ sơ</button></div></div>;})():null}
                  {appeal ? <div className="team-complaint-decision"><strong>Kháng nghị · {appeal.status === "PENDING" ? "Đang chờ BTC" : appeal.status === "APPROVED" ? "Đã chấp thuận" : "Không chấp thuận"}</strong><p>{appeal.description}</p>{appeal.decisionReason ? <span>{appeal.decisionReason}</span> : null}</div> : null}
                  {appealStatusError ? <div className="message-banner message-error" role="alert">{appealStatusError} Hãy tải lại trước khi gửi kháng nghị.</div> : null}
                  {canAppeal ? <details className="team-complaint-appeal"><summary>Kháng nghị quyết định</summary><p>Chỉ người gửi hồ sơ ban đầu được kháng nghị; thời hạn do máy chủ kiểm tra theo điều lệ.</p><label className="field">Lý do kháng nghị<textarea value={draft.description} onChange={(event) => setAppealDrafts((current) => ({ ...current, [complaint.id]: { ...draft, description: event.target.value } }))} rows={2} maxLength={4000} placeholder="Nêu căn cứ đề nghị xem xét lại quyết định…" />{draftErrors[complaint.id]?<small className="form-error" role="alert">{draftErrors[complaint.id]}</small>:null}</label>
                    <label className="field">Minh chứng bổ sung<textarea value={draft.evidence} onChange={(event) => setAppealDrafts((current) => ({ ...current, [complaint.id]: { ...draft, evidence: event.target.value } }))} rows={2} maxLength={8000} /></label>
                    <div className="form-actions"><button className="button-secondary" type="button" disabled={submitting} onClick={()=>{setAppealDrafts(old=>({...old,[complaint.id]:{description:'',evidence:''}}));setDraftErrors(old=>({...old,[complaint.id]:''}));}}>Hủy nhập</button><button className="primary-button" type="button" disabled={submitting} onClick={() => void submitAppeal(complaint)}>Gửi kháng nghị</button></div></details> : null}
                </article>;
              })}
            </div>}
            {fixedScope && !showCreate && <TeamDisciplineSummary teamId={teamId} tournamentId={tournamentId}/>}
          </> : null}
        </>
      )}
    </section>
  );
}

function complaintTypeLabel(type: string): string {
  const labels: Record<string, string> = { RESULT: "Kết quả", REFEREE: "Trọng tài", ELIGIBILITY: "Tư cách cầu thủ", DISCIPLINE: "Kỷ luật", OTHER: "Khác" };
  return labels[type] ?? type;
}
