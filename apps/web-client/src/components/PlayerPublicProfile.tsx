import { useCallback, useEffect, useState } from "react";
import { getCareer, type CareerData, type CareerMatch } from "../api/achievements";
import { NOTIFICATION_REALTIME_EVENT } from "../api/client";
import { useMatchFeedInvalidation } from "../hooks/useMatchFeedInvalidation";
import { lineupPositionLabel } from "../utils/matchLineupPresentation";
import { Modal } from "./Modal";
import { ProfileLink, type ProfileTarget } from "./ProfileLink";
import { PublicSportImage } from "./TeamPublicProfile";
import { TournamentDetailPanel } from "./TournamentDetailPanel";
import "./player-public.css";

const tabs = [
  ["overview", "Tổng quan"], ["achievements", "Thành tích"], ["history", "Lịch sử thi đấu"],
] as const;
const dates = new Intl.DateTimeFormat("vi-VN", {
  day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Asia/Ho_Chi_Minh",
});
const numbers = new Intl.NumberFormat("vi-VN");
const date = (value: string | null) => value ? dates.format(new Date(value)) : "Chưa công bố";
const number = (value: number | null | undefined) => value == null ? "Chưa đủ dữ liệu" : numbers.format(value);
const participation: Record<string, string> = {
  STARTED: "Đá chính", SUBSTITUTE_USED: "Dự bị vào sân", UNUSED_SUBSTITUTE: "Dự bị không vào sân",
  ABSENT: "Vắng mặt", INELIGIBLE: "Không đủ điều kiện", UNCONFIRMED: "Chưa xác nhận ra sân",
};
const cardRows = [
  { label: "Thẻ vàng", field: "yellowCards", type: "YELLOW_CARD", style: "yellow" },
  { label: "Thẻ đỏ trực tiếp", field: "directRedCards", type: "RED_CARD", style: "red" },
  { label: "Truất quyền do thẻ vàng thứ hai", field: "secondYellowCards", type: "SECOND_YELLOW_CARD", style: "second-yellow" },
] as const;
const ranks: Record<number, string> = { 1: "Vô địch", 2: "Á quân", 3: "Hạng ba" };

