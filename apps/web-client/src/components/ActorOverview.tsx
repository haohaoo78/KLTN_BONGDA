import { useEffect, useState } from "react";
import type { UserRole } from "@sfl/shared";
import { listRoleApplications, listUsers } from "../api/users";
import { getManagedInstitutions } from "../api/institutions";
import { getTournament, getTeamRegistrationApprovalReviews, getMyTeams, getMyManagedTeams, getMyTournaments, getMyTeamTournamentRegistrations, getMyTournamentInvitations, getMyClubRequests, getTeamPlayerRequests, getTeamPlayerLeaveRequests, getTournamentWorkflowState, getTournamentRegistrations, getPublicTournamentFixtures, getPublicTournamentSchedules, getPublishedTournamentTeams } from "../api/competition";
import { invitationOpen, registrationLabels, registrationNeedsCaptain, registrationTask, taskTime } from "./actorTaskPresentation";
import { officialRosterMembership, personalInvitationLabel } from "./playerParticipationPresentation";
import { visibleWorkflowStep } from "./BtcTournamentWorkspace";
import { GuestArrow, GuestDataMessage, GuestSkeleton } from "./GuestPublicLayout";
import { canOpenSection, type Section } from "./accountNavigation";

type Metric = { label: string; value: number | null; section: Section; note?: string };
type Row = { id: string; title: string; detail: string; section: Section; tournamentId?: string; registrationId?: string; invitationId?: string; action?: string; priority?: number };
type Snapshot = { metrics: Metric[]; rows: Row[]; participating?: Row[]; next: Row[]; nextError?: string; errors: string[]; adminRequests?: Array<{label: string; count: number | null}> };
const pending = new Set(["PENDING", "WAITLIST", "NEEDS_SUPPLEMENT", "REVISION_REQUIRED", "CONFLICT_ADJUSTMENT_REQUIRED"]);
const labels: Record<string, string> = { DRAFT: "Bản nháp", OPEN_REGISTRATION: "Mở đăng ký", REGISTRATION_CLOSED: "Đã đóng đăng ký", ROSTER_LOCKED: "Đã chốt danh sách", PREPARING: "Chuẩn bị thi đấu", IN_PROGRESS: "Đang diễn ra", PAUSED: "Tạm dừng", COMPLETED: "Đã kết thúc", CANCELLED: "Đã hủy", PENDING: "Chờ phản hồi", ACCEPTED: "Đã đồng ý", DECLINED: "Đã từ chối", WITHDRAWN: "Đã rút", APPROVED: "Đã duyệt" };

async function nextMatches(pairs: Array<{ tournamentId: string; teamId: string }>, target: Section): Promise<Row[]> {
  const ids = [...new Set(pairs.map(pair => pair.tournamentId))];
  const batches = await Promise.all(ids.map(async id => {
    const [fixtures, schedule, teams, detail] = await Promise.all([getPublicTournamentFixtures(id), getPublicTournamentSchedules(id), getPublishedTournamentTeams(id), getTournament(id)]);
    const own = new Set(pairs.filter(pair => pair.tournamentId === id).map(pair => pair.teamId));
    const dates = new Map(schedule.schedules.filter(row => row.status === "PUBLISHED").map(row => [row.matchId, row]));
    const names = new Map(teams.teams.map(team => [team.id, team.name]));
    return fixtures.stages.flatMap(stage => stage.matches).filter(match => dates.has(match.id) && (match.status === "IN_PROGRESS" || Date.parse(dates.get(match.id)!.scheduledDate) >= Date.now() + (detail.tournament.demoTimeOffsetMilliseconds ?? 0)) && (own.has(match.homeTeamId ?? "") || own.has(match.awayTeamId ?? "")) && ["SCHEDULED", "LINEUP_CONFIRMED", "IN_PROGRESS"].includes(match.status)).map(match => {
      const scheduled = dates.get(match.id)!;
      return { id: match.id, title: `${names.get(match.homeTeamId ?? "") ?? "Đội chờ xác định"} — ${names.get(match.awayTeamId ?? "") ?? "Đội chờ xác định"}`, detail: `${taskTime(scheduled.scheduledDate)} · ${scheduled.venueName ?? match.venue ?? "Chưa công bố sân"}`, section: target, date: scheduled.scheduledDate };
    });
  }));
  return batches.flat().sort((a, b) => a.date.localeCompare(b.date)).slice(0, 3);
}

