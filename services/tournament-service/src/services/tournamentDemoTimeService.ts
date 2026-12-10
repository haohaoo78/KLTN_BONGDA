import { getPool } from "../lib/db";
import { AppError } from "../lib/errors";
import { closeExpiredTournamentRegistrations, findTournamentById } from "../repositories/tournamentRepository";
import { tournamentDemoActiveFor, tournamentNow } from "./tournamentTime";
import { toRegistrationTimestamp } from "./registrationPeriod";

export type TournamentDemoAction = "REGISTRATION_OPEN" | "REGISTRATION_CLOSE" | "DRAW_START";
const labels: Record<TournamentDemoAction, string> = {
  REGISTRATION_OPEN: "Mở đăng ký", REGISTRATION_CLOSE: "Hết hạn đăng ký", DRAW_START: "Đến giờ bốc thăm",
};

export function tournamentDemoTarget(action: TournamentDemoAction, input: {
  status: string; periods: Array<{ startDate: string; endDate: string }>;
  scheduledDraw?: { status: string; scheduledAt: string } | null;
}, now: number): number {
  if (action === "REGISTRATION_OPEN") {
    if (!["DRAFT", "OPEN_REGISTRATION"].includes(input.status)) throw new AppError(409, "Giai đoạn giải không cho phép mở nhận đăng ký.", "DEMO_TIME_STAGE_INVALID");
    const periods = input.periods.map(p => ({ start: Date.parse(toRegistrationTimestamp(p.startDate, "start")), end: Date.parse(toRegistrationTimestamp(p.endDate, "end")) }));
    if (periods.some(p => p.start <= now && now <= p.end)) throw new AppError(409, "Đã đến thời gian nhận đăng ký.", "DEMO_TIME_ALREADY_REACHED");
    const next = periods.filter(p => Number.isFinite(p.start) && p.start > now).sort((a, b) => a.start - b.start)[0];
    if (!next) throw new AppError(409, "Không còn kỳ đăng ký tương lai; Demo không mở lại kỳ đã hết hạn.", "DEMO_TIME_TARGET_UNAVAILABLE");
    return next.start;
  }
  if (action === "REGISTRATION_CLOSE") {
    if (input.status !== "OPEN_REGISTRATION") throw new AppError(409, "Giải không ở giai đoạn nhận đăng ký.", "DEMO_TIME_STAGE_INVALID");
    const ends = input.periods.map(p => Date.parse(toRegistrationTimestamp(p.endDate, "end")));
    if (!ends.length || ends.some(end => !Number.isFinite(end))) throw new AppError(409, "Chưa có thời hạn đăng ký hợp lệ.", "DEMO_TIME_TARGET_UNAVAILABLE");
    return Math.max(now, ...ends) + 1;
  }
  if (action === "DRAW_START") {
    if (input.status !== "ROSTER_LOCKED" || input.scheduledDraw?.status !== "SCHEDULED") throw new AppError(409, "Cần chốt roster và công bố lịch bốc thăm trước; buổi lễ đang hoãn không được tự mở lại.", "DEMO_TIME_STAGE_INVALID");
    const target = Date.parse(input.scheduledDraw.scheduledAt);
    if (!Number.isFinite(target)) throw new AppError(409, "Chưa có giờ bốc thăm hợp lệ.", "DEMO_TIME_TARGET_UNAVAILABLE");
    if (target <= now) throw new AppError(409, "Đã đến giờ bốc thăm.", "DEMO_TIME_ALREADY_REACHED");
    return target;
  }
  throw new AppError(400, "Thao tác Demo không hợp lệ.", "DEMO_TIME_INVALID");
}

export async function tournamentDemoWorkspace(tournamentId: string) {
  if (!await tournamentDemoActiveFor(tournamentId)) return { available: false as const };
  const tournament = await findTournamentById(tournamentId);
  if (!tournament) throw new AppError(404, "Không tìm thấy giải.", "TOURNAMENT_NOT_FOUND");
  const [time, draw, clock] = await Promise.all([
    tournamentNow(tournamentId),
    getPool().query("SELECT status,scheduled_at FROM tournament_live_draw_sessions WHERE tournament_id=$1 ORDER BY created_at DESC LIMIT 1", [tournamentId]),
    getPool().query("SELECT revision FROM tournament_demo_times WHERE tournament_id=$1", [tournamentId]),
  ]);
  const input = { status: tournament.status, periods: tournament.registrationPeriods ?? [], scheduledDraw: draw.rows[0] ? { status: draw.rows[0].status, scheduledAt: draw.rows[0].scheduled_at.toISOString() } : null };
  const actions = Object.fromEntries((Object.keys(labels) as TournamentDemoAction[]).map(action => {
    try { return [action, { label: labels[action], allowed: true, target: new Date(tournamentDemoTarget(action, input, time.getTime())).toISOString() }]; }
    catch (error) { return [action, { label: labels[action], allowed: false, reason: error instanceof Error ? error.message : "Chưa đủ điều kiện." }]; }
  }));
  return { available: true as const, revision: clock.rows[0]?.revision ?? 0, effectiveNow: time.toISOString(), actions };
}

