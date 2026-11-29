import type { PoolClient } from "pg";
import { config } from "../config";
import { getPool } from "../lib/db";

export function tournamentDemoTimeAllowed(tournamentId: string): boolean {
  return ["development", "test"].includes(config.nodeEnv) && config.demoTimeEnabled
    && (config.demoTimeTournamentIds.includes("*") || config.demoTimeTournamentIds.includes(tournamentId));
}

/** Business time only. Sessions, audit timestamps, leases and published dates use real time. */
export async function tournamentNow(tournamentId: string, query: Pick<PoolClient, "query"> = getPool()): Promise<Date> {
  if (!["development", "test"].includes(config.nodeEnv)) return new Date();
  const result = await query.query("SELECT offset_milliseconds FROM tournament_demo_times WHERE tournament_id=$1", [tournamentId]);
  return new Date(Date.now() + Number(result.rows[0]?.offset_milliseconds ?? 0));
}

export function persistedDemoTimeReadable(): boolean {
  return ["development", "test"].includes(config.nodeEnv);
}

export async function withTournamentDemoTime<T extends { id: string }>(items: T[]): Promise<Array<T & { demoTimeOffsetMilliseconds?: number }>> {
  const ids = persistedDemoTimeReadable() ? items.map(t => t.id) : [];
  if (!ids.length) return items;
  const result = await getPool().query("SELECT tournament_id,offset_milliseconds FROM tournament_demo_times WHERE tournament_id=ANY($1::uuid[])", [ids]);
  const offsets = new Map<string, number>(result.rows.map(row => [row.tournament_id, Number(row.offset_milliseconds)]));
  return items.map(t => offsets.has(t.id) ? { ...t, demoTimeOffsetMilliseconds: offsets.get(t.id)! } : t);
}
