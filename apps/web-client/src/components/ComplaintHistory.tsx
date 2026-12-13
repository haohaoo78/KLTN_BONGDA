import type { TournamentComplaint } from "../api/competition";

const labels:Record<string,string>={PENDING:"Chờ tiếp nhận",UNDER_REVIEW:"Đang xem xét",NEEDS_SUPPLEMENT:"Yêu cầu bổ sung",APPROVED:"Chấp thuận",REJECTED:"Không chấp thuận",CLOSED:"Đã đóng"};
export function ComplaintHistory({complaint, inline = false}:{complaint:TournamentComplaint;inline?:boolean}){
 if(!complaint.reviewHistory?.length)return null;
 const entries = <ol className={inline ? "team-complaint-timeline" : undefined}>{complaint.reviewHistory.map(entry=>{
  const supplement=entry.after.supplement as Record<string,unknown>|undefined;
  return <li key={entry.id}><strong>{supplement?"Đội gửi bổ sung":labels[String(entry.after.status)]??String(entry.after.status)}</strong> · <time dateTime={entry.createdAt}>{new Date(entry.createdAt).toLocaleString("vi-VN")}</time>{!inline && <small> · Tài khoản {entry.actorId.slice(0,8)}</small>}
    {typeof entry.after.decision_reason==="string"?<p>{entry.after.decision_reason}</p>:null}
    {typeof entry.after.decision==="string"?<p>Kết luận: {entry.after.decision}</p>:null}
    {typeof supplement?.description==="string"?<p>{supplement.description}</p>:null}
    {typeof supplement?.evidence==="string"?<p>Minh chứng bổ sung: {supplement.evidence}</p>:null}
  </li>;
 })}</ol>;
 return inline ? entries : <details className="complaint-review-history"><summary>Lịch sử xử lý và bổ sung ({complaint.reviewHistory.length})</summary>{entries}</details>;
}
