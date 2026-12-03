const fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const {createContext}=require('../scripts/system-test-data/runtime.cjs');
const {contentSnapshot,changedTables}=require('../scripts/system-test-data/verify-demo.cjs');
const dir=path.resolve('output/pre-match-checks');fs.mkdirSync(dir,{recursive:true});
const finalId='3bb5f291-f5f8-498a-902d-748a49ea01da',matchId='c18bed25-01a9-4ade-9ece-8cd97abc358c';
async function login(email){const r=await fetch('http://localhost:8080/api/auth/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email,password:'123456789'})});if(!r.ok)throw Error('Fixture login failed: '+r.status);await r.body?.cancel();return r.headers.getSetCookie().map(x=>x.split(';')[0]).join('; ');}
const driver={exports:{}};new Function('require','module','exports',fs.readFileSync('output/preparation-browser.cjs','utf8'))(name=>name==='./preparation-audit.cjs'?{login,dir}:require(name),driver,driver.exports);
(async()=>{const c=await createContext(process.cwd(),{runId:'20261203035233710',resume:true}),b=await driver.exports.browser();const evidence={};try{
 const before=await contentSnapshot(c);
 const ref=await b.page('sancodemo.referee01@gmail.com',`/referee/matches/${matchId}/operation`);
 await ref.wait("!!document.querySelector('.rf-stages')");await ref.evaluate("[...document.querySelectorAll('.rf-stages button')].find(b=>b.textContent.includes('Trước trận')).click()");
 await ref.wait("document.querySelectorAll('.rf-field-check-list').length===2");
 evidence.referee=await ref.evaluate(`({teams:[...document.querySelectorAll('.rf-field-check-list')].map(list=>({name:list.closest('.rf-card').querySelector('h2').innerText,players:list.querySelectorAll('[data-player-id]').length,stats:[...list.querySelectorAll('dl>div')].map(d=>({label:d.querySelector('dt').textContent,value:Number(d.querySelector('dd').textContent)})),groups:[...list.querySelectorAll('details>summary')].map(s=>s.textContent),buttons:list.querySelectorAll('button').length})),duplicateTable:[...document.querySelectorAll('h2')].some(h=>h.textContent==='Kiểm tra cầu thủ tại sân')})`);
 assert.equal(evidence.referee.duplicateTable,false);assert.equal(evidence.referee.teams.length,2);
 for(const team of evidence.referee.teams){assert.equal(team.players,18);assert.equal(team.buttons,0);assert.equal(team.stats.find(v=>v.label==='Có mặt hợp lệ').value,18);assert.equal(team.stats.find(v=>v.label==='Chưa kiểm tra').value,0);assert.match(team.groups[0],/^Chưa kiểm tra/);assert.match(team.groups[1],/^Cần xử lý/);assert.match(team.groups[2],/^Đã xác nhận hợp lệ/);}
 await ref.evaluate("document.querySelector('.rf-field-check-list').closest('.rf-two-columns').scrollIntoView({block:'start'});window.scrollBy(0,-110)");await ref.screenshot('referee-desktop');
 await ref.evaluate("document.querySelectorAll('.rf-check-group.is-valid>summary').forEach(s=>s.click())");assert.equal(await ref.evaluate("document.querySelectorAll('.rf-check-group.is-valid[open]').length"),0);await ref.screenshot('referee-collapsed');
 await ref.send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
 await ref.evaluate("document.querySelector('.rf-field-check-list').closest('.rf-two-columns').scrollIntoView({block:'start'});window.scrollBy(0,-90)");await new Promise(r=>setTimeout(r,300));
 evidence.mobile=await ref.evaluate("({viewport:innerWidth,content:document.documentElement.scrollWidth})");assert(evidence.mobile.content<=evidence.mobile.viewport+1);await ref.screenshot('referee-mobile');
 const context=await ref.request(`/matches/${matchId}/referee-context`);assert.equal(context.status,200);
 const home=context.body.home.id,player=context.body.lineups.find(p=>p.teamId===home).playerId;
 const locked=await ref.request(`/matches/${matchId}/squads/${home}/players/${player}/field-check`,'PUT',{status:'PRESENT_VALID'});assert([403,409].includes(locked.status));evidence.completedMatchWriteBlocked={status:locked.status,code:locked.body.error?.code??locked.body.code};
 const cap=await b.page('sancodemo.t01.captain@gmail.com','/team?section=myTeamMatches');
 await cap.wait("[...document.querySelectorAll('select option')].some(o=>o.value==='b59b7df2-188c-45f0-8c6b-daa0c80d0889')");
 await cap.evaluate("(()=>{const s=[...document.querySelectorAll('select')].find(s=>[...s.options].some(o=>o.value==='b59b7df2-188c-45f0-8c6b-daa0c80d0889'));Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(s,'b59b7df2-188c-45f0-8c6b-daa0c80d0889');s.dispatchEvent(new Event('change',{bubbles:true}));})()");
 await cap.wait("document.body.innerText.includes('IUH Ngoại ngữ') && !document.body.innerText.includes('Đang tải lịch thi đấu') && !document.body.innerText.includes('Đang kiểm tra đội hình')");await cap.screenshot('captain-schedule');
 const final=await cap.request(`/matches/${finalId}/squads/${home}`);assert.equal(final.status,409);evidence.finalWithoutReferee={captainWorkspaceStatus:final.status};
 const forbidden=await cap.request(`/matches/${matchId}/squads/${home}/players/${player}/field-check`,'PUT',{status:'PRESENT_VALID'});assert.equal(forbidden.status,403);evidence.captainCannotCheck={status:forbidden.status};
 const view=await c.api('btc','GET',`/matches/${finalId}/squads/${home}`);const workspace=view.body??view;
 evidence.suspension={eligible:workspace.roster.players.filter(p=>p.eligible).length,ineligible:workspace.roster.players.filter(p=>!p.eligible).map(p=>({name:p.fullName,reasons:p.reasons})),squadEntries:workspace.squad.entries.length};assert.equal(evidence.suspension.eligible,17);assert.equal(evidence.suspension.squadEntries,0);
 const rows=await c.sql('sfl_match',`SELECT status,(SELECT COUNT(*)::int FROM lineups WHERE match_id=$1) AS lineups,(SELECT COUNT(*)::int FROM match_player_field_checks WHERE match_id=$1) AS checks FROM matches WHERE id=$1`,[finalId]);evidence.protectedFinal=(rows.rows??rows)[0];assert.equal(evidence.protectedFinal.status,'SCHEDULED');assert.equal(evidence.protectedFinal.lineups,0);assert.equal(evidence.protectedFinal.checks,0);
 const changed=changedTables(before,await contentSnapshot(c));evidence.businessTableChanges=changed.filter(table=>!table.startsWith('sfl_auth.'));assert.deepEqual(evidence.businessTableChanges,[]);
 evidence.liveAdjustmentFlow='Not run: all assigned matches are VERIFIED; untouched final requires user authorization.';evidence.passed=true;fs.writeFileSync(path.join(dir,'ui.json'),JSON.stringify(evidence,null,2));console.log(JSON.stringify(evidence));
 }catch(e){fs.writeFileSync(path.join(dir,'ui-failure.json'),JSON.stringify({error:e.message,evidence},null,2));throw e;}finally{b.close();await c.closePools();}})().catch(e=>{console.error(e.message);process.exitCode=1;});
