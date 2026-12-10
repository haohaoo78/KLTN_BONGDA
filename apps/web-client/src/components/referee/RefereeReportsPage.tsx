import { useEffect, useId, useState } from "react";
import type { RefereeAssignment, RefereeMatchContext } from "../../api/refereePortal";
import { dateLabel, timeLabel, EmptyState, RefereeLink, StatusBadge, TeamMark, reportStatusLabels } from "./RefereeShared";
import { emptyAssignmentFilters, filterRefereeAssignments } from "./RefereeAssignmentsPage";
import { refereePaths } from "./refereeRoutes";
import { RefereeReportDocument } from "./RefereeReportDocument";
import { canConfirmReport, canPrepareReport, reportDocumentFromCurrent, reportDocumentFromSubmission } from "./reportDocumentModel";

import "./referee-reports-list.css";

export const reportableAssignments = (items: RefereeAssignment[]) => items.filter(item => item.report || ["FINISHED","VERIFIED","LOCKED"].includes(item.match.status));
export function RefereeReportsPage({ items }: { items: RefereeAssignment[] }) {
  const [filters, setFilters] = useState({...emptyAssignmentFilters});
  const [status, setStatus] = useState("");
  const [expanded, setExpanded] = useState(false);
  const filtersId = useId();
  const reports = reportableAssignments(items);
  const tournaments = [...new Map(reports.map(item=>[item.tournament.id,item.tournament])).values()];
  const positions = [...new Map(reports.map(item=>[item.assignment.position,item.assignment])).values()];
  const visible = filterRefereeAssignments(reports,filters).filter(item=>!status||(item.report?.status??"NOT_SUBMITTED")===status);
  const counts = [
    ["Chưa gửi", reports.filter(item=>!item.report||item.report.status==="DRAFT").length],
    ["Chờ xác nhận", reports.filter(item=>item.report?.status==="PENDING").length],
    ["Đã xác nhận", reports.filter(item=>item.report?.status==="APPROVED").length],
  ] as const;
  const otherStatuses = reports.length-counts.reduce((sum,[,count])=>sum+count,0);

  return <section className="rf-report-list">
    <header className="rf-page-heading"><h1>Biên bản trận đấu</h1></header>
    <dl className="rf-report-counts" aria-label="Tổng hợp trạng thái biên bản">
      {counts.map(([label,count])=><div key={label}><dt>{label}</dt><dd>{count}</dd></div>)}
      {otherStatuses>0&&<div><dt>Trạng thái khác</dt><dd>{otherStatuses}</dd></div>}
    </dl>
    <div className="rf-report-search" role="search" aria-label="Lọc biên bản">
      <div className="rf-report-search-line">
        <label className="rf-field">Tìm kiếm<input type="search" placeholder="Tên đội, giải đấu hoặc vòng…" value={filters.search} onChange={e=>setFilters(old=>({...old,search:e.target.value}))}/></label>
        <button className="rf-button rf-report-toggle" type="button" aria-expanded={expanded} aria-controls={filtersId} onClick={()=>setExpanded(open=>!open)}>Bộ lọc</button>
      </div>
      <div id={filtersId} className="rf-report-advanced" data-expanded={expanded}>
        <label className="rf-field">Giải đấu<select value={filters.tournamentId} onChange={e=>setFilters(old=>({...old,tournamentId:e.target.value}))}><option value="">Tất cả giải đấu</option>{tournaments.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        <label className="rf-field">Nhiệm vụ<select value={filters.position} onChange={e=>setFilters(old=>({...old,position:e.target.value}))}><option value="">Tất cả nhiệm vụ</option>{positions.map(position=><option key={position.position} value={position.position}>{position.label}</option>)}</select></label>
        <label className="rf-field">Trạng thái biên bản<select value={status} onChange={e=>setStatus(e.target.value)}><option value="">Tất cả trạng thái</option><option value="NOT_SUBMITTED">Chưa gửi</option>{Object.entries(reportStatusLabels).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
        <label className="rf-field">Từ ngày<input type="date" value={filters.from} max={filters.to||undefined} onChange={e=>setFilters(old=>({...old,from:e.target.value}))}/></label>
        <label className="rf-field">Đến ngày<input type="date" value={filters.to} min={filters.from||undefined} onChange={e=>setFilters(old=>({...old,to:e.target.value}))}/></label>
        <button className="rf-button" type="button" onClick={()=>{setFilters({...emptyAssignmentFilters});setStatus("");}}>Đặt lại bộ lọc</button>
      </div>
    </div>
    <section className="rf-card rf-report-results" aria-label="Danh sách biên bản">
      <header className="rf-card-header"><h2>Danh sách biên bản <span className="rf-count">{visible.length}</span></h2></header>
      {filters.from&&filters.to&&filters.from>filters.to
        ? <p role="alert" className="rf-inline-error">Ngày kết thúc phải bằng hoặc sau ngày bắt đầu.</p>
        : visible.length ? <ul>{visible.map(item=>{
          const prepare=item.match.status==="FINISHED"&&item.assignment.capabilities.includes("MANAGE_REPORT")&&(!item.report||["DRAFT","REVISION_REQUIRED"].includes(item.report.status));
          const confirm=item.match.status==="FINISHED"&&item.assignment.isFinalAuthority&&item.assignment.capabilities.includes("FINALIZE")&&item.report?.status==="PENDING"&&!item.report.requiresOrganizerReview;
          return <li className="rf-report-row" key={item.match.id}>
            <div className="rf-report-match">
              <small>{item.tournament.name} · {item.roundLabel}</small>
              <strong><TeamMark team={item.home}/>{item.home.name}</strong>
              <strong><TeamMark team={item.away}/>{item.away.name}</strong>
            </div>
            <div className="rf-report-meta">
              <time dateTime={item.schedule.scheduledDate}>{dateLabel(item.schedule.scheduledDate)} · {timeLabel(item.schedule.scheduledDate)}</time>
              {item.venueName&&<small>{item.venueName}</small>}
              <small>{item.assignment.label}</small>
            </div>
            <div className="rf-report-list-score">
              {item.result ? <strong>{item.result.homeScore+(item.result.homeExtraTimeScore??0)} – {item.result.awayScore+(item.result.awayExtraTimeScore??0)}</strong> : <small>Chưa ghi nhận tỷ số</small>}
              {item.result?.homePenaltyScore!=null&&<small>Luân lưu {item.result.homePenaltyScore} – {item.result.awayPenaltyScore}</small>}
            </div>
            <div className="rf-report-list-status">
              {item.report?<StatusBadge status={item.report.status} report/>:<span className="rf-badge">Chưa gửi biên bản</span>}
              {item.report?.status==="PENDING"&&<small>{item.report.requiresOrganizerReview?"BTC xử lý ngoại lệ":"Người xác nhận cuối"}</small>}
            </div>
            <div className="rf-report-list-actions">
              <RefereeLink className="rf-button" href={refereePaths.report(item.match.id)}>Xem biên bản</RefereeLink>
              {(prepare||confirm)&&<RefereeLink className="rf-text-link" href={refereePaths.operation(item.match.id)}>{confirm?"Kiểm tra & xác nhận":"Tiếp tục hoàn thiện"}</RefereeLink>}
            </div>
          </li>;
        })}</ul> : <EmptyState title={reports.length?"Không có biên bản phù hợp bộ lọc":"Chưa có biên bản trận đấu"}>
          {reports.length?"Hãy thay đổi hoặc đặt lại bộ lọc.":"Biên bản xuất hiện khi trận được điều hành và hoàn tất."}
        </EmptyState>}
    </section>
  </section>;
}

export function RefereeReportDetailPage({ context }: { context: RefereeMatchContext }) {
  const report=context.report,submissions=report?.submissionSnapshots??[];
  const [selected,setSelected]=useState(Math.max(0,submissions.length-1));
  useEffect(()=>setSelected(Math.max(0,submissions.length-1)),[context.match.id,submissions.length]);
  const index=Math.min(selected,Math.max(0,submissions.length-1)),snapshot=submissions[index];
  const document=snapshot?reportDocumentFromSubmission(snapshot,index):report?.status==="DRAFT"?reportDocumentFromCurrent(context,report.draft??report):null;
  const canContinue=canPrepareReport(context)||canConfirmReport(context);
  return <><nav className="rf-breadcrumb" aria-label="Đường dẫn trang"><RefereeLink href={refereePaths.overview}>Tổng quan</RefereeLink><span>/</span><RefereeLink href={refereePaths.reports}>Biên bản trận đấu</RefereeLink><span>/</span><span aria-current="page">Chi tiết biên bản</span></nav><header className="rf-page-heading"><div><span className="rf-eyebrow">HỒ SƠ TRẬN ĐẤU</span><h1>Chi tiết biên bản</h1><p>{report?`Phiên bản hiện tại ${report.version??"cũ"}`:"Chưa có biên bản"}</p></div>{report?<StatusBadge status={report.status} report/>:<span className="rf-badge">Chưa gửi biên bản</span>}</header>
  <div className="rf-card rf-report-print-controls"><div className="rf-card-actions">{submissions.length?<label className="rf-field">Lần nộp biên bản<select value={index} onChange={e=>setSelected(Number(e.target.value))}>{submissions.map((submission,i)=><option key={i} value={i}>Lần {i+1}{submission.version?` · phiên bản ${submission.version}`:""} · {dateLabel(submission.submittedAt)} {timeLabel(submission.submittedAt)}</option>)}</select></label>:null}{document?<button type="button" className="rf-button" onClick={()=>window.print()}>In / Lưu PDF</button>:null}{canContinue?<RefereeLink className="rf-button primary" href={refereePaths.operation(context.match.id)}>{canConfirmReport(context)?"Kiểm tra & xác nhận":"Tiếp tục hoàn thiện biên bản"}</RefereeLink>:null}</div></div>
  {document?<RefereeReportDocument document={document}/>:<article className="rf-card rf-section-gap"><EmptyState title={report?"Biên bản cũ chưa có snapshot của lần nộp":"Biên bản chưa được gửi"}>{report?"Không thay nội dung lịch sử bằng đội hình, diễn biến hoặc tổ trọng tài hiện tại.":"Người có quyền hoàn thiện biên bản ở giai đoạn Sau trận."}</EmptyState></article>}
  {report?.reviewHistory?.length?<article className="rf-card rf-section-gap rf-report-history"><header className="rf-card-header"><h2>Lịch sử xử lý biên bản</h2></header><ol className="rf-timeline">{report.reviewHistory.map((review,i)=>{
    const identity=submissions.flatMap(s=>s.context?.crew??[]).find(person=>person.refereeId===review.reviewedBy);
    return <li key={i}><div><strong>{reportStatusLabels[review.status]??"Xử lý biên bản"}{review.reportVersion?` · phiên bản ${review.reportVersion}`:""}</strong><span>{review.reviewerName??identity?.fullName??"Người có thẩm quyền"} · {dateLabel(review.reviewedAt)} {timeLabel(review.reviewedAt)}</span><p>{review.reviewNote??"Xác nhận theo thẩm quyền được giao."}</p></div></li>;
  })}</ol></article>:null}</>;
}
