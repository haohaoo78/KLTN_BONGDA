import { useEffect, useMemo, useState } from "react";
import {ProfileLink} from './ProfileLink';
import {
  getDrawManagement,
  getManagedTournamentFixtures,
  getOfficialTournamentStatistics,
  getTournamentOperationsWorkspace,
  type DrawCandidate,
  type FixtureGroupStandings,
  type KnockoutBracketSlot,
  type OfficialTournamentStatistics,
  type Tournament,
  type TournamentOperationsMatch,
  type TournamentOperationsWorkspaceData,
} from "../api/competition";
import { buildOfficialFixturePresentation } from "../utils/officialFixtureViewState";
import { DrawDemoFixtureWorkspace, type OfficialFixtureData } from "./DrawDemoFixtureWorkspace";
import { TournamentStandingsTable } from "./TournamentStandingsTable";
import { useDialog } from "./DialogProvider";
import { officialThirdPlaceTeamId } from "../utils/tournamentPodium";

type PublishedFixtures = Awaited<ReturnType<typeof getManagedTournamentFixtures>>;
type DrawManagement = Awaited<ReturnType<typeof getDrawManagement>>;
type PublishedDraw = NonNullable<DrawManagement["latestVersion"]>;
type SummaryTeam = Pick<DrawCandidate, "teamId" | "name" | "logoUrl" | "institutionName">;
type Step7Focus = { tab?: "cases" | "reports" | "discipline"; matchId?: string; kind?: string };

function teamRecord(teamId: string, matches: TournamentOperationsMatch[]) {
  const relevant = matches.filter((match) => match.homeTeamId === teamId || match.awayTeamId === teamId);
  const completed = relevant.filter((match) => match.resultStatus === "APPROVED" || (match.forfeit && match.resolved));
  let won = 0;
  let drawn = 0;
  let lost = 0;
  let goalsFor = 0;
  let goalsAgainst = 0;
  let goalsComplete = completed.length === relevant.length;

  for (const match of completed) {
    const isHome = match.homeTeamId === teamId;
    const ownScore = isHome ? match.homeScore : match.awayScore;
    const opponentScore = isHome ? match.awayScore : match.homeScore;
    const ownExtraTime = isHome ? match.homeExtraTimeScore : match.awayExtraTimeScore;
    const opponentExtraTime = isHome ? match.awayExtraTimeScore : match.homeExtraTimeScore;
    if (ownScore === null || opponentScore === null) {
      goalsComplete = false;
    } else {
      goalsFor += ownScore + (ownExtraTime ?? 0);
      goalsAgainst += opponentScore + (opponentExtraTime ?? 0);
    }

    let winnerId = match.winnerTeamId;
    if (!winnerId && ownScore !== null && opponentScore !== null) {
      const ownTotal = ownScore + (ownExtraTime ?? 0);
      const opponentTotal = opponentScore + (opponentExtraTime ?? 0);
      if (ownTotal !== opponentTotal) winnerId = ownTotal > opponentTotal ? teamId : isHome ? match.awayTeamId : match.homeTeamId;
      else {
        const ownPenalties = isHome ? match.homePenaltyScore : match.awayPenaltyScore;
        const opponentPenalties = isHome ? match.awayPenaltyScore : match.homePenaltyScore;
        if (ownPenalties !== null && opponentPenalties !== null && ownPenalties !== opponentPenalties) {
          winnerId = ownPenalties > opponentPenalties ? teamId : isHome ? match.awayTeamId : match.homeTeamId;
        }
      }
    }
    if (winnerId === teamId) won += 1;
    else if (winnerId) lost += 1;
    else drawn += 1;
  }
  return { played: completed.length, won, drawn, lost, goalsFor, goalsAgainst, goalsComplete };
}

