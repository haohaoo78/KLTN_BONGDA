import { useEffect, useId, useRef, useState } from "react";
import { API_BASE, NOTIFICATION_REALTIME_EVENT } from "../api/client";
import { NavigationIcon } from "./AccountLayout";
import { Modal } from "./Modal";
import "./match-and-inbox-presentation.css";
import { getRefereeAssignments, type RefereeAssignment } from "../api/refereePortal";
import { refereeNotice } from "./referee/refereeWorkspacePresentation";
import { getMyTournamentInvitations, type TournamentPlayerInvitation } from "../api/competition";
import { invitationOpen, taskTime } from "./actorTaskPresentation";
import {
  getMyNotification,
  getMyNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  getUnreadNotificationCount,
  type AppNotification,
  type NotificationFilters,
} from "../api/notifications";

type NavigationProps = {
  referee?: boolean;
  player: boolean;
  captain: boolean;
  onOpenInvitation: (invitationId: string) => void;
  onOpenWithdrawal: (withdrawalId: string) => void;
  onOpenRegistration: (registrationId: string, showRequestHistory?: boolean) => void;
};

type Props = NavigationProps & { userId: string; section: string; onViewAll: () => void };

function notificationTime(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString("vi-VN");
}
function reference(item: AppNotification, key: string) {
  const id = item.data?.[key];
  return typeof id === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id) ? id : null;
}

function useRefereeNotices(enabled: boolean) {
  const [assignments, setAssignments] = useState<RefereeAssignment[]>([]);
  useEffect(() => {
    let current = true;
    const refresh = () => {
      void getRefereeAssignments().then(result => {
        if (current) setAssignments(result.items);
      }).catch(() => { if (current) setAssignments([]); });
    };
    if (enabled) {
      refresh();
      window.addEventListener(NOTIFICATION_REALTIME_EVENT, refresh);
    }
    return () => { current = false; window.removeEventListener(NOTIFICATION_REALTIME_EVENT, refresh); };
  }, [enabled]);
  return (item: AppNotification) => enabled ? refereeNotice(item, assignments)
    : { title: item.title, body: item.body, context: notificationContext(item), href: null };
}

function relatedAction(item: AppNotification, navigation: NavigationProps, refereeHref: string | null) {
  const withdrawal = reference(item, "withdrawalRequestId");
  const invitation = reference(item, "invitationId");
  const registration = reference(item, "registrationId");
  const match = reference(item, "matchId");
  if (navigation.player && item.type === "TOURNAMENT_INVITATION" && withdrawal && ["APPROVED","REJECTED"].includes(String(item.data?.status))) {
    return { label: "Xem yêu cầu rút khỏi giải", open: () => navigation.onOpenWithdrawal(withdrawal) };
  }
  if (navigation.player && item.type === "TOURNAMENT_INVITATION" && invitation && !withdrawal) {
    return { label: "Xem lời mời liên quan", open: () => navigation.onOpenInvitation(invitation) };
  }
  if (navigation.captain && item.type === "TOURNAMENT_REGISTRATION" && registration) {
    const showRequestHistory = Boolean(withdrawal || reference(item, "changeRequestId"));
    return { label: showRequestHistory ? "Xem yêu cầu và kết quả xử lý" : "Mở hồ sơ đăng ký liên quan", open: () => navigation.onOpenRegistration(registration, showRequestHistory) };
  }
  if (match && navigation.referee) return refereeHref ? { label: "Xem trận", open: () => window.location.assign(refereeHref) } : null;
  if (match) return { label: "Xem trận liên quan", open: () => window.location.assign("/matches/" + encodeURIComponent(match)) };
  return null;
}

function notificationContext(item: AppNotification) {
  return [item.data?.teamName, item.data?.tournamentName].filter(value => typeof value === "string" && value.trim()).join(" · ");
}

