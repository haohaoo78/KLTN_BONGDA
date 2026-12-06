import type { DrawCandidate, FixtureStanding } from "../api/competition";
import {ProfileLink} from './ProfileLink';

type StandingsTeam = Pick<DrawCandidate, "teamId" | "name" | "logoUrl" | "institutionName">;

export function TournamentStandingsTable({
  rows,
  teamById,
  qualifiedTeamIds = new Set<string>(),
  focusTeamId,
}: {
  rows: FixtureStanding[];
  teamById: ReadonlyMap<string, StandingsTeam>;
  qualifiedTeamIds?: ReadonlySet<string>;
  focusTeamId?: string;
}) {
  return <div className="draw-viz-standings-scroll tournament-standings-table"><table aria-label="Bảng xếp hạng đội bóng">
    <colgroup><col className="standings-rank-column" /><col className="standings-team-column" />{Array.from({ length: 8 }, (_, index) => <col className="standings-stat-column" key={index} />)}</colgroup>
    <thead><tr><th scope="col">Hạng</th><th scope="col">Đội bóng</th><th scope="col" title="Trận đã đấu">Tr</th><th scope="col" title="Thắng">T</th><th scope="col" title="Hòa">H</th><th scope="col" title="Bại">B</th><th scope="col" title="Bàn thắng">BT</th><th scope="col" title="Bàn bại">BB</th><th scope="col" title="Hiệu số">HS</th><th scope="col">Điểm</th></tr></thead><tbody>{rows.map((row) => {
    const team = teamById.get(row.teamId);
    const qualified = qualifiedTeamIds.has(row.teamId);
    return <tr key={row.teamId} className={`${row.groupRank === 1 ? "is-top-ranked" : ""}${qualified ? " is-qualified" : ""}${row.teamId === focusTeamId ? " is-participating-team" : ""}`}>
      <td><span className="standings-rank">{row.groupRank > 0 ? row.groupRank : "—"}</span></td>
      <th scope="row" className="standings-team-cell"><ProfileLink kind="teams" id={row.teamId} className="standings-team-identity">
        <span className="standings-team-logo" aria-hidden="true">{team?.logoUrl ? <img src={team.logoUrl} alt="" loading="lazy" /> : team?.name?.slice(0, 1) ?? "?"}</span>
        <span className="standings-team-copy"><strong title={team?.name}>{team?.name ?? "Đội bóng"}</strong>{team?.institutionName ? <small title={team.institutionName}>{team.institutionName}</small> : null}{row.teamId === focusTeamId ? <small>Đội của bạn</small> : null}</span>
        {qualified ? <span className="standings-qualification">Đi tiếp</span> : null}
      </ProfileLink></th>
      <td>{row.played}</td><td>{row.won}</td><td>{row.drawn}</td><td>{row.lost}</td><td>{row.goalsFor}</td><td>{row.goalsAgainst}</td><td>{row.goalDifference > 0 ? `+${row.goalDifference}` : row.goalDifference}</td><td className="standings-points">{row.points}</td>
    </tr>;
  })}</tbody></table></div>;
}
