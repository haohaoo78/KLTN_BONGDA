import { useEffect, type ReactNode } from "react";
import type { UserRole } from "@sfl/shared";
import { accountNavigation, roleTitles, type Section } from "./accountNavigation";
import { useDemoRuntime } from "../utils/demoRuntime";
import "./system-settings.css";

export function NavigationIcon({ name }: { name: string }) {
  const paths: Record<string, ReactNode> = {
    home: <><path d="m3 10 9-7 9 7v10H3V10Z" /><path d="M9 20v-7h6v7" /></>,
    trophy: <><path d="M7 3h10v6a5 5 0 0 1-10 0V3Zm5 11v6m-4 1h8M7 5H3v3a4 4 0 0 0 4 4m10-7h4v3a4 4 0 0 1-4 4" /></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M7 2v6m10-6v6M3 11h18m-13 4h2m4 0h2m-8 3h2" /></>,
    ranking: <><path d="M4 20V10h5v10m0 0V4h6v16m0 0v-7h5v7M2 21h20" /></>,
    school: <><path d="m2 9 10-6 10 6-10 6L2 9Zm4 3v7h12v-7m-6 3v6" /></>,
    request: <><rect x="5" y="4" width="14" height="17" rx="2" /><path d="M9 4V2h6v2m-7 7 2 2 5-5M8 17h8" /></>,
    document: <><path d="M6 2h9l4 4v16H6V2Zm9 0v5h4M9 12h7m-7 4h7" /></>,
    bell: <><path d="M5 17h14l-2-4V9a5 5 0 0 0-10 0v4l-2 4Zm5 4h4" /></>,
    user: <><circle cx="12" cy="7" r="4" /><path d="M4 21v-2a8 8 0 0 1 16 0v2" /></>,
    users: <><circle cx="9" cy="7" r="3" /><path d="M2 21v-3a7 7 0 0 1 14 0v3m0-17a3 3 0 0 1 0 6m3 11v-4a6 6 0 0 0-3-5" /></>,
    teams: <><path d="m8 3-6 4 3 5 3-2v11h8V10l3 2 3-5-6-4a4 4 0 0 1-8 0Z" /></>,
    menu: <path d="M3 6h18M3 12h18M3 18h18" />,
    close: <path d="m6 6 12 12M6 18 18 6" />,
    collapse: <><path d="M4 3v18m14-15-6 6 6 6" /></>,
    logout: <><path d="M10 3H4v18h6m-1-9h12m-4-4 4 4-4 4" /></>,
    refresh: <><path d="M20 10a8 8 0 1 0-1 7M20 3v7h-7" /></>,
    settings: <><path d="M4 6h16M4 12h16M4 18h16" /><circle cx="9" cy="6" r="2" fill="currentColor" /><circle cx="15" cy="12" r="2" fill="currentColor" /><circle cx="9" cy="18" r="2" fill="currentColor" /></>,
  };
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name] ?? paths.document}</svg>;
}

