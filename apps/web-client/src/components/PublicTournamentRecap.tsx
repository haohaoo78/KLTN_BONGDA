import { useEffect, useMemo, useState } from "react";
import type {
  DrawVersion,
  FixtureGroupStandings,
  PublicFixtureBundle,
  PublicMatchResult,
  PublicTournamentTeam,
  Tournament,
} from "../api/competition";
import { buildOfficialFixturePresentation, type OfficialFixtureMatch } from "../utils/officialFixtureViewState";
import { DrawDemoFixtureWorkspace, type OfficialFixtureData } from "./DrawDemoFixtureWorkspace";
import { TournamentStandingsTable } from "./TournamentStandingsTable";
import { officialThirdPlaceTeamId } from "../utils/tournamentPodium";
import {ProfileLink} from "./ProfileLink";

type Props = {
  tournament: Tournament;
  draw: DrawVersion | null;
  fixtures: PublicFixtureBundle | null;
  fixtureStandings: FixtureGroupStandings | null;
  teams: PublicTournamentTeam[];
  results: Map<string, PublicMatchResult>;
  loading: boolean;
  error: string | null;
  onOpenMatch?: (matchId: string) => void;
  focusTeamId?: string;
};

function officialScore(result: PublicMatchResult) {
  return [
    result.homeScore + (result.homeExtraTimeScore ?? 0),
    result.awayScore + (result.awayExtraTimeScore ?? 0),
  ] as const;
}