async function readOverview(role: UserRole, roles: UserRole[]): Promise<Snapshot> {
  const data: Snapshot = { metrics: [], rows: [], next: [], errors: [] };
  if (role === "ADMIN") {
    const [users, schools, players, captains] = await Promise.allSettled([
      listUsers({ limit: 1 }),
      getManagedInstitutions(),
      listRoleApplications({ status: "PENDING", requestedRole: "PLAYER", limit: 3 }),
      listRoleApplications({ status: "PENDING", requestedRole: "TEAM_CAPTAIN", limit: 3 }),
    ]);
    data.metrics = [
      { label: "Tài khoản", value: users.status === "fulfilled" ? users.value.pagination.total : null, section: "accounts" },
      { label: "Trường học", value: schools.status === "fulfilled" ? schools.value.institutions.length : null, section: "institutions" },
    ];
    data.adminRequests = [
      { label: "Cấp vai trò Cầu thủ", count: players.status === "fulfilled" ? players.value.pagination.total : null },
      { label: "Cấp vai trò Đội trưởng", count: captains.status === "fulfilled" ? captains.value.pagination.total : null },
    ];
    if (users.status === "rejected" || schools.status === "rejected") data.errors.push("Số liệu tài khoản hoặc trường học chưa tải được.");
  } else if (role === "BTC") {
    if (roles.includes("ADMIN")) return { ...data, errors: ["Tài khoản quản trị không được tổ chức giải theo chính sách quyền hiện tại."] };
    const result = await getMyTournaments();
    const visible = result.items.slice(0, 6);
    const summaries = await Promise.allSettled(visible.map(async tournament => {
      const [workflow, registrations] = await Promise.all([getTournamentWorkflowState(tournament.id), getTournamentRegistrations(tournament.id)]);
      return { id: tournament.id, step: visibleWorkflowStep(workflow.workflow.currentStep), pending: registrations.registrations.filter(row => pending.has(row.status)).length };
    }));
    data.metrics = [
      { label: "Giải đang quản lý", value: result.total, section: "managedTournaments" },
      { label: "Giải đang diễn ra", value: result.items.filter(tournament => tournament.status === "IN_PROGRESS").length, section: "managedTournaments", note: "Trong danh sách giải được trả về" },
      { label: "Hồ sơ đội cần xử lý", value: summaries.every(row => row.status === "fulfilled") ? summaries.reduce((sum, row) => sum + (row.status === "fulfilled" ? row.value.pending : 0), 0) : null, section: "managedTournaments", note: `Trong ${visible.length} giải hiển thị bên dưới` },
    ];
    data.rows = visible.map((tournament, index) => { const summary = summaries[index]; return { id: tournament.id, title: tournament.name, detail: `${labels[tournament.status] ?? "Đang cập nhật"} · ${summary.status === "fulfilled" ? `Bước ${summary.value.step}/8 · ${summary.value.pending} hồ sơ cần xử lý` : "Chưa tải được tiến độ"}`, section: "managedTournaments", tournamentId: tournament.id }; });
    if (summaries.some(row => row.status === "rejected")) data.errors.push("Tiến độ của một số giải chưa tải được.");
  } else if (role === "TEAM_CAPTAIN") {
    const [management, registrations, clubs] = await Promise.all([getMyManagedTeams(), getMyTeamTournamentRegistrations(), getMyClubRequests()]);
    const ids = new Set(management.teams.map(team => team.id));
    const own = registrations.registrations.filter(row => ids.has(row.teamId));
    const requests = await Promise.allSettled(management.teams.map(async team => { const [join, leave] = await Promise.all([getTeamPlayerRequests(team.id), getTeamPlayerLeaveRequests(team.id)]); return join.requests.filter(row => row.status === "PENDING").length + leave.requests.filter(row => row.status === "PENDING").length; }));
    data.metrics = [
      { label: "Đội đang quản lý", value: ids.size, section: "myTeams" },
      { label: "Hồ sơ đội trưởng cần xem", value: own.filter(row => registrationNeedsCaptain(row.status)).length, section: "myTeamTournaments" },
      { label: "Yêu cầu đang chờ", value: requests.every(row => row.status === "fulfilled") ? requests.reduce((sum, row) => sum + (row.status === "fulfilled" ? row.value : 0), 0) + clubs.requests.filter(row => row.status === "PENDING").length : null, section: "teamRequests", note: "Gia nhập, rời đội và thành lập CLB" },
    ];
    const tournamentIds = [...new Set(own.map(row => row.tournamentId))];
    const tournamentById = new Map(await Promise.all(tournamentIds.map(async id => [id, await getTournament(id).then(result => result.tournament).catch(() => null)] as const)));
    data.rows = (await Promise.all(own.map(async row => {
      const tournament = tournamentById.get(row.tournamentId) ?? null;
      const reviews = row.status === "APPROVED" ? await getTeamRegistrationApprovalReviews(row.id).then(result => result.reviews).catch(() => []) : [];
      const task = registrationTask(row, tournament, Date.now(), reviews);
      const team = management.teams.find(item => item.id === row.teamId);
      const deadline = task.deadlines.at(-1);
      return { id: row.id, registrationId: row.id, title: tournament?.name ?? "Giải đấu",
        detail: [team?.name, labels[tournament?.status ?? ""], registrationLabels[row.status], task.owner, task.next,
          deadline ? deadline.label + ": " + taskTime(deadline.at) : null].filter(Boolean).join(" · "),
        section: "myTeamTournaments" as const, action: task.action, priority: task.priority };
    }))).sort((a,b) => a.priority - b.priority).slice(0, 6);
    try { data.next = await nextMatches(own.filter(row => row.status === "APPROVED").map(row => ({ tournamentId: row.tournamentId, teamId: row.teamId })), "myTeamMatches"); } catch { data.nextError = "Chưa tải được trận tiếp theo của đội."; data.errors.push(data.nextError); }
    if (requests.some(row => row.status === "rejected")) data.errors.push("Chưa tải đủ yêu cầu của các đội bạn quản lý.");
  } else if (role === "PLAYER") {
    const [membership, invitations] = await Promise.all([getMyTeams(), getMyTournamentInvitations()]);
    const teams = membership.teams.filter(team => team.isPlayer);
    const accepted = invitations.invitations.filter(row => officialRosterMembership(row) === true && !["COMPLETED", "CANCELLED"].includes(row.tournament_status ?? ""));
    const waiting = invitations.invitations.filter(row => invitationOpen(row)).sort((a,b) => a.expires_at.localeCompare(b.expires_at));
    data.metrics = [
      { label: "Đội đang tham gia", value: teams.length, section: "myTeams" },
      { label: "Giải có tên trong danh sách chính thức", value: new Set(accepted.map(row => row.tournament_id)).size, section: "playerWorkspace" },
      { label: "Lời mời còn hạn cần phản hồi", value: waiting.length, section: "playerRequests" },
    ];
    data.rows = waiting.slice(0,6).map(row => ({ id: row.id, invitationId: row.id,
      title: row.tournament_name ?? "Giải đấu", detail: (row.team_name ?? "Đội gửi lời mời") + " · Hạn phản hồi: " + taskTime(row.expires_at),
      section: "playerRequests", action: "Xem lời mời" }));
    data.participating = invitations.invitations.filter(row => row.status === "ACCEPTED" && !["COMPLETED", "CANCELLED"].includes(row.tournament_status ?? ""))
      .sort((a,b) => Number(officialRosterMembership(b) === true) - Number(officialRosterMembership(a) === true)).slice(0,6).map(row => ({
        id: row.id, invitationId: row.id, title: row.tournament_name ?? "Giải đấu",
        detail: (row.team_name ?? "Đội bóng") + " · " + personalInvitationLabel(row), section: "playerWorkspace", action: "Xem tham gia",
      }));
    try { data.next = await nextMatches(accepted.map(row => ({ tournamentId: row.tournament_id, teamId: row.team_id })), "playerSchedule"); } catch { data.nextError = "Chưa tải được lịch thi đấu cá nhân."; data.errors.push(data.nextError); }
  }
  return data;
}

