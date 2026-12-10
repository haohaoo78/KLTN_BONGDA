import type { Match } from "../api/competition";

const vietnamTime = { timeZone: "Asia/Ho_Chi_Minh" };

export function publicMatchDay(value: string | null) {
  const date = value ? new Date(value) : null;
  return date && Number.isFinite(date.getTime()) ? date.toLocaleDateString("en-CA", vietnamTime) : "";
}

export function nearestPublicMatchDay(matches: Match[], now: number) {
  const today = new Date(now).toLocaleDateString("en-CA", vietnamTime);
  const days = [...new Set(matches.map(match => publicMatchDay(match.matchDate)).filter(Boolean))];
  const timestamp = (day: string) => Date.parse(day + "T00:00:00+07:00");
  return days.sort((a, b) => Math.abs(timestamp(a) - timestamp(today)) - Math.abs(timestamp(b) - timestamp(today))
    || b.localeCompare(a))[0] ?? "";
}

/** Presentation grouping only: a day, then the tournaments with fixtures that day. */
export function groupPublicSchedule(matches: Match[]) {
  const days = new Map<string, Map<string, Match[]>>();
  for (const match of matches) {
    const day = publicMatchDay(match.matchDate);
    const tournaments = days.get(day) ?? new Map<string, Match[]>();
    if (!days.has(day)) days.set(day, tournaments);
    const fixtures = tournaments.get(match.tournamentId) ?? [];
    if (!tournaments.has(match.tournamentId)) tournaments.set(match.tournamentId, fixtures);
    fixtures.push(match);
  }
  return [...days].sort(([a], [b]) => (a || "9999").localeCompare(b || "9999"));
}
