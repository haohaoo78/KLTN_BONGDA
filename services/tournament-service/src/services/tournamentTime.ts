import type { PoolClient } from "pg";
import { demoRuntimeConfiguration, isManagedVpsDemo, readDemoRuntime, resolveAppPublicUrl } from "@sfl/shared";
import { config } from "../config";
import { getPool } from "../lib/db";
import { AppError } from "../lib/errors";

const runtime = demoRuntimeConfiguration(process.env, resolveAppPublicUrl(process.env.APP_PUBLIC_URL));

export const runtimeDemoConfigured = runtime.enabled;
export const tournamentDemoIds = () => runtime.enabled ? runtime.tournamentIds : config.demoTimeTournamentIds;

export function tournamentDemoTimeAllowed(tournamentId: string, active = persistedDemoTimeReadable()): boolean {
  const ids = tournamentDemoIds();
  return active && (ids.includes("*") || ids.includes(tournamentId));
}

export async function tournamentDemoEnabled(): Promise<boolean> {
  if (!runtime.enabled) return persistedDemoTimeReadable();
  return readDemoRuntime(config.authServiceUrl, config.internalApiKey)
    .catch(() => { throw new AppError(503, "Không xác định được trạng thái Demo.", "DEMO_RUNTIME_UNAVAILABLE"); });
}

export async function tournamentDemoActiveFor(tournamentId: string) {
  return tournamentDemoTimeAllowed(tournamentId, true) && await tournamentDemoEnabled();
}

export async function localDrawDemoEnabled() {
  return (runtime.local || isManagedVpsDemo(process.env)) &&
    ["development", "test"].includes(config.nodeEnv) && await tournamentDemoEnabled();
}

/** Business time only. Sessions, audit timestamps, leases and published dates use real time. */
export async function tournamentNow(tournamentId: string, query: Pick<PoolClient, "query"> = getPool()): Promise<Date> {
  if (!await tournamentDemoActiveFor(tournamentId)) return new Date();
  const result = await query.query("SELECT offset_milliseconds FROM tournament_demo_times WHERE tournament_id=$1", [tournamentId]);
  return new Date(Date.now() + Number(result.rows[0]?.offset_milliseconds ?? 0));
}

export function persistedDemoTimeReadable(): boolean {
  return ["development", "test"].includes(config.nodeEnv) && config.demoTimeEnabled;
}

export async function withTournamentDemoTime<T extends { id: string }>(items: T[]): Promise<Array<T & { demoTimeOffsetMilliseconds?: number }>> {
  // Remove stale transport metadata too; changing the flag never changes stored offsets.
  const clean = items.map(item => {
    const { demoTimeOffsetMilliseconds: _offset, ...rest } = item as T & { demoTimeOffsetMilliseconds?: number };
    return rest as T;
  });
  const ids = clean.filter(t => tournamentDemoTimeAllowed(t.id, true)).map(t => t.id);
  if (!ids.length || !await tournamentDemoEnabled()) return clean;
  const result = await getPool().query("SELECT tournament_id,offset_milliseconds FROM tournament_demo_times WHERE tournament_id=ANY($1::uuid[])", [ids]);
  const offsets = new Map<string, number>(result.rows.map(row => [row.tournament_id, Number(row.offset_milliseconds)]));
  return clean.map(t => offsets.has(t.id) ? { ...t, demoTimeOffsetMilliseconds: offsets.get(t.id)! } : t);
}
