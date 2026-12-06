import { useEffect, useState } from "react";
import { apiFetch } from "../api/client";
import { getMatchAdministrationWorkspace, getTournamentComplaints, type MatchAdministrationWorkspaceData, type TournamentComplaint, type TournamentOperationsWorkspaceData } from "../api/competition";
import { useDialog } from "./DialogProvider";
import type {EffectiveMatchRules} from '@sfl/shared';
import {getEffectiveMatchRules} from '../api/matchOperationRules';
import './dossier-forms.css';

/** Existing Step 7 section and existing discipline APIs; no new navigation flow. */
export function TournamentDisciplineSection({data,teamNames,refresh,onNotice}:{data:TournamentOperationsWorkspaceData;teamNames:Map<string,string>;refresh:()=>Promise<void>;onNotice:(text:string)=>void}) {
  const {confirm,prompt}=useDialog();
  const [complaints,setComplaints]=useState<TournamentComplaint[]>([]);
  const [complaintId,setComplaintId]=useState("");
  const [sourceKind,setSourceKind]=useState<"COMPLAINT"|"INCIDENT">("COMPLAINT");
  const [incidentId,setIncidentId]=useState("");
  const [teamId,setTeamId]=useState("");
  const [context,setContext]=useState<MatchAdministrationWorkspaceData|null>(null);
  const [playerId,setPlayerId]=useState("");
  const [action,setAction]=useState("");
  const [count,setCount]=useState("");
  const [duration,setDuration]=useState<'NONE'|'MATCHES'|'DATES'>('NONE'),[starts,setStarts]=useState(''),[ends,setEnds]=useState(''),[rules,setRules]=useState<EffectiveMatchRules|null>(null);
  const [notes,setNotes]=useState("");
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  const [touched,setTouched]=useState<Record<string,boolean>>({});
  const current=complaints.find(c=>c.id===complaintId);
  const incidents=data.matches.flatMap(match=>match.administrativeCases.map(incident=>({incident,match}))).filter(({incident})=>!incident.resolved_at&&!data.dossiers.discipline.decisions.some(d=>d.administrative_case_id===incident.id));
  const currentIncident=incidents.find(({incident})=>incident.id===incidentId);
  const basisMatchId=sourceKind==="COMPLAINT"?current?.matchId:currentIncident?.match.id;
  useEffect(()=>{let active=true;getTournamentComplaints(data.tournamentId).then(r=>{if(active)setComplaints(r.complaints.filter(c=>c.status==="APPROVED"));}).catch(e=>{if(active)setError(e.message);});return()=>{active=false;};},[data]);
  useEffect(()=>{setContext(null);setRules(null);setPlayerId("");setTeamId("");if(!basisMatchId)return;let active=true;Promise.all([getMatchAdministrationWorkspace(basisMatchId),getEffectiveMatchRules(basisMatchId)]).then(([context,effective])=>{if(active){setContext(context);setRules(effective.rules);}}).catch(e=>{if(active)setError(e.message);});return()=>{active=false;};},[basisMatchId]);
  const validDuration=duration==='NONE'||Boolean(playerId)&&(duration==='MATCHES'?count!==''&&Number.isInteger(Number(count))&&Number(count)>0:Boolean(starts&&ends)&&Date.parse(starts)<Date.parse(ends));
  async function issue(){
    if(!basisMatchId||busy)return;
    const targetTeamId=context?.lineups.find(p=>p.playerId===playerId)?.teamId??teamId;
    if(sourceKind==="INCIDENT"&&!targetTeamId){setError("Chọn đội bị xử lý hoặc cầu thủ thuộc đội hình trận làm căn cứ.");return;}
    const number=duration==='MATCHES'?Number(count):undefined;
    if(!action.trim()||notes.trim().length<10||!validDuration){setError("Nhập nội dung, căn cứ ít nhất 10 ký tự và thời hạn hợp lệ nếu áp dụng án treo giò.");return;}
    if(!await confirm({title:"Ban hành quyết định kỷ luật?",description:duration!=='NONE'?`Cầu thủ bị hạn chế thi đấu ${duration==='MATCHES'?`trong ${number} trận`:`từ ${new Date(starts).toLocaleString('vi-VN')} đến ${new Date(ends).toLocaleString('vi-VN')}`}. Hệ thống kiểm tra lại đội hình đã gửi; hạn và quyền chỉnh sửa vẫn theo điều lệ. Kết quả, điểm và nhánh đấu được giữ theo quy trình riêng.`:"Quyết định được lưu cùng hồ sơ và thông báo cho bên liên quan. Kết quả và bảng xếp hạng được xử lý qua hồ sơ phù hợp.",confirmLabel:"Ban hành",danger:duration!=='NONE'}))return;
    setBusy(true);setError("");
    try{await apiFetch("/disciplinary-decisions",{method:"POST",body:JSON.stringify({...sourceKind==="COMPLAINT"?{complaintId}:{administrativeCaseId:incidentId,expectedCaseVersion:currentIncident?.incident.version,teamId:targetTeamId},playerId:playerId||undefined,action:action.trim(),additionalMatchesSuspended:number,...duration==='DATES'?{startDate:new Date(starts).toISOString(),endDate:new Date(ends).toISOString()}:{},notes:notes.trim()})});setAction("");setCount("");setDuration('NONE');setStarts('');setEnds('');setNotes("");await refresh();onNotice("Đã lưu quyết định; theo dõi trạng thái đồng bộ trong hồ sơ.");}catch(e){setError(e instanceof Error?e.message:"Không ban hành được quyết định.");}finally{setBusy(false);}
  }
  async function lift(id:string){
    const reason=await prompt({title:"Điều chỉnh gỡ án",description:"Chỉ thực hiện khi có quyết định hợp lệ. Lịch sử và án gốc được giữ lại; cầu thủ không tự được xác nhận trước trận.",label:"Căn cứ / lý do",required:true,confirmLabel:"Ghi quyết định"});
    if(!reason)return;
    setBusy(true);setError("");try{await apiFetch(`/suspensions/${encodeURIComponent(id)}/lift`,{method:"PUT",body:JSON.stringify({reason})});await refresh();onNotice("Đã lưu việc gỡ án và đưa thông báo vào hàng đợi.");}catch(e){setError(e instanceof Error?e.message:"Không gỡ được án.");}finally{setBusy(false);}
  }
  const statistics=data.dossiers.statistics;
  const sanctionStatus=(s:TournamentOperationsWorkspaceData['dossiers']['discipline']['suspensions'][number])=>{
    if(s.is_active&&Date.parse(s.start_date)>Date.now())return "Chưa đến ngày hiệu lực";
    if(s.is_active&&s.end_date&&Date.parse(s.end_date)<Date.now())return "Đã hết thời hạn";
    return ({COMPLETED:"Đã chấp hành",MANUALLY_LIFTED:"Đã gỡ án",SOURCE_VOID_OR_REPLACED:"Căn cứ đã đính chính",MATCHES_REMAINING:"Còn trận phải chấp hành"} as Record<string,string>)[s.status_reason??""]??(s.is_active?"Đang hiệu lực":"Không còn hiệu lực");
  };
  return <details className="step7-discipline-section"><summary>Kỷ luật và thống kê hồ sơ · {statistics.suspendedPlayers} cầu thủ có án đang hiệu lực</summary>
    {error?<p className="message-banner message-error" role="alert">{error}</p>:null}
    <dl className="step7-overview-grid">{[["incidentReports","Báo cáo sự cố / vi phạm"],["disciplinaryDecisions","Quyết định kỷ luật"],["yellowCards","Thẻ vàng"],["redCards","Thẻ đỏ / vàng thứ hai"],["completedSanctions","Án đã chấp hành"],["complaints","Khiếu nại"],["appeals","Kháng nghị"],["corrections","Đính chính"],["pendingDossiers","Hồ sơ đang chờ"],["handledRecords","Bản ghi đã xử lý"]].map(([key,label])=><div key={key}><dt>{label}</dt><dd>{statistics[key]}</dd></div>)}</dl>
    <p className="form-help">Thẻ vàng thứ hai được ghi vào thống kê vàng và truất quyền. Án tự động lấy từ điều lệ; án bổ sung phải có hồ sơ làm căn cứ.</p>
    <div className="match-admin-table-wrap"><table className="data-table step7-queue-table"><thead><tr><th>Cầu thủ / đội</th><th>Nguồn án</th><th>Căn cứ / trận phát sinh</th><th>Thời hạn / số trận</th><th>Trạng thái</th><th/></tr></thead><tbody>{data.dossiers.discipline.suspensions.map(s=><tr key={s.id}><td>{data.dossiers.playerNames[s.player_id]??s.player_id.slice(0,8)}<small>{teamNames.get(s.team_id)??s.team_id.slice(0,8)}</small></td><td>{s.projection_key?"Tự động theo điều lệ":"Quyết định bổ sung"}</td><td>{s.reason??"Theo hồ sơ án"}<small>{s.match_id?.slice(0,8)??"Án cũ chưa có trận căn cứ"}</small></td><td>{s.matches_suspended!==null?`${s.served_match_ids.length}/${s.matches_suspended} trận đã chấp hành · còn ${s.is_active?Math.max(0,s.matches_suspended-s.served_match_ids.length):0}`:`${new Date(s.start_date).toLocaleString("vi-VN")} – ${s.end_date?new Date(s.end_date).toLocaleString("vi-VN"):"Theo quyết định"}`}</td><td>{sanctionStatus(s)}</td><td>{s.is_active?<button className="text-button" type="button" disabled={busy||!s.match_id} onClick={()=>void lift(s.id)}>Gỡ theo quyết định</button>:null}<details><summary>Chi tiết án</summary><dl className="step7-dossier-details"><div><dt>Mã án</dt><dd>{s.id}</dd></div><div><dt>Cầu thủ</dt><dd>{data.dossiers.playerNames[s.player_id]??s.player_id}</dd></div><div><dt>Đội</dt><dd>{teamNames.get(s.team_id)??s.team_id}</dd></div><div><dt>Nguồn án</dt><dd>{s.projection_key?"Tự động theo điều lệ":"Quyết định bổ sung"}</dd></div><div><dt>Căn cứ</dt><dd>{s.reason??"Theo hồ sơ án"}</dd></div><div><dt>Trạng thái</dt><dd>{sanctionStatus(s)}</dd></div><div><dt>Thời điểm bắt đầu</dt><dd>{new Date(s.start_date).toLocaleString("vi-VN")}</dd></div><div><dt>Thời điểm kết thúc</dt><dd>{s.end_date?new Date(s.end_date).toLocaleString("vi-VN"):"Theo quyết định"}</dd></div><div><dt>Số trận</dt><dd>{s.matches_suspended!==null?`${s.served_match_ids.length}/${s.matches_suspended} đã chấp hành · còn ${s.is_active?Math.max(0,s.matches_suspended-s.served_match_ids.length):0}`:"Không áp dụng theo số trận"}</dd></div><div><dt>Trận phát sinh</dt><dd>{s.match_id??"Không có"}</dd></div></dl></details></td></tr>)}</tbody></table>{!data.dossiers.discipline.suspensions.length?<p className="empty-state">Chưa có án treo giò.</p>:null}</div>
    <details className="dossier-compose"><summary>Ban hành biện pháp từ hồ sơ làm căn cứ</summary><div className="dossier-form">
      <label className="field">Nguồn hồ sơ<select value={sourceKind} onChange={e=>setSourceKind(e.target.value as typeof sourceKind)}><option value="COMPLAINT">Khiếu nại đã chấp thuận</option><option value="INCIDENT">Báo cáo sự cố / vi phạm cần xem xét</option></select></label>
      {sourceKind==="COMPLAINT"?<label className="field">Hồ sơ căn cứ<select value={complaintId} onChange={e=>setComplaintId(e.target.value)}><option value="">Chọn hồ sơ đã chấp thuận</option>{complaints.map(c=><option key={c.id} value={c.id}>{c.id.slice(0,8)} · {c.complaintType} · {c.description.slice(0,90)}</option>)}</select></label>:<label className="field">Báo cáo căn cứ<select value={incidentId} onChange={e=>setIncidentId(e.target.value)}><option value="">Chọn báo cáo cần xử lý</option>{incidents.map(({incident,match})=><option key={incident.id} value={incident.id}>{incident.id.slice(0,8)} · {match.round} · {incident.description.slice(0,100)}</option>)}</select></label>}
      {sourceKind==="INCIDENT"&&currentIncident?<details><summary>Nội dung và minh chứng báo cáo</summary><p>{currentIncident.incident.description}</p>{currentIncident.incident.evidence?<pre className="step7-evidence-text">{currentIncident.incident.evidence}</pre>:null}</details>:null}
      <label className="field">Đối tượng<select value={playerId} onChange={e=>setPlayerId(e.target.value)} disabled={!context}><option value="">Đội liên quan trong hồ sơ</option>{context?.lineups.map(p=><option key={p.playerId} value={p.playerId}>{p.fullName} · {teamNames.get(p.teamId)??p.teamId.slice(0,8)}</option>)}</select></label>
      {sourceKind==="INCIDENT"&&!playerId?<label className="field">Đội bị xử lý<select value={teamId} onChange={e=>setTeamId(e.target.value)} disabled={!context}><option value="">Chọn đội</option>{[context?.match.homeTeamId,context?.match.awayTeamId].filter((id):id is string=>Boolean(id)).map(id=><option key={id} value={id}>{teamNames.get(id)??id.slice(0,8)}</option>)}</select></label>:null}
      <label className="field">Nội dung quyết định<input maxLength={100} value={action} onBlur={()=>setTouched(old=>({...old,action:true}))} aria-invalid={!!(touched.action&&!action.trim())} onChange={e=>setAction(e.target.value)} placeholder="Cảnh cáo hoặc treo giò bổ sung theo điều lệ"/>{touched.action&&!action.trim()?<small className="form-error">Nhập nội dung quyết định.</small>:null}</label>
      {rules?<p className="form-help">Điều lệ v{rules.base.regulationVersion??'—'} · {rules.supplement?`bổ sung ${rules.supplement.revision}`:'bản áp dụng của trận'} · Phạm vi kỷ luật: {rules.rules.values.disciplineScope==='STAGE'?'giai đoạn thi đấu':rules.rules.values.disciplineScope==='TOURNAMENT'?'toàn giải':'chưa có quy định có cấu trúc'}.</p>:null}
      <label className="field">Thời hạn áp dụng<select value={duration} onChange={e=>setDuration(e.target.value as typeof duration)}><option value="NONE">Biện pháp không tạo án treo giò</option><option value="MATCHES">Treo giò theo số trận</option><option value="DATES">Treo giò theo khoảng thời gian</option></select></label>
      {duration==='MATCHES'?<label className="field">Số trận treo giò bổ sung<input type="number" min={1} step={1} value={count} onChange={e=>setCount(e.target.value)}/></label>:duration==='DATES'?<div className="form-grid"><label className="field">Thời điểm có hiệu lực<input type="datetime-local" value={starts} onChange={e=>setStarts(e.target.value)}/></label><label className="field">Kết thúc hiệu lực<input type="datetime-local" value={ends} onChange={e=>setEnds(e.target.value)}/></label></div>:null}
      {!validDuration?<p className="form-error">Chọn cầu thủ và số trận hoặc khoảng thời gian hợp lệ.</p>:null}
      <label className="field">Lý do và điều khoản áp dụng<textarea maxLength={4000} rows={3} value={notes} onBlur={()=>setTouched(old=>({...old,notes:true}))} aria-invalid={!!(touched.notes&&notes.trim().length<10)} onChange={e=>setNotes(e.target.value)}/>{touched.notes&&notes.trim().length<10?<small className="form-error">Nhập lý do và điều khoản áp dụng ít nhất 10 ký tự.</small>:null}</label>
      <div className="form-actions"><button className="button-secondary" type="button" disabled={busy} onClick={()=>{setAction('');setCount('');setDuration('NONE');setStarts('');setEnds('');setNotes('');setTouched({});setError('');}}>Hủy nhập</button><button className="primary-button" type="button" disabled={busy||!basisMatchId||!context||!action.trim()||notes.trim().length<10||!validDuration} onClick={()=>void issue()}>Xem ảnh hưởng và ban hành</button></div></div>
    </details>
    <p className="form-help">Đồng bộ hồ sơ: {data.dossiers.delivery.filter(j=>!j.completed_at).length} yêu cầu đang chờ. Lỗi giao nhận được giữ lại để thử lại.</p>
  </details>;
}
