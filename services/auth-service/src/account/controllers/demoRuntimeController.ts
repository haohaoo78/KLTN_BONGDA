import type { RequestHandler } from "express";
import { createHash } from "node:crypto";
import { demoRuntimeConfiguration, resolveAppPublicUrl } from "@sfl/shared";
import { config } from "../../config";
import { getRedis } from "../../lib/redis";
import { AppError } from "../lib/errors";
import type { RequestWithUser } from "../middleware/gatewayUser";

const publicUrl = resolveAppPublicUrl(process.env.APP_PUBLIC_URL);
const runtime = demoRuntimeConfiguration(process.env, publicUrl);
const legacyEnabled = runtime.local && process.env.DEMO_TIME_ENABLED === "true"
  && Boolean(process.env.DEMO_TIME_TOURNAMENT_IDS);
const scope = createHash("sha256").update(JSON.stringify([runtime.local ? "local" : publicUrl, [...runtime.tournamentIds].sort()])).digest("hex").slice(0, 24);
const stateKey = `sfl:system:demo:${scope}`;

async function getState() {
  const saved = runtime.enabled ? await getRedis().hgetall(stateKey) : {};
  return {
    manageable: runtime.enabled,
    enabled: saved.enabled === undefined ? legacyEnabled : saved.enabled === "true",
    updatedAt: saved.updatedAt ?? null,
  };
}

export const readDemoState: RequestHandler = async (_req, res, next) => {
  try { res.set("Cache-Control", "no-store").json(await getState()); }
  catch (error) { next(error); }
};

export const readDemoSettings: RequestHandler = async (_req, res, next) => {
  try {
    res.set("Cache-Control", "no-store").json({
      ...await getState(), publicUrl, environment: process.env.NODE_ENV ?? "development",
    });
  } catch (error) { next(error); }
};

export const requestDemoChange: RequestHandler = async (req, res, next) => {
  try {
    if (!runtime.enabled) throw new AppError(403, "Môi trường chưa cho phép bật/tắt Demo trên giao diện.", "DEMO_RUNTIME_LOCKED");
    if (typeof req.body?.enabled !== "boolean") throw new AppError(400, "Trạng thái Demo không hợp lệ.", "VALIDATION_ERROR");
    const matchServiceUrl = process.env.MATCH_SERVICE_URL;
    if (!matchServiceUrl) throw new AppError(503, "Không xác định được dịch vụ trận đấu.", "DEMO_RUNTIME_UNAVAILABLE");
    const operation = await fetch(new URL("/internal/system-demo", matchServiceUrl), {
      method: "PUT",
      headers: { "content-type": "application/json", "x-gateway-internal-key": config.internalApiKey },
      body: JSON.stringify({ enabled: req.body.enabled, actor: (req as RequestWithUser).userContext.userId }),
      signal: AbortSignal.timeout(3500),
      redirect: "error",
    }).catch(() => null);
    if (operation?.status === 409) {
      const body = await operation.json() as { error?: { code?: string } };
      if (body.error?.code === "DEMO_CLOCK_ACTIVE") throw new AppError(409, "Không thể chuyển Demo khi còn trận đang điều hành hoặc đồng hồ chưa kết thúc trong phạm vi Demo.", "DEMO_CLOCK_ACTIVE");
      throw new AppError(409, "Trận đấu hoặc cấu hình Demo đang được cập nhật. Vui lòng thử lại.", "DEMO_RUNTIME_BUSY");
    }
    if (!operation?.ok) throw new AppError(503, "Chưa xác nhận được thay đổi Demo. Hãy kiểm tra trạng thái trước khi thử lại.", "DEMO_RUNTIME_UNAVAILABLE");
    res.set("Cache-Control", "no-store").json(await getState());
  } catch (error) { next(error); }
};

/** Internal commit called by Match while it owns the clock transition lock. */
export const commitDemoChange: RequestHandler = async (req, res, next) => {
  try {
    if (!runtime.enabled) throw new AppError(403, "Demo runtime is disabled", "DEMO_RUNTIME_LOCKED");
    const { enabled, actor, commitBefore } = req.body ?? {};
    if (typeof enabled !== "boolean" || typeof actor !== "string" || !/^[\da-f-]{36}$/i.test(actor) || !Number.isSafeInteger(commitBefore)) {
      throw new AppError(400, "Invalid Demo settings", "VALIDATION_ERROR");
    }
    const updatedAt = new Date().toISOString();
    const result = await getRedis().eval(`
      local t = redis.call('TIME')
      if tonumber(t[1])*1000 + math.floor(tonumber(t[2])/1000) >= tonumber(ARGV[1]) then return 0 end
      redis.call('HSET', KEYS[1], 'enabled', ARGV[2], 'updatedAt', ARGV[3], 'actor', ARGV[4])
      return 1
    `, 1, stateKey, String(commitBefore), String(enabled), updatedAt, actor);
    if (result !== 1) throw new AppError(409, "Demo transition expired", "DEMO_RUNTIME_BUSY");
    console.info("[demo-runtime] changed", { enabled, updatedAt, actor });
    res.sendStatus(204);
  } catch (error) { next(error); }
};
