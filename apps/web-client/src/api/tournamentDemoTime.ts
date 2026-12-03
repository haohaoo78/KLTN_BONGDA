import { apiFetch } from "./client";
import { controlRegistrationForTest } from "./competition";

export type TournamentDemoAction = "REGISTRATION_OPEN" | "REGISTRATION_CLOSE" | "DRAW_START";
export type TournamentDemoWorkspace = {
  available: boolean; revision?: number; effectiveNow?: string;
  actions?: Record<TournamentDemoAction, { label: string; allowed: boolean; reason?: string; target?: string }>;
};
export const getTournamentDemoTime = (id: string) => apiFetch<TournamentDemoWorkspace>(`/tournaments/${encodeURIComponent(id)}/demo-time`);
export async function advanceTournamentDemoTime(id: string, action: TournamentDemoAction, expectedRevision: number) {
  if (action === "REGISTRATION_CLOSE") {
    // Preserve the existing registration-control API; its backend now uses the expiry sweep.
    await controlRegistrationForTest(id, "TEST_CLOSE");
    return getTournamentDemoTime(id);
  }
  return apiFetch<TournamentDemoWorkspace>(`/tournaments/${encodeURIComponent(id)}/demo-time`, { method: "POST", body: JSON.stringify({ action, expectedRevision }) });
}
