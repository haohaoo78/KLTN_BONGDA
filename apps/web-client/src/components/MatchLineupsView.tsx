import { useId } from "react";
import {ProfileLink} from './ProfileLink';
import type { PublicMatchEvent, PublicMatchLineup, PublicTeamPlayer } from "../api/competition";
import { lineupEventDescription, lineupEventLabels, lineupPositionLabel, matchLineupEvents, sortedMatchLineup } from "../utils/matchLineupPresentation";
import "./match-lineups-view.css";

type IconType = PublicMatchEvent["eventType"] | "CAPTAIN";
export function MatchLineupIcon({ type }: { type: IconType }) {
  if (type === "CAPTAIN") return <span className="match-lineup-captain" aria-hidden="true">C</span>;
  return <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    {["GOAL", "PENALTY_GOAL", "OWN_GOAL"].includes(type) ? <g stroke="currentColor" strokeWidth="1.5"><circle cx="12" cy="12" r="9"/><path d="m12 7 4.8 3.5-1.8 5.6H9l-1.8-5.6L12 7Z" fill="currentColor"/><path d="m12 7 0-4m4.8 7.5 3.6-1m-5.4 7.1 2.4 3.1m-8.4-3.1-2.4 3.1m.6-9.2-3.6-1"/></g>
      : type === "SECOND_YELLOW_CARD" ? <><rect x="3" y="2" width="11" height="16" rx="1.5" fill="#edbd23" stroke="#a67c00"/><rect x="10" y="7" width="11" height="15" rx="1.5" fill="#d63a34" stroke="#ac2823"/></>
      : type === "YELLOW_CARD" || type === "RED_CARD" ? <rect x="6" y="3" width="12" height="18" rx="2" fill={type === "YELLOW_CARD" ? "#edbd23" : "#d63a34"} stroke={type === "YELLOW_CARD" ? "#a67c00" : "#ac2823"}/>
      : ["SUBSTITUTION_IN", "REPLACEMENT_IN", "PLAYER_RETURN"].includes(type) ? <path d="M4 12h15m-6-6 6 6-6 6" stroke="#398253" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
      : ["SUBSTITUTION_OUT", "PLAYER_LEAVE"].includes(type) ? <path d="M20 12H5m6-6-6 6 6 6" stroke="#c65342" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
      : type === "INJURY" ? <path d="M12 4v16M4 12h16" stroke="currentColor" strokeWidth="2"/>
      : <g stroke="currentColor" strokeWidth="1.7"><circle cx="12" cy="12" r="9"/><path d="M12 6v7m0 3v2"/></g>}
  </svg>;
}

type Props = {
  matchId: string; homeTeamId: string | null; awayTeamId: string | null;
  lineups: PublicMatchLineup[]; events: PublicMatchEvent[];
  players: Map<string, PublicTeamPlayer>; teamNames: Map<string, string>; teamLogos: Map<string, string | null>;
  loading?: boolean; error?: boolean;
};
const legend: Array<[IconType, string]> = [["GOAL", "Bàn thắng"], ["YELLOW_CARD", "Thẻ vàng"], ["RED_CARD", "Thẻ đỏ"], ["SECOND_YELLOW_CARD", "Hai thẻ vàng → thẻ đỏ"], ["SUBSTITUTION_IN", "Vào sân"], ["SUBSTITUTION_OUT", "Ra sân"], ["CAPTAIN", "Đội trưởng"]];

