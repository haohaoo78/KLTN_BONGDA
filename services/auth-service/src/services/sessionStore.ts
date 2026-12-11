import { randomBytes } from "crypto";
import type { SessionData } from "@sfl/shared";
import { config } from "../config";
import { getRedis } from "../lib/redis";

const managedPrefix = process.env.SFL_SESSION_PREFIX;
const sessionPrefix = managedPrefix ?? "session:";

function sessionKey(sessionId: string): string {
  return `${sessionPrefix}${sessionId}`;
}

function userSessionsKey(userId: string): string {
  return `${sessionPrefix}user:${userId}`;
}

export function createSessionId(): string {
  return randomBytes(32).toString("base64url");
}

export async function saveSession(
  sessionId: string,
  data: SessionData,
): Promise<void> {
  const redis = getRedis();
  if (managedPrefix) {
    const result = await redis.multi()
      .setex(sessionKey(sessionId), config.sessionTtlSeconds, JSON.stringify(data))
      .sadd(userSessionsKey(data.userId), sessionId)
      .expire(userSessionsKey(data.userId), config.sessionTtlSeconds)
      .exec();
    const failure = result?.find(([error]) => error)?.[0];
    if (failure) throw failure;
    if (!result) throw new Error("Managed session transaction did not complete");
    return;
  }
  await redis.setex(
    sessionKey(sessionId),
    config.sessionTtlSeconds,
    JSON.stringify(data),
  );
}

export async function getSession(
  sessionId: string,
): Promise<SessionData | null> {
  const redis = getRedis();
  const raw = await redis.get(sessionKey(sessionId));
  if (!raw) return null;
  return JSON.parse(raw) as SessionData;
}

export async function deleteSession(sessionId: string): Promise<void> {
  const redis = getRedis();
  if (managedPrefix) {
    const session = await getSession(sessionId);
    if (session) await redis.srem(userSessionsKey(session.userId), sessionId);
  }
  await redis.del(sessionKey(sessionId));
}

export async function deleteUserSessions(userId: string): Promise<void> {
  const redis = getRedis();
  if (managedPrefix) {
    const index = userSessionsKey(userId);
    const sessions = await redis.smembers(index);
    await redis.del(index, ...sessions.map(sessionKey));
    return;
  }
  let cursor = "0";
  do {
    const [nextCursor, keys] = await redis.scan(
      cursor,
      "MATCH",
      `${sessionPrefix}*`,
      "COUNT",
      100,
    );
    cursor = nextCursor;
    if (!keys.length) continue;

    const values = await redis.mget(...keys);
    const sessionsToDelete = keys.filter((_, index) => {
      const value = values[index];
      return value !== null && (JSON.parse(value) as SessionData).userId === userId;
    });
    if (sessionsToDelete.length) {
      await redis.del(...sessionsToDelete);
    }
  } while (cursor !== "0");
}
