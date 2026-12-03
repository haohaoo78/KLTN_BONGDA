const fs=require('node:fs');
function edit(file,fn){const p='apps/web-client/src/'+file;let s=fs.readFileSync(p,'utf8');const replace=(a,b)=>{if(!s.includes(a))throw Error('Missing edit target in '+file+': '+a.slice(0,80));s=s.replace(a,b)};fn(replace,()=>s);fs.writeFileSync(p,s)}
edit('App.tsx',r=>{
 r("import {ProfileLink} from './components/ProfileLink';","import {ProfileLink} from './components/ProfileLink';\nimport {MyAchievementLink} from './components/MyAchievementLink';");
 r('{section === "myAccount" && profile ? (','{section === "myAccount" && activeRole === "PLAYER" ? <MyAchievementLink/> : null}\n          {section === "myAccount" && profile ? (');
 r('{isDirectory ? <h3><button className="public-detail-link" type="button" onClick={event => openDirectoryTeam(team.id, event.currentTarget)}>{team.name}</button></h3> : <h3>{team.name}</h3>}','<h3><ProfileLink kind="teams" id={team.id}>{team.name}</ProfileLink></h3>');
 r('<button className={`team-crest crest-${index % 4} ${isDirectory ? "team-crest-button" : ""}`} type="button" aria-label={`Xem chi tiết ${team.name}`} onClick={event => isDirectory && openDirectoryTeam(team.id, event.currentTarget)}>','<ProfileLink kind="teams" id={team.id} className={`team-crest crest-${index % 4} team-crest-button`}>');
 r('{team.logoUrl ? <img src={team.logoUrl} alt="" /> : team.name.slice(0, 2).toUpperCase()}\n                </button>','{team.logoUrl ? <img src={team.logoUrl} alt="" /> : team.name.slice(0, 2).toUpperCase()}\n                </ProfileLink>');
 r('<ActorTabs label="Chức năng đội bóng"','<p><ProfileLink kind="teams" id={selectedTeam.id} tab="achievements" className="button button-secondary">Xem thành tích đội bóng</ProfileLink></p>\n              <ActorTabs label="Chức năng đội bóng"');
 r('<button className="public-player-card" key={player.id} type="button" onClick={() => setSelectedPublicPlayerId(player.id)}>','<ProfileLink className="public-player-card" key={player.id} kind="players" id={player.id}>');
 r('<span className="public-player-chevron">↗</span></button>)}</div>','<span className="public-player-chevron">↗</span></ProfileLink>)}</div>');
});
edit('components/TournamentDetailPanel.tsx',r=>{
 r('["standings", "BXH & Tổng kết"],','["standings", "BXH & Tổng kết"], ["statistics", "Thống kê"],');
 r('{publicView && publicTab === "standings" ? <div id="tournament-tab-standings">','{publicView && publicTab === "statistics" ? <div id="tournament-tab-statistics"><TournamentStatisticsPanel tournamentId={tournamentId}/></div> : null}\n      {publicView && publicTab === "standings" ? <div id="tournament-tab-standings">');
 r('<div><strong>{team.name}</strong><span>{team.institutionName','<div><strong><ProfileLink kind="teams" id={team.id}>{team.name}</ProfileLink></strong><span>{team.institutionName');
});
edit('components/PublicMatchDetailView.tsx',r=>{
 r('import { MatchLineupsView } from "./MatchLineupsView";','import { MatchLineupsView } from "./MatchLineupsView";\nimport {ProfileLink} from "./ProfileLink";');
 r('return <span className="public-match-identity">','return <ProfileLink kind="teams" id={id} className="public-match-identity">');
 r('<span>{name??"Đội chờ xác định"}</span></span>','<span>{name??"Đội chờ xác định"}</span></ProfileLink>');
});
edit('components/PublicTournamentRecap.tsx',r=>{
 r('import { officialThirdPlaceTeamId } from "../utils/tournamentPodium";','import { officialThirdPlaceTeamId } from "../utils/tournamentPodium";\nimport {ProfileLink} from "./ProfileLink";\nimport {TournamentStatisticsPanel} from "./TournamentStatisticsPanel";');
 r('<h4>{championTeam?.name ?? "Kết quả chung cuộc đang chờ xác lập"}</h4>','<h4><ProfileLink kind="teams" id={championId}>{championTeam?.name ?? "Kết quả chung cuộc đang chờ xác lập"}</ProfileLink></h4>');
 r('<strong>{team?.name ?? award.fallback}</strong>','<strong><ProfileLink kind="teams" id={award.teamId}>{team?.name ?? award.fallback}</ProfileLink></strong>');
 r('<div className="public-recap-metrics"','<TournamentStatisticsPanel tournamentId={tournament.id} awardsOnly/>\n    <div className="public-recap-metrics"');
});
console.log('Applied scoped profile links');