export function PlayerPublicProfile({ target, onBack }: { target: ProfileTarget; onBack: () => void }) {
  const [tab, setTab] = useState(tabs.find(([key]) => key === target.tab)?.[0] ?? "overview");
  const [competition, setCompetition] = useState("");
  const [playedOnly, setPlayedOnly] = useState(false);
  const [data, setData] = useState<CareerData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  const [tournament, setTournament] = useState("");

  const refresh = useCallback(() => setRevision(value => value + 1), []);
  useMatchFeedInvalidation(refresh);
  useEffect(() => {
    window.addEventListener(NOTIFICATION_REALTIME_EVENT, refresh);
    return () => window.removeEventListener(NOTIFICATION_REALTIME_EVENT, refresh);
  }, [refresh]);
  useEffect(() => {
    let current = true;
    setLoading(true);
    setError("");
    getCareer("players", target.id, competition).then(result => {
      if (current) setData(result);
    }).catch(error => {
      if (current) setError(error instanceof Error ? error.message : "Chưa tải được hồ sơ cầu thủ.");
    }).finally(() => {
      if (current) setLoading(false);
    });
    return () => { current = false; };
  }, [target.id, competition, revision]);

  const profile = data?.profile;
  const name = profile?.fullName || "Chưa cập nhật họ tên";
  return <section className="team-public-profile player-public-profile sc-ui" aria-label="Hồ sơ cầu thủ" aria-busy={loading}>
    <button type="button" className="button button-secondary team-back" onClick={onBack}>← Quay lại</button>
    {profile && <>
      <header className="team-public-heading player-public-heading">
        <PublicSportImage name={name} url={profile.avatarUrl} person />
        <div>
          <h1>{name}</h1>
          <p>{profile.teamId ? <ProfileLink kind="teams" id={profile.teamId}>{profile.teamName || "Hồ sơ đội bóng"}</ProfileLink> : "Chưa có đội hiện tại"}
            {profile.institutionName && <> · {profile.institutionName}</>}
          </p>
          <div className="player-identity-details">
            {profile.position && <span>{lineupPositionLabel(profile.position)}</span>}
            {profile.jerseyNumber != null && <span>Số áo <strong>{profile.jerseyNumber}</strong></span>}
            {profile.teamRole === "CAPTAIN" && <strong className="player-role">Đội trưởng</strong>}
          </div>
        </div>
      </header>
      <nav className="team-public-tabs player-public-tabs" aria-label="Nội dung hồ sơ">
        {tabs.map(([key, label]) => <button type="button" key={key} aria-current={tab === key ? "page" : undefined} onClick={() => setTab(key)}>{label}</button>)}
      </nav>
      <div className="player-profile-filters">
        <label>Giải đấu
          <select value={competition} onChange={event => { setLoading(true); setCompetition(event.target.value); }}>
            <option value="">Tất cả giải đã tham gia</option>
            {data?.tournaments.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </label>
        {tab === "history" && <label className="player-played-only">
          <input type="checkbox" checked={playedOnly} onChange={event => setPlayedOnly(event.target.checked)} />
          Chỉ trận đã ra sân
        </label>}
      </div>
    </>}
    {loading && <p className="team-caption" role="status">Đang tải thống kê cầu thủ…</p>}
    {error && <div className="message-banner message-error" role="alert">{error} <button type="button" className="text-button" onClick={refresh}>Thử lại</button></div>}
    {!loading && !error && data && <div className="player-profile-content">
      {tab === "overview" && <Overview data={data} />}
      {tab === "achievements" && <Achievements data={data} openTournament={setTournament} />}
      {tab === "history" && <MatchHistory matches={data.matches} playedOnly={playedOnly} />}
    </div>}
    {tournament && <Modal open title="Chi tiết giải đấu" onClose={() => setTournament("")} className="public-tournament-modal shared-screen">
      <TournamentDetailPanel tournamentId={tournament} publicTabs institutions={[]} onClose={() => setTournament("")} />
    </Modal>}
  </section>;
}

function Overview({ data }: { data: CareerData }) {
  const stats = data.totals;
  const figures: Array<[string, number | null | undefined]> = [
    ["Trận ra sân", stats.appearances], ["Trận đá chính", stats.starts],
    ["Phút thi đấu", stats.minutesPlayed], ["Bàn thắng", stats.goals],
  ];
  return <>
    <section aria-labelledby="player-playing-heading">
      <h2 id="player-playing-heading">Thống kê thi đấu</h2>
      <dl className="team-public-stats player-playing-stats">
        {figures.filter(([, value]) => value !== undefined).map(([label, value]) =>
          <div key={label}><dt>{label}</dt><dd className={value == null ? "player-unknown" : undefined}>{number(value)}</dd></div>)}
      </dl>
      {stats.appearances === 0 && <p className="team-caption">Chưa ghi nhận trận ra sân chính thức trong phạm vi này.</p>}
      {data.history.some(season => season.goalsPendingReconciliation || season.appearanceUnknown) &&
        <p className="team-caption">Một số trận của các giải đang xem chưa đủ căn cứ xác nhận lượt ra sân hoặc bàn thắng. Thống kê chỉ gồm phần đã xác minh.</p>}
    </section>
    <section aria-labelledby="player-discipline-heading">
      <h2 id="player-discipline-heading">Thống kê kỷ luật</h2>
      <dl className="player-discipline-stats">
        {cardRows.map(card => <div key={card.field}>
          <dt><CardMark color={card.style} />{card.label}</dt>
          <dd className={stats[card.field] == null ? "player-unknown" : undefined}>{number(stats[card.field])}</dd>
        </div>)}
      </dl>
      <p className="team-caption">Thẻ vàng đã bao gồm thẻ vàng thứ hai; mục truất quyền ghi nhận số lần cầu thủ bị truất quyền theo hình thức này.</p>
    </section>
  </>;
}

function Achievements({ data, openTournament }: { data: CareerData; openTournament: (id: string) => void }) {
  const seasons = [...data.history].sort((a, b) => (b.tournament.startDate ?? "").localeCompare(a.tournament.startDate ?? ""));
  return <section>
    <h2>Thành tích theo giải</h2>
    {seasons.length ? <ul className="player-season-list">{seasons.map(({ tournament, teams, stats, officialMatches, goalsPendingReconciliation }) => <li key={tournament.id}>
      <div className="player-season-heading">
        <h3><button type="button" className="text-button" onClick={() => openTournament(tournament.id)}>{tournament.name}</button></h3>
        {(tournament.startDate || tournament.endDate) && <p className="team-caption">
          Thời gian giải: {date(tournament.startDate)} – {date(tournament.endDate)}
        </p>}
      </div>
      <ul className="player-season-teams">
        {teams.map(team => <li key={team.teamId}>
          <ProfileLink kind="teams" id={team.teamId}>{team.name ?? "Đội bóng"}</ProfileLink>
          {tournament.status === "COMPLETED" && team.rank != null && <span>{ranks[team.rank] ?? `Hạng ${team.rank}`} <small>· Thành tích của đội</small></span>}
        </li>)}
      </ul>
      <p className="player-season-contributions">
        <span><strong>{number(stats.appearances ?? officialMatches)}</strong> trận ra sân</span>
        {stats.goals != null && <span><strong>{number(stats.goals)}</strong> bàn thắng{goalsPendingReconciliation ? " đã xác minh" : ""}</span>}
        {stats.minutesPlayed != null && <span><strong>{number(stats.minutesPlayed)}</strong> phút thi đấu</span>}
      </p>
      {tournament.status !== "COMPLETED" && <p className="team-caption">Chưa có tổng kết chính thức.</p>}
    </li>)}</ul> : <p className="team-empty">Chưa có lịch sử tham gia giải đấu được công khai.</p>}
    {data.awards.length > 0 && <>
      <h2>Danh hiệu cá nhân</h2>
      <ul>{data.awards.map(award => <li key={`${award.tournamentId}:${award.name}`}>
        {award.name} · <button type="button" className="text-button" onClick={() => openTournament(award.tournamentId)}>{award.tournamentName}</button>
      </li>)}</ul>
    </>}
  </section>;
}

function MatchHistory({ matches, playedOnly }: { matches: CareerMatch[]; playedOnly: boolean }) {
  const shown = matches.filter(match => !playedOnly || match.played || match.participation === "STARTED" || match.participation === "SUBSTITUTE_USED")
    .sort((a, b) => (b.matchDate ?? "").localeCompare(a.matchDate ?? ""));
  return <section>
    <h2>Lịch sử thi đấu</h2>
    {shown.length ? <table className="player-match-table" role="table" aria-label="Lịch sử thi đấu">
      <thead role="rowgroup"><tr role="row">
        <th scope="col" role="columnheader">Ngày / Giải đấu</th><th scope="col" role="columnheader">Trận đấu</th>
        <th scope="col" role="columnheader">Kết quả</th><th scope="col" role="columnheader">Vai trò trong trận</th>
        <th scope="col" role="columnheader">Phút</th><th scope="col" role="columnheader">Bàn thắng &amp; thẻ</th><th scope="col" role="columnheader">Chi tiết</th>
      </tr></thead>
      <tbody role="rowgroup">{shown.map(match => <tr role="row" key={`${match.matchId}:${match.playerId ?? match.teamId}`}>
        <td className="player-match-date" role="cell"><strong>{date(match.matchDate)}</strong><small className="player-match-desktop-competition">{match.tournamentName}</small></td>
        <td className="player-match-opponents" role="cell"><strong>{match.homeTeam ?? "Chờ xác định"} – {match.awayTeam ?? "Chờ xác định"}</strong>
          <small className="player-match-mobile-competition">{match.tournamentName}</small>
          {match.round && <small>{match.round}</small>}
        </td>
        <td className="player-match-score" role="cell">
          {match.official && match.homeScore != null && match.awayScore != null && <strong>{match.homeScore} – {match.awayScore}</strong>}
          {match.official && match.homePenaltyScore != null && match.awayPenaltyScore != null &&
            <small>Luân lưu {match.homePenaltyScore} – {match.awayPenaltyScore}</small>}
          <small>{match.official ? "Kết quả chính thức" : "Chưa có kết quả chính thức"}</small>
        </td>
        <td className="player-match-role" role="cell">
          <strong>{participation[match.participation ?? ""] ?? "Chưa xác định vai trò"}</strong>
          <small>{[match.jerseyNumber != null ? `Số áo ${match.jerseyNumber}` : null, match.position ? lineupPositionLabel(match.position) : null].filter(Boolean).join(" · ")}</small>
          {match.teamName && <small>{match.teamName}</small>}
        </td>
        <td className="player-match-minutes" role="cell">{match.participation === "UNCONFIRMED" || match.minutesPlayed == null ? "Chưa đủ dữ liệu" : `${number(match.minutesPlayed)} phút`}</td>
        <td className="player-match-events" role="cell"><MatchEvents match={match} /></td>
        <td className="player-match-link" role="cell"><a href={`/matches/${encodeURIComponent(match.matchId)}`}>Xem trận</a></td>
      </tr>)}</tbody>
    </table> : <p className="team-empty">{playedOnly ? "Không có trận ra sân đã được xác nhận trong phạm vi này." : "Chưa có lịch sử thi đấu được xác nhận."}</p>}
  </section>;
}

function CardMark({ color }: { color: typeof cardRows[number]["style"] }) {
  return <span className={`player-card-mark player-card-${color}`} aria-hidden="true" />;
}

function MatchEvents({ match }: { match: CareerMatch }) {
  const cards = cardRows.filter(card => (match[card.field] ?? 0) > 0);
  return <>
    <strong>{match.goals == null ? "Bàn thắng đang đối soát" : `${number(match.goals)} bàn thắng`}</strong>
    {cards.length > 0 && <ul className="player-match-cards">
      {cards.map(card => {
        const events = (match.events ?? []).filter(event => event.type === card.type);
        // The yellow-card total already includes second-yellow dismissals. List each event once.
        if (card.type === "YELLOW_CARD" && !events.length && match.events?.some(event => event.type === "SECOND_YELLOW_CARD")) return null;
        return <li key={card.field}><CardMark color={card.style} /><span>{card.label}
          {events.length > 0 && <small>{events.map(event => event.minute == null ? "Chưa rõ phút" : `Phút ${event.minute}`).join(", ")}</small>}
        </span></li>;
      })}
    </ul>}
  </>;
}
