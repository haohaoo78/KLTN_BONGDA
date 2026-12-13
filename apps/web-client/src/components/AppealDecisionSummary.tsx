import type { ComplaintAppeal } from "../api/competition";
export function AppealDecisionSummary({appeal}:{appeal:ComplaintAppeal}){
 const initial=appeal.originalDecision,final=appeal.finalDecision;
 const effect=final?.effect&&typeof final.effect==='object'?final.effect as {type?:string;originalTerms?:{matchesSuspended?:number|null};replacementTerms?:{matchesSuspended?:number|null;startDate?:string;endDate?:string|null}|null}:null;
 return <section className="team-complaint-decision"><h4>Quyết định ban đầu</h4>
  {initial?.decision && <p>{initial.decision}</p>}
  {initial?.decisionReason && initial.decisionReason !== initial.decision && <p>{initial.decisionReason}</p>}
  {!initial?.decision && !initial?.decisionReason && <p>Xem hồ sơ khiếu nại liên quan.</p>}
  {effect?.originalTerms?.matchesSuspended!=null?<p>Án gốc: {effect.originalTerms.matchesSuspended} trận.</p>:null}
  <h4>Quyết định cuối</h4>{final?<>
    {final.outcome === 'UPHELD' && <p>Giữ nguyên quyết định ban đầu.</p>}
    {typeof final.decision === 'string' && <p>{final.decision}</p>}
    {typeof final.decisionReason === 'string' && final.decisionReason !== final.decision && <p>{final.decisionReason}</p>}
    {typeof final.publishedAt==='string'?<small>{new Date(final.publishedAt).toLocaleString('vi-VN')}</small>:null}<p>{effect?.type==='LIFT_SUSPENSION'?'Đã gỡ án theo quyết định cuối.':effect?.type==='REPLACE_SUSPENSION'?'Đã thay thế án và giữ lại lịch sử án gốc.':'Các án hiện có được giữ theo hiệu lực của quyết định liên quan.'}</p>{effect?.replacementTerms?.matchesSuspended!=null?<p>Sau điều chỉnh: còn {effect.replacementTerms.matchesSuspended} trận phải chấp hành.</p>:effect?.replacementTerms?.startDate?<p>Hiệu lực sau điều chỉnh: {new Date(effect.replacementTerms.startDate).toLocaleString('vi-VN')} – {effect.replacementTerms.endDate?new Date(effect.replacementTerms.endDate).toLocaleString('vi-VN'):'Theo quyết định'}.</p>:null}</>:<p>{appeal.status==='APPROVED'?'Đã mở lại hồ sơ khiếu nại để BTC xem xét và ban hành kết luận cuối. Án hiện có không tự đình chỉ.':appeal.status==='REJECTED'?'Giữ nguyên quyết định ban đầu.':'Chưa có quyết định cuối.'}</p>}
 </section>;
}
