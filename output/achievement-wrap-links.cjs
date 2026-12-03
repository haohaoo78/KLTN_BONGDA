const fs=require('node:fs');
function edit(file,fn){const p='apps/web-client/src/'+file;let s=fs.readFileSync(p,'utf8');const r=(a,b)=>{if(!s.includes(a))throw Error('Missing '+file+': '+a.slice(0,60));s=s.replace(a,b)};fn(r);fs.writeFileSync(p,s)}
edit('components/TournamentWrapUpStep.tsx',r=>{

 r('<h3>{championTeam?.name ?? (championId ? `Đội ${championId.slice(0, 8)}` : "Giải đấu đang chờ kết quả chính thức")}</h3>','<h3><ProfileLink kind="teams" id={championId}>{championTeam?.name ?? (championId ? `Đội ${championId.slice(0, 8)}` : "Giải đấu đang chờ kết quả chính thức")}</ProfileLink></h3>');
 r('<strong>{team?.name ?? (award.rank', '<strong><ProfileLink kind="teams" id={award.teamId}>{team?.name ?? (award.rank');
 r(': "Chưa xác định")}</strong><small>{team?.institutionName', ': "Chưa xác định")}</ProfileLink></strong><small>{team?.institutionName');
 r('<section className="tournament-summary-section tournament-completion-section">','<TournamentStatisticsPanel tournamentId={tournament.id} awardsOnly/>\n      <section className="tournament-summary-section tournament-completion-section">');
});
console.log('Added profile links to roster, bracket and recap');
