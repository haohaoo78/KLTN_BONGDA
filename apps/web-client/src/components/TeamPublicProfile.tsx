import { useCallback, useEffect, useState } from "react";
import { getCareer, type CareerData, type CareerMatch } from "../api/achievements";
import { getPublicTeamDetail, type PublicTeamDetail, type PublicTeamPlayer } from "../api/competition";
import { useMatchFeedInvalidation } from "../hooks/useMatchFeedInvalidation";
import { lineupPositionLabel } from "../utils/matchLineupPresentation";
import { Modal } from "./Modal";
import { ProfileLink, profileHref } from "./ProfileLink";
import { TournamentDetailPanel } from "./TournamentDetailPanel";
import "./team-public.css";

const tabs = [
  ["overview", "Tổng quan"], ["members", "Thành viên"],
  ["history", "Lịch thi đấu & kết quả"], ["achievements", "Thành tích"],
] as const;
type Tab = typeof tabs[number][0];
const matchTime = new Intl.DateTimeFormat("vi-VN", {
  day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Ho_Chi_Minh",
});
const seasonDate = (value: string) => new Intl.DateTimeFormat("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date(value));
const normalized = (value: string) => value.toLocaleLowerCase("vi").normalize("NFD").replace(/\p{M}/gu, "").replace(/đ/g, "d");
const upcomingStatuses = ["SCHEDULED", "LINEUP_CONFIRMED"];

function isUpcoming(match: CareerMatch, now: number) {
  return !match.official && upcomingStatuses.includes(match.status)
    && match.matchDate != null && Date.parse(match.matchDate) >= now;
}

export function PublicSportImage({ name, url, person = false }: { name: string; url?: string | null; person?: boolean }) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const words = name.trim().split(/\s+/);
  const initials = words.slice(-2).map(word => word[0]).join("").toUpperCase();
  return <span className={`team-public-image${person ? " team-person-image" : ""}`} aria-hidden="true">
    {url && failedUrl !== url ? <img src={url} alt="" onError={() => setFailedUrl(url)} /> : initials}
  </span>;
}