export function AccountSidebar({ role, roles, section, name, onNavigate, onSwitchRole, onLogout, collapsed, onCollapse, mobileOpen, onClose }: {
  role: UserRole; roles: UserRole[]; section: Section; name: string;
  onNavigate: (section: Section) => void; onSwitchRole: (role: UserRole) => void; onLogout: () => void;
  collapsed: boolean; onCollapse: () => void; mobileOpen: boolean; onClose: () => void;
}) {
  useEffect(() => {
    if (!mobileOpen) return;
    const drawerViewport = window.matchMedia("(max-width: 980px)");
    const closeOnDesktop = () => { if (!drawerViewport.matches) onClose(); };
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    closeOnDesktop();
    drawerViewport.addEventListener("change", closeOnDesktop);
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      drawerViewport.removeEventListener("change", closeOnDesktop);
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [mobileOpen, onClose]);
  useEffect(() => {
    if (!mobileOpen) return;
    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const sidebar = document.getElementById("account-sidebar");
    sidebar?.querySelector<HTMLButtonElement>(".account-sidebar-close")?.focus();
    const trapFocus = (event: KeyboardEvent) => {
      if (event.key !== "Tab") return;
      const focusable = Array.from(sidebar?.querySelectorAll<HTMLElement>("button, select") ?? []).filter(element => element.getClientRects().length > 0);
      const first = focusable[0], last = focusable[focusable.length - 1];
      if (event.shiftKey && (document.activeElement === first || !sidebar?.contains(document.activeElement))) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && (document.activeElement === last || !sidebar?.contains(document.activeElement))) { event.preventDefault(); first?.focus(); }
    };
    document.addEventListener("keydown", trapFocus);
    return () => { document.body.style.overflow = previousOverflow; document.removeEventListener("keydown", trapFocus); previouslyFocused?.focus(); };
  }, [mobileOpen]);
  return <>
    {mobileOpen ? <button className="account-nav-overlay" aria-label="Đóng menu điều hướng" onClick={onClose} type="button" /> : null}
    <aside id="account-sidebar" className={`account-sidebar${collapsed ? " is-collapsed" : ""}${mobileOpen ? " is-mobile-open" : ""}`} aria-label={`Điều hướng ${roleTitles[role]}`}>
      <div className="account-sidebar-brand"><button className="account-brand" type="button" onClick={() => onNavigate("overview")} aria-label="SÂN CỎ — Tổng quan"><svg width="34" height="38" viewBox="0 0 40 44" fill="none" aria-hidden="true"><path d="M20 2 37 8v13c0 9-7 16-17 21C10 37 3 30 3 21V8L20 2Z" stroke="currentColor" strokeWidth="1.7" /><path d="m20 12 7 5-2.7 8.3h-8.6L13 17l7-5Zm0 0V6m7 11 6 2m-8.7 6.3 4 5.7m-12.6-5.7-4 5.7M13 17l-6 2" stroke="currentColor" strokeWidth="1.5" /></svg><span><strong>SÂN CỎ</strong><small>BÓNG ĐÁ SINH VIÊN</small></span></button><button className="account-sidebar-close" type="button" aria-label="Đóng menu" onClick={onClose}><NavigationIcon name="close" /></button></div>
      <div className="account-role-label"><span>KHÔNG GIAN</span><strong>{roleTitles[role]}</strong>{roles.length > 1 ? <label><span className="account-sr-only">Chuyển vai trò đang có</span><select value={role} onChange={event => onSwitchRole(event.target.value as UserRole)}>{roles.map(value => <option value={value} key={value}>{roleTitles[value]}</option>)}</select></label> : null}</div>
      <nav className="account-navigation" aria-label="Điều hướng tài khoản">{accountNavigation(role, roles).map((group, index) => <div className="account-navigation-group" key={group.title || index}>{group.title ? <h2>{group.title}</h2> : null}{group.items.map(item => <button className={`account-nav-item${section === item.id ? " is-active" : ""}`} key={item.id} type="button" title={collapsed ? item.label : undefined} aria-label={item.label} aria-current={section === item.id ? "page" : undefined} onClick={() => { onNavigate(item.id); onClose(); }}><NavigationIcon name={item.icon} /><span>{item.label}</span></button>)}</div>)}</nav>
      <div className="account-sidebar-footer"><span className="account-avatar">{name.trim().split(/\s+/).slice(0, 2).map(word => word[0]).join("")}</span><span className="account-sidebar-name">{name}</span><button type="button" onClick={onLogout} aria-label="Đăng xuất" title="Đăng xuất"><NavigationIcon name="logout" /></button></div>
      <button className="account-collapse" type="button" onClick={onCollapse} aria-label={collapsed ? "Mở rộng sidebar" : "Thu gọn sidebar"} aria-expanded={!collapsed}><NavigationIcon name="collapse" /><span>Thu gọn menu</span></button>
    </aside>
  </>;
}

export function AccountHeader({ role, title, group, name, notification, mobileOpen, showRefreshOnMobile, onMenu, onAccount, onRefresh }: {
  role: UserRole; title: string; group: string; name: string; notification: ReactNode; mobileOpen: boolean; showRefreshOnMobile?: boolean; onMenu: () => void; onAccount: () => void; onRefresh: () => void;
}) {
  const demoEnabled = useDemoRuntime()?.mode === "demo" && ["ADMIN", "BTC", "REFEREE"].includes(role);
  return <header className="account-header"><button className="account-menu-button" type="button" onClick={onMenu} aria-label={mobileOpen ? "Đóng menu điều hướng" : "Mở menu điều hướng"} aria-expanded={mobileOpen} aria-controls="account-sidebar"><NavigationIcon name="menu" /></button><div className="account-header-context"><nav aria-label="Breadcrumb"><span>SÂN CỎ</span><span aria-hidden="true">/</span><span>{roleTitles[role]}</span>{group ? <><span aria-hidden="true">/</span><span>{group.toLocaleLowerCase("vi-VN")}</span></> : null}</nav><strong>{title}</strong></div><div className="account-header-actions">{demoEnabled && <span className="system-demo-badge">Chế độ Demo</span>}<button className={showRefreshOnMobile ? "account-refresh is-mobile-visible" : "account-refresh"} type="button" onClick={onRefresh} aria-label="Làm mới dữ liệu" title="Làm mới dữ liệu"><NavigationIcon name="refresh" /></button>{notification}<button className="account-user-button" type="button" onClick={onAccount}><span className="account-avatar">{name.trim().split(/\s+/).slice(0, 2).map(word => word[0]).join("")}</span><span>{name}</span></button></div></header>;
}
