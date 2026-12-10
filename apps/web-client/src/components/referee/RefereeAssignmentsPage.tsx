import { useMemo, useState } from "react";
import type { RefereeAssignment } from "../../api/refereePortal";
import { dateLabel, timeLabel, EmptyState, RefereeLink, StatusBadge, TeamMark, roundDescription, matchStatusLabels } from "./RefereeShared";
import { assignmentAction } from "./refereeWorkspacePresentation";

export type AssignmentFilters = { search: string; tournamentId: string; from: string; to: string; position: string; status: string };
export const emptyAssignmentFilters: AssignmentFilters = { search: "", tournamentId: "", from: "", to: "", position: "", status: "" };
export function filterRefereeAssignments(items: RefereeAssignment[], filters: AssignmentFilters): RefereeAssignment[] {
  const query = filters.search.trim().toLocaleLowerCase("vi");
  return items.filter((item) => {
    const date = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(item.schedule.scheduledDate));
    return (!query || `${item.home.name} ${item.away.name} ${item.tournament.name} ${item.groupName ?? ""} ${item.roundLabel} ${item.venueName}`.toLocaleLowerCase("vi").includes(query))
      && (!filters.tournamentId || filters.tournamentId === item.tournament.id) && (!filters.position || filters.position === item.assignment.position)
      && (!filters.status || filters.status === item.match.status) && (!filters.from || date >= filters.from) && (!filters.to || date <= filters.to);
  });
}

export function RefereeAssignmentRows({ items }: { items: RefereeAssignment[] }) {
  return <ul className="rf-assignment-rows">{items.map(item => {
    const action = assignmentAction(item);
    const date = item.schedule.scheduledDate;
    return <li key={item.match.id}>
      <time className="rf-assignment-datetime" dateTime={date}><strong>{timeLabel(date)}</strong><small>{dateLabel(date)}</small></time>
      <div className="rf-assignment-identity">
        <div className="rf-table-teams">
          <span><TeamMark team={item.home} />{item.home.name}</span><span><TeamMark team={item.away} />{item.away.name}</span>
        </div>
        <small>{item.tournament.name} · {roundDescription(item)}</small>
      </div>
      <div className="rf-assignment-state"><StatusBadge status={item.match.status} />
        <small>{item.venueName} · {item.assignment.label}</small>
        {action.note && <small>{action.note}</small>}
      </div>
      {action.href && <RefereeLink className={action.priority == null ? "rf-button" : "rf-button primary"} href={action.href}>{action.label}</RefereeLink>}
    </li>;
  })}</ul>;
}

export function RefereeAssignmentsPage({ items }: { items: RefereeAssignment[] }) {
  const [filters, setFilters] = useState<AssignmentFilters>({ ...emptyAssignmentFilters });
  const visible = useMemo(() => filterRefereeAssignments(items, filters), [items, filters]);
  const groups = useMemo(() => {
    const groups = new Map<string, {tournament: RefereeAssignment["tournament"]; date: string; items: RefereeAssignment[]}>();
    for (const item of [...visible].sort((a,b)=>a.tournament.name.localeCompare(b.tournament.name,"vi") || a.tournament.id.localeCompare(b.tournament.id) || a.schedule.scheduledDate.localeCompare(b.schedule.scheduledDate))) {
      const day = new Intl.DateTimeFormat("en-CA", {timeZone:"Asia/Ho_Chi_Minh",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date(item.schedule.scheduledDate));
      const key = `${item.tournament.id}:${day}`;
      if (!groups.has(key)) groups.set(key,{tournament:item.tournament,date:day,items:[]});
      groups.get(key)!.items.push(item);
    }
    return [...groups.entries()];
  }, [visible]);
  const change = (key: keyof AssignmentFilters, value: string) => setFilters((current) => ({ ...current, [key]: value }));
  const tournaments = [...new Map(items.map((item) => [item.tournament.id, item.tournament])).values()];
  const positions = [...new Map(items.map((item) => [item.assignment.position, item.assignment])).values()];
  return <><header className="rf-page-heading"><div><span className="rf-eyebrow">NHIỆM VỤ ĐƯỢC GIAO</span><h1>Lịch phân công</h1><p>Các trận đấu đã được BTC công bố phân công cho bạn.</p></div></header>
    <section className="rf-card"><div className="rf-filters" role="search" aria-label="Lọc lịch phân công"><label className="rf-search-field">Tìm kiếm<input value={filters.search} onChange={(event) => change("search", event.target.value)} placeholder="Tên giải, đội bóng, vòng hoặc sân…" type="search" /></label><label>Giải đấu<select value={filters.tournamentId} onChange={(event) => change("tournamentId", event.target.value)}><option value="">Tất cả giải đấu</option>{tournaments.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label><label>Từ ngày<input type="date" value={filters.from} max={filters.to || undefined} onChange={(event) => change("from", event.target.value)} /></label><label>Đến ngày<input type="date" value={filters.to} min={filters.from || undefined} onChange={(event) => change("to", event.target.value)} /></label><label>Nhiệm vụ<select value={filters.position} onChange={(event) => change("position", event.target.value)}><option value="">Tất cả nhiệm vụ</option>{positions.map((item) => <option key={item.position} value={item.position}>{item.label}</option>)}</select></label><label>Trạng thái<select value={filters.status} onChange={(event) => change("status", event.target.value)}><option value="">Tất cả trạng thái</option>{Object.entries(matchStatusLabels).filter(([key]) => key !== "UNSCHEDULED").map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label><button className="rf-button" type="button" onClick={() => setFilters({ ...emptyAssignmentFilters })}>Đặt lại bộ lọc</button></div>
    <header className="rf-card-header"><h2>Danh sách phân công <span className="rf-count">{visible.length}</span></h2></header>
    {filters.from && filters.to && filters.from > filters.to
      ? <p className="rf-inline-error" role="alert">Ngày kết thúc phải bằng hoặc sau ngày bắt đầu.</p>
      : visible.length ? groups.map(([key, group]) => <section key={key} className="rf-assignment-day">
        <header><h3>{group.tournament.name}</h3><span>{dateLabel(group.date + "T12:00:00+07:00")} · {group.items.length} trận</span></header>
        <RefereeAssignmentRows items={group.items} />
      </section>) : <EmptyState title={items.length ? "Không có trận phù hợp bộ lọc" : "Chưa có phân công chính thức"}>
        {items.length ? "Thử thay đổi hoặc đặt lại bộ lọc." : "Trận sẽ xuất hiện khi BTC công bố phân công."}</EmptyState>}
    </section></>;
}
