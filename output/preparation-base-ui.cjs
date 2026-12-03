const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {browser,pause}=require('./preparation-browser.cjs'),{dir}=require('./preparation-audit.cjs');
const inventory=require('./preparation-audit/inventory.json'),matchId=process.env.QA_MATCH||'90d54179-1104-44a6-b0d6-0afc98a53b5d';
const resultFile=path.join(dir,'base-results-'+matchId+'.json'); const records=process.argv.includes('--away')?JSON.parse(fs.readFileSync(resultFile,'utf8')):[];const record=(id,status,mode,actual,evidence)=>{records.push({id,status,mode,actual,evidence,at:new Date().toISOString()});fs.writeFileSync(path.join(dir,'base-results-'+matchId+'.json'),JSON.stringify(records,null,2));console.log(id+' '+status+' '+actual)};
async function main(){const b=await browser();try{
 const m=inventory.matches.find(m=>m.id===matchId),schedule=inventory.schedules.find(s=>s.match_id===matchId),email=id=>inventory.users.find(u=>u.id===id)?.email;
 const ref=await b.page(email(schedule.slots.find(s=>s.position==='REFEREE').refereeId),`/referee/matches/${matchId}/operation`);await ref.wait(`document.querySelector('.rf-stages')`);
 const getContext=async()=>{const r=await ref.request(`/matches/${matchId}/referee-context`);assert.equal(r.status,200);return r.body};
 let context=await getContext();if(!process.argv.includes('--away'))assert(context.preparation.squads.every(s=>!s.submittedAt));await ref.screenshot('base-both-unsubmitted-'+matchId);record('PRE-01','PASS','UI+API','Hai đội chưa gửi; trọng tài thấy danh sách rỗng, nút bắt đầu khóa.','base-both-unsubmitted-'+matchId+'.png');
 const captainPages=[];
 for(const [index,teamId]of[m.home_team_id,m.away_team_id].entries()){
  if(process.argv.includes('--away')&&index===0)continue; const team=inventory.teams.find(t=>t.id===teamId),p=await b.page(email(team.captain_id),'/team?section=myTeamMatches');captainPages.push(p);
  await p.wait(`document.querySelectorAll('.squad-fixture-item').length`);
  const opponent=inventory.teams.find(t=>t.id===(index?m.home_team_id:m.away_team_id));
  await p.evaluate(`(()=>{const row=[...document.querySelectorAll('.squad-fixture-item')].find(row=>row.textContent.includes(${JSON.stringify(opponent.name)})&&[...row.querySelectorAll('button')].some(b=>b.textContent.trim().startsWith('Chuẩn bị đội hình')&&!b.disabled));if(!row)throw Error('Fixture not found');const button=[...row.querySelectorAll('button')].find(b=>b.textContent.trim().startsWith('Chuẩn bị đội hình'));if(!button||button.disabled)throw Error('Preparation not available');button.click()})()`);
  await p.wait(`document.querySelector('.match-squad-editor .squad-editor-footer')`);
  const url=`/matches/${matchId}/squads/${teamId}`,w=(await p.request(url)).body;
  if(w.squad.revision!==0)throw Error('Scenario requires untouched squad; found revision '+w.squad.revision);
  if(index===0){await p.click('Lưu nháp');await pause(300);const draft=(await p.request(url)).body;assert.equal(draft.squad.status,'DRAFT');assert.equal(draft.squad.submittedAt,null);context=await getContext();assert.equal(context.preparation.squads.find(s=>s.teamId===teamId).submittedAt,null);await p.screenshot('base-draft-'+matchId);record('PRE-02','PASS','UI+API','Lưu nháp thật thành công; trọng tài vẫn thấy chưa gửi.','base-draft-'+matchId+'.png')}
  const selected=await p.evaluate(`[...document.querySelectorAll('.squad-selected-columns tbody tr')].length`);
  const people=w.roster.players.filter(p=>p.eligible&&!['GK','GOALKEEPER'].includes(p.position));
  const keeper=w.roster.players.find(p=>p.eligible&&['GK','GOALKEEPER'].includes(p.position));assert(keeper);
  const allocate=async(player,label)=>{await p.evaluate(`(()=>{const row=[...document.querySelectorAll('.squad-roster-table tbody tr')].find(row=>row.textContent.includes(${JSON.stringify(player.fullName)}));const button=[...row.querySelectorAll('button')].find(b=>b.textContent.trim()===${JSON.stringify(label)});if(!button||button.disabled)throw Error('Allocate failed');button.click()})()`);await pause(70)};
  for(const player of people.slice(0,w.rules.rules.values.startingPlayers-1))await allocate(player,'Xuất phát');
  await allocate(people[w.rules.rules.values.startingPlayers-1],'Dự bị');
  if(index===0){
   const now=(await p.request(url)).body,entries=[keeper,...people.slice(0,w.rules.rules.values.startingPlayers)].map((p,i)=>({playerId:p.id,jerseyNumber:p.jerseyNumber,position:i?p.position:'GK',isStarting:i<w.rules.rules.values.startingPlayers}));
   const cases=[['too-few',entries.filter(e=>e.isStarting).slice(0,1)],['too-many',entries.map(e=>({...e,isStarting:true}))],['duplicate',entries.map((e,i)=>({...e,jerseyNumber:i===entries.length-1?entries[0].jerseyNumber:e.jerseyNumber}))],['no-keeper',entries.map(e=>({...e,position:'MID'}))],['outside-roster',entries.map((e,i)=>i===1?{...e,playerId:'00000000-0000-4000-8000-000000000001'}:e)]];
   for(const [name,input]of cases){const r=await p.request(url,'PUT',{entries:input,expectedRevision:now.squad.revision,submit:true});assert.equal(r.status,409,JSON.stringify(r));record('API-'+name,'PASS','API',r.body.error.code+' '+JSON.stringify(r.body.error.details?.issues),null)}
   const suspended=w.roster.players.find(p=>!p.eligible);if(suspended){const r=await p.request(url,'PUT',{entries:entries.map((e,i)=>i===1?{...e,playerId:suspended.id}:e),expectedRevision:now.squad.revision,submit:true});assert.equal(r.status,409);record('API-suspended','PASS','API',JSON.stringify(r.body.error),null)}
  }
  await p.click('Gửi đội hình');await pause(300);const saved=(await p.request(url)).body;assert(saved.squad.submittedAt&&saved.squad.valid);await p.screenshot('base-submitted-'+index+'-'+matchId);record('PRE-03-'+index,'PASS','UI+API',`Đội ${team.name} gửi revision ${saved.squad.revision}, ${saved.squad.entries.length} cầu thủ.`, 'base-submitted-'+index+'-'+matchId+'.png');
  context=await getContext();assert.equal(context.preparation.squads.find(s=>s.teamId===teamId).revision,saved.squad.revision);
  if(index===0){assert(!context.preparation.squads.find(s=>s.teamId!==teamId).submittedAt);record('PRE-04','PASS','UI+API','Một đội gửi, đội còn lại chưa gửi; trọng tài nhận đúng phiên bản.',null);
   // An unsent local edit must never appear in the referee's official list.
   const input=await p.evaluate(`document.querySelector('.squad-selected-columns input')?.getAttribute('aria-label')`);assert(input);
   await p.evaluate(`(()=>{const input=document.querySelector('input[aria-label='+${JSON.stringify(JSON.stringify(input))}+']');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,'88');input.dispatchEvent(new Event('input',{bubbles:true}))})()`);
   context=await getContext();assert(!context.preparation.squads.find(s=>s.teamId===teamId).entries.some(e=>e.jerseyNumber===88));record('PRE-05','PASS','UI+API','Sửa số áo chưa gửi không xuất hiện trong bản chính thức của trọng tài.',null);
   await p.click('Cập nhật đội hình');await pause(200);const updated=(await p.request(url)).body;assert(updated.squad.entries.some(e=>e.jerseyNumber===88));assert.equal(updated.squad.revision,saved.squad.revision+1);record('PRE-06','PASS','UI+API','Gửi lại trước hạn tạo revision mới và giữ lịch sử.',null);
  }
 }
 await ref.nav(`/referee/matches/${matchId}/operation`);await ref.wait(`document.querySelector('.rf-stages')`);await ref.screenshot('base-both-submitted-'+matchId);context=await getContext();assert(context.preparation.squads.every(s=>s.submittedAt&&s.valid));assert(!context.readiness.canStart);record('PRE-07','PASS','UI+API','Cả hai đội gửi hợp lệ; chưa kiểm tra và chưa đến giờ nên chưa được bắt đầu.','base-both-submitted-'+matchId+'.png');
 fs.writeFileSync(path.join(dir,'base-final-context-'+matchId+'.json'),JSON.stringify(context,null,2));
 }finally{b.close()}}
main().catch(e=>{record('RUN','FAIL','HARNESS',e.message,null);process.exitCode=1});



