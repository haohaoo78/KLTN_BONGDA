const fs=require('fs');const path='output/match-lineups-browser.cjs';let s=fs.readFileSync(path,'utf8');
const begin=s.indexOf(' const future=await b.page('),end=s.indexOf("evidence.passed=true;",begin);
if(begin<0||end<0)throw Error('Missing dynamic coverage anchors');
s=s.slice(0,begin)+` const current=await c.api(null,'GET',\`/matches/\${upcoming}/live-state\`);
 const future=await b.page(null,\`/matches/\${upcoming}\`);await future.wait("[...document.querySelectorAll('button')].some(b=>b.textContent.trim()==='Đội hình')");await future.click('Đội hình');
 if(['IN_PROGRESS','FINISHED','VERIFIED','LOCKED'].includes(current.match.status)){
  await future.wait("document.querySelectorAll('.match-lineup-player').length==="+current.lineups.length+" && ![...document.querySelectorAll('.match-lineup-player strong')].some(p=>p.textContent==='Chưa cập nhật họ tên')");
  let live=await future.request(\`/matches/\${upcoming}/live-state\`);assert.equal(live.status,200);const view=await readView(future);assertView(view,live.body);
  evidence.liveMatch={status:live.body.match.status,players:live.body.lineups.length,teams:[live.body.match.homeTeamId,live.body.match.awayTeamId].map(id=>({total:live.body.lineups.filter(p=>p.teamId===id).length,starting:live.body.lineups.filter(p=>p.teamId===id&&p.isStarting).length,bench:live.body.lineups.filter(p=>p.teamId===id&&!p.isStarting).length})),connected:await future.evaluate("!!document.querySelector('.live-connection.connected')")};
  const actual=await future.evaluate("document.querySelectorAll('.match-lineup-player').length");assert.equal(actual,live.body.lineups.length);await screenshotTab(future,'lineups-live');
 }else{
  await future.wait("document.querySelectorAll('.match-lineup-team p').length===2 && !document.body.innerText.includes('Đang tải đội hình')");const stateFuture=await future.request(\`/matches/\${upcoming}/live-state\`);assert.equal(stateFuture.status,200);assert.equal(stateFuture.body.lineups.length,0);assert.equal(await future.evaluate("document.querySelectorAll('.match-lineup-player').length"),0);evidence.upcoming={status:stateFuture.body.match.status,publishedPlayers:0,messages:await future.evaluate("[...document.querySelectorAll('.match-lineup-team p')].map(p=>p.textContent)")};await screenshotTab(future,'lineups-upcoming');
 }
 const statuses=await c.sql('sfl_match','SELECT status,COUNT(*)::int AS count FROM matches GROUP BY status ORDER BY status');evidence.currentMatchStatuses=statuses.rows??statuses;
 evidence.upcomingCoverage=evidence.currentMatchStatuses.some(s=>['SCHEDULED','LINEUP_CONFIRMED','UNSCHEDULED'].includes(s.status))?'Available':'No upcoming match remains in current data; unpublished-side presentation is covered by unit tests only.';
 evidence.observedBusinessTableChanges=changedTables(before,await contentSnapshot(c)).filter(table=>!table.startsWith('sfl_auth.'));evidence.dataPolicy='Browser interactions only opened detail tabs and hovered icons; business APIs and SQL used GET/SELECT only. Existing live match was not operated by this test.';
 `+s.slice(end);
fs.writeFileSync(path,s);
