import { config } from "../config";
import { getPool } from "../lib/db";
import { AppError } from "../lib/errors";
import type { PoolClient } from "pg";

export function demoTimeAllowed(tournamentId: string): boolean {
 return ["development","test"].includes(config.nodeEnv) && config.matchDemoModeEnabled
  && (config.matchDemoTournamentIds.includes("*") || config.matchDemoTournamentIds.includes(tournamentId));
}

/** Only match-domain time changes. Auth expiry, SMTP, outbox leases and audit use wall time. */
export async function matchOperationNow(matchId: string, query: Pick<PoolClient,"query"> = getPool()): Promise<Date> {
 const result = await query.query("SELECT m.tournament_id,d.enabled,d.offset_milliseconds FROM matches m LEFT JOIN match_demo_times d ON d.match_id=m.id WHERE m.id=$1",[matchId]);
 const row = result.rows[0];
 // Production still refuses active development data. The global switch otherwise
 // selects wall time without deleting offsets or changing the official match clock.
 if (row?.enabled && !["development","test"].includes(config.nodeEnv)) throw new AppError(409,"Trận có thời gian Demo đã lưu; không sử dụng dữ liệu Demo trong production.","DEMO_TIME_CONFIGURATION_DISABLED");
 return new Date(Date.now() + (row?.enabled && demoTimeAllowed(row.tournament_id) ? Number(row.offset_milliseconds) : 0));
}