export function TeamPublicProfile({ teamId, initialTab, onBack }: { teamId: string; initialTab?: string; onBack: () => void }) {
  const [tab, setTab] = useState<Tab>(tabs.find(([key]) => key === initialTab)?.[0] ?? "overview");
  const [detail, setDetail] = useState<PublicTeamDetail | null>(null);
  const [career, setCareer] = useState<CareerData | null>(null);
  const [detailStatus, setDetailStatus] = useState<"loading" | "ready" | "error">("loading");
  const [careerStatus, setCareerStatus] = useState<"loading" | "ready" | "error">("loading");
  const [detailRevision, setDetailRevision] = useState(0);
  const [careerRevision, setCareerRevision] = useState(0);
  const [competition, setCompetition] = useState("");
  const [tournament, setTournament] = useState("");
  const refreshCareer = useCallback(() => setCareerRevision(value => value + 1), []);
  useMatchFeedInvalidation(refreshCareer);

  useEffect(() => {
    let current = true;
    setDetailStatus("loading");
    getPublicTeamDetail(teamId).then(data => {
      if (current) { setDetail(data); setDetailStatus("ready"); }
    }).catch(() => {
      if (current) setDetailStatus("error");
    });
    return () => { current = false; };
  }, [teamId, detailRevision]);

  useEffect(() => {
    let current = true;
    setCareerStatus("loading");
    getCareer("teams", teamId).then(data => {
      if (current) { setCareer(data); setCareerStatus("ready"); }
    }).catch(() => {
      if (current) setCareerStatus("error");
    });
    return () => { current = false; };
  }, [teamId, careerRevision]);

  function selectTab(next: Tab) {
    setTab(next);
    window.history.replaceState(window.history.state, "", profileHref("teams", teamId, next === "overview" ? undefined : next));
  }

  const name = detail?.team.name ?? career?.profile.name;
  const school = detail?.team.institutionName ?? career?.profile.institutionName;
  const unit = detail?.team.unitName;
  const captain = detail?.players.find(member => member.teamRole === "CAPTAIN" && member.fullName);
  const matches = (career?.matches ?? []).filter(match => match.homeTeamId === teamId || match.awayTeamId === teamId);
  const recent = matches.filter(match => match.official && match.homeScore != null && match.awayScore != null)
    .sort((a, b) => (b.matchDate ?? "").localeCompare(a.matchDate ?? ""));
  const now = Date.now();
  const upcoming = matches.filter(match => isUpcoming(match, now))
    .sort((a, b) => a.matchDate!.localeCompare(b.matchDate!));
  const description = detail?.team.description ?? career?.profile.description;
  const totals = career?.totals;

  return <section className="team-public-profile" aria-label="Hồ sơ đội bóng">
    <button type="button" className="team-back text-button" onClick={onBack}>← Quay lại</button>
    {!name ? detailStatus === "error" && careerStatus === "error"
      ? <div className="team-empty" role="alert">Không tải được hồ sơ đội bóng. <button className="text-button" onClick={() => {
        setDetailRevision(value => value + 1);
        refreshCareer();
      }}>Thử lại</button></div>
      : <p className="team-empty" role="status">Đang tải hồ sơ đội…</p>
      : <>
      <header className="team-public-heading">
        <PublicSportImage name={name} url={detail?.team.logoUrl ?? career?.profile.logoUrl} />
        <div>
          <h1>{name}</h1>
          {school || unit ? <p>{[school, unit].filter(Boolean).join(" · ")}</p> : null}
          {captain ? <p><strong>Đội trưởng:</strong> <ProfileLink kind="players" id={captain.id}>{captain.fullName}</ProfileLink></p> : null}
        </div>
      </header>
      <nav aria-label="Nội dung hồ sơ đội" className="team-public-tabs">
        {tabs.map(([key, label]) => <button type="button" key={key} aria-current={tab === key ? "page" : undefined} onClick={() => selectTab(key)}>{label}</button>)}
      </nav>
      <div className="team-public-content">
      {tab === "members" ? detail ? <TeamMembers members={detail.players} />
        : detailStatus === "loading" ? <p role="status">Đang tải thành viên…</p>
        : <p role="alert">Không tải được danh sách thành viên. <button className="text-button" onClick={() => setDetailRevision(value => value + 1)}>Thử lại</button></p> : null}
      {tab !== "members" && careerStatus === "error" ? <p role="alert">Không cập nhật được dữ liệu thi đấu. <button className="text-button" onClick={refreshCareer}>Thử lại</button></p> : null}
      {tab !== "members" && !career && careerStatus === "loading" ? <p role="status">Đang tải dữ liệu thi đấu…</p> : null}
      {tab === "overview" ? <>
        {totals ? <dl className="team-public-stats">
          <div><dt>Giải đã tham gia</dt><dd>{totals.tournaments ?? 0}</dd></div>
          <div><dt>Trận đã đấu</dt><dd>{totals.played ?? 0}</dd></div>
          <div><dt>Thắng – Hòa – Thua</dt><dd>{totals.won ?? 0} – {totals.drawn ?? 0} – {totals.lost ?? 0}</dd></div>
        </dl> : null}
        {recent.length >= 2 ? <section className="team-form-section">
          <h2>Phong độ gần đây</h2>
          <ol className="team-form-results">
            {recent.slice(0, 5).map(match => {
              const outcome = matchOutcome(match, teamId);
              return <li key={match.matchId}><a className={`team-form-${outcome}`} href={matchHref(match)}
                aria-label={`${outcomeLabel[outcome]}: ${matchLabel(match)}`}>{outcomeLabel[outcome]}</a></li>;
            })}
          </ol>
        </section> : null}
        {career ? <div className="team-overview-fixtures">
          <section><h2>Trận gần nhất</h2>{recent[0] ? <TeamMatchRow match={recent[0]} /> : <p className="team-empty">Chưa có kết quả chính thức.</p>}</section>
          <section><h2>Trận sắp tới</h2>{upcoming[0] ? <TeamMatchRow match={upcoming[0]} /> : <p className="team-empty">Chưa có lịch sắp tới được công bố.</p>}</section>
        </div> : null}
        {detail ? <div className="team-members-entry">
          <span>{detail.players.length} thành viên CLB</span>
          <button type="button" className="button-secondary" onClick={() => selectTab("members")}>Xem danh sách thành viên</button>
        </div> : null}
        {description ? <section className="team-profile-description"><h2>Giới thiệu</h2><p>{description}</p></section> : null}
      </> : null}
      {tab === "history" && career ? <section>
        {career.tournaments.length > 1 ? <label className="team-schedule-filter">Giải đấu <select value={competition} onChange={event => setCompetition(event.target.value)}>
          <option value="">Tất cả giải</option>
          {career.tournaments.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select></label> : null}
        <TeamSchedule matches={matches.filter(match => !competition || match.tournamentId === competition)} />
      </section> : null}
      {tab === "achievements" && career ? <TeamAchievements career={career} teamId={teamId} onTournament={setTournament} /> : null}
      </div>
    </>}
    {tournament ? <Modal open title="Chi tiết giải đấu" onClose={() => setTournament("")} className="public-tournament-modal shared-screen">
      <TournamentDetailPanel tournamentId={tournament} publicTabs institutions={[]} onClose={() => setTournament("")} />
    </Modal> : null}
  </section>;
}

function TeamMembers({ members }: { members: PublicTeamPlayer[] }) {
  const [query, setQuery] = useState("");
  const [position, setPosition] = useState("");
  const positions = [...new Set(members.map(member => lineupPositionLabel(member.position)))];
  const search = normalized(query.trim());
  const visible = members.filter(member => (
    (!position || lineupPositionLabel(member.position) === position)
    && (!search || normalized(member.fullName ?? "").includes(search) || (member.jerseyNumber != null && String(member.jerseyNumber) === search.replace(/^#\s*/, "")))
  ));
  return <section>
    <div className="team-members-heading"><h2>Thành viên hiện tại</h2><span>{members.length} thành viên</span></div>
    <p className="team-caption">Danh sách thành viên CLB, không phải danh sách đăng ký giải hoặc đội hình từng trận.</p>
    {members.length ? <>
      <div className="team-member-filters">
        <label>Tên hoặc số áo<input type="search" placeholder="Tìm cầu thủ" value={query} onChange={event => setQuery(event.target.value)} /></label>
        <label>Vị trí<select value={position} onChange={event => setPosition(event.target.value)}>
          <option value="">Tất cả vị trí</option>{positions.map(item => <option key={item} value={item}>{item}</option>)}
        </select></label>
      </div>
      {visible.length ? <ul className="team-member-list">
        {visible.map(member => {
          const name = member.fullName ?? "Cầu thủ";
          return <li key={member.id}><ProfileLink kind="players" id={member.id} className="team-member-row">
            <span className="team-shirt-number" aria-label={member.jerseyNumber == null ? "Chưa có số áo" : `Số áo ${member.jerseyNumber}`}>{member.jerseyNumber ?? "—"}</span>
            <PublicSportImage name={name} url={member.avatarUrl} person />
            <span className="team-member-name"><strong>{name}</strong>{member.teamRole === "CAPTAIN" ? <small>Đội trưởng</small> : null}</span>
            <span className="team-member-position">{lineupPositionLabel(member.position)}</span>
            <span className="team-list-arrow" aria-hidden="true">›</span>
          </ProfileLink></li>;
        })}
      </ul> : <p className="team-empty">Không có thành viên khớp với bộ lọc.</p>}
    </> : <p className="team-empty">Chưa có thành viên được công khai.</p>}
  </section>;
}

const outcomeLabel = { won: "Thắng", drawn: "Hòa", lost: "Thua" };

function matchOutcome(match: CareerMatch, teamId: string): keyof typeof outcomeLabel {
  if (match.winnerTeamId) return match.winnerTeamId === teamId ? "won" : "lost";
  const score = (match.homeScore ?? 0) - (match.awayScore ?? 0);
  if (score === 0) return "drawn";
  return (score > 0 ? match.homeTeamId : match.awayTeamId) === teamId ? "won" : "lost";
}

const matchHref = (match: CareerMatch) => `/matches/${encodeURIComponent(match.matchId)}`;
const matchLabel = (match: CareerMatch) => `${match.homeTeam ?? "Chờ xác định"} – ${match.awayTeam ?? "Chờ xác định"}`;

function TeamMatchRow({ match }: { match: CareerMatch }) {
  const summary = match.official && match.homeScore != null && match.awayScore != null ? `${match.homeScore} – ${match.awayScore}`
    : ({ IN_PROGRESS: "Đang thi đấu", POSTPONED: "Hoãn", CANCELLED: "Đã hủy", FINISHED: "Chờ công nhận" } as Record<string, string>)[match.status]
      ?? (match.matchDate ? "Theo lịch công bố" : "Chưa có lịch");
  return <a className="team-match-row" href={matchHref(match)}>
    <span>
      <small>{match.tournamentName}{match.round ? ` · ${match.round}` : ""}</small>
      <strong>{matchLabel(match)}</strong>
      <small>{match.matchDate ? matchTime.format(new Date(match.matchDate)) : "Chưa công bố giờ đấu"}</small>
    </span>
    <span className="team-match-summary">
      <strong>{summary}</strong>
      {match.official && match.homePenaltyScore != null && match.awayPenaltyScore != null ? <small>Luân lưu {match.homePenaltyScore} – {match.awayPenaltyScore}</small> : null}
    </span>
  </a>;
}

function TeamSchedule({ matches }: { matches: CareerMatch[] }) {
  const dated = [...matches].sort((a, b) => (b.matchDate ?? "").localeCompare(a.matchDate ?? ""));
  const now = Date.now();
  const upcoming = dated.filter(match => isUpcoming(match, now)).reverse();
  const upcomingIds = new Set(upcoming.map(match => match.matchId));
  const other = dated.filter(match => !upcomingIds.has(match.matchId));
  return <>
    <h2>Lịch sắp tới</h2>
    {upcoming.length ? <div className="team-match-list">{upcoming.map(match => <TeamMatchRow key={match.matchId} match={match} />)}</div> : <p className="team-empty">Chưa có lịch sắp tới được công bố.</p>}
    {other.length ? <><h2>Kết quả và các trận khác</h2><div className="team-match-list">{other.map(match => <TeamMatchRow key={match.matchId} match={match} />)}</div></> : null}
  </>;
}

function TeamAchievements({ career, teamId, onTournament }: { career: CareerData; teamId: string; onTournament: (id: string) => void }) {
  const history = [...career.history].sort((a, b) => (b.tournament.startDate ?? "").localeCompare(a.tournament.startDate ?? ""));
  const groups = [
    { title: "Giải đang tham gia", items: history.filter(row => !["COMPLETED", "CANCELLED"].includes(row.tournament.status)) },
    { title: "Giải đã kết thúc", items: history.filter(row => row.tournament.status === "COMPLETED") },
    { title: "Giải đã hủy", items: history.filter(row => row.tournament.status === "CANCELLED") },
  ];
  if (!history.length) return <p className="team-empty">Chưa có lịch sử tham gia giải đấu được công khai.</p>;
  return <>{groups.filter(group => group.items.length > 0).map(group => <section key={group.title}>
    <h2>{group.title}</h2>
    <ul className="team-season-list">{group.items.map(row => {
      const { tournament, officialMatches } = row;
      const rank = row.teams.find(team => team.teamId === teamId)?.rank;
      const podium = rank === 1 ? "Vô địch" : rank === 2 ? "Á quân" : rank === 3 ? "Hạng ba" : null;
      const dates = [tournament.startDate, tournament.endDate].flatMap(value => value ? [seasonDate(value)] : []);
      return <li key={tournament.id}>
        <div><button type="button" className="text-button" onClick={() => onTournament(tournament.id)}>{tournament.name}</button>
          {dates.length ? <small>{dates.join(" – ")}</small> : null}</div>
        <span>{officialMatches} trận chính thức</span>
        {tournament.status === "COMPLETED" ? <strong>{podium ?? (rank ? `Hạng ${rank}` : "Chưa có thứ hạng được công bố")}</strong> : null}
      </li>;
    })}</ul>
  </section>)}</>;
}
