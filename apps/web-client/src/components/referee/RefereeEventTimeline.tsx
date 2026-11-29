import { useState } from "react";
import type { MatchEvent } from "../../api/competition";
import type { RefereeMatchContext } from "../../api/refereePortal";
import { compareMatchEventTiming, eventTimeLabel } from "../../../../../packages/shared/src/matchTiming";
import { eventLabels, phaseLabels, EmptyState } from "./RefereeShared";
import { EventIcon } from "./RefereeTeamPanel";
import { scoreFromEvents } from "./refereeOperation";

export function RefereeEventTimeline({ context, onVoid, onEdit, disabled = false }: { context: RefereeMatchContext; onVoid?: (event: MatchEvent) => void; onEdit?: (event: MatchEvent) => void; disabled?: boolean }) {
  const [team, setTeam] = useState(""), [phase, setPhase] = useState(""), [type, setType] = useState("");
  const ordered = [...context.events].sort(compareMatchEventTiming);
  const scoreAt = new Map<string, string>();
  const prior: MatchEvent[] = [];
  for (const event of ordered) {
    prior.push(event);
    if (["GOAL", "OWN_GOAL", "PENALTY_GOAL"].includes(event.eventType) && event.phase !== "PENALTIES") {
      const score = scoreFromEvents(prior, context.home.id, context.away.id);
      scoreAt.set(event.id, `${score.home} – ${score.away}`);
    }
  }
  const events = ordered.filter(event => (event.eventType !== "SUBSTITUTION_IN" || !event.substitutionId) && (!team || event.teamId === team) && (!phase || event.phase === phase) && (!type || event.eventType === type)).reverse();
  return <article className="rf-card rf-event-timeline"><header className="rf-card-header"><h2>Diễn biến trận đấu</h2><span className="rf-count">{events.length}</span></header><div className="rf-timeline-filters"><label>Đội bóng<select value={team} onChange={event => setTeam(event.target.value)}><option value="">Hai đội</option>{[context.home, context.away].filter(side => side.id).map(side => <option key={side.id} value={side.id!}>{side.name}</option>)}</select></label><label>Hiệp đấu<select value={phase} onChange={event => setPhase(event.target.value)}><option value="">Tất cả hiệp</option>{[...new Set(context.events.map(event => event.phase).filter(Boolean))].map(value => <option key={value} value={value!}>{phaseLabels[value!] ?? value}</option>)}</select></label><label>Loại sự kiện<select value={type} onChange={event => setType(event.target.value)}><option value="">Tất cả sự kiện</option>{Object.entries(eventLabels).filter(([value]) => value !== "SUBSTITUTION_IN").map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label></div>{events.length ? <ol className="rf-timeline">{events.map(event => {
    const player = context.lineups.find(player => player.playerId === event.playerId);
    const side = event.teamId === context.home.id ? context.home : context.away;
    const related = context.lineups.find(player => player.playerId === event.relatedPlayerId);
    return <li key={event.id} className={`rf-timeline-${event.teamId === context.home.id ? "home" : "away"}`}><span className="rf-event-minute">{eventTimeLabel(event)}′</span><EventIcon type={event.eventType}/><div><strong>{eventLabels[event.eventType]}{scoreAt.has(event.id) ? <b className="rf-event-score">{scoreAt.get(event.id)}</b> : null}</strong><small>{side.name} · {phaseLabels[event.phase ?? ""] ?? "Chưa có thông tin hiệp"}{event.visibility === "CREW" ? " · Nội bộ tổ trọng tài" : ""}</small><span>{player?.jerseyNumber != null ? `#${player.jerseyNumber} · ` : ""}{event.playerName ?? player?.fullName ?? (event.playerId ? context.playerNames[event.playerId] : null) ?? side.name}</span>{related ? <small>{event.eventType === "SUBSTITUTION_OUT" ? "Vào sân" : "Thay cho"}: #{related.jerseyNumber ?? "—"} · {related.fullName}</small> : null}{event.eventType === "OWN_GOAL" ? <small>Bàn thắng được cộng cho {event.teamId === context.home.id ? context.away.name : context.home.name}.</small> : null}{event.description ? <p>{event.description}</p> : null}<div className="rf-event-edit-actions">{onEdit ? <button className="rf-text-action" type="button" disabled={disabled} onClick={() => onEdit(event)}>Chỉnh sửa</button> : null}{onVoid ? <button className="rf-text-action" type="button" disabled={disabled} onClick={() => onVoid(event)}>Hủy sự kiện</button> : null}</div></div></li>;
  })}</ol> : <EmptyState title={context.events.length ? "Không có diễn biến phù hợp" : "Chưa có diễn biến"}>Các sự kiện đã lưu sẽ xuất hiện theo thời gian. Thay đổi bộ lọc để xem lại.</EmptyState>}</article>;
}
