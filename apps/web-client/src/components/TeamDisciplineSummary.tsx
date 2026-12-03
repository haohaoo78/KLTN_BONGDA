import {useCallback,useEffect,useRef,useState} from 'react';
import {apiFetch} from '../api/client';
import {getPublicTeamDetail,type PersonalDisciplinaryDecision} from '../api/competition';
import {useMatchFeedInvalidation} from '../hooks/useMatchFeedInvalidation';

type Sanction={id:string;playerId:string;reason:string|null;startDate:string;endDate:string|null;isActive:boolean;matchesSuspended:number|null;servedMatchIds?:string[];statusReason?:string|null};
type Decision=PersonalDisciplinaryDecision&{playerId:string|null;matchId:string|null};
type Card={id:string;playerId:string;matchId:string;cardType:string;minute:number|null;reason:string|null};
export function TeamDisciplineSummary({teamId,tournamentId}:{teamId:string;tournamentId:string}){
 const [data,setData]=useState<{sanctions:Sanction[];decisions:Decision[];cards:Card[]}|null>(null),[names,setNames]=useState<Record<string,string|null>>({}),[error,setError]=useState(''),[loading,setLoading]=useState(false);
 const epoch=useRef(0);
 const load=useCallback(async()=>{const n=++epoch.current;setLoading(true);try{
  const query=new URLSearchParams({teamId});
  const [sanctions,decisions,cards,team]=await Promise.all([
   apiFetch<{suspensions:Sanction[]}>(`/tournaments/${encodeURIComponent(tournamentId)}/suspensions?${query}`),
   apiFetch<{decisions:Decision[]}>(`/disciplinary-decisions?${new URLSearchParams({teamId,tournamentId})}`),
   apiFetch<{cards:Card[]}>(`/tournaments/${encodeURIComponent(tournamentId)}/cards?${query}`),
   getPublicTeamDetail(teamId).catch(()=>null),
  ]);
  if(n===epoch.current){setData({sanctions:sanctions.suspensions,decisions:decisions.decisions,cards:cards.cards});setNames(Object.fromEntries(team?.players.map(p=>[p.id,p.fullName])??[]));setError('');}
 }catch(cause){if(n===epoch.current)setError(cause instanceof Error?cause.message:'Không tải được kỷ luật của đội.');}finally{if(n===epoch.current)setLoading(false);}},[teamId,tournamentId]);
 useEffect(()=>{setData(null);setNames({});setError('');void load();return()=>{epoch.current++;};},[load]);
 useMatchFeedInvalidation(load);
 useEffect(()=>{const timer=window.setInterval(()=>void load(),30000);return()=>window.clearInterval(timer);},[load]);
 const player=(id:string|null)=>id?names[id]??`Cầu thủ ${id.slice(0,8)}`:'Toàn đội';
 const state=(s:Sanction)=>s.statusReason==='MANUALLY_LIFTED'?'Đã được gỡ án':s.statusReason==='COMPLETED'?'Đã chấp hành':!s.isActive?'Không còn hiệu lực':Date.parse(s.startDate)>Date.now()?'Chưa đến ngày hiệu lực':s.endDate&&Date.parse(s.endDate)<Date.now()?'Đã hết thời hạn':'Còn hiệu lực';
 return <details className="team-discipline-summary"><summary>Thẻ phạt, án treo giò và quyết định của đội{data?` · ${data.cards.length} thẻ · ${data.sanctions.length} án · ${data.decisions.length} quyết định`:''}</summary>
  <div className="dossier-toolbar"><small>Dữ liệu của đội và giải đang chọn. Việc khiếu nại không tự gỡ án.</small><button className="text-button" type="button" disabled={loading} onClick={()=>void load()}>Tải lại kỷ luật</button></div>
  {error?<p className="form-error" role="alert">{error} Dữ liệu đang hiển thị có thể chưa cập nhật.</p>:null}
  {!data?<p>{loading?'Đang tải hồ sơ kỷ luật…':'Chưa tải được hồ sơ kỷ luật.'}</p>:<>
   <h4>Án treo giò</h4>{data.sanctions.length?<div className="team-discipline-table"><table className="data-table"><thead><tr><th>Cầu thủ</th><th>Lý do</th><th>Thời hạn / thi hành</th><th>Trạng thái</th></tr></thead><tbody>{data.sanctions.map(s=><tr key={s.id}><td>{player(s.playerId)}</td><td>{s.reason||'Theo quyết định'}</td><td>{s.matchesSuspended!==null?`${s.servedMatchIds?.length??0}/${s.matchesSuspended} trận đã chấp hành`:`${new Date(s.startDate).toLocaleString('vi-VN')} – ${s.endDate?new Date(s.endDate).toLocaleString('vi-VN'):'Theo quyết định'}`}</td><td>{state(s)}</td></tr>)}</tbody></table></div>:<p>Chưa có án treo giò được ghi nhận.</p>}
   <details><summary>Thẻ phạt đã công bố ({data.cards.length})</summary>{data.cards.length?<ul>{data.cards.map(c=><li key={c.id}><strong>{player(c.playerId)}</strong> · {c.cardType==='RED'?'Thẻ đỏ':'Thẻ vàng'}{c.minute!=null?` · ${c.minute}′`:''}{c.reason?` · ${c.reason}`:''}</li>)}</ul>:<p>Chưa có thẻ phạt đã công bố.</p>}</details>
   <details><summary>Quyết định liên quan đến đội ({data.decisions.length})</summary>{data.decisions.length?data.decisions.map(d=><details className="dossier-history-row" key={d.id}><summary>{player(d.playerId)} · {d.action}</summary><p>{new Date(d.issuedAt).toLocaleString('vi-VN')}</p><p>{d.notes}</p><small>Mã quyết định: {d.id}</small></details>):<p>Chưa có quyết định bổ sung được ghi nhận.</p>}</details>
  </>}
 </details>;
}
