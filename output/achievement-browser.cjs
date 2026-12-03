const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');const{createContext}=require('../scripts/system-test-data/runtime.cjs');
(async()=>{const c=await createContext(process.cwd(),{runId:'20261203035233710',resume:true});let b,last;try{
 const dir=path.resolve('output/achievements'),audit=JSON.parse(fs.readFileSync(path.join(dir,'api.json'),'utf8'));
 const login=async email=>{const r=await fetch('http://localhost:8080/api/auth/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email,password:c.password})});assert(r.ok);await r.body?.cancel();return r.headers.getSetCookie().map(v=>v.split(';')[0]).join('; ')};
 const mod={exports:{}};new Function('require','module','exports',fs.readFileSync('output/preparation-browser.cjs','utf8'))(n=>n==='./preparation-audit.cjs'?{login,dir}:require(n),mod,mod.exports);b=await mod.exports.browser();
 const p=await b.page(null,'/matches/c18bed25-01a9-4ade-9ece-8cd97abc358c');
 last=p;
 await p.click('Đội hình');await p.wait("document.querySelectorAll('.match-lineup-player-name a[href*=profileId]').length>0");
 const first=await p.evaluate("(()=>{const a=document.querySelector('.match-lineup-player-name a');return {href:a.getAttribute('href'),name:a.innerText}})()");
 await p.evaluate("document.querySelector('.match-lineup-player-name a').click()");
 await p.wait("!!document.querySelector('.sport-profile-page h1') && !document.querySelector('.sport-profile-page [role=status]')");
 assert((await p.evaluate("document.querySelector('.sport-profile-page h1').innerText"))===first.name);
 await p.click('Thành tích');await p.screenshot('player-achievements');
 const tournamentId='b59b7df2-188c-45f0-8c6b-daa0c80d0889';
 await p.evaluate(`(()=>{const s=document.querySelector('.sport-profile-filter select');s.value=${JSON.stringify(tournamentId)};s.dispatchEvent(new Event('change',{bubbles:true}))})()`);
 await p.wait("!document.querySelector('.sport-profile-page [role=status]')");await p.click('Lịch sử thi đấu');
 assert((await p.evaluate("document.querySelectorAll('.sport-table tbody tr').length"))>0);await p.screenshot('player-match-history');
 await p.nav('/?section=standings');await p.wait("document.body.innerText.includes('Bảng xếp hạng')");
 // Open the existing tournament detail, then its shared standings, with real data.
 await p.nav('/?profile=teams&profileId='+audit.team.id+'&profileTab=achievements');await p.wait("!!document.querySelector('.sport-profile-page h1') && !document.querySelector('.sport-profile-page [role=status]')");
 await p.evaluate("[...document.querySelectorAll('.sport-table .text-button')].find(x=>x.innerText.includes('TEST 04')).click()");await p.wait("!!document.querySelector('[role=tab]')");
 await p.evaluate("(()=>{const btn=[...document.querySelectorAll('[role=tab]')].find(x=>x.innerText==='BXH & Tổng kết');if(!btn)throw Error('Missing recap tab');btn.click()})()");
 await p.wait("[...document.querySelectorAll('.modal-backdrop a[href*=\"profile=teams\"]')].some(a=>a.getClientRects().length)");
 await p.evaluate("(()=>{const links=[...document.querySelectorAll('.modal-backdrop a[href*=\"profile=teams\"]')].filter(a=>a.getClientRects().length);if(!links.length)throw Error('No team identity in standings/recap');links[0].click()})()");
 await p.wait("!!document.querySelector('.sport-profile-page h1') && !document.querySelector('.sport-profile-page [role=status]') && !document.querySelector('.modal-backdrop')");
 await p.click('Thành tích');await p.screenshot('team-achievements');
 // Statistics tab and its player -> profile link use the same shared page.
 await p.evaluate("[...document.querySelectorAll('.sport-table .text-button')].find(x=>x.innerText.includes('TEST 04')).click()");await p.wait("!!document.querySelector('[role=tab]')");
 await p.evaluate("[...document.querySelectorAll('[role=tab]')].find(x=>x.innerText==='Thống kê').click()");
 await p.wait("!!document.querySelector('.sport-tournament-statistics tbody a[href*=\"profile=players\"]')");await p.screenshot('tournament-statistics');
 await p.evaluate("document.querySelector('.sport-tournament-statistics tbody a[href*=\"profile=players\"]').click()");await p.wait("!!document.querySelector('.sport-profile-page h1') && !document.querySelector('.sport-profile-page [role=status]')");
 assert(!(await p.evaluate("!!document.querySelector('.modal-backdrop')")));
 await p.send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});await p.click('Thành tích');
 assert(await p.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),'Page-level horizontal overflow');await p.screenshot('player-mobile');
 const account=c.manifest.accounts.find(a=>a.key==='t01.player08');const own=await b.page(account.email,'/player?section=myAccount');await own.wait("[...document.querySelectorAll('a')].some(a=>a.innerText==='Xem thành tích cá nhân')");await own.evaluate("[...document.querySelectorAll('a')].find(a=>a.innerText==='Xem thành tích cá nhân').click()");await own.wait("!!document.querySelector('.sport-profile-page h1') && !document.querySelector('.sport-profile-page [role=status]')");
 const id=await own.evaluate("new URLSearchParams(location.search).get('profileId')");assert.equal(id,audit.self);await own.screenshot('player-own-account-entry');
 const captain=await b.page(c.manifest.accounts.find(a=>a.key==='t01.captain').email,'/team?section=myTeams');await captain.wait("[...document.querySelectorAll('a')].some(a=>a.innerText==='Xem thành tích đội bóng')");await captain.evaluate("[...document.querySelectorAll('a')].find(a=>a.innerText==='Xem thành tích đội bóng').click()");await captain.wait("!!document.querySelector('.sport-profile-page h1') && !document.querySelector('.sport-profile-page [role=status]')");assert.equal(await captain.evaluate("new URLSearchParams(location.search).get('profileId')"),audit.team.id);
 const summary={passed:true,at:new Date().toISOString(),checks:['Guest: lineup player -> profile -> achievements -> tournament filter -> match history','Team standings/recap -> shared team profile','Tournament statistics -> scorer profile','390px: no page-level horizontal overflow','Player: My account -> own achievements','Captain: My teams -> team achievements'],accounts:audit.accounts,firstPlayer:first.name,noBusinessMutations:true};fs.writeFileSync(path.join(dir,'ui.json'),JSON.stringify(summary,null,2));console.log(JSON.stringify(summary));
}catch(error){if(last)await last.screenshot('ui-failure');fs.writeFileSync('output/achievements/ui-error.txt',String(error.stack));throw error}finally{b?.close();await c.closePools()}})().catch(e=>{console.error(e.message);process.exitCode=1});
