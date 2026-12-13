import { useCallback, useEffect, useRef, useState } from 'react';
import type { RefereeMatchContext } from '../../api/refereePortal';
import { createMatchAdministrativeCase, getMatchIncidentCases, supplementMatchIncident, type RefereeIncidentCase } from '../../api/competition';
import { useMatchFeedInvalidation } from '../../hooks/useMatchFeedInvalidation';
import { canReportMatchIncident, refereeError } from './refereeOperation';
import {dossierTextError} from '../administrationFormValidation';
import { Modal } from '../Modal';
import '../dossier-forms.css';

const kinds:Record<string,string>={LATE_ARRIVAL:'Đội đến muộn',TEAM_ABSENT:'Đội vắng mặt',INSUFFICIENT_PLAYERS:'Thiếu cầu thủ',WITHDRAWAL:'Bỏ cuộc',WEATHER:'Thời tiết',VENUE_UNSAFE:'Sân không an toàn',SECURITY:'An ninh',REGULATION_VIOLATION:'Vi phạm điều lệ',OTHER:'Sự cố khác'};
const actions:Record<string,string>={REQUEST_EVIDENCE:'BTC yêu cầu bổ sung',CONTINUE:'Tiếp tục thi đấu',POSTPONE:'Hoãn trận',CANCEL:'Hủy trận',FORFEIT:'Xử thua',RECOGNIZE_RESULT:'Công nhận kết quả',DISMISS:'Kết thúc xử lý',DISCIPLINE:'Quyết định kỷ luật'};
const date=(v:string)=>new Date(v).toLocaleString('vi-VN');
const localTime=(v:string|undefined)=>{const d=new Date(v??Date.now());return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16);};
function IncidentContext({incident,context}:{incident:RefereeIncidentCase;context:RefereeMatchContext}){
 let value:Record<string,unknown>|null=null;try{const parsed=JSON.parse(incident.evidence??'null');if(parsed&&typeof parsed==='object')value=parsed;}catch{/* Free-text evidence remains available below. */}
 if(!value)return null;
 return <dl className="rf-facts">{typeof value.playerId==='string'?<div><dt>Cầu thủ liên quan</dt><dd>{context.playerNames[value.playerId]??value.playerId.slice(0,8)}</dd></div>:null}{typeof value.occurredAt==='string'?<div><dt>Thời điểm phát sinh</dt><dd>{date(value.occurredAt)}</dd></div>:null}{typeof value.proposedAction==='string'?<div><dt>Đề xuất gửi BTC</dt><dd style={{whiteSpace:'pre-wrap'}}>{value.proposedAction}</dd></div>:null}</dl>;
}

