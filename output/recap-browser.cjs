const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const dir=path.resolve('output/recap-bronze');fs.mkdirSync(dir,{recursive:true});
const state=require('../.local-legacy-config/system-test-data/20261203035233710/state.json');
const tid=state.tournaments.TEST04.id;
async function login(email){const r=await fetch('http://localhost:8080/api/auth/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email,password:'123456789'})});if(!r.ok)throw Error('Fixture login failed: '+r.status);await r.body?.cancel();return r.headers.getSetCookie().map(x=>x.split(';')[0]).join('; ');}
// Reuse only the established local browser driver, supplying current official
// credentials in memory. No legacy fixture module is loaded or executed.
const moduleData={exports:{}};
new Function('require','module','exports',fs.readFileSync(path.resolve('output/preparation-browser.cjs'),'utf8'))(name=>name==='./preparation-audit.cjs'?{login,dir}:require(name),moduleData,moduleData.exports);
const pause=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{const b=await moduleData.exports.browser();const evidence={};try{
for(const [key,email,url]of[['guest',null,'/?section=tournaments'],['viewer','sancodemo.viewer01@gmail.com','/viewer?section=tournaments']]){
 const page=await b.page(email,url);
 try{
  await page.wait("[...document.querySelectorAll('article.tournament-card')].some(a=>a.textContent.includes('TEST 04'))");
  await page.evaluate("[...document.querySelectorAll('article.tournament-card')].find(a=>a.textContent.includes('TEST 04')).querySelector('.tournament-card-main').click()");
  await page.wait("[...document.querySelectorAll('button')].some(b=>b.textContent.trim()==='BXH & Tổng kết')");
  await page.click('BXH & Tổng kết');
  await page.wait("!!document.querySelector('.public-recap-podium') && !document.body.innerText.includes('Đang tổng hợp kết quả chính thức')");
  const view=await page.evaluate("({awards:[...document.querySelectorAll('.public-recap-podium article')].map(a=>({rank:a.querySelector('span').textContent,team:a.querySelector('strong').textContent})),champion:document.querySelector('.public-recap-champion h4').textContent})");
  assert.equal(view.awards.find(a=>a.rank==='Hạng ba')?.team,'IUH Điện – Điện tử');
  assert.equal(view.awards.find(a=>a.rank==='Á quân')?.team,'Chờ kết quả chung cuộc');
  assert.equal(view.champion,'Kết quả chung cuộc đang chờ xác lập');
  await page.evaluate("document.querySelector('.public-recap-awards').scrollIntoView({block:'center'})");
  await page.screenshot(key+'-bronze');evidence[key]={passed:true,...view};
 }catch(e){await page.screenshot(key+'-failure');throw e;}
}
const btc=await b.page('sancodemo.btc@gmail.com','/btc?manageTournament='+tid);
await btc.wait("[...document.querySelectorAll('button')].some(b=>b.textContent.includes('Tổng kết giải đấu'))");await pause(2000);
evidence.btc=await btc.evaluate("(()=>{const button=[...document.querySelectorAll('button')].find(b=>b.textContent.includes('Tổng kết giải đấu'));return{step8Locked:button.disabled,step8Label:button.textContent.trim()};})()");
const ops=await btc.request('/tournaments/'+tid+'/operations/manage');assert.equal(ops.status,200);
const match=ops.body.matches.find(m=>m.slotType==='THIRD_PLACE');
const fixtures=await btc.request('/tournaments/'+tid+'/fixtures/manage');assert.equal(fixtures.status,200);
const slot=fixtures.body.bracket.find(s=>s.slotType==='THIRD_PLACE');
const webRequire=require('node:module').createRequire(path.resolve('apps/web-client/package.json')),ts=webRequire('typescript'),exports={};
new Function('exports',ts.transpileModule(fs.readFileSync('apps/web-client/src/utils/tournamentPodium.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(exports);
const winner=exports.officialThirdPlaceTeamId(slot,match);assert.equal(winner,state.teams.T03.id);
evidence.btc={...evidence.btc,officialWinner:ops.body.teams[winner].name,score:[match.homeScore,match.awayScore],champion:ops.body.championTeamId,sharedPresentationPassed:true};
await btc.screenshot('btc-current-workflow');
evidence.passed=true;fs.writeFileSync(path.join(dir,'ui.json'),JSON.stringify(evidence,null,2));console.log(JSON.stringify(evidence));
}finally{b.close();}})().catch(e=>{console.error(e.message);process.exitCode=1});