function inboxNotice(item: AppNotification, view: { title:string; body:string; context:string; href:string|null }, invitation?: TournamentPlayerInvitation) {
  const teamName=item.data?.teamName || invitation?.team_name;
  const tournamentName=item.data?.tournamentName || invitation?.tournament_name;
  const matchName=item.data?.matchName || (item.data?.homeTeamName&&item.data?.awayTeamName
    ? `${item.data.homeTeamName} – ${item.data.awayTeamName}` : null);
  const references=[["teamId",teamName],["tournamentId",tournamentName],["matchId",matchName],
    ["homeTeamId",item.data?.homeTeamName],["awayTeamId",item.data?.awayTeamName]] as const;
  const readable=(value:string)=>references.reduce((label,[key,name])=>{
    const id=reference(item,key);
    return id&&typeof name==="string"&&name.trim()?label.replaceAll(id,name.trim()):label;
  },value);
  const context=[matchName,teamName,tournamentName].filter(name=>typeof name==="string"&&name.trim()).join(" · ");
  return {...view,title:readable(view.title),body:readable(view.body),context:view.href&&view.context?view.context:context||view.context};
}

const responseStatuses = new Set(["REVISION_REQUIRED","NEEDS_SUPPLEMENT","CONFLICT_ADJUSTMENT_REQUIRED","APPROVAL_REVIEW_OPEN","SUPPLEMENT_REQUIRED"]);
function priority(item: AppNotification, invitations?: Map<string, TournamentPlayerInvitation>) {
  const invitation = reference(item, "invitationId");
  if (invitation) {
    const current = invitations?.get(invitation);
    if (current && invitationOpen(current)) return 0;
  }
  if (!item.isRead && responseStatuses.has(String(item.data?.status))) return 1;
  return item.isRead ? 3 : 2;
}

