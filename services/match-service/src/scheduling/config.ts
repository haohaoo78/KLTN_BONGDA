import { DEFAULT_MINIMUM_REST_MINUTES } from "@sfl/shared";

function requireEnv(name: string, fallback?: string): string {
  const value = process.env[name] ?? fallback;
  if (value === undefined || value === "") {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

export const config = {
  databaseUrl: requireEnv("SCHEDULING_DATABASE_URL", process.env.DATABASE_URL),
  internalApiKey: process.env.INTERNAL_API_KEY ?? "",
  minRestMinutes: Number(process.env.MIN_REST_MINUTES ?? DEFAULT_MINIMUM_REST_MINUTES),
};
