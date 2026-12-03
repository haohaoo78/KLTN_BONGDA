const fs=require('node:fs');
function edit(file,fn){const p='apps/web-client/src/'+file;let s=fs.readFileSync(p,'utf8');const r=(a,b)=>{if(!s.includes(a))throw Error('Missing '+file+': '+a.slice(0,60));s=s.replace(a,b)};fn(r);fs.writeFileSync(p,s)}
edit('App.tsx',r=>r('<strong>{player.fullName ?? "Cầu thủ chưa cập nhật tên"}</strong>','<strong><ProfileLink kind="players" id={player.id}>{player.fullName ?? "Cầu thủ chưa cập nhật tên"}</ProfileLink></strong>'));
edit('components/DrawDemoFixtureWorkspace.tsx',r=>{
 r('import ', 'import {ProfileLink} from "./ProfileLink";\nimport ');
 r('<strong title={found.name}>{found.name}</strong>','<strong title={found.name}>{readOnly?<ProfileLink kind="teams" id={teamId}>{found.name}</ProfileLink>:found.name}</strong>');
 // Containers keep match/group selection, while child links have an independent action.
 r('return <button key={fixture.id} type="button"','return <div key={fixture.id} role="button" tabIndex={0} onKeyDown={event=>{if(event.target===event.currentTarget&&["Enter"," "].includes(event.key)){event.preventDefault();event.currentTarget.click()}}}');
 r('  </button>;\n  };\n  const knockoutRounds','  </div>;\n  };\n  const knockoutRounds');
 r('const card = <button className=', 'const card = <div role="button" tabIndex={0} onKeyDown={event=>{if(event.target===event.currentTarget&&["Enter"," "].includes(event.key)){event.preventDefault();event.currentTarget.click()}}} className=');
 r('setGroupTab("TEAMS"); }} type="button"><header>', 'setGroupTab("TEAMS"); }}><header>');
 r('suất đi tiếp` : ""}</footer></button>;', 'suất đi tiếp` : ""}</footer></div>;');
});
edit('components/PublicTournamentCompetitionPanel.tsx',r=>{
 r('import ', 'import {ProfileLink} from "./ProfileLink";\nimport ');
 r('<strong>{teamDetail.team.name}</strong>','<strong><ProfileLink kind="teams" id={teamDetail.team.id}>{teamDetail.team.name}</ProfileLink></strong>');
 r('<span>{player.fullName ?? "Cầu thủ"}</span>','<ProfileLink kind="players" id={player.id}>{player.fullName ?? "Cầu thủ"}</ProfileLink>');
});
edit('components/TournamentWrapUpStep.tsx',r=>{
 r('import ', 'import {ProfileLink} from "./ProfileLink";\nimport {TournamentStatisticsPanel} from "./TournamentStatisticsPanel";\nimport ');
 r('<h3>{championTeam?.name ?? (championId ? `Đội ${championId.slice(0, 8)}` : "Giải đấu đang chờ kết quả chính thức")}</h3>','<h3><ProfileLink kind="teams" id={championId}>{championTeam?.name ?? (championId ? `Đội ${championId.slice(0, 8)}` : "Giải đấu đang chờ kết quả chính thức")}</ProfileLink></h3>');
 r('<strong>{team?.name ?? (award.rank', '<strong><ProfileLink kind="teams" id={award.teamId}>{team?.name ?? (award.rank');
 r(': "Chưa xác định")}</strong><small>{team?.institutionName', ': "Chưa xác định")}</ProfileLink></strong><small>{team?.institutionName');
 r('<section className="tournament-completion-section">','<TournamentStatisticsPanel tournamentId={tournament.id} awardsOnly/>\n      <section className="tournament-completion-section">');
});
console.log('Added profile links to roster, bracket and recap');
