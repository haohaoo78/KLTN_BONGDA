import { useEffect, useState } from "react";
import { getMatchResult, getPublishedTournamentDraw, type PublicFixtureBundle, type PublicTournamentTeam, type Tournament } from "../api/competition";
import { buildOfficialFixturePresentation, type OfficialFixturePresentation } from "../utils/officialFixtureViewState";
import { DrawDemoFixtureWorkspace } from "./DrawDemoFixtureWorkspace";

type Props = {
  tournament: Tournament;
  fixtures: PublicFixtureBundle;
  teams: PublicTournamentTeam[];
  onOpenMatch: (matchId: string) => void;
  onOpenTournament: () => void;
};

export function PublicStandingsBracket({ tournament, fixtures, teams, onOpenMatch, onOpenTournament }: Props) {
  const [presentation, setPresentation] = useState<OfficialFixturePresentation | null>(null);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const { id, competitionFormat, roundRobinLegs, rules } = tournament;
  const stages = fixtures.stages;
  const bracket = fixtures.bracket;

  useEffect(() => {
    let active = true;
    setPresentation(null);
    setError("");
    const slots = new Map(bracket.map(slot => [slot.matchId, slot]));
    const matches = stages.flatMap(stage => stage.matches);
    Promise.all([
      getPublishedTournamentDraw(id),
      Promise.all(matches.map(async match => {
        const slot = slots.get(match.id);
        const official = match.status === "VERIFIED" || match.status === "LOCKED" || slot?.status === "COMPLETED";
        const { result } = official ? await getMatchResult(match.id) : { result: null };
        return { ...match, result, resultStatus: result?.status, slotType: slot?.slotType, winnerTeamId: slot?.winnerTeamId };
      })),
    ]).then(([{ draw }, results]) => {
      if (!active) return;
      if (!draw) { setError("Chưa có dữ liệu bốc thăm đã công bố để hiển thị cây đấu."); return; }
      setPresentation(buildOfficialFixturePresentation({
        tournamentId: id, drawVersion: draw, format: competitionFormat ?? "KNOCKOUT",
        rules: { advancingTeamsPerGroup: rules?.advancingTeamsPerGroup ?? 0, roundRobinLegs: rules?.roundRobinLegs ?? roundRobinLegs ?? 1 },
        fixtureStages: stages, matches: results, bracket,
        groupNames: new Map(draw.groups.map(group => [group.id, group.name])),
      }));
    }).catch(() => { if (active) setError("Chưa tải được sơ đồ hoặc kết quả chính thức."); });
    return () => { active = false; };
  }, [id, competitionFormat, roundRobinLegs, rules?.advancingTeamsPerGroup, rules?.roundRobinLegs, stages, bracket, retry]);

  const openTournament = <button className="public-ko-fullscreen" type="button" onClick={onOpenTournament}>Xem sơ đồ thi đấu <span aria-hidden="true">→</span></button>;
  if (error) return <>{openTournament}<p role="alert">{error} <button className="text-button" type="button" onClick={() => setRetry(value => value + 1)}>Thử lại</button></p></>;
  if (!presentation) return <>{openTournament}<p className="muted" role="status">Đang tải cây đấu và tỷ số chính thức…</p></>;

  const schedule = Object.fromEntries(stages.flatMap(stage => stage.matches).filter(match => match.matchDate).map(match => [match.id, {
    scheduledAt: match.matchDate!, durationMinutes: null, venue: match.venue ?? "Chưa công bố sân", refereeNames: [], notes: "",
  }]));
  return <DrawDemoFixtureWorkspace
    tournamentId={id} tournamentName={tournament.name} readOnly officialMode diagramOnly summaryMode showOfficialResults publicBracket={bracket} publicBracketAction={openTournament}
    publishedState={presentation.state} teams={teams.map(team => ({ teamId: team.id, ...team }))}
    officialData={{ legs: rules?.roundRobinLegs ?? roundRobinLegs ?? 1, matchCount: bracket.length, details: presentation.details, standings: {}, qualifiers: presentation.qualifiers }}
    scheduleByFixture={schedule} onOpenMatch={onOpenMatch}
  />;
}