export async function advanceTournamentDemoTime(tournamentId: string, actorId: string, action: TournamentDemoAction, expectedRevision: number) {
  if (!await tournamentDemoActiveFor(tournamentId)) throw new AppError(403, "Demo thời gian đang tắt hoặc giải không được cho phép.", "DEMO_TIME_DISABLED");
  if (!(action in labels) || !Number.isInteger(expectedRevision) || expectedRevision < 0) throw new AppError(400, "Cần thao tác và phiên bản thời gian hiện hành.", "DEMO_TIME_INVALID");
  const c = await getPool().connect();
  try {
    await c.query("BEGIN");
    await c.query("SELECT pg_advisory_xact_lock(hashtext($1)::bigint)", [tournamentId]);
    const row = (await c.query("SELECT status FROM tournaments WHERE id=$1 FOR UPDATE", [tournamentId])).rows[0];
    if (!row) throw new AppError(404, "Không tìm thấy giải.", "TOURNAMENT_NOT_FOUND");
    const clock = (await c.query("SELECT * FROM tournament_demo_times WHERE tournament_id=$1 FOR UPDATE", [tournamentId])).rows[0];
    if ((clock?.revision ?? 0) !== expectedRevision) throw new AppError(409, "Thời gian đã thay đổi. Tải lại trước khi thao tác.", "DEMO_TIME_VERSION_CONFLICT");
    const periods = (await c.query("SELECT start_date,end_date FROM registration_periods WHERE tournament_id=$1", [tournamentId])).rows.map(p => ({ startDate: p.start_date.toISOString(), endDate: p.end_date.toISOString() }));
    const draw = (await c.query("SELECT status,scheduled_at FROM tournament_live_draw_sessions WHERE tournament_id=$1 ORDER BY created_at DESC LIMIT 1 FOR UPDATE", [tournamentId])).rows[0];
    // The expiry sweep uses PostgreSQL transaction time. Share that same anchor,
    // otherwise query latency could leave its effective NOW just before the deadline.
    const realNow = (await c.query<{ now: Date }>("SELECT NOW() AS now")).rows[0].now;
    const now = await tournamentNow(tournamentId, c);
    const target = tournamentDemoTarget(action, { status: row.status, periods, scheduledDraw: draw ? { status: draw.status, scheduledAt: draw.scheduled_at.toISOString() } : null }, now.getTime());
    if (!await tournamentDemoActiveFor(tournamentId)) throw new AppError(403, "Demo disabled", "DEMO_TIME_DISABLED");
    const offset = Math.max(Number(clock?.offset_milliseconds ?? 0), target - realNow.getTime());
    const after = (await c.query(`INSERT INTO tournament_demo_times(tournament_id,offset_milliseconds,revision,updated_by) VALUES($1,$2,1,$3)
      ON CONFLICT(tournament_id) DO UPDATE SET offset_milliseconds=$2,revision=tournament_demo_times.revision+1,updated_by=$3,updated_at=NOW() RETURNING revision`, [tournamentId, offset, actorId])).rows[0];
    await c.query("INSERT INTO tournament_demo_time_history(tournament_id,revision,action,actor_id,real_time,effective_time) VALUES($1,$2,$3,$4,$5,$6)", [tournamentId, after.revision, action, actorId, realNow, new Date(realNow.getTime() + offset)]);
    // Expiry uses the same production sweep, restricted to this tournament and transaction.
    if (action === "REGISTRATION_CLOSE") await closeExpiredTournamentRegistrations(tournamentId, c);
    await c.query("SELECT pg_notify('sfl_tournament_live_draw',$1)", [JSON.stringify({ tournamentId, type: "time.changed" })]);
    await c.query("COMMIT");
  } catch (error) { await c.query("ROLLBACK"); throw error; }
  finally { c.release(); }
  return tournamentDemoWorkspace(tournamentId);
}
