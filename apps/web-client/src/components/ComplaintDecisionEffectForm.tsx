import { useEffect, useState } from "react";
import { apiFetch } from "../api/client";
import { getMatchAdministrationWorkspace,type ComplaintReviewEffect,type TournamentComplaint } from "../api/competition";

export function ComplaintDecisionEffectForm({complaint,onChange}:{complaint:TournamentComplaint;onChange:(value:ComplaintReviewEffect|undefined)=>void}){
 const [type,setType]=useState<ComplaintReviewEffect['type']>('NONE'),[id,setId]=useState(''),[count,setCount]=useState(''),[duration,setDuration]=useState('MATCHES'),[start,setStart]=useState(''),[end,setEnd]=useState('');
 const [candidates,setCandidates]=useState<Array<{id:string;playerId:string;reason:string|null;name:string}>>([]),[error,setError]=useState('');
 useEffect(()=>{let active=true;setError('');Promise.all([apiFetch<{suspensions:Array<{id:string;matchId:string|null;playerId:string;reason:string|null;isActive:boolean}>}>(`/tournaments/${complaint.tournamentId}/suspensions`),getMatchAdministrationWorkspace(complaint.matchId)]).then(([data,match])=>{if(active)setCandidates(data.suspensions.filter(s=>s.isActive&&s.matchId===complaint.matchId).map(s=>({...s,name:match.lineups.find(p=>p.playerId===s.playerId)?.fullName??s.playerId.slice(0,8)})));}).catch(e=>{if(active)setError(e.message);});return()=>{active=false;};},[complaint.id,complaint.version]);
 const validTarget=candidates.some(s=>s.id===id);
 const valid=type==='NONE'||validTarget&&(type==='LIFT_SUSPENSION'||duration==='MATCHES'&&count!==''&&Number.isInteger(Number(count))&&Number(count)>0||duration==='DATES'&&Boolean(start&&end)&&Date.parse(start)<Date.parse(end));
 useEffect(()=>{onChange(valid?{type,...type!=='NONE'?{suspensionId:id}:{},...type==='REPLACE_SUSPENSION'?(duration==='MATCHES'?{remainingMatches:Number(count)}:{startDate:new Date(start).toISOString(),endDate:new Date(end).toISOString()}):{}}:undefined);},[type,id,count,duration,start,end,valid,onChange]);
 return <details><summary>Ảnh hưởng tới án treo giò</summary>
  <label className="field">Biện pháp<select value={type} onChange={e=>setType(e.target.value as typeof type)}><option value="NONE">Giữ nguyên các án hiện có</option><option value="LIFT_SUSPENSION">Gỡ án theo quyết định</option><option value="REPLACE_SUSPENSION">Điều chỉnh và thay thế án</option></select></label>
  {type==='NONE'?<p className="form-help">Khiếu nại hoặc kháng nghị không tự đình chỉ án. Chỉ thay đổi án khi chọn biện pháp rõ ràng và ghi đủ căn cứ.</p>:<>
   {error?<p className="message-banner message-error">{error}</p>:null}
   <label className="field">Án liên quan sự việc<select value={id} onChange={e=>setId(e.target.value)}><option value="">Chọn án đang hiệu lực</option>{candidates.map(s=><option key={s.id} value={s.id}>{s.name} · {s.reason??s.id.slice(0,8)}</option>)}</select></label>
   {type==='REPLACE_SUSPENSION'?<><label className="field">Cách điều chỉnh<select value={duration} onChange={e=>setDuration(e.target.value)}><option value="MATCHES">Theo số trận còn phải chấp hành</option><option value="DATES">Theo khoảng thời gian</option></select></label>{duration==='MATCHES'?<label className="field">Số trận còn phải chấp hành sau điều chỉnh<input type="number" min={1} step={1} value={count} onChange={e=>setCount(e.target.value)}/></label>:<><label className="field">Bắt đầu hiệu lực<input type="datetime-local" value={start} onChange={e=>setStart(e.target.value)}/></label><label className="field">Kết thúc hiệu lực<input type="datetime-local" value={end} onChange={e=>setEnd(e.target.value)}/></label></>}</>:null}
   {!valid?<p className="form-error">Chọn đúng án và thời hạn hợp lệ trước khi ban hành.</p>:null}
   <p className="form-help">Án gốc và lịch sử được giữ lại. Thay đổi không sửa các sự kiện chuyên môn, tỷ số hoặc tự xác nhận lại đội hình.</p>
  </>}
 </details>;
}
