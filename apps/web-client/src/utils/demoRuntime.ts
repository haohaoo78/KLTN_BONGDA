import { createContext, useContext, useEffect, useState } from "react";
import { apiFetch } from "../api/client";

export type DemoRuntimeState = { mode?: "real" | "demo"; manageable: boolean; enabled: boolean; updatedAt: string | null };
export type DemoSettings = DemoRuntimeState & { publicUrl: string; environment: string };
export const DemoRuntimeContext = createContext<DemoRuntimeState | null>(null);
export const useDemoRuntime = () => useContext(DemoRuntimeContext);

export function useDemoRuntimeStatus(userId?: string) {
  const [result, setResult] = useState<{ userId: string; value: DemoRuntimeState } | null>(null);
  useEffect(() => {
    if (!userId) return;
    const currentUserId = userId;
    let active = true;
    let timer: number;
    const controller = new AbortController();
    async function poll() {
      try {
        const state = await apiFetch<DemoRuntimeState>("/users/system-demo/status", {
          cache: "no-store", signal: AbortSignal.any([controller.signal, AbortSignal.timeout(1600)]),
        });
        const value = { ...state, enabled: state.mode === "demo" && state.enabled };
        if (active) setResult(previous =>
          previous && previous.userId === currentUserId && previous.value.enabled === value.enabled
            && previous.value.mode === value.mode
            && previous.value.updatedAt === value.updatedAt && previous.value.manageable === value.manageable
            ? previous : { userId: currentUserId, value });
      } catch {
        if (active) setResult(null);
      } finally {
        if (active) timer = window.setTimeout(poll, 650);
      }
    }
    void poll();
    return () => { active = false; window.clearTimeout(timer); controller.abort(); };
  }, [userId]);
  return result?.userId === userId ? result?.value ?? null : null;
}
