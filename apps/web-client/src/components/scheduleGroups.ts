import type { Match } from "../api/competition";

/** Presentation grouping only; match publication, ownership and scores remain in the API consumer. */
export function groupPublicSchedule(matches: Match[]) {
  const tournaments = new Map<string, { tournamentId: string; days: Map<string, { key: string; label: string; matches: Match[] }> }>();
  for (const match of matches) {
    let tournament = tournaments.get(match.tournamentId);
    if (!tournament) { tournament = { tournamentId: match.tournamentId, days: new Map() }; tournaments.set(match.tournamentId, tournament); }
    const date = match.matchDate ? new Date(match.matchDate) : null;
    const validDate = date && !Number.isNaN(date.getTime()) ? date : null;
    const key = validDate ? validDate.toLocaleDateString("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }) : "unscheduled";
    let day = tournament.days.get(key);
    if (!day) { day = { key, label: validDate ? validDate.toLocaleDateString("vi-VN", { weekday: "long", day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Asia/Ho_Chi_Minh" }) : "Chưa xếp ngày", matches: [] }; tournament.days.set(key, day); }
    day.matches.push(match);
  }
  return [...tournaments.values()].map(tournament => ({ tournamentId: tournament.tournamentId, days: [...tournament.days.values()] }));
}