/** Read-only presentation shared by every actor opening the public match detail. */
export function MatchLineupsView(p: Props) {
  const id = useId();
  const sides = [p.homeTeamId, p.awayTeamId].map((teamId, index) => ({
    id: teamId, name: teamId ? p.teamNames.get(teamId) ?? (index ? "Đội khách" : "Đội nhà") : "Đội chờ xác định",
    logo: teamId ? p.teamLogos.get(teamId) : null,
    starters: sortedMatchLineup(p.lineups, p.matchId, teamId, true), bench: sortedMatchLineup(p.lineups, p.matchId, teamId, false),
  }));
  const extraLegend = [...new Set(p.events.filter(e => e.matchId === p.matchId && p.lineups.some(l => l.playerId === e.playerId && l.teamId === e.teamId && l.matchId === p.matchId)).map(e => e.eventType))]
    .filter(type => !legend.some(([key]) => key === type));
  return <div className="match-lineups-view" aria-label="Đội hình thi đấu hai đội">
    <div className="match-lineup-team-headings">{sides.map((side, index) => <header key={index} className={`match-lineup-team is-${index ? "away" : "home"}`} id={`${id}-team-${index}`}>
      <div><ProfileLink kind="teams" id={side.id}>{side.logo ? <img src={side.logo} alt=""/> : <span className="match-lineup-team-initial" aria-hidden="true">{side.name.slice(0, 1)}</span>}</ProfileLink><h3><ProfileLink kind="teams" id={side.id}>{side.name}</ProfileLink></h3></div>
      <small>{index ? "Đội khách" : "Đội nhà"}</small>
      {!side.starters.length && !side.bench.length ? <p role="status">{p.loading ? "Đang tải đội hình…" : p.error ? "Chưa tải được đội hình." : "Đội hình chưa được công bố."}</p> : null}
    </header>)}</div>
    {([true, false] as const).map(starting => {
      const lists = sides.map(side => starting ? side.starters : side.bench);
      const title = starting ? "Đội hình xuất phát" : "Cầu thủ dự bị";
      return <section className="match-lineup-section" aria-labelledby={`${id}-${starting ? "starting" : "bench"}`} key={String(starting)}>
        <header className="match-lineup-section-heading"><span aria-label={`${sides[0].name}: ${lists[0].length} ${starting ? "xuất phát" : "dự bị"}`}>{sides[0].starters.length + sides[0].bench.length ? `${lists[0].length} cầu thủ` : "—"}</span><h3 id={`${id}-${starting ? "starting" : "bench"}`}>{title}</h3><span aria-label={`${sides[1].name}: ${lists[1].length} ${starting ? "xuất phát" : "dự bị"}`}>{sides[1].starters.length + sides[1].bench.length ? `${lists[1].length} cầu thủ` : "—"}</span></header>
        <div className="match-lineup-pairs" role="list" aria-label={title}>{Array.from({ length: Math.max(lists[0].length, lists[1].length) }, (_, row) => <div className="match-lineup-pair" role="presentation" key={row}>
          {lists.map((list, side) => {
            const entry = list[row]; if (!entry) return null;
            const player = p.players.get(entry.playerId), name = player?.fullName || "Chưa cập nhật họ tên";
            const events = matchLineupEvents(p.events, entry);
            return <div className="match-lineup-player" role="listitem" aria-describedby={`${id}-team-${side}`} key={entry.id} style={{ gridColumn: side + 1 }} data-player-id={entry.playerId} data-team-id={entry.teamId} data-starting={entry.isStarting}>
              <span className="match-lineup-shirt" aria-label={`Số áo ${entry.jerseyNumber ?? "chưa cập nhật"}`}>{entry.jerseyNumber ?? "—"}</span>
              <div className="match-lineup-player-name"><strong><ProfileLink kind="players" id={entry.playerId}>{name}</ProfileLink></strong><small>{lineupPositionLabel(entry.position)}</small></div>
              <span className="match-lineup-player-events" aria-label={`Sự kiện của ${name}`}>
                {player?.teamRole === "CAPTAIN" ? <span className="match-lineup-mark" role="img" tabIndex={0} aria-label="Đội trưởng theo thông tin đội đã công bố" data-tooltip="Đội trưởng theo thông tin đội đã công bố"><MatchLineupIcon type="CAPTAIN"/></span> : null}
                {events.map(event => { const label = lineupEventDescription(event, p.players); return <span key={event.id} className="match-lineup-mark" role="img" tabIndex={0} aria-label={label} data-tooltip={label} data-event-id={event.id} data-event-type={event.eventType}><MatchLineupIcon type={event.eventType}/></span>; })}
              </span>
            </div>;
          })}
        </div>)}</div>
      </section>;
    })}
    <footer className="match-lineup-legend" aria-label="Chú thích biểu tượng">{[...legend, ...extraLegend.map(type => [type, lineupEventLabels[type]] as [IconType, string])].map(([type, label]) => <span key={type}><MatchLineupIcon type={type}/>{label}</span>)}</footer>
  </div>;
}
