import { useEffect, useState } from "react";
import { getTournamentDemoTime } from "../api/tournamentDemoTime";
import { useDemoRuntime } from "./demoRuntime";
import { isLoopbackHostname } from "../../../../packages/shared/src/appPublicUrl";

/** Read the existing backend capability instead of baking a second flag into Vite. */
export function useTournamentDemoCapability(tournamentId: string, required = true): boolean {
  const [allowedId, setAllowedId] = useState("");
  const demoEnabled = useDemoRuntime()?.enabled;
  const canUseLocalTools = demoEnabled !== false && isLoopbackHostname(window.location.hostname);
  useEffect(() => {
    if (!required || !tournamentId || !canUseLocalTools) { setAllowedId(""); return; }
    let active = true;
    setAllowedId("");
    const load = () => void getTournamentDemoTime(tournamentId)
      .then(value => { if (active) setAllowedId(value.available ? tournamentId : ""); })
      .catch(() => { if (active) setAllowedId(""); });
    load();
    const timer = window.setInterval(load, 10000);
    window.addEventListener("focus", load);
    return () => { active = false; window.clearInterval(timer); window.removeEventListener("focus", load); };
  }, [tournamentId, required, canUseLocalTools]);
  return !required || (canUseLocalTools && allowedId === tournamentId);
}
