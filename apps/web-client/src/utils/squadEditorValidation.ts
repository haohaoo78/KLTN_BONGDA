import type { SquadEntry, SquadIssue, SquadRoster, EffectiveMatchRules } from "@sfl/shared";
import type { SquadWorkspace } from "../api/matchSquad";

/** Refresh server permissions without replacing unsent selections or accepting a newer conflicting list. */
export function mergeDirtySquadWorkspace(previous:SquadWorkspace,incoming:SquadWorkspace):SquadWorkspace {
  const snapshot=(entries:SquadEntry[])=>JSON.stringify([...entries].sort((a,b)=>a.playerId.localeCompare(b.playerId)));
  const sameEntries=snapshot(previous.squad.entries)===snapshot(incoming.squad.entries);
  return {...incoming,squad:{...incoming.squad,entries:previous.squad.entries,revision:sameEntries?incoming.squad.revision:previous.squad.revision}};
}

export function squadEntryIssues(entries: SquadEntry[], roster: SquadRoster, rules: EffectiveMatchRules): SquadIssue[] {
  const issues: SquadIssue[] = [];
  const shirts = new Map<number, SquadEntry[]>();
  for (const entry of entries) {
    const add = (code: string, message: string, field?: string) => issues.push({ code, message, playerId: entry.playerId, field });
    const player = roster.players.find(player => player.id === entry.playerId);
    if (!player?.eligible) add("SQUAD_PLAYER_INELIGIBLE", player?.reasons.join(" ") || "Cầu thủ không còn thuộc roster hợp lệ.");
    if (!entry.position) add("SQUAD_POSITION_REQUIRED", "Cần chọn vị trí thi đấu.", "position");
    else if (!["GK", "GOALKEEPER", "DEF", "DF", "MID", "MF", "FWD", "FW"].includes(entry.position))
      add("SQUAD_POSITION_INVALID", "Vị trí thi đấu không hợp lệ.", "position");
    if (entry.jerseyNumber == null) add("SQUAD_SHIRT_REQUIRED", "Cần nhập số áo.", "jerseyNumber");
    else {
      if (!Number.isInteger(entry.jerseyNumber) || entry.jerseyNumber < 1 || rules.rules.values.shirtNumbers === "UNIQUE_1_99" && entry.jerseyNumber > 99)
        add("SQUAD_SHIRT_INVALID", "Số áo không đúng quy định áp dụng.", "jerseyNumber");
      shirts.set(entry.jerseyNumber, [...(shirts.get(entry.jerseyNumber) ?? []), entry]);
    }
  }
  for (const [number, players] of shirts) if (players.length > 1) for (const player of players)
    issues.push({ code: "SQUAD_DUPLICATE_SHIRT", message: `Trùng số áo ${number}.`, playerId: player.playerId, field: "jerseyNumber" });
  return issues;
}

/** Removes newly ineligible selections only from an editable working copy. */
export function editableSquadEntries(data: SquadWorkspace, entries: SquadEntry[], now: number): SquadEntry[] {
  const values = data.rules.rules.values;
  const kickoff = data.schedule ? Date.parse(data.schedule.scheduledDate) : NaN;
  const preparationMinutes = values.lineupEditMinutes ?? values.lineupSubmissionMinutes;
  const preparationStarted = Number.isFinite(kickoff) && typeof preparationMinutes === "number" && now >= kickoff - preparationMinutes * 60000;
  const correction = preparationStarted && now < kickoff && data.squad.status === "CHANGES_REQUESTED" && data.squad.submittedAt !== null;
  const late = !data.squad.submittedAt && data.squad.lateSubmissionRequest?.status === "OPEN" && now < kickoff && now < Date.parse(data.squad.lateSubmissionRequest.deadlineAt);
  const deadlinePassed = preparationStarted && !correction && !late || !preparationStarted && typeof values.lineupEditMinutes === "number" && now > kickoff - values.lineupEditMinutes * 60000;
  const editable = data.match.status === "SCHEDULED" && data.schedule?.status === "PUBLISHED" && ["PREPARING", "IN_PROGRESS"].includes(data.tournament.status) && !deadlinePassed && !data.squad.lockedAt;
  return editable ? entries.filter(entry => data.roster.players.some(player => player.id === entry.playerId && player.eligible)) : entries;
}
