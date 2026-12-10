import type { RequestHandler } from "express";
import { demoRuntimeConfiguration, demoRuntimePath, readDemoRuntime, resolveAppPublicUrl } from "@sfl/shared";
import { config } from "../config";
import { getPool } from "../lib/db";
import { AppError } from "../lib/errors";

const runtime = demoRuntimeConfiguration(process.env, resolveAppPublicUrl(process.env.APP_PUBLIC_URL));

export const runtimeDemoConfigured = runtime.enabled;

export function demoTournamentIds() {
  return runtime.enabled ? runtime.tournamentIds : config.matchDemoTournamentIds;
}

export async function matchDemoEnabled(): Promise<boolean> {
  if (!runtime.enabled) return ["development", "test"].includes(config.nodeEnv) && config.matchDemoModeEnabled;
  return readDemoRuntime(config.authServiceUrl, config.internalApiKey)
    .catch(() => { throw new AppError(503, "Không xác định được trạng thái Demo.", "DEMO_RUNTIME_UNAVAILABLE"); });
}

export const applyDemoRuntime: RequestHandler = async (req, res, next) => {
  try {
    if (!runtime.enabled) throw new AppError(403, "Demo runtime is disabled", "DEMO_RUNTIME_LOCKED");
    const { enabled, actor } = req.body ?? {};
    if (typeof enabled !== "boolean" || typeof actor !== "string") {
      throw new AppError(400, "Invalid Demo settings", "VALIDATION_ERROR");
    }
    const client = await getPool().connect();
    try {
      await client.query("BEGIN");
      // Clock actions and Demo mutations lock the match row before reading effective time.
      await client.query("LOCK TABLE matches IN EXCLUSIVE MODE NOWAIT");
      if (await matchDemoEnabled() !== enabled) {
        const active = await client.query(`
          SELECT 1 FROM matches m LEFT JOIN match_clock_states c ON c.match_id=m.id
          WHERE ('*'=ANY($1::text[]) OR m.tournament_id::text=ANY($1::text[]))
            AND (m.status='IN_PROGRESS' OR (c.phase <> 'NOT_STARTED' AND c.phase <> 'ENDED'
              AND m.status NOT IN ('FINISHED','VERIFIED','LOCKED','CANCELLED','ABANDONED')))
          LIMIT 1
        `, [demoTournamentIds()]);
        if (active.rowCount) throw new AppError(409, "A match clock is still active", "DEMO_CLOCK_ACTIVE");
        const response = await fetch(new URL(demoRuntimePath, config.authServiceUrl), {
          method: "PUT",
          headers: { "content-type": "application/json", "x-gateway-internal-key": config.internalApiKey },
          body: JSON.stringify({ enabled, actor, commitBefore: Date.now() + 850 }),
          signal: AbortSignal.timeout(1100),
          redirect: "error",
        });
        if (!response.ok) throw new AppError(503, "Demo state was not committed", "DEMO_RUNTIME_UNAVAILABLE");
      }
      await client.query("COMMIT");
      res.sendStatus(204);
    } catch (error) {
      await client.query("ROLLBACK");
      if ((error as { code?: string }).code === "55P03") throw new AppError(409, "A match is currently being updated", "DEMO_RUNTIME_BUSY");
      throw error;
    } finally { client.release(); }
  } catch (error) { next(error); }
};
