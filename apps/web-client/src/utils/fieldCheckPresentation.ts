import type { FieldCheck, MatchSquad } from "@sfl/shared";

export type FieldPlayer = { playerId: string; fullName: string; jerseyNumber: number | null; position: string | null; isStarting: boolean };
export const fieldStatusLabels: Record<FieldCheck["status"], string> = {
  PRESENT_VALID: "Có mặt, đủ điều kiện", ABSENT: "Vắng mặt", MISMATCH: "Có vấn đề", INELIGIBLE: "Không đủ điều kiện",
};
const positions: Record<string, string> = { GK: "Thủ môn", GOALKEEPER: "Thủ môn", DEF: "Hậu vệ", DF: "Hậu vệ", MID: "Tiền vệ", MF: "Tiền vệ", FWD: "Tiền đạo", FW: "Tiền đạo" };
export const fieldPositionLabel = (value: string | null) => positions[value ?? ""] ?? value ?? "Chưa có vị trí";

export function fieldCheckRows<T extends FieldPlayer>(players: T[], squad?: MatchSquad) {
  return players.map(player => {
    const check = squad?.fieldChecks?.find(item => item.playerId === player.playerId);
    const lockedReason = squad?.issues.filter(issue => issue.playerId === player.playerId && issue.code === "SQUAD_PLAYER_INELIGIBLE").map(issue => issue.message).join(" ") ?? "";
    const group = lockedReason || check && check.status !== "PRESENT_VALID" ? "issues" : check ? "valid" : "unchecked";
    return { player, check, lockedReason, group };
  });
}

export function fieldCheckProgress(players: FieldPlayer[], squad?: MatchSquad) {
  const rows = fieldCheckRows(players, squad);
  return {
    total: rows.length,
    unchecked: rows.filter(row => !row.check).length,
    valid: rows.filter(row => row.group === "valid").length,
    absent: rows.filter(row => row.check?.status === "ABSENT").length,
    problems: rows.filter(row => row.lockedReason || row.check && ["MISMATCH", "INELIGIBLE"].includes(row.check.status)).length,
    starters: rows.filter(row => row.player.isStarting && row.group === "valid").length,
  };
}

/** Only recorded, current players belong in a request. Absence is not a substitution order. */
export function fieldAdjustmentPlayers<T extends FieldPlayer>(players: T[], squad?: MatchSquad) {
  return fieldCheckRows(players, squad).filter(row => row.check && row.check.status !== "PRESENT_VALID");
}

export function fieldCheckWindow(input: { kickoff: number; now: number; preparationMinutes: unknown; matchStatus: string; authorized: boolean }) {
  const open = Number.isFinite(input.kickoff) && typeof input.preparationMinutes === "number" && input.now >= input.kickoff - input.preparationMinutes * 60000;
  const active = input.authorized && ["SCHEDULED", "LINEUP_CONFIRMED"].includes(input.matchStatus);
  return { open, canCheck: open && active && input.now < input.kickoff + 15 * 60000, canRequest: open && active && input.now < input.kickoff };
}