function formatResult(match: TournamentOperationsMatch) {
  if (match.forfeit && match.resolved && (match.homeScore === null || match.awayScore === null)) return "Xử thua · quyết định chính thức";
  if (match.resultStatus !== "APPROVED" || match.homeScore === null || match.awayScore === null) return "Chưa có kết quả chính thức";
  const home = match.homeScore + (match.homeExtraTimeScore ?? 0);
  const away = match.awayScore + (match.awayExtraTimeScore ?? 0);
  const penalties = match.homePenaltyScore !== null && match.awayPenaltyScore !== null
    ? ` · Luân lưu ${match.homePenaltyScore}–${match.awayPenaltyScore}`
    : "";
  return `${home}–${away}${penalties}`;
}

export function TournamentWrapUpStep({
  tournament,
  onNotice,
  onStatusChange,
  onGoToStep,
}: {
  tournament: Tournament;
  onNotice: (message: string) => void;
  onStatusChange: (status: string) => Promise<void>;
  onGoToStep: (step: number, focus?: Step7Focus) => void;
}) {
  const { confirm } = useDialog();
  const [workspace, setWorkspace] = useState<TournamentOperationsWorkspaceData | null>(null);
  const [drawManagement, setDrawManagement] = useState<DrawManagement | null>(null);
  const draw: PublishedDraw | null = drawManagement?.latestVersion ?? null;
  const [fixtures, setFixtures] = useState<PublishedFixtures | null>(null);
  const [statistics, setStatistics] = useState<OfficialTournamentStatistics | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sourceError, setSourceError] = useState<string | null>(null);
  const [selectedGroup, setSelectedGroup] = useState("");

  async function load() {
    setLoading(true);
    setError(null);
    setSourceError(null);
    try {
      const result = await getTournamentOperationsWorkspace(tournament.id);
      setWorkspace(result);
      const [drawResult, fixtureResult, statisticsResult] = await Promise.allSettled([
        getDrawManagement(tournament.id),
        getManagedTournamentFixtures(tournament.id),
        getOfficialTournamentStatistics(tournament.id),
      ]);
      if (drawResult.status === "fulfilled") setDrawManagement(drawResult.value);
      else setSourceError(drawResult.reason instanceof Error ? drawResult.reason.message : "Không tải được sơ đồ đã công bố.");
      if (fixtureResult.status === "fulfilled") setFixtures(fixtureResult.value);
      else setSourceError((current) => [current, fixtureResult.reason instanceof Error ? fixtureResult.reason.message : "Không tải được dữ liệu sơ đồ."].filter(Boolean).join(" "));
      if (statisticsResult.status === "fulfilled") setStatistics(statisticsResult.value.statistics);
      else setSourceError((current) => [current, statisticsResult.reason instanceof Error ? statisticsResult.reason.message : "Không tải được thống kê chính thức."].filter(Boolean).join(" "));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Không tải được tổng kết.");
      setWorkspace(null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, [tournament.id]);

  async function finishTournament() {
    if (!workspace) return;
    const continuation = workspace.fence?.state === "PREPARED" || workspace.disciplineFence?.state === "PREPARED";
    if (!await confirm({
      title: continuation ? "Tiếp tục đối soát kết thúc giải?" : "Xác nhận kết thúc giải?",
      description: continuation
? "Tiếp tục quy trình đối soát hiện có. Kết quả chỉ được hoàn tất sau khi hệ thống xác nhận đủ điều kiện."
: "Giải sẽ chuyển sang trạng thái kết thúc sau khi hệ thống kiểm tra lại toàn bộ điều kiện nghiệp vụ.",
      confirmLabel: continuation ? "Tiếp tục đối soát" : "Kết thúc giải",
    })) return;
    setBusy(true);
    setError(null);
    try {
      await onStatusChange("COMPLETED");
      onNotice("Đã gửi xác nhận kết thúc giải qua quy trình kiểm tra và đối soát nghiệp vụ.");
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Không thể kết thúc giải.");
    } finally {
      setBusy(false);
    }
  }

  const matchById = useMemo(() => new Map((workspace?.matches ?? []).map((match) => [match.id, match])), [workspace?.matches]);
  const teamById = useMemo(() => {
    const teams = new Map<string, SummaryTeam>();
    for (const candidate of [...(drawManagement?.eligibleTeams ?? []), ...(drawManagement?.ineligibleTeams ?? [])]) {
      teams.set(candidate.teamId, {
        teamId: candidate.teamId,
        name: candidate.name,
        logoUrl: candidate.logoUrl,
        institutionName: candidate.institutionName,
      });
    }
    for (const team of Object.values(workspace?.teams ?? {})) {
      if (!teams.has(team.id)) teams.set(team.id, { teamId: team.id, name: team.name, logoUrl: team.logoUrl, institutionName: null });
    }
    return teams;
  }, [drawManagement, workspace?.teams]);
  const groupNames = useMemo(() => new Map((draw?.groups ?? []).map((group) => [group.id, group.name])), [draw]);
  const bracket = useMemo<KnockoutBracketSlot[]>(() => fixtures?.bracket ?? [], [fixtures]);
  const publishedStages = useMemo(
    () => fixtures?.stages.filter((stage) => stage.status === "PUBLISHED" && stage.drawVersionId === draw?.id) ?? [],
    [draw?.id, fixtures],
  );
  const presentation = useMemo(() => {
    if (!draw || publishedStages.length === 0) return null;
    const matches = publishedStages.flatMap((stage) => stage.matches.map((fixture) => {
      const operation = matchById.get(fixture.id);
      return {
        ...fixture,
        groupName: operation?.groupName ?? null,
        resultStatus: operation?.resultStatus ?? null,
        winnerTeamId: operation?.winnerTeamId ?? null,
        forfeit: operation?.forfeit ?? false,
        slotType: operation?.slotType ?? null,
        result: operation ? {
          homeScore: operation.homeScore,
          awayScore: operation.awayScore,
          homeExtraTimeScore: operation.homeExtraTimeScore,
          awayExtraTimeScore: operation.awayExtraTimeScore,
          homePenaltyScore: operation.homePenaltyScore,
          awayPenaltyScore: operation.awayPenaltyScore,
        } : null,
        report: operation?.report ?? null,
      };
    }));
    return buildOfficialFixturePresentation({
      tournamentId: tournament.id,
      drawVersion: draw,
      format: tournament.competitionFormat ?? "ROUND_ROBIN",
      rules: {
        advancingTeamsPerGroup: tournament.rules?.advancingTeamsPerGroup ?? 0,
        roundRobinLegs: tournament.rules?.roundRobinLegs ?? tournament.roundRobinLegs ?? 1,
      },
      fixtureStages: publishedStages,
      matches,
      bracket,
      groupNames,
    });
  }, [bracket, draw, groupNames, matchById, publishedStages, tournament.competitionFormat, tournament.id, tournament.roundRobinLegs, tournament.rules]);

  const standingsGroups: FixtureGroupStandings["groups"] = workspace?.standings ?? [];
  const activeGroup = standingsGroups.find((group) => group.name === selectedGroup) ?? standingsGroups[0];
  const advancingIds = new Set([
    ...bracket.flatMap((slot) => [slot.homeTeamId, slot.awayTeamId].filter((id): id is string => Boolean(id))),
    ...Object.values(presentation?.qualifiers ?? {}).flatMap((qualifiers) => Object.values(qualifiers)),
  ]);
  const format = tournament.competitionFormat ?? "ROUND_ROBIN";
  const isRoundRobin = format === "ROUND_ROBIN";
  const championId = workspace?.championTeamId ?? null;
  const championTeam = championId ? teamById.get(championId) : undefined;
  const rankedTeams = standingsGroups.flatMap((group) => group.standings);
  const finalSlot = bracket.filter((slot) => slot.slotType !== "THIRD_PLACE")
    .sort((left, right) => right.roundNumber - left.roundNumber || left.position - right.position)[0];
  const finalMatch = finalSlot?.matchId ? matchById.get(finalSlot.matchId) : undefined;
  const finalIsOfficial = Boolean(finalMatch && (finalMatch.resultStatus === "APPROVED" || (finalMatch.forfeit && finalMatch.resolved)));
  const runnerUpId = isRoundRobin
    ? championId ? rankedTeams.find((row) => row.groupRank === 2)?.teamId ?? null : null
    : championId && finalIsOfficial
      ? finalMatch?.homeTeamId === championId ? finalMatch.awayTeamId : finalMatch?.awayTeamId === championId ? finalMatch.homeTeamId : null
      : null;
  const thirdPlaceSlot = bracket.find((slot) => slot.slotType === "THIRD_PLACE");
  const thirdPlaceMatch = thirdPlaceSlot?.matchId ? matchById.get(thirdPlaceSlot.matchId) : undefined;
  const thirdPlaceId = isRoundRobin
    ? championId ? rankedTeams.find((row) => row.groupRank === 3)?.teamId ?? null : null
    : officialThirdPlaceTeamId(thirdPlaceSlot, thirdPlaceMatch);
  const championStanding = rankedTeams.find((row) => row.teamId === championId);
  const championRecord = championStanding && isRoundRobin
    ? { played: championStanding.played, won: championStanding.won, drawn: championStanding.drawn, lost: championStanding.lost, goalsFor: championStanding.goalsFor, goalsAgainst: championStanding.goalsAgainst, goalsComplete: true }
    : championId && !isRoundRobin ? teamRecord(championId, workspace?.matches ?? []) : null;
  const combinedJourney = championId && format === "GROUP_AND_KNOCKOUT"
    ? (workspace?.matches ?? []).filter((match) => match.homeTeamId === championId || match.awayTeamId === championId).sort((left, right) =>
      left.stage === right.stage ? (left.roundNumber ?? 0) - (right.roundNumber ?? 0) : left.stage === "GROUP" ? -1 : 1)
    : [];
  const openCaseCount = workspace?.dossiers.queue.length ?? 0;
  const completionChecks = workspace ? [
    { label: "Tất cả trận bắt buộc đã được giải quyết", done: workspace.stats.resolved >= workspace.stats.total },
    { label: "Đồng bộ kết quả và quyết định đã hoàn tất", done: workspace.synchronization.pending + workspace.synchronization.disciplinePending === 0 },
    { label: "Biên bản bắt buộc đã hoàn thành", done: workspace.stats.missingReports === 0 },
    { label: "Không còn hồ sơ cần BTC xử lý", done: openCaseCount === 0 },
    { label: "Đã xác định đội vô địch theo dữ liệu chính thức", done: Boolean(championId) },
  ] : [];
  const completedChecks = completionChecks.filter(check => check.done).length;
  const canContinueCompletion = workspace?.fence?.state === "PREPARED" || workspace?.disciplineFence?.state === "PREPARED";
  const canSubmitCompletion = Boolean(workspace && tournament.status !== "COMPLETED" && (workspace.canComplete || canContinueCompletion));
  const completedAt = workspace?.fence?.completed_at ?? workspace?.disciplineFence?.completed_at ?? null;
  const officialData: OfficialFixtureData | undefined = presentation ? {
    legs: tournament.rules?.roundRobinLegs ?? tournament.roundRobinLegs ?? 1,
    matchCount: workspace?.stats.total ?? 0,
    championTeamId: championId ?? undefined,
    details: presentation.details,
    standings: Object.fromEntries(standingsGroups.map((group) => [group.name, group.standings])),
    qualifiers: presentation.qualifiers,
  } : undefined;

  return <section className="tournament-wrap-up">
    <header className="tournament-wrap-up-header"><div><span className="eyebrow">BƯỚC 8 · TỔNG KẾT GIẢI ĐẤU</span><h2>Tổng kết và xác định đội vô địch</h2><p>Kết quả lấy từ dữ liệu trận và quyết định chính thức; trận BYE không được tính là trận thi đấu.</p></div><span className={`tournament-wrap-up-status${tournament.status === "COMPLETED" ? " is-complete" : ""}`}>{tournament.status === "COMPLETED" ? "Đã kết thúc" : workspace?.canComplete ? "Sẵn sàng kết thúc" : "Đang diễn ra / cần xử lý"}</span></header>
    {error ? <p className="form-error" role="alert">{error}</p> : null}
    {loading ? <p className="muted">Đang tổng hợp dữ liệu chính thức…</p> : null}
    {!loading && workspace ? <>
      {sourceError ? <p className="message-banner message-warning" role="status">Một số dữ liệu bổ trợ chưa tải được: {sourceError}</p> : null}
      <section className={`tournament-awards${championId ? " has-champion" : ""}`}>
        <div className="tournament-awards-main">
          <div className="tournament-awards-cup" aria-hidden="true">🏆</div>
<div className="tournament-awards-copy"><span>{championId ? "ĐỘI VÔ ĐỊCH" : "CHƯA XÁC ĐỊNH NHÀ VÔ ĐỊCH"}</span><h3><ProfileLink kind="teams" id={championId}>{championTeam?.name ?? "Giải đấu đang chờ kết quả chính thức"}</ProfileLink></h3><p>{championTeam?.institutionName ?? (tournament.status === "COMPLETED" ? "Theo kết quả được xác lập trong hệ thống" : "Chưa đủ căn cứ để công bố đội vô địch")}</p><strong>{tournament.name}</strong></div>
          {championTeam?.logoUrl ? <img className="tournament-awards-logo" src={championTeam.logoUrl} alt={`Logo ${championTeam.name}`} /> : null}
          <div className="tournament-champion-record">
            <article><strong>{championRecord?.played ?? "—"}</strong><span>Trận đã đấu</span></article>
            <article><strong>{championRecord ? `${championRecord.won}–${championRecord.drawn}–${championRecord.lost}` : "—"}</strong><span>Thắng · Hòa · Thua</span></article>
            <article><strong>{championRecord?.goalsComplete ? `${championRecord.goalsFor}–${championRecord.goalsAgainst}` : "—"}</strong><span>Bàn thắng · Bàn thua{championRecord && !championRecord.goalsComplete ? " · dữ liệu chưa đầy đủ" : ""}</span></article>
          </div>
        </div>
        <div className="tournament-podium">
          {[{ rank: "Á QUÂN", teamId: runnerUpId, icon: "🥈" }, { rank: "HẠNG BA", teamId: thirdPlaceId, icon: "🥉" }].map((award) => {
            const team = award.teamId ? teamById.get(award.teamId) : undefined;
            const exists = award.rank === "HẠNG BA" ? isRoundRobin || Boolean(thirdPlaceSlot) : true;
            if (!exists) return null;
            return <article key={award.rank} className={!team ? "is-pending" : ""}><span>{award.icon} {award.rank}</span><strong><ProfileLink kind="teams" id={award.teamId}>{team?.name ?? (award.rank === "HẠNG BA" && !isRoundRobin ? thirdPlaceSlot ? "Chờ kết quả trận tranh hạng ba" : "Không tổ chức tranh hạng ba" : "Chưa xác định")}</ProfileLink></strong><small>{team?.institutionName ?? ""}</small></article>;
          })}
        </div>
      </section>

      <section className="tournament-summary-metrics" aria-label="Thống kê tổng kết giải đấu">
        <article><strong>{draw?.groups.reduce((sum, group) => sum + group.assignments.length, 0) ?? "—"}</strong><span>Đội tham gia</span></article>
        <article><strong>{workspace.stats.total}</strong><span>Trận hợp lệ</span></article>
        <article><strong>{workspace.stats.official}</strong><span>Kết quả chính thức</span></article>
        <article><strong>{Math.max(0, workspace.stats.total - workspace.stats.resolved)}</strong><span>Trận chưa hoàn tất</span></article>
        <article><strong>{openCaseCount}</strong><span>Hồ sơ cần xử lý</span></article>
        <article><strong>{statistics?.fieldGoals ?? "—"}</strong><span>Bàn thắng ghi nhận</span>{statistics ? <small>{statistics.administrativeScoreGoals} bàn từ kết quả hành chính, tách riêng</small> : null}</article>
      </section>

      {format !== "ROUND_ROBIN" ? <section className="tournament-summary-section"><div className="tournament-summary-section-heading"><div><span className="eyebrow">KẾT QUẢ THỰC TẾ</span><h3>Sơ đồ loại trực tiếp</h3><p>Tái sử dụng sơ đồ đã công bố ở Bước 4; tỷ số, đội thắng và biên bản lấy từ dữ liệu trận chính thức.</p></div></div>
        {presentation && draw ? <DrawDemoFixtureWorkspace tournamentId={tournament.id} tournamentName={tournament.name} readOnly publishedState={presentation.state} teams={[...teamById.values()]} officialData={officialData} officialMode summaryMode diagramOnly /> : <p className="tournament-summary-empty">Chưa có sơ đồ trận đã công bố để hiển thị.</p>}
      </section> : null}

{format !== "KNOCKOUT" ? <section className="tournament-summary-section"><div className="tournament-summary-section-heading"><div><span className="eyebrow">{format === "GROUP_AND_KNOCKOUT" ? "THỨ HẠNG VÒNG BẢNG" : "THỨ HẠNG CHUNG CUỘC"}</span><h3>{format === "GROUP_AND_KNOCKOUT" ? "Bảng xếp hạng vòng bảng" : "Bảng xếp hạng cuối cùng"}</h3><p>{format === "GROUP_AND_KNOCKOUT" ? "Đây là thứ hạng vòng bảng, không phải thứ hạng chung cuộc toàn giải." : "Thứ hạng được xác định theo điều lệ giải."}</p></div></div>
        {standingsGroups.length ? <><div className="tournament-standings-tabs" role="tablist" aria-label="Chọn bảng xếp hạng">{standingsGroups.map((group) => <button type="button" role="tab" aria-selected={activeGroup?.groupId === group.groupId} className={activeGroup?.groupId === group.groupId ? "is-active" : ""} key={group.groupId} onClick={() => setSelectedGroup(group.name)}>{group.name}</button>)}</div>{activeGroup ? <TournamentStandingsTable rows={activeGroup.standings} teamById={teamById} qualifiedTeamIds={format === "GROUP_AND_KNOCKOUT" ? advancingIds : undefined} /> : null}</> : <p className="tournament-summary-empty">Thể thức loại trực tiếp không có bảng xếp hạng vòng bảng.</p>}
      </section> : null}

      {combinedJourney.length ? <section className="tournament-summary-section"><div className="tournament-summary-section-heading"><div><span className="eyebrow">HÀNH TRÌNH NHÀ VÔ ĐỊCH</span><h3>{championTeam?.name ?? "Đội vô địch"} · vòng bảng đến chung kết</h3></div></div><ol className="tournament-champion-journey">{combinedJourney.map((match) => {
        const fixture = presentation?.state.fixtures.find((item) => item.id === match.id);
        const roundLabel = match.stage === "GROUP" ? match.groupName ?? "Vòng bảng" : fixture?.round ?? match.round ?? `Vòng ${match.roundNumber ?? "—"}`;
        return <li key={match.id}><span>{roundLabel}</span><strong>{match.homeTeam?.name ?? "Chưa xác định"} <b>{formatResult(match)}</b> {match.awayTeam?.name ?? "Chưa xác định"}</strong><small>{match.venue ?? "Chưa cập nhật sân"}{match.matchDate ? ` · ${new Date(match.matchDate).toLocaleString("vi-VN")}` : ""}</small></li>;
      })}</ol></section> : null}

      <section className="tournament-summary-section tournament-completion-section"><div className="tournament-summary-section-heading"><div><span className="eyebrow">ĐIỀU KIỆN HOÀN TẤT</span><h3>Kiểm tra trước khi kết thúc giải</h3><p>{completedChecks}/{completionChecks.length} điều kiện đã hoàn thành</p></div><span className={`tournament-wrap-up-status${tournament.status === "COMPLETED" ? " is-complete" : workspace.canComplete ? " is-ready" : ""}`}>{tournament.status === "COMPLETED" ? "Đã kết thúc" : workspace.canComplete ? "Đủ điều kiện" : "Còn thiếu điều kiện"}</span></div>
        <ul className="tournament-completion-checks">{completionChecks.map((check) => <li className={check.done ? "is-done" : "is-pending"} key={check.label}><span aria-hidden="true">{check.done ? "✓" : "!"}</span>{check.label}<strong>{check.done ? "Hoàn thành" : "Chưa hoàn thành"}</strong></li>)}</ul>
{workspace.blockers.length ? <div className="tournament-blocker-list"><h4>Còn {workspace.blockers.length} điều kiện/hồ sơ cần xử lý</h4>{workspace.blockers.map((blocker, index) => { const kind = blocker.code.includes("COMPLAINT") ? "COMPLAINT" : blocker.code.includes("APPEAL") ? "APPEAL" : blocker.code.includes("CORRECTION") ? "CORRECTION" : blocker.code.includes("REPORT") ? "REPORT" : undefined; const remaining = blocker.deadlineAt ? Math.max(0, Math.ceil((Date.parse(blocker.deadlineAt) - Date.now()) / 3600000)) : null; return <article key={`${blocker.code}-${blocker.matchId ?? index}`}><p>{blocker.message.replace(/: \d{4}-\d{2}-\d{2}T[^.]+\.\d{3}Z\.?$/, ".")}</p>{blocker.matchId ? <small>Trận liên quan: {matchById.get(blocker.matchId) ? `${matchById.get(blocker.matchId)!.homeTeam?.name ?? "Chưa xác định"} – ${matchById.get(blocker.matchId)!.awayTeam?.name ?? "Chưa xác định"}` : "Đang cập nhật"}</small> : null}{blocker.deadlineAt ? <small>Hết hạn: {new Date(blocker.deadlineAt).toLocaleString("vi-VN")} · còn khoảng {remaining} giờ</small> : null}<button type="button" className="text-button" onClick={() => onGoToStep(7,{tab:kind ? "cases" : "cases",matchId:blocker.matchId,kind})}>Mở hồ sơ cần xử lý →</button></article>;})}</div> : null}
        {tournament.status === "COMPLETED" ? <p className="message-banner message-success">Giải đã kết thúc{completedAt ? ` · ${new Date(completedAt).toLocaleString("vi-VN")}` : ""}. Bước 8 đang ở chế độ xem tổng kết.</p> : null}
{canSubmitCompletion ? <div className="tournament-completion-action"><button className="primary-button" type="button" disabled={busy || loading} onClick={() => void finishTournament()}>{busy ? "Đang cập nhật…" : canContinueCompletion ? "Tiếp tục đối soát kết thúc giải" : "Kết thúc giải"}</button><span>Hệ thống sẽ kiểm tra lại các điều kiện và đồng bộ trước khi chốt.</span></div> : tournament.status !== "COMPLETED" ? <p className="form-help">Chưa thể kết thúc giải. Xử lý các điều kiện còn thiếu ở Bước 7; hệ thống sẽ kiểm tra lại khi thực hiện.</p> : null}
      </section>
    </> : !loading && !error ? <p className="muted">Không có dữ liệu tổng kết.</p> : null}
  </section>;
}