export function ActorOverview({ role, roles, name, revision, onNavigate, onOpenTournament, onOpenRegistration, onOpenPlayerInvitation, onOpenMatch }: { role: UserRole; roles: UserRole[]; name: string; revision: number; onNavigate: (section: Section) => void; onOpenTournament: (id: string) => void; onOpenRegistration: (id: string) => void; onOpenPlayerInvitation: (id: string, participation: boolean) => void; onOpenMatch: (id: string) => void }) {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true; setLoading(true); setError(""); setSnapshot(null);
    void readOverview(role, roles).then(value => { if (active) setSnapshot(value); }).catch(() => { if (active) setError("Không tải được dữ liệu tổng quan của bạn."); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [role, roles, revision, retry]);
  const descriptions: Partial<Record<UserRole, string>> = { ADMIN: "Quản lý tài khoản, trường học và yêu cầu vai trò trong hệ thống.", BTC: "Theo dõi giải do bạn tổ chức, tiến độ và các hồ sơ cần xử lý.", TEAM_CAPTAIN: "Theo dõi đội bạn quản lý, hồ sơ dự giải và lịch thi đấu đã công bố.", PLAYER: "Đội bạn tham gia, lời mời dự giải và tình trạng tham gia hiện tại." };
  function openRow(row: Row) {
    if (row.registrationId) onOpenRegistration(row.registrationId);
    else if (row.invitationId) onOpenPlayerInvitation(row.invitationId, row.section === "playerWorkspace");
    else if (row.tournamentId) onOpenTournament(row.tournamentId);
    else onNavigate(row.section);
  }
  const working = role === "TEAM_CAPTAIN" || role === "PLAYER";
  const rows = snapshot?.rows ?? [];
  const metrics = snapshot ? <div className={"actor-metrics" + (working ? " actor-metrics-secondary" : role === "ADMIN" ? " admin-overview-metrics" : "")}>{snapshot.metrics.map(metric =>
    <button type="button" key={metric.label} className="actor-metric" onClick={() => onNavigate(metric.section)}>
      <span>{metric.label}</span><strong>{metric.value ?? "—"}</strong><small>{role === "ADMIN" && metric.value === null ? "Chưa tải được số liệu" : metric.note ?? "Xem chi tiết"}<GuestArrow /></small>
    </button>)}</div> : null;
  return <section className="actor-overview sc-ui"><div className="actor-welcome"><span className="shared-eyebrow">KHÔNG GIAN CỦA BẠN</span><h1>Chào {name}</h1><p>{descriptions[role]}</p></div>
    {loading ? <GuestSkeleton rows={3} label="Đang tải tổng quan" /> : error ? <GuestDataMessage title="Chưa tải được tổng quan" error onRetry={() => setRetry(value => value + 1)}>{error}</GuestDataMessage> : snapshot ? <>
      {snapshot.errors.length ? <GuestDataMessage title="Một số dữ liệu chưa sẵn sàng" error onRetry={() => setRetry(value => value + 1)}>{snapshot.errors.join(" ")}</GuestDataMessage> : null}
      {!working && metrics}
      <div className="actor-overview-grid">{snapshot.adminRequests ? <section className="actor-overview-list admin-approval-overview">
        <h3>Yêu cầu vai trò chờ duyệt</h3>
        <dl>{snapshot.adminRequests.map(item => <div key={item.label}><dt>{item.label}</dt><dd>{item.count ?? "Chưa tải được"}</dd></div>)}</dl>
        {snapshot.adminRequests.some(item => item.count === null) ? <p className="shared-empty-copy" role="status">Chưa tải đủ số liệu yêu cầu. <button className="text-button" type="button" onClick={() => setRetry(value => value + 1)}>Thử lại</button></p>
          : snapshot.adminRequests.every(item => item.count === 0) ? <p className="shared-empty-copy">Không có yêu cầu chờ duyệt</p> : null}
      </section> : <section className="actor-overview-list"><h3>{role === "BTC" ? "Tiến độ giải đấu" : role === "TEAM_CAPTAIN" ? "Hồ sơ và việc tiếp theo" : "Lời mời cần phản hồi"}</h3>{rows.length ? rows.map(row => <button key={row.id} type="button" onClick={() => openRow(row)}><span><strong>{row.title}</strong><small>{row.detail}</small>{row.action && <small className="actor-task-action">{row.action}</small>}</span><GuestArrow /></button>) : <p className="shared-empty-copy">{role === "PLAYER" ? "Không có lời mời còn hạn cần phản hồi." : "Chưa có dữ liệu để hiển thị trong mục này."}</p>}</section>}
      <section className="actor-overview-list"><h3>{role === "TEAM_CAPTAIN" || role === "PLAYER" ? "Trận tiếp theo" : "Truy cập nhanh"}</h3>{role === "TEAM_CAPTAIN" || role === "PLAYER" ? snapshot.nextError ? <p className="shared-empty-copy">{snapshot.nextError} Hãy thử tải lại dữ liệu ở thông báo phía trên.</p> : snapshot.next.length ? snapshot.next.map(row => <button type="button" key={row.id} onClick={() => onOpenMatch(row.id)}><span><strong>{row.title}</strong><small>{row.detail}</small></span><GuestArrow /></button>) : <p className="shared-empty-copy">Chưa có trận sắp tới đã được công bố cho đội của bạn.</p> : <>{(role === "ADMIN" ? [["accounts", "Quản lý tài khoản"], ["institutions", "Quản lý trường học"], ["roleApplications", "Duyệt yêu cầu"]] : [["managedTournaments", "Giải đấu của tôi"], ["roleApplications", "Duyệt yêu cầu"], ["matches", "Lịch & kết quả"]]).filter(([section]) => canOpenSection(section as Section, roles)).map(([section, title]) => <button type="button" key={section} onClick={() => onNavigate(section as Section)}><strong>{title}</strong><GuestArrow /></button>)}</>}</section></div>
      {snapshot.participating && <section className="actor-overview-list actor-active-participations">
        <h3>Giải đang theo dõi</h3>
        {snapshot.participating.length ? snapshot.participating.map(row => <button key={row.id} type="button" onClick={() => openRow(row)}>
          <span><strong>{row.title}</strong><small>{row.detail}</small></span><GuestArrow />
        </button>) : <p className="shared-empty-copy">Chưa có giải đang tham gia.</p>}
      </section>}
      {working && metrics}
    </> : null}
  </section>;
}
