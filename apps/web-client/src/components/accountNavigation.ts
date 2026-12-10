import type { UserRole } from "@sfl/shared";

export type Section = "overview" | "myAccount" | "accounts" | "systemSettings" | "roleApplications" | "notifications" | "tournaments" | "managedTournaments" | "myTeamTournaments" | "myTeamMatches" | "playerWorkspace" | "playerSchedule" | "playerRequests" | "teamRequests" | "myTeams" | "matches" | "standings" | "teams" | "institutions" | "refereeAssignments" | "refereeReports";
export type NavItem = { id: Section; label: string; icon: string };
export type NavGroup = { title: string; items: NavItem[] };
export const roleLandingPaths: Record<UserRole, string> = { ADMIN: "/admin", BTC: "/btc", TEAM_CAPTAIN: "/team", PLAYER: "/player", REFEREE: "/referee", VIEWER: "/viewer" };
export const roleTitles: Record<UserRole, string> = { ADMIN: "Quản trị viên", BTC: "Ban tổ chức", TEAM_CAPTAIN: "Đội trưởng", PLAYER: "Cầu thủ", REFEREE: "Trọng tài", VIEWER: "Khán giả" };
const item = (id: Section, label: string, icon: string): NavItem => ({ id, label, icon });
const account = (requests = false, title = "TÀI KHOẢN"): NavGroup => ({ title, items: [
  ...(requests ? [item("roleApplications", "Yêu cầu vai trò", "request")] : []), item("notifications", "Thông báo", "bell"), item("myAccount", "Tài khoản của tôi", "user"),
] });
const lookup = (title: string, tournament = "Giải đấu", directory = "Đội bóng", referee = false): NavGroup => ({ title, items: [
  item("tournaments", tournament, "trophy"), ...(!referee ? [item("teams", directory, "teams")] : []), item("matches", "Lịch & kết quả", "calendar"), ...(!referee ? [item("standings", "Bảng xếp hạng", "ranking")] : []),
] });

/** These are UI entry points only. Components and services still check real roles and ownership. */
export function accountNavigation(role: UserRole, roles: UserRole[]): NavGroup[] {
  const overview = { title: "", items: [item("overview", role === "VIEWER" ? "Trang chủ" : "Tổng quan", "home")] };
  switch (role) {
    case "ADMIN": return [overview, { title: "QUẢN TRỊ HỆ THỐNG", items: [item("accounts", "Quản lý tài khoản", "users"), item("systemSettings", "Cấu hình hệ thống", "settings"), item("institutions", "Quản lý trường học", "school"), item("roleApplications", "Duyệt yêu cầu", "request")] }, lookup("TRA CỨU"), account()];
    case "BTC": return [overview, { title: "KHÔNG GIAN QUẢN LÝ", items: [...(!roles.includes("ADMIN") ? [item("managedTournaments", "Giải đấu của tôi", "trophy")] : []), item("roleApplications", "Duyệt yêu cầu", "request")] }, lookup("KHÁM PHÁ", "Tất cả giải đấu"), account()];
    case "TEAM_CAPTAIN": return [overview, { title: "QUẢN LÝ ĐỘI", items: [item("myTeams", "Đội bóng của tôi", "teams"), item("myTeamTournaments", "Giải đấu của đội", "trophy"), item("myTeamMatches", "Lịch của đội", "calendar"), item("teamRequests", "Yêu cầu & hồ sơ", "request")] }, lookup("KHÁM PHÁ", "Giải đấu", "Danh bạ đội bóng"), account(true)];
    case "PLAYER": return [overview, { title: "KHÔNG GIAN CÁ NHÂN", items: [item("myTeams", "Đội bóng của tôi", "teams"), item("playerWorkspace", "Giải đấu của tôi", "trophy"), item("playerSchedule", "Lịch thi đấu của tôi", "calendar"), item("playerRequests", "Lời mời & yêu cầu", "request")] }, lookup("KHÁM PHÁ", "Giải đấu", "Danh bạ đội bóng"), account(true)];
    case "REFEREE": return [overview, { title: "TÁC NGHIỆP", items: [item("refereeAssignments", "Lịch phân công", "calendar"), item("refereeReports", "Biên bản trận đấu", "document")] }, lookup("TRA CỨU", "Giải đấu", "Đội bóng", true), account()];
    case "VIEWER": return [overview, { title: "BÓNG ĐÁ SINH VIÊN", items: [item("tournaments", "Giải đấu", "trophy"), item("matches", "Lịch & kết quả", "calendar"), item("standings", "Bảng xếp hạng", "ranking"), item("teams", "Đội bóng", "teams")] }, account(true, "CÁ NHÂN")];
  }
}

export function primaryRole(roles: UserRole[]): UserRole {
  return (["ADMIN", "BTC", "TEAM_CAPTAIN", "PLAYER", "REFEREE", "VIEWER"] as UserRole[]).find(role => roles.includes(role)) ?? "VIEWER";
}
export function roleForPath(path: string, roles: UserRole[]): UserRole {
  return (Object.keys(roleLandingPaths) as UserRole[]).find(role => roles.includes(role) && (path === roleLandingPaths[role] || role === "REFEREE" && path.startsWith("/referee/"))) ?? primaryRole(roles);
}
export function canOpenSection(section: Section, roles: UserRole[]): boolean {
  return roles.some(role => accountNavigation(role, roles).some(group => group.items.some(item => item.id === section)));
}
export function isKnownSection(value: string | null | undefined): value is Section {
  return Boolean(value && (Object.keys(roleLandingPaths) as UserRole[]).some(role => accountNavigation(role, [role]).some(group => group.items.some(item => item.id === value))));
}
