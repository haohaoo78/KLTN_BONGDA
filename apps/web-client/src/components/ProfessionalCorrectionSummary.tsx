import {useEffect,useState} from 'react';
import {getMatchAdministrationWorkspace,type MatchResultCorrectionRequest} from '../api/competition';
import {eventLabels} from './referee/RefereeShared';
export function ProfessionalCorrectionSummary({request,playerNames}:{request:MatchResultCorrectionRequest;playerNames?:Record<string,string>}){
 const [names,setNames]=useState<Record<string,string>>({});
 useEffect(()=>{let active=true;if(playerNames){setNames(playerNames);return;}void getMatchAdministrationWorkspace(request.matchId).then(data=>{if(active)setNames(Object.fromEntries(data.lineups.map(p=>[p.playerId,p.fullName])));}).catch(()=>{});return()=>{active=false;};},[request.id,playerNames]);
 const original=request.originalResult as typeof request.originalResult&{events?:Array<Record<string,any>>;lineups?:Array<Record<string,any>>;report?:Record<string,any>};
 const player=(id:string|undefined|null)=>id?names[id]??`Cầu thủ ${id.slice(0,8)}`:'Không gắn cầu thủ';
 return <details open><summary>Đề xuất đính chính chuyên môn</summary>
  {request.proposedResult.eventChanges?.map(change=>{const before=original.events?.find(e=>e.id===change.eventId);return <div key={change.eventId}><strong>{before?.minute??'—'}′ · {eventLabels[before?.event_type as keyof typeof eventLabels]??'Sự kiện trận'}</strong><p>Trước: {player(before?.player_id)}{before?.related_player_id?` → ${player(before.related_player_id)}`:''}</p><p>Sau: {eventLabels[change.eventType]} · {player(change.playerId)}{change.relatedPlayerId?` → ${player(change.relatedPlayerId)}`:''}</p>{change.description?<p>{change.description}</p>:null}</div>;})}
  {request.proposedResult.lineupChanges?.map(change=>{const before=original.lineups?.find(p=>p.id===change.lineupId);return <p key={change.lineupId}><strong>{player(before?.player_id)}</strong> · Số áo {before?.jersey_number??'—'} → {change.jerseyNumber} · Vị trí {before?.position??'—'} → {change.position}</p>;})}
  {request.proposedResult.reportChanges?<div><strong>Nội dung biên bản</strong>{Object.entries(request.proposedResult.reportChanges).map(([key,value])=><div key={key}><p>{({weather:'Thời tiết',attendance:'Khán giả',notes:'Ghi chú'} as Record<string,string>)[key]} · Trước: {String(original.report?.[key]??'Chưa ghi nhận')}</p><p style={{whiteSpace:'pre-wrap'}}>Sau: {String(value??'Chưa ghi nhận')}</p></div>)}</div>:null}
  <p className="form-help">BTC xác nhận toàn bộ đề xuất trong hồ sơ. Hệ thống kiểm tra lại phiên bản, chuỗi thay người, thẻ phạt, tỷ số và ảnh hưởng BXH trước khi áp dụng.</p>
  <details><summary>Dữ liệu đối chiếu đầy đủ</summary><pre className="step7-evidence-text">{JSON.stringify({truoc:original,sau:request.proposedResult},null,2)}</pre></details>
 </details>;
}
