import type { MatchEvent } from "../../api/competition";
import type { RefereeMatchContext } from "../../api/refereePortal";
import { projectMatchPlayers } from "../../../../../packages/shared/src/matchEventState";
import { canRecordAdministrativeEvent, canRecordEvents } from "./refereeOperation";

export type EventType = MatchEvent["eventType"];
export const structuredIncidentTypes = ["PENALTY_MISSED", "PENALTY_SAVED", "FOUL", "OFFSIDE", "CORNER", "VAR_REVIEW"] as const;
export type StructuredIncidentType = (typeof structuredIncidentTypes)[number];
export const structuredIncidentLabels: Record<StructuredIncidentType, string> = {
  PENALTY_MISSED: "Phạt đền không thành công",
  PENALTY_SAVED: "Phạt đền bị thủ môn cản phá",
  FOUL: "Phạm lỗi",
  OFFSIDE: "Việt vị",
  CORNER: "Phạt góc",
  VAR_REVIEW: "Kiểm tra VAR / xem lại tình huống",
};
export function structuredIncidentDescription(type: StructuredIncidentType, detail?: string) {
  const label = structuredIncidentLabels[type];
  const text = detail?.trim();
  return text ? `${label} — ${text}` : label;
}
export type PlayingState = ReturnType<typeof projectMatchPlayers>;
export function playerState(state: PlayingState, id: string) {
  return state.dismissed.has(id) ? "Bị truất quyền" : state.temporarilyOff.has(id) ? "Rời sân tạm thời" : state.onField.has(id) ? "Đang trên sân" : state.used.has(id) ? "Đã thay ra" : "Dự bị";
}
export function eventAvailable(context: RefereeMatchContext, type: EventType) {
  if (!canRecordAdministrativeEvent(context) || type === "SUBSTITUTION_IN") return false;
  return ["YELLOW_CARD", "SECOND_YELLOW_CARD", "RED_CARD", "INJURY", "INCIDENT"].includes(type) || canRecordEvents(context)
    || ["SUBSTITUTION_OUT", "REPLACEMENT_IN"].includes(type) && ["NOT_STARTED", "HALF_TIME", "REGULATION_COMPLETE", "EXTRA_TIME_HALF_TIME"].includes(context.clock.phase);
}
export function eventPlayers(context: RefereeMatchContext, state: PlayingState, teamId: string, type: EventType, incoming = false) {
  return context.lineups.filter(player => {
    const id = player.playerId;
    if (player.teamId !== teamId || state.dismissed.has(id)) return false;
    if (incoming || type === "REPLACEMENT_IN") return !state.onField.has(id) && !state.temporarilyOff.has(id) && (context.operationRules?.rules.values.returnSubstitutes === "YES" || !state.used.has(id));
    if (type === "PLAYER_RETURN") return state.temporarilyOff.has(id) && !state.used.has(id);
    if (type === "SUBSTITUTION_OUT") return state.onField.has(id) || state.temporarilyOff.has(id);
    if (["GOAL", "PENALTY_GOAL", "OWN_GOAL", "PLAYER_LEAVE"].includes(type)) return state.onField.has(id);
    if (type === "SECOND_YELLOW_CARD") return state.onField.has(id) && state.yellow.get(id) === 1;
    if (type === "YELLOW_CARD" || type === "RED_CARD") return state.onField.has(id);
    return true;
  });
}
export function eventForPlayer(type: EventType, state: PlayingState, playerId: string): EventType {
  return type === "YELLOW_CARD" && state.yellow.get(playerId) === 1 ? "SECOND_YELLOW_CARD" : type;
}
export function pendingReplacements(context: RefereeMatchContext, state: PlayingState, teamId: string) {
  return state.reductions.filter(reduction => reduction.teamId === teamId && !reduction.replaced && (reduction.released || context.operationRules?.rules.values.redCardReduction === "FUTSAL_TWO_MINUTES"));
}
export const mainEventTypes: EventType[] = ["GOAL", "SUBSTITUTION_OUT", "YELLOW_CARD", "RED_CARD"];
export const otherEventTypes: EventType[] = ["OWN_GOAL", "PENALTY_GOAL", "SECOND_YELLOW_CARD", "INJURY", "PLAYER_LEAVE", "PLAYER_RETURN", "REPLACEMENT_IN", "INCIDENT"];