/** Existing match case flow, scoped to the referee's published assignment. */
export function RefereeIncidentCases({context,refresh,openFormRequest=0}:{context:RefereeMatchContext;refresh:()=>void;openFormRequest?:number}){
 const [cases,setCases]=useState<RefereeIncidentCase[]>([]),[error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false);
 const [composeOpen,setComposeOpen]=useState(false),[supplementOpen,setSupplementOpen]=useState<string|null>(null);
 const [formError, setFormError] = useState('');
 const [kind,setKind]=useState('OTHER'),[team,setTeam]=useState(''),[description,setDescription]=useState(''),[evidence,setEvidence]=useState('');
 const [player,setPlayer]=useState(''),[occurredAt,setOccurredAt]=useState(()=>localTime(context.clock.serverNow)),[proposal,setProposal]=useState('');
 const [reply,setReply]=useState<Record<string,{description:string;evidence:string}>>({});
 const [touched,setTouched]=useState(false),[filter,setFilter]=useState(''),[replyErrors,setReplyErrors]=useState<Record<string,string>>({});
 const epoch=useRef(0),matchId=context.match.id;
 const previousOpenRequest=useRef(openFormRequest);
 const canReport = canReportMatchIncident(context);
 useEffect(()=>{setCases([]);setReply({});setReplyErrors({});setComposeOpen(false);setSupplementOpen(null);setFormError('');setFilter('');setTouched(false);setError('');setNotice('');setTeam('');setPlayer('');setDescription('');setEvidence('');setProposal('');setOccurredAt(localTime(context.clock.serverNow));},[matchId]);
 useEffect(() => {
   if (openFormRequest === previousOpenRequest.current) return;
   previousOpenRequest.current = openFormRequest;
   if (openFormRequest > 0 && canReport) { setFormError(''); setComposeOpen(true); }
 }, [openFormRequest, canReport]);
 const load=useCallback(async()=>{const n=++epoch.current;try{const data=await getMatchIncidentCases(matchId);if(n===epoch.current)setCases(data.cases);}catch(e){if(n===epoch.current)setError(refereeError(e));}},[matchId]);
 useEffect(()=>{void load();return()=>{epoch.current++;};},[load,context]);
 useMatchFeedInvalidation(load);
 async function run(work: () => Promise<void>) {
   if (busy || !canReport) return;
   setBusy(true); setFormError(''); setNotice('');
   try { await work(); await load(); refresh(); }
   catch (error) { setFormError(refereeError(error)); await load(); }
   finally { setBusy(false); }
 }
 const descriptionError=dossierTextError(description,'Mô tả',5,4000);
 const timeError=occurredAt&&!Number.isFinite(new Date(occurredAt).getTime())?'Thời điểm phát sinh không hợp lệ.':'';
 const visible=cases.filter(item=>!filter||(filter==='OPEN'?!item.resolved_at:filter==='SUPPLEMENT'?item.awaitingSupplement:!!item.resolved_at));
 return <section className="rf-card rf-section-gap"><header className="rf-card-header"><h2>Báo cáo sự cố và vi phạm</h2><div className="rf-card-header-actions"><span className="rf-count">{cases.length} hồ sơ</span></div></header>
  <div className="rf-card-padding">{error?<p className="rf-inline-error" role="alert">{error}</p>:null}{notice?<p role="status">{notice}</p>:null}
   <Modal open={composeOpen} title="Lập báo cáo gửi BTC" description={`${context.home.name} — ${context.away.name}`} onClose={()=>{if(!busy)setComposeOpen(false);}} className="rf-dossier-modal"><form className="rf-event-form dossier-form dossier-form-grid" noValidate onSubmit={e=>{e.preventDefault();setTouched(true);if(descriptionError||timeError)return;void run(async()=>{await createMatchAdministrativeCase(matchId,{kind,teamId:team||undefined,playerId:player||undefined,occurredAt:occurredAt?new Date(occurredAt).toISOString():undefined,proposedAction:proposal.trim()||undefined,description:description.trim(),evidence:evidence.trim()||undefined});setDescription('');setEvidence('');setProposal('');setTouched(false);setComposeOpen(false);setNotice('Đã chuyển báo cáo đến BTC quản lý giải.');});}}>
    <p className="dossier-span">{context.tournament.name} · {context.home.name} — {context.away.name}<br/><small>Người gửi và trận đấu được xác định từ tài khoản, nhiệm vụ hiện tại.</small></p>
    {formError || !canReport ? <p className="rf-inline-error dossier-span" role="alert">{formError || "Bạn không còn quyền gửi báo cáo cho trận này."}</p> : null}
    <label className="rf-field">Loại sự cố<select value={kind} onChange={e=>setKind(e.target.value)}>{Object.entries(kinds).map(([key,label])=><option value={key} key={key}>{label}</option>)}</select></label>
    <label className="rf-field">Đội liên quan<select value={team} onChange={e=>{setTeam(e.target.value);setPlayer('');}}><option value="">Sự cố chung của trận</option>{[context.home,context.away].filter(t=>t.id).map(t=><option key={t.id} value={t.id!}>{t.name}</option>)}</select></label>
    <label className="rf-field">Cầu thủ liên quan (nếu có)<select disabled={!team} value={player} onChange={e=>setPlayer(e.target.value)}><option value="">Không gắn cầu thủ</option>{context.lineups.filter(p=>p.teamId===team).map(p=><option value={p.playerId} key={p.playerId}>{p.fullName} · #{p.jerseyNumber??'—'}</option>)}</select></label>
    <label className="rf-field">Thời điểm phát sinh<input type="datetime-local" value={occurredAt} aria-invalid={!!(touched&&timeError)} onChange={e=>setOccurredAt(e.target.value)}/>{touched&&timeError?<small className="rf-inline-error" role="alert">{timeError}</small>:null}</label>
    <label className="rf-field dossier-span">Mô tả<textarea required minLength={5} maxLength={4000} rows={3} value={description} aria-invalid={!!(touched&&descriptionError)} onBlur={()=>setTouched(true)} onChange={e=>setDescription(e.target.value)}/>{touched&&descriptionError?<small className="rf-inline-error" role="alert">{descriptionError}</small>:null}</label>
    <label className="rf-field">Minh chứng / thông tin liên quan<textarea maxLength={4000} rows={2} value={evidence} onChange={e=>setEvidence(e.target.value)}/></label>
    <label className="rf-field">Đề xuất xem xét (không thay quyết định của BTC)<textarea maxLength={2000} rows={2} value={proposal} onChange={e=>setProposal(e.target.value)}/></label>
    <div className="form-actions dossier-span"><button type="button" className="rf-button" disabled={busy} onClick={()=>{setKind('OTHER');setTeam('');setPlayer('');setDescription('');setEvidence('');setProposal('');setTouched(false);setFormError('');setOccurredAt(localTime(context.clock.serverNow));setComposeOpen(false);}}>Hủy nhập</button><button type="submit" className="rf-button primary" disabled={busy || !canReport}>Gửi báo cáo</button></div>
   </form></Modal>
   <div className="dossier-toolbar"><label className="rf-field">Lọc hồ sơ<select value={filter} onChange={e=>setFilter(e.target.value)}><option value="">Tất cả hồ sơ</option><option value="OPEN">Đang xử lý</option><option value="SUPPLEMENT">Cần bổ sung</option><option value="CLOSED">Đã xử lý</option></select></label><small>{visible.length}/{cases.length} hồ sơ</small></div>
   {!visible.length?<p className="rf-muted">{cases.length?'Không có hồ sơ phù hợp bộ lọc.':'Chưa có hồ sơ sự cố của trận.'}</p>:visible.map(item=><details id={`incident-${item.id}`} key={item.id} className="rf-section-gap dossier-history-row"><summary>{kinds[item.kind]??(item.kind==='LINEUP_NOT_SUBMITTED'?'Chưa nộp đội hình':item.kind)} · {item.resolved_at?'Đã xử lý':item.awaitingSupplement?'Cần bổ sung':'BTC đang xem xét'} · {date(item.created_at)}</summary>
    <p style={{whiteSpace:'pre-wrap'}}>{item.description}</p><IncidentContext incident={item} context={context}/>{item.evidence?<details><summary>Minh chứng gốc</summary><pre style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{item.evidence}</pre></details>:null}
    <ol>{[...item.decisions.map(d=>({id:d.id,at:d.created_at,title:actions[d.action]??d.action,text:d.reason,evidence:d.basis})),...item.supplements.map(s=>({id:s.id,at:s.created_at,title:'Trọng tài bổ sung',text:s.description,evidence:s.evidence}))].sort((a,b)=>a.at.localeCompare(b.at)).map(h=><li key={h.id}><strong>{h.title}</strong> · {date(h.at)}<p style={{whiteSpace:'pre-wrap'}}>{h.text}</p>{h.evidence?<p style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{h.evidence}</p>:null}</li>)}</ol>
    {item.awaitingSupplement&&canReport?<><button type="button" className="rf-button" disabled={busy} onClick={()=>setSupplementOpen(item.id)}>Bổ sung hồ sơ</button><Modal open={supplementOpen===item.id} title="Bổ sung hồ sơ sự cố" description="Nội dung bổ sung sẽ được gửi lại cho BTC xem xét." onClose={()=>{if(!busy)setSupplementOpen(null);}} className="rf-dossier-modal"><form className="rf-event-form dossier-form" noValidate onSubmit={e=>{e.preventDefault();const draft=reply[item.id];const validation=dossierTextError(draft?.description??'','Nội dung bổ sung',5,4000);setReplyErrors(old=>({...old,[item.id]:validation}));if(validation||!draft)return;void run(async()=>{await supplementMatchIncident(matchId,item.id,{expectedVersion:item.version,description:draft.description.trim(),evidence:draft.evidence.trim()||undefined});setReply(old=>{const next={...old};delete next[item.id];return next;});setSupplementOpen(null);setNotice('Đã gửi nội dung bổ sung, chờ BTC xem xét.');});}}>
     {formError ? <p className="rf-inline-error" role="alert">{formError}</p> : null}
     <label className="rf-field">Nội dung bổ sung<textarea rows={3} required minLength={5} maxLength={4000} value={reply[item.id]?.description??''} aria-invalid={!!replyErrors[item.id]} onChange={e=>setReply(old=>({...old,[item.id]:{description:e.target.value,evidence:old[item.id]?.evidence??''}}))}/>{replyErrors[item.id]?<small className="rf-inline-error" role="alert">{replyErrors[item.id]}</small>:null}</label>
     <label className="rf-field">Minh chứng bổ sung<textarea rows={2} maxLength={4000} value={reply[item.id]?.evidence??''} onChange={e=>setReply(old=>({...old,[item.id]:{description:old[item.id]?.description??'',evidence:e.target.value}}))}/></label>
     <div className="form-actions"><button type="button" className="rf-button" disabled={busy} onClick={()=>{setReply(old=>({...old,[item.id]:{description:'',evidence:''}}));setReplyErrors(old=>({...old,[item.id]:''}));setSupplementOpen(null);}}>Hủy nhập</button><button className="rf-button primary" disabled={busy}>Gửi bổ sung</button></div>
    </form></Modal></>:null}
   </details>)}
  </div>
 </section>;
}
