import { useEffect, useState } from "react";
import type { RefereeAssignment } from "../../api/refereePortal";
import { getMyNotifications, type AppNotification } from "../../api/notifications";
import { NOTIFICATION_REALTIME_EVENT } from "../../api/client";
import { dateLabel, timeLabel, EmptyState, MatchSummaryCard, RefereeIcon, RefereeLink } from "./RefereeShared";
import { RefereeAssignmentRows } from "./RefereeAssignmentsPage";
import { assignmentAction, refereeNotice } from "./refereeWorkspacePresentation";
import { refereePaths } from "./refereeRoutes";

export function RefereeOverviewPage({ items, fullName }: { items: RefereeAssignment[]; fullName: string }) {
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [notificationError, setNotificationError] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    const refresh = () => {
      void getMyNotifications({ limit: 30 }).then(({ notifications: rows }) => {
        if (active) { setNotifications(rows); setNotificationError(false); }
      }).catch(() => { if (active) setNotificationError(true); });
    };
    refresh();
    window.addEventListener(NOTIFICATION_REALTIME_EVENT, refresh);
    return () => { active = false; window.removeEventListener(NOTIFICATION_REALTIME_EVENT, refresh); };
  }, [retry]);

  const upcoming = items.filter(item => ["SCHEDULED", "LINEUP_CONFIRMED"].includes(item.match.status))
    .sort((a,b) => a.schedule.scheduledDate.localeCompare(b.schedule.scheduledDate));
  const tasks = items.map(item => ({ item, action: assignmentAction(item) }))
    .filter(entry => entry.action.priority != null)
    .sort((a,b) => (a.action.priority ?? 0) - (b.action.priority ?? 0)
      || a.item.schedule.scheduledDate.localeCompare(b.item.schedule.scheduledDate));
  const selected = tasks[0]?.item ?? upcoming.find(item => {
    const now = item.workflow ? Date.parse(item.workflow.effectiveNow) : Date.now();
    return Date.parse(item.schedule.scheduledDate) >= now;
  });
  const recent = [...items].filter(item => item !== selected)
    .sort((a,b) => b.schedule.scheduledDate.localeCompare(a.schedule.scheduledDate)).slice(0,5);
  const notices = notifications.map(notice => ({ notice, view: refereeNotice(notice, items) }))
    .filter(item => item.view.relevant).slice(0,4);
  return <>
    <header className="rf-page-heading"><div><h1>Tổng quan</h1><p>Xin chào, <strong>{fullName}</strong>.</p></div>
      <span className="rf-today"><RefereeIcon name="calendar" />{dateLabel(new Date().toISOString())}</span>
    </header>
    <div className="rf-overview-metrics" aria-label="Tình hình phân công">
      <span><strong>{items.length}</strong> trận được phân công</span>
      <span><strong>{tasks.length}</strong> trận có việc cần xử lý</span>
    </div>
    <div className="rf-overview-grid"><div className="rf-stack">
      {selected ? <MatchSummaryCard item={selected} /> : <article className="rf-card">
        <EmptyState title="Không có trận cần tác nghiệp ngay">Xem lịch phân công để tra cứu các trận và biên bản.</EmptyState>
      </article>}
      <article className="rf-card"><header className="rf-card-header"><h2>Lịch phân công gần nhất</h2>
        <RefereeLink className="rf-text-link" href={refereePaths.assignments}>Xem lịch phân công →</RefereeLink></header>
        {recent.length ? <RefereeAssignmentRows items={recent} /> : <EmptyState title={selected ? "Không có phân công khác" : "Chưa có phân công chính thức"} />}
      </article>
    </div><aside className="rf-stack">
      <article className="rf-card"><header className="rf-card-header"><h2>Công việc còn thiếu</h2></header>
        {tasks.length ? <ul className="rf-notifications rf-task-list">{tasks.slice(0,5).map(({item,action}) => <li key={item.match.id}>
          <strong>{item.home.name} – {item.away.name}</strong><p>{action.note}</p>
          {item !== selected && action.href && <RefereeLink className="rf-text-link" href={action.href}>{action.label} →</RefereeLink>}
        </li>)}</ul> : <p className="rf-muted rf-card-padding">Không có việc đang chờ bạn xử lý.</p>}
      </article>
      <article className="rf-card"><header className="rf-card-header"><h2>Thông báo tác nghiệp</h2></header>
        {notificationError ? <p className="rf-inline-error" role="alert">Chưa tải được thông báo. <button className="rf-button" type="button" onClick={() => setRetry(value => value + 1)}>Thử lại</button></p>
          : notices.length ? <ul className="rf-notifications">{notices.map(({notice,view}) => <li key={notice.id} className={notice.isRead ? "" : "is-unread"}>
            <strong>{view.title}</strong>{view.context && <p>{view.context}</p>}<p>{view.body}</p>
            <small>{dateLabel(notice.createdAt)} · {timeLabel(notice.createdAt)}</small>
            {view.href && <RefereeLink className="rf-text-link rf-notice-link" href={view.href}>Xem trận →</RefereeLink>}
          </li>)}</ul> : <p className="rf-muted rf-card-padding">Chưa có thông báo tác nghiệp.</p>}
        <RefereeLink className="rf-text-link rf-card-bottom-link" href="/referee?section=notifications">Xem tất cả thông báo →</RefereeLink>
      </article>
    </aside></div>
  </>;
}
