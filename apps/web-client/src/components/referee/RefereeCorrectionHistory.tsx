import {useCallback,useEffect,useRef,useState} from 'react';
import {getMatchResultCorrectionRequests,type MatchResultCorrectionRequest} from '../../api/competition';
import type {RefereeMatchContext} from '../../api/refereePortal';
import {useMatchFeedInvalidation} from '../../hooks/useMatchFeedInvalidation';
import {ProfessionalCorrectionSummary} from '../ProfessionalCorrectionSummary';
import {refereeError} from './refereeOperation';

export function RefereeCorrectionHistory({context}:{context:RefereeMatchContext}){
 const [requests,setRequests]=useState<MatchResultCorrectionRequest[]>([]),[error,setError]=useState(''),[loading,setLoading]=useState(false),[filter,setFilter]=useState('');
 const epoch=useRef(0);
 const load=useCallback(async()=>{const current=++epoch.current;setLoading(true);try{const data=await getMatchResultCorrectionRequests(context.match.id);if(current===epoch.current){setRequests(data.requests);setError('');}}catch(e){if(current===epoch.current)setError(refereeError(e));}finally{if(current===epoch.current)setLoading(false);}},[context.match.id]);
 useEffect(()=>{setRequests([]);setFilter('');void load();return()=>{epoch.current++;};},[load]);
 useMatchFeedInvalidation(load);
 useEffect(()=>{const timer=window.setInterval(()=>void load(),30000);return()=>window.clearInterval(timer);},[load]);
 const labels={PENDING:'Chờ BTC xem xét',APPROVED:'Đã chấp thuận',REJECTED:'Không chấp thuận'};
 const visible=requests.filter(item=>!filter||item.status===filter);
 return <section className="rf-card rf-section-gap rf-correction-history"><header className="rf-card-header"><h2>Yêu cầu đính chính đã gửi</h2><span className="rf-count">{requests.length} hồ sơ</span></header><div className="rf-card-padding">
  <div className="dossier-toolbar"><label className="rf-field">Trạng thái<select value={filter} onChange={e=>setFilter(e.target.value)}><option value="">Tất cả trạng thái</option>{Object.entries(labels).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label><button type="button" className="rf-button" disabled={loading} onClick={()=>void load()}>Tải lại hồ sơ</button></div>
  {error?<p className="rf-inline-error" role="alert">{error}</p>:null}
  {!visible.length?<p className="rf-muted">{loading?'Đang tải yêu cầu…':requests.length?'Không có yêu cầu phù hợp bộ lọc.':'Bạn chưa gửi yêu cầu đính chính cho trận này.'}</p>:visible.map(item=><details key={item.id} className="dossier-history-row"><summary>{labels[item.status]} · {new Date(item.createdAt).toLocaleString('vi-VN')} · {item.id.slice(0,8)}</summary>
   <p style={{whiteSpace:'pre-wrap'}}><strong>Lý do gửi:</strong> {item.reason}</p>
   <p>Tỷ số: {item.originalResult.homeScore} – {item.originalResult.awayScore} → {item.proposedResult.homeScore} – {item.proposedResult.awayScore}</p>
   {item.proposedResult.eventChanges?.length||item.proposedResult.lineupChanges?.length||item.proposedResult.reportChanges?<ProfessionalCorrectionSummary request={item} playerNames={context.playerNames}/>:null}
   {item.reviewedAt?<div className="team-complaint-decision"><strong>{labels[item.status]} · {new Date(item.reviewedAt).toLocaleString('vi-VN')}</strong><p style={{whiteSpace:'pre-wrap'}}>{item.reviewReason||'BTC đã ban hành quyết định.'}</p></div>:<p className="rf-muted">Kết quả chính thức được giữ nguyên trong khi chờ BTC quyết định.</p>}
  </details>)}
 </div></section>;
}
