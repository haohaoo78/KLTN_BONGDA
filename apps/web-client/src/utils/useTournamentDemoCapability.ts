import { useEffect, useState } from "react";
import { getTournamentDemoTime } from "../api/tournamentDemoTime";

/** Read the existing backend capability instead of baking a second flag into Vite. */
export function useTournamentDemoCapability(tournamentId: string, required = true): boolean {
  const [allowedId, setAllowedId] = useState("");
  useEffect(() => {
    if (!required || !tournamentId) { setAllowedId(""); return; }
    let active = true;
    setAllowedId("");
    const load = () => void getTournamentDemoTime(tournamentId)
      .then(value => { if (active) setAllowedId(value.available ? tournamentId : ""); })
      .catch(() => { if (active) setAllowedId(""); });
    load();
    const timer = window.setInterval(load, 10000);
    window.addEventListener("focus", load);
    return () => { active = false; window.clearInterval(timer); window.removeEventListener("focus", load); };
  }, [tournamentId, required]);
  return !required || allowedId === tournamentId;
}