export function NotificationBell({ userId, section, onViewAll, ...navigation }: Props) {
  const dropdownId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [markingAll, setMarkingAll] = useState(false);
  const [selected, setSelected] = useState<AppNotification | null>(null);
  const [bellInvitations, setBellInvitations] = useState<Map<string, TournamentPlayerInvitation>>(new Map());
  const presentation = useRefereeNotices(open && Boolean(navigation.referee));

  async function load() {
    setLoading(true);
    try {
      const [list, count] = await Promise.all([
        getMyNotifications({ limit: 10, offset: 0 }),
        getUnreadNotificationCount(),
      ]);
      setItems(list.notifications);
      setUnreadCount(count.count);
      setError("");
    } catch (reason) {
      setError("Không tải được thông báo. Vui lòng kiểm tra kết nối rồi thử lại.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, [userId]);

  useEffect(() => {
    if (!userId) return;
    const stream = new EventSource(`${API_BASE.replace(/\/$/, "")}/notifications/events`, { withCredentials: true });
    const refreshFromEvent = (event: Event) => {
      void load();
      window.dispatchEvent(new CustomEvent(NOTIFICATION_REALTIME_EVENT, { detail: (event as MessageEvent).data }));
    };
    stream.addEventListener("notification", refreshFromEvent);
    // Polling has no MessageEvent payload. Keep it separate so it cannot
    // dispatch an event with undefined data every 30 seconds.
    const fallback = window.setInterval(() => { void load(); }, 30_000);
    return () => { stream.close(); window.clearInterval(fallback); };
  }, [userId]);

  useEffect(() => {
    setOpen(false);
  }, [section, userId]);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: PointerEvent) {
      if (event.target instanceof Node && !containerRef.current?.contains(event.target)) setOpen(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      event.preventDefault();
      setOpen(false);
      triggerRef.current?.focus();
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  useEffect(() => {
    if (!open || !navigation.player) return;
    let active = true;
    getMyTournamentInvitations().then(result => {
      if (active) setBellInvitations(new Map(result.invitations.map(item => [item.id, item])));
    }).catch(() => { if (active) setBellInvitations(new Map()); });
    return () => { active = false; };
  }, [open, navigation.player, userId]);

  async function openNotification(notification: AppNotification) {
    try {
      const { notification: detail } = await getMyNotification(notification.id);
      if (!detail.isRead) await markNotificationRead(detail.id);
      setItems((current) => current.map((item) => item.id === detail.id ? { ...detail, isRead: true } : item));
      setUnreadCount((count) => Math.max(0, count - (detail.isRead ? 0 : 1)));
      const action = relatedAction(detail, navigation, presentation(detail).href);
      if (action) { setOpen(false); action.open(); }
      else setSelected({ ...detail, isRead: true });
    } catch (reason) {
      setError("Không mở được thông báo. Vui lòng thử lại.");
    }
  }

  async function markAll() {
    if (markingAll || !unreadCount) return;
    setMarkingAll(true);
    try {
      await markAllNotificationsRead();
      setItems((current) => current.map((item) => ({ ...item, isRead: true })));
      setUnreadCount(0);
    } catch (reason) {
      setError("Không thể cập nhật trạng thái đã đọc. Vui lòng thử lại.");
    } finally {
      setMarkingAll(false);
    }
  }

  return (
    <div className="notification-bell" ref={containerRef}>
      <button ref={triggerRef} className="icon-button notification-bell-button" type="button" aria-label={`Thông báo${unreadCount ? `, ${unreadCount} chưa đọc` : ""}`} aria-expanded={open} aria-controls={dropdownId} aria-haspopup="dialog" onClick={() => { if (open) setOpen(false); else { setOpen(true); void load(); } }}>
        <svg viewBox="0 0 24 24" width="19" height="19" fill="none" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 21h4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
        {unreadCount > 0 ? <span className="notification-badge">{unreadCount > 99 ? "99+" : unreadCount}</span> : null}
      </button>
      {open ? (
        <section id={dropdownId} className="notification-dropdown" aria-label="Thông báo mới nhất" role="dialog">
          <div className="notification-dropdown-heading"><strong>Thông báo</strong><button className="text-button" type="button" onClick={() => void markAll()} disabled={!unreadCount || markingAll}>{markingAll ? "Đang cập nhật…" : "Đánh dấu tất cả đã đọc"}</button></div>
          {loading && items.length ? <p className="notification-loading" role="status">Đang đồng bộ thông báo…</p> : null}
          {error ? <div className="notification-error" role="alert"><span>{error}</span><button type="button" onClick={() => void load()}>Thử lại</button></div> : null}
          {selected ? <div className="notification-item"><strong>{presentation(selected).title}</strong><span>{presentation(selected).body}</span><small>{notificationTime(selected.createdAt)} · Đã đọc</small><button type="button" className="text-button" onClick={() => setSelected(null)}>Quay lại danh sách</button></div> : loading && !items.length ? <p className="notification-empty" role="status">Đang tải thông báo…</p> : items.length ? [...items].sort((a,b) => priority(a, bellInvitations) - priority(b, bellInvitations)).slice(0, 10).map((item) => (
            <button className={`notification-item ${item.isRead ? "" : "is-unread"}`} type="button" key={item.id} onClick={() => void openNotification(item)}>
              <span className="notification-item-icon" aria-hidden="true"><NavigationIcon name={item.type === "TOURNAMENT_INVITATION" ? "trophy" : "bell"} /></span><strong>{presentation(item).title}</strong><span>{presentation(item).body}</span>{presentation(item).context && <small>{presentation(item).context}</small>}<small>{notificationTime(item.createdAt)} · {item.isRead ? "Đã đọc" : "Chưa đọc"}</small>
            </button>
          )) : !loading ? <p className="notification-empty">Chưa có thông báo.</p> : null}
          <button className="notification-view-all" type="button" onClick={() => { setOpen(false); onViewAll(); }}>Xem tất cả thông báo</button>
        </section>
      ) : null}
    </div>
  );
}

export function NotificationsPanel(navigation: NavigationProps) {
  const presentation = useRefereeNotices(Boolean(navigation.referee));
  const [items, setItems] = useState<AppNotification[]>([]);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState("");
  const [read, setRead] = useState<NonNullable<NotificationFilters["read"]>>("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [applied, setApplied] = useState<NotificationFilters>({ limit: 10, offset: 0 });
  const [detail, setDetail] = useState<AppNotification | null>(null);
  const [invitations, setInvitations] = useState<TournamentPlayerInvitation[]>([]);
  const [invitationError, setInvitationError] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    if (navigation.player) {
      getMyTournamentInvitations().then(result => {
        if (active) { setInvitations(result.invitations); setInvitationError(false); }
      }).catch(() => { if (active) { setInvitations([]); setInvitationError(true); } });
    }
    getMyNotifications(applied)
      .then(({ notifications, pagination }) => {
        if (active) {
          setItems(notifications);
          setTotal(pagination.total);
          setError("");
        }
      })
      .catch(() => setError("Không tải được thông báo. Vui lòng thử lại."))
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [applied, navigation.player]);

  useEffect(() => {
    const stream = new EventSource(`${API_BASE.replace(/\/$/, "")}/notifications/events`, { withCredentials: true });
    const refresh = () => setApplied((current) => ({ ...current }));
    stream.addEventListener("notification", refresh);
    const fallback = window.setInterval(refresh, 30_000);
    return () => { stream.close(); window.clearInterval(fallback); };
  }, []);

  async function selectNotification(item: AppNotification) {
    try {
      const { notification } = await getMyNotification(item.id);
      if (!notification.isRead) {
        const { notification: updated } = await markNotificationRead(item.id);
        setItems((current) => current.map((entry) => entry.id === item.id ? updated : entry));
        setDetail(updated);
      } else {
        setDetail(notification);
      }
    } catch (reason) {
      setError("Không mở được thông báo. Vui lòng thử lại.");
    }
  }

  function applyFilters() {
    setApplied({ search, read, from, to, limit: 10, offset: 0 });
  }

  const currentPage = Math.floor((applied.offset ?? 0) / 10) + 1;
  const pageCount = Math.max(1, Math.ceil(total / 10));
  const activeInvitations = invitations.filter(item => invitationOpen(item)).sort((a,b) => a.expires_at.localeCompare(b.expires_at));
  const invitationsById = new Map(invitations.map(item => [item.id, item]));
  const display = (item: AppNotification) => inboxNotice(item,presentation(item),invitationsById.get(reference(item,"invitationId")??""));
  const detailView = detail ? display(detail) : null;
  const action = detail ? relatedAction(detail, navigation, detailView?.href ?? null) : null;
  const orderedItems = [...items].sort((a,b) => priority(a, invitationsById) - priority(b, invitationsById));
  const needsAction = (item: AppNotification) => {
    if (!relatedAction(item,navigation,presentation(item).href)) return false;
    const current = invitationsById.get(reference(item,"invitationId")??"");
    return current ? invitationOpen(current) : responseStatuses.has(String(item.data?.status)) && !item.isRead;
  };
  const groups = [
    { label:"Cần xử lý", items:orderedItems.filter(needsAction) },
    { label:"Thông tin", items:orderedItems.filter(item=>!needsAction(item)) },
  ];
  const filtered=Boolean(applied.search||applied.from||applied.to||(applied.read&&applied.read!=="all"));

  return (
    <section className="panel data-panel notifications-page">
      <div className="panel-heading"><div><span className="eyebrow">HỘP THƯ CÁ NHÂN</span><h2>Tất cả thông báo</h2></div></div>
      {navigation.player && (activeInvitations.length > 0 || invitationError) && <section className="notification-attention">
        <h3>Lời mời cần phản hồi</h3>
        {invitationError && <p role="status">Chưa tải được các lời mời cần phản hồi. <button type="button" className="text-button" onClick={() => setApplied(current => ({...current}))}>Thử lại</button></p>}
        {activeInvitations.map(item => <button className="notification-inbox-item notification-inbox-invitation" type="button" key={item.id} onClick={() => navigation.onOpenInvitation(item.id)}>
          <strong>{item.tournament_name ?? "Giải đấu"}</strong><span>{item.team_name ?? "Đội gửi lời mời"}</span>
          <small>Hạn phản hồi: {taskTime(item.expires_at)} · Mở lời mời</small>
        </button>)}
      </section>}
      <div className="notification-filters">
        <label className="field">Từ khóa<input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Tìm tiêu đề hoặc nội dung" /></label>
        <label className="field">Trạng thái<select value={read} onChange={(event) => setRead(event.target.value as typeof read)}><option value="all">Tất cả</option><option value="unread">Chưa đọc</option><option value="read">Đã đọc</option></select></label>
        <label className="field">Từ ngày<input type="date" value={from} onChange={(event) => setFrom(event.target.value)} /></label>
        <label className="field">Đến ngày<input type="date" value={to} onChange={(event) => setTo(event.target.value)} /></label>
        <div className="notification-filter-actions"><button className="primary-button" type="button" onClick={applyFilters}>Áp dụng</button><button className="text-button" type="button" onClick={() => { setSearch(""); setRead("all"); setFrom(""); setTo(""); setApplied({ limit: 10, offset: 0 }); }}>Xóa bộ lọc</button></div>
      </div>
      {error ? <p className="notification-error" role="alert">{error}</p> : null}
      {loading ? <div className="loading-state">Đang tải thông báo…</div> : items.length ? (
        <div className="notification-list notification-inbox">
          {groups.filter(group=>group.items.length).map(group=><section className="notification-inbox-group" key={group.label}>
            <h3>{group.label}</h3>
            <ul>{group.items.map(item=>{
              const view=display(item);
              return <li key={item.id}><button className={`notification-inbox-item ${item.isRead?"":"is-unread"}`} type="button" onClick={()=>void selectNotification(item)}>
                <span className="notification-inbox-title"><i aria-hidden="true"/><strong>{view.title}</strong>{!item.isRead&&<span className="notification-inbox-unread">Chưa đọc</span>}</span>
                <time dateTime={item.createdAt}>{taskTime(item.createdAt)}</time>
                <span className="notification-inbox-body">{view.body}</span>
                {view.context&&<small className="notification-inbox-context">{view.context}</small>}
              </button></li>;
            })}</ul>
          </section>)}
        </div>
      ) : !error && <div className="notification-empty">{filtered?"Không có thông báo phù hợp với bộ lọc.":"Hộp thư chưa có thông báo."}</div>}
      <div className="notification-pagination"><span>{total} thông báo · Trang {currentPage}/{pageCount}</span><div><button className="text-button" type="button" disabled={currentPage <= 1} onClick={() => setApplied((current) => ({ ...current, offset: Math.max(0, (current.offset ?? 0) - 10) }))}>Trước</button><button className="text-button" type="button" disabled={currentPage >= pageCount} onClick={() => setApplied((current) => ({ ...current, offset: (current.offset ?? 0) + 10 }))}>Sau</button></div></div>
      {detail && detailView && <Modal open title={detailView.title} eyebrow="CHI TIẾT THÔNG BÁO" className="notification-inbox-detail" onClose={()=>setDetail(null)}>
        {detailView.context && <p><strong>{detailView.context}</strong></p>}
        <p>{detailView.body}</p><small>{taskTime(detail.createdAt)} · {detail.isRead ? "Đã đọc" : "Chưa đọc"}</small>
        {navigation.referee && reference(detail, "matchId") && !action && <p className="muted">Không có liên kết tác nghiệp cho trận này trong phân công hiện tại.</p>}
        {action && <div className="form-actions"><button className="primary-button" type="button" onClick={() => { setDetail(null); action.open(); }}>{action.label}</button></div>}
      </Modal>}
    </section>
  );
}
