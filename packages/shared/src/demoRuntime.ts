import { isLoopbackAppUrl } from "./appPublicUrl";

export function isManagedVpsDemo(env: Record<string, string | undefined>) {
  return env.SFL_VPS_DEMO_MANAGED === "1" && env.SFL_DATA_MODE === "demo";
}

export function isDemoDataMode(env: Record<string, string | undefined>, publicUrl: string) {
  return env.SFL_DATA_MODE === "demo" && (isLoopbackAppUrl(publicUrl) || isManagedVpsDemo(env));
}

export function demoRuntimeConfiguration(env: Record<string, string | undefined>, publicUrl: string) {
  const local = isLoopbackAppUrl(publicUrl);
  const development = ["development", "test"].includes(env.NODE_ENV ?? "development");
  const configuredIds = (env.DEMO_TIME_TOURNAMENT_IDS ?? "").split(",").map(id => id.trim()).filter(Boolean);
  const tournamentIds = local ? (configuredIds.length ? configuredIds : ["*"]) : configuredIds;
  const enabled = isDemoDataMode(env, publicUrl) && (local
    ? development && ["true", "local"].includes(env.DEMO_RUNTIME_MANAGEMENT_ENABLED ?? "")
    : env.DEMO_RUNTIME_MANAGEMENT_ENABLED === "true"
      && tournamentIds.length > 0
      && tournamentIds.every(id => /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(id)));
  return { enabled, local, tournamentIds };
}

export const demoRuntimePath = "/internal/system-demo";

export async function readDemoRuntime(authUrl: string, internalKey: string): Promise<boolean> {
  const response = await fetch(new URL(demoRuntimePath, authUrl), {
    headers: { "x-gateway-internal-key": internalKey },
    signal: AbortSignal.timeout(1000),
    redirect: "error",
  });
  if (!response.ok) throw new Error("Demo state unavailable");
  const state = await response.json() as { enabled?: boolean };
  if (typeof state.enabled !== "boolean") throw new Error("Invalid Demo state");
  return state.enabled;
}