export function PublicTournamentRecap({
  tournament,
  draw,
  fixtures,
  fixtureStandings,
  teams,
  results,
  loading,
  error,
  onOpenMatch,
  focusTeamId,
}: Props) {
  const [selectedGroupId, setSelectedGroupId] = useState("");
  const stages = useMemo(
    () => fixtures?.stages.filter((stage) => stage.status === "PUBLISHED" && (!draw || stage.drawVersionId === draw.id)) ?? [],
    [draw, fixtures],
  );
  const matches = useMemo(() => stages.flatMap((stage) => stage.matches), [stages]);
  const bracket = fixtures?.bracket ?? [];
  const groupNames = useMemo(() => new Map((draw?.groups ?? []).map((group) => [group.id, group.name])), [draw]);
  const teamById = useMemo(() => new Map(teams.map((team) => [team.id, team])), [teams]);
  const bracketSlotByMatch = useMemo(
    () => new Map(bracket.filter((slot) => slot.matchId).map((slot) => [slot.matchId!, slot])),
    [bracket],
  );
  const finalSlot = useMemo(
    () => bracket.filter((slot) => slot.slotType !== "THIRD_PLACE")
      .sort((left, right) => right.roundNumber - left.roundNumber || left.position - right.position)[0],
    [bracket],
  );
  const finalResultIsOfficial = Boolean(finalSlot?.matchId && finalSlot.winnerTeamId && results.has(finalSlot.matchId));
  const standingsGroups = fixtureStandings?.groups ?? [];
  const roundRobinChampionGroup = tournament.competitionFormat === "ROUND_ROBIN" && standingsGroups.length === 1
    ? standingsGroups[0]
    : undefined;
  const roundRobinChampionIsOfficial = Boolean(roundRobinChampionGroup?.complete && roundRobinChampionGroup.championTeamId);
  const resolvedChampionId = tournament.competitionFormat === "ROUND_ROBIN"
    ? roundRobinChampionIsOfficial ? roundRobinChampionGroup?.championTeamId ?? null : null
    : finalResultIsOfficial ? finalSlot?.winnerTeamId ?? null : null;
  const championIsOfficial = tournament.status === "COMPLETED" && Boolean(resolvedChampionId);
  const championId = championIsOfficial ? resolvedChampionId : null;
  const runnerUpId = championId
    ? tournament.competitionFormat === "ROUND_ROBIN"
      ? roundRobinChampionGroup?.standings.find((row) => row.groupRank === 2)?.teamId ?? null
      : finalSlot?.homeTeamId === championId
        ? finalSlot.awayTeamId
        : finalSlot?.awayTeamId === championId ? finalSlot.homeTeamId : null
    : null;
  const thirdPlaceSlot = bracket.find((slot) => slot.slotType === "THIRD_PLACE");
  const thirdPlaceResult = thirdPlaceSlot?.matchId ? results.get(thirdPlaceSlot.matchId) : undefined;
  const thirdPlaceId = tournament.competitionFormat === "ROUND_ROBIN"
    ? championId ? roundRobinChampionGroup?.standings.find((row) => row.groupRank === 3)?.teamId ?? null : null
    : officialThirdPlaceTeamId(thirdPlaceSlot, thirdPlaceResult);
  const publishedMatches = matches.filter((match) => match.status !== "CANCELLED" && match.status !== "BYE");
  const officialMatches = publishedMatches.filter((match) => results.has(match.id));
  const allGoalsKnown = publishedMatches.length > 0 && officialMatches.length === publishedMatches.length;
  const totalGoals = officialMatches.reduce((total, match) => {
    const result = results.get(match.id);
    return result ? total + officialScore(result)[0] + officialScore(result)[1] : total;
  }, 0);

  useEffect(() => {
    if (!standingsGroups.some((group) => group.groupId === selectedGroupId)) {
      const teamGroup = standingsGroups.find(group => group.standings.some(row => row.teamId === focusTeamId));
      setSelectedGroupId(teamGroup?.groupId ?? standingsGroups[0]?.groupId ?? "");
    }
  }, [selectedGroupId, standingsGroups, focusTeamId]);

  const presentation = useMemo(() => {
    if (!draw || stages.length === 0) return null;
    const slotByMatch = new Map(bracket.filter((slot) => slot.matchId).map((slot) => [slot.matchId!, slot]));
    const officialMatches: OfficialFixtureMatch[] = stages.flatMap((stage) => stage.matches).map((match) => {
      const slot = slotByMatch.get(match.id);
      const result = results.get(match.id);
      return {
        ...match,
        groupName: match.groupId ? groupNames.get(match.groupId) ?? null : null,
        resultStatus: result?.status ?? null,
        result: result ?? null,
        winnerTeamId: slot?.winnerTeamId ?? null,
        slotType: slot?.slotType ?? null,
      };
    });
    return buildOfficialFixturePresentation({
      tournamentId: tournament.id,
      drawVersion: draw,
      format: tournament.competitionFormat ?? "ROUND_ROBIN",
      rules: {
        advancingTeamsPerGroup: tournament.rules?.advancingTeamsPerGroup ?? 0,
        roundRobinLegs: tournament.rules?.roundRobinLegs ?? tournament.roundRobinLegs ?? 1,
      },
      fixtureStages: stages,
      matches: officialMatches,
      bracket,
      groupNames,
    });
  }, [bracket, draw, groupNames, results, stages, tournament.competitionFormat, tournament.id, tournament.roundRobinLegs, tournament.rules]);

  const actualQualifiedTeamIds = useMemo(() => new Set([
    ...bracket.flatMap((slot) => [slot.homeTeamId, slot.awayTeamId].filter((id): id is string => Boolean(id))),
    ...Object.values(presentation?.qualifiers ?? {}).flatMap((qualifiers) => Object.values(qualifiers)),
  ]), [bracket, presentation]);
  const teamsForDiagram = useMemo(() => teams.map((team) => ({
    teamId: team.id,
    name: team.name,
    logoUrl: team.logoUrl,
    institutionName: team.institutionName,
  })), [teams]);
  const officialData: OfficialFixtureData | undefined = presentation ? {
    legs: tournament.rules?.roundRobinLegs ?? tournament.roundRobinLegs ?? 1,
    matchCount: publishedMatches.length,
    championTeamId: championId ?? undefined,
    details: presentation.details,
    standings: Object.fromEntries(standingsGroups.map((group) => [group.name, group.standings])),
    qualifiers: presentation.qualifiers,
  } : undefined;
  const championRecord = useMemo(() => {
    if (!championId) return null;
    const relevant = publishedMatches.filter((match) => match.homeTeamId === championId || match.awayTeamId === championId);
    let won = 0;
    let drawn = 0;
    let lost = 0;
    let goalsFor = 0;
    let goalsAgainst = 0;
    let goalsComplete = relevant.length > 0;
    for (const match of relevant) {
      const result = results.get(match.id);
      if (!result) {
        goalsComplete = false;
        continue;
      }
      const [home, away] = officialScore(result);
      const isHome = match.homeTeamId === championId;
      goalsFor += isHome ? home : away;
      goalsAgainst += isHome ? away : home;
      const slotWinner = bracketSlotByMatch.get(match.id)?.winnerTeamId;
      if (slotWinner) {
        if (slotWinner === championId) won += 1;
        else lost += 1;
      } else {
        const ownPenalties = isHome ? result.homePenaltyScore : result.awayPenaltyScore;
        const opponentPenalties = isHome ? result.awayPenaltyScore : result.homePenaltyScore;
        const winnerIsChampion = home !== away
          ? (isHome ? home > away : away > home)
          : ownPenalties !== null && opponentPenalties !== null && ownPenalties !== opponentPenalties
            ? ownPenalties > opponentPenalties
            : null;
        if (winnerIsChampion === null) drawn += 1;
        else if (winnerIsChampion) won += 1;
        else lost += 1;
      }
    }
    return { played: relevant.filter((match) => results.has(match.id)).length, won, drawn, lost, goalsFor, goalsAgainst, goalsComplete };
  }, [bracketSlotByMatch, championId, publishedMatches, results]);
  const championTeam = championId ? teamById.get(championId) : undefined;

  if (loading) return <section className="public-tournament-recap"><p role="status">Đang tổng hợp kết quả chính thức…</p></section>;
  if (error) return <section className="public-tournament-recap"><div className="public-data-error" role="alert"><strong>Không thể tải dữ liệu tổng kết</strong><p>{error}</p></div></section>;

  return <section className="public-tournament-recap" aria-label="Tổng kết giải đấu">
    {!focusTeamId ? <><header className="public-recap-heading">
      <h3>Tổng kết giải đấu</h3>
      <span className={`status-pill ${championIsOfficial ? "status-success" : "status-warning"}`}>
        {championIsOfficial ? "Đã xác định nhà vô địch" : tournament.status === "COMPLETED" ? "Chưa đủ căn cứ xác định vô địch" : "Đang chờ hoàn tất giải"}
      </span>
    </header>

    <section className={`public-recap-awards${championTeam ? " has-champion" : ""}`}>
      <div className="public-recap-champion">
        {championId && <span className="public-recap-cup" aria-hidden="true">🏆</span>}
        <div>
          <span className="eyebrow">{championTeam ? "ĐỘI VÔ ĐỊCH" : "CHƯA CÔNG BỐ ĐỘI VÔ ĐỊCH"}</span>
          <h4><ProfileLink kind="teams" id={championId}>{championTeam?.name ?? "Kết quả chung cuộc đang chờ xác lập"}</ProfileLink></h4>
          <p>{championTeam?.institutionName ?? (championIsOfficial ? "Đã xác lập theo dữ liệu chính thức" : "Chỉ công bố sau khi kết quả quyết định chức vô địch hợp lệ")}</p>
        </div>
        {championTeam?.logoUrl ? <img src={championTeam.logoUrl} alt={`Logo ${championTeam.name}`} /> : null}
        {championRecord && <div className="public-recap-record">
          <article><strong>{championRecord?.played ?? "—"}</strong><span>Trận đã đấu</span></article>
          <article><strong>{championRecord ? `${championRecord.won}–${championRecord.drawn}–${championRecord.lost}` : "—"}</strong><span>Thắng · Hòa · Thua</span></article>
          <article><strong>{championRecord?.goalsComplete ? `${championRecord.goalsFor}–${championRecord.goalsAgainst}` : "—"}</strong><span>Bàn thắng · Bàn thua</span></article>
        </div>}
      </div>
      <div className="public-recap-podium">
        {[
          { label: "Á quân", teamId: runnerUpId, fallback: championId ? "Chưa xác định" : "Chờ kết quả chung cuộc" },
          {
            label: "Hạng ba",
            teamId: thirdPlaceId,
            fallback: tournament.competitionFormat === "ROUND_ROBIN"
              ? championId ? "Chưa xác định" : "Chờ kết quả chung cuộc"
              : thirdPlaceSlot ? "Chờ trận tranh hạng ba" : "Không tổ chức tranh hạng ba",
          },
        ].map((award) => {
          const team = award.teamId ? teamById.get(award.teamId) : undefined;
          if (award.label === "Hạng ba" && tournament.competitionFormat !== "ROUND_ROBIN" && !thirdPlaceSlot) return null;
          return <article key={award.label}><span>{award.label}</span><strong><ProfileLink kind="teams" id={award.teamId}>{team?.name ?? award.fallback}</ProfileLink></strong><small>{team?.institutionName ?? ""}</small></article>;
        })}
      </div>
    </section>

    <div className="public-recap-metrics" aria-label="Thống kê giải đấu">
      <article><strong>{teams.length}</strong><span>Đội tham gia</span></article>
      <article><strong>{publishedMatches.length}</strong><span>Trận hợp lệ</span></article>
      <article><strong>{officialMatches.length}</strong><span>Kết quả chính thức</span></article>
      <article><strong>{Math.max(0, publishedMatches.length - officialMatches.length)}</strong><span>Trận chưa hoàn tất</span></article>
      <article><strong>{allGoalsKnown ? totalGoals : "—"}</strong><span>{allGoalsKnown ? "Tổng bàn thắng" : "Bàn thắng · chưa đủ dữ liệu"}</span></article>
    </div></> : null}

    {tournament.competitionFormat !== "ROUND_ROBIN" ? <section className="public-recap-section">
      <header><div><span className="eyebrow">NHÁNH ĐẤU ĐÃ CÔNG BỐ</span><h4>Sơ đồ và kết quả loại trực tiếp</h4><p>Tỷ số, đội thắng và suất đi tiếp lấy từ dữ liệu trận và nhánh chính thức.</p></div></header>
      {presentation && draw ? <DrawDemoFixtureWorkspace
        tournamentId={tournament.id}
        tournamentName={tournament.name}
        readOnly
        publishedState={presentation.state}
        teams={teamsForDiagram}
        officialData={officialData}
        officialMode
        summaryMode
        publicBracket={fixtures?.bracket}
        scheduleByFixture={Object.fromEntries(publishedMatches.filter(match => match.matchDate).map(match => [match.id, {
          scheduledAt: match.matchDate!, durationMinutes: null, venue: match.venue ?? "", refereeNames: [], notes: "",
        }]))}
        diagramOnly
        focusTeamId={focusTeamId}
        onOpenMatch={onOpenMatch}
      /> : <p className="public-recap-empty">Chưa có sơ đồ loại trực tiếp đã công bố.</p>}
    </section> : null}

    {tournament.competitionFormat !== "KNOCKOUT" ? <section className="public-recap-section">
      <header><div><span className="eyebrow">{tournament.competitionFormat === "GROUP_AND_KNOCKOUT" ? "THỨ HẠNG VÒNG BẢNG" : "THỨ HẠNG CHUNG CUỘC"}</span><h4>{tournament.competitionFormat === "GROUP_AND_KNOCKOUT" ? "Bảng xếp hạng vòng bảng" : "Bảng xếp hạng cuối cùng"}</h4><p>{tournament.competitionFormat === "GROUP_AND_KNOCKOUT" ? "Thứ hạng vòng bảng không thay thế thứ hạng chung cuộc toàn giải." : "Thứ hạng được cung cấp theo tiêu chí xếp hạng chính thức."}</p></div></header>
      {standingsGroups.length > 1 ? <div className="tournament-standings-tabs" role="tablist" aria-label="Chọn bảng xếp hạng">{standingsGroups.map((group) => <button key={group.groupId} type="button" role="tab" aria-selected={selectedGroupId === group.groupId} onClick={() => setSelectedGroupId(group.groupId)}>{group.name}</button>)}</div> : null}
      {standingsGroups.length ? standingsGroups.filter((group) => standingsGroups.length === 1 || group.groupId === selectedGroupId).map((group) => {
        const groupIds = new Set((draw?.groups.find((item) => item.id === group.groupId)?.assignments ?? []).map((assignment) => assignment.teamId));
        const qualifiedInGroup = new Set([...actualQualifiedTeamIds].filter((teamId) => groupIds.has(teamId)));
        return <article className="public-recap-standings" key={group.groupId}>
          <h5>{group.name}</h5>
          {group.rankingIssues?.map((message) => <p className="muted" key={message}>{message}</p>)}
          <TournamentStandingsTable rows={group.standings} teamById={teamByIdForStandings(teamById)} focusTeamId={focusTeamId} qualifiedTeamIds={tournament.competitionFormat === "GROUP_AND_KNOCKOUT" ? qualifiedInGroup : undefined} />
          {tournament.competitionFormat === "GROUP_AND_KNOCKOUT" ? <small>Đánh dấu Đi tiếp theo nhánh đấu đã công bố.</small> : null}
        </article>;
      }) : <p className="public-recap-empty">Bảng xếp hạng chính thức chưa được công bố.</p>}
    </section> : null}

    {!focusTeamId && championId && tournament.competitionFormat === "GROUP_AND_KNOCKOUT" ? <section className="public-recap-section">
      <header><div><span className="eyebrow">HÀNH TRÌNH VÔ ĐỊCH</span><h4>{championTeam?.name ?? "Đội vô địch"} · vòng bảng đến chung kết</h4></div></header>
      <ol className="public-recap-journey">{publishedMatches.filter((match) => match.homeTeamId === championId || match.awayTeamId === championId).sort((left, right) => {
        if (left.stage !== right.stage) return left.stage === "GROUP" ? -1 : 1;
        return (left.roundNumber ?? 0) - (right.roundNumber ?? 0) || (left.matchDate ?? "").localeCompare(right.matchDate ?? "");
      }).map((match) => {
        const result = results.get(match.id);
        const [home, away] = result ? officialScore(result) : [null, null];
        const opponentId = match.homeTeamId === championId ? match.awayTeamId : match.homeTeamId;
        const label = match.stage === "GROUP" ? (match.groupId ? groupNames.get(match.groupId) : match.round) ?? "Vòng bảng" : presentation?.state.fixtures.find((fixture) => fixture.id === match.id)?.round ?? match.round ?? `Vòng ${match.roundNumber ?? "—"}`;
        return <li key={match.id}><span>{label}</span><strong>{teamById.get(match.homeTeamId ?? "")?.name ?? "Chưa xác định"} <b>{result ? `${home}–${away}` : "Chưa có kết quả chính thức"}</b> {teamById.get(match.awayTeamId ?? "")?.name ?? "Chưa xác định"}</strong><small>Đối thủ: {teamById.get(opponentId ?? "")?.name ?? "Chưa xác định"}</small>{onOpenMatch ? <button className="text-button" type="button" onClick={() => onOpenMatch(match.id)}>Xem chi tiết trận →</button> : null}</li>;
      })}</ol>
    </section> : null}
  </section>;
}

function teamByIdForStandings(teamById: Map<string, PublicTournamentTeam>) {
  return new Map([...teamById].map(([teamId, team]) => [teamId, {
    teamId,
    name: team.name,
    logoUrl: team.logoUrl,
    institutionName: team.institutionName,
  }]));
}
