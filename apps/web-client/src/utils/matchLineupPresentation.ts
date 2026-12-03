import { compareMatchEventTiming, eventTimeLabel } from "../../../../packages/shared/src/matchTiming";
import type { PublicMatchEvent, PublicMatchLineup, PublicTeamPlayer } from "../api/competition";

const positions: Record<string, [number, string]> = {
  GK: [0, "Thủ môn"], GOALKEEPER: [0, "Thủ môn"],
  DEF: [1, "Hậu vệ"], DF: [1, "Hậu vệ"], DEFENDER: [1, "Hậu vệ"],
  MID: [2, "Tiền vệ"], MF: [2, "Tiền vệ"], MIDFIELDER: [2, "Tiền vệ"],
  FWD: [3, "Tiền đạo"], FW: [3, "Tiền đạo"], FORWARD: [3, "Tiền đạo"],
};
export const lineupPositionLabel = (position: string | null) => positions[position?.toUpperCase() ?? ""]?.[1] ?? position ?? "Chưa cập nhật vị trí";

/** Official match entries only; never derive starters or shirts from the club roster. */
export function sortedMatchLineup(lineups: PublicMatchLineup[], matchId: string, teamId: string | null, starting: boolean) {
  return lineups.filter(player => teamId !== null && player.matchId === matchId && player.teamId === teamId && player.isStarting === starting)
    .sort((a, b) => (positions[a.position?.toUpperCase() ?? ""]?.[0] ?? 4) - (positions[b.position?.toUpperCase() ?? ""]?.[0] ?? 4)
      || (a.jerseyNumber ?? Number.MAX_SAFE_INTEGER) - (b.jerseyNumber ?? Number.MAX_SAFE_INTEGER) || a.playerId.localeCompare(b.playerId));
}

export const lineupEventLabels: Record<PublicMatchEvent["eventType"], string> = {
  GOAL: "Bàn thắng", PENALTY_GOAL: "Bàn thắng từ phạt đền", OWN_GOAL: "Phản lưới nhà",
  YELLOW_CARD: "Thẻ vàng", RED_CARD: "Thẻ đỏ", SECOND_YELLOW_CARD: "Hai thẻ vàng dẫn đến thẻ đỏ",
  SUBSTITUTION_IN: "Vào sân", SUBSTITUTION_OUT: "Ra sân", REPLACEMENT_IN: "Bổ sung vào sân",
  INJURY: "Chấn thương", PLAYER_LEAVE: "Tạm rời sân", PLAYER_RETURN: "Trở lại sân", INCIDENT: "Sự cố",
};
const phases: Record<string, string> = { FIRST_HALF: "Hiệp 1", SECOND_HALF: "Hiệp 2", EXTRA_TIME_FIRST_HALF: "Hiệp phụ 1", EXTRA_TIME_SECOND_HALF: "Hiệp phụ 2", PENALTIES: "Luân lưu" };
export function matchLineupEvents(events: PublicMatchEvent[], lineup: PublicMatchLineup) {
  return events.filter(event => event.matchId === lineup.matchId && event.teamId === lineup.teamId && event.playerId === lineup.playerId).sort(compareMatchEventTiming);
}
export function lineupEventDescription(event: PublicMatchEvent, players: Map<string, PublicTeamPlayer>) {
  const partner = event.relatedPlayerId ? players.get(event.relatedPlayerId)?.fullName : null;
  return [lineupEventLabels[event.eventType] ?? "Diễn biến trận", event.minute == null ? "Chưa ghi nhận thời điểm" : `${eventTimeLabel(event)}′`,
    event.phase ? phases[event.phase] : null,
    partner && event.eventType === "SUBSTITUTION_IN" ? `Thay cho ${partner}` : partner && event.eventType === "SUBSTITUTION_OUT" ? `Nhường chỗ cho ${partner}` : null,
    event.description,
  ].filter(Boolean).join(" · ");
}
