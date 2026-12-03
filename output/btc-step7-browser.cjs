const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {createContext}=require('../scripts/system-test-data/runtime.cjs');
(async()=>{const c=await createContext(process.cwd(),{runId:'20261203035233710',resume:true});let b;try{
 const dir=path.resolve('output/btc-step7');fs.mkdirSync(dir,{recursive:true});
 const login=async email=>{const r=await fetch('http://localhost:8080/api/auth/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email,password:c.password})});assert(r.ok);await r.body?.cancel();return r.headers.getSetCookie().map(v=>v.split(';')[0]).join('; ')};
 const mod={exports:{}};new Function('require','module','exports',fs.readFileSync('output/preparation-browser.cjs','utf8'))(n=>n==='./preparation-audit.cjs'?{login,dir}:require(n),mod,mod.exports);
 b=await mod.exports.browser();const ids=['4c7ce669-959b-469e-884f-7cc395cf2f90','b59b7df2-188c-45f0-8c6b-daa0c80d0889'];
 const p=await b.page(c.manifest.accounts.find(a=>a.key==='btc').email,'/btc?section=managedTournaments&manageTournament='+ids[0]),evidence=[];
 for(let i=0;i<ids.length;i++){
  const id=ids[i];if(i)await p.nav('/btc?section=managedTournaments&manageTournament='+id);
  await p.wait("!!document.querySelector('.match-administration-workspace')");
  await p.click('Biên bản & kết quả');await p.wait("!!document.querySelector('.step7-operations-panel') && !document.querySelector('.step7-operations-panel .loading-state')");
  const matches=await p.request('/tournaments/'+id+'/matches?limit=100&offset=0');assert.equal(matches.status,200);assert(matches.body.items.every(x=>x.tournamentId===id));
  const rows=await p.evaluate("[...document.querySelectorAll('.step7-operations-panel tbody tr')].map(x=>x.innerText)");
  assert(rows.every(row=>matches.body.items.some(x=>row.includes(x.id.slice(0,8)))),'Foreign match in report table');
  const text=await p.evaluate("document.querySelector('.step7-operations-panel').innerText");assert(!text.includes(i?'TEST 03':'TEST 04'));
  if(!i){assert.equal(rows.length,0);assert(text.includes('Không có biên bản hoặc kết quả của giải đang quản lý'));}else{assert.equal(rows.length,7)}
  await p.evaluate("document.querySelector('.step7-operations-panel').scrollIntoView({block:'start'})");await p.screenshot(i?'test04-reports-scoped':'test03-empty-reports');
  evidence.push({tournamentId:id,totalMatches:matches.body.items.length,reportRows:rows.length,onlyCurrentTournament:true});
 }
 const summary={passed:true,verifiedAt:new Date().toISOString(),tournaments:evidence,actions:'GET and navigation only; no report, assignment or result mutations',publicationNavigation:'Regression tested; not republished against live data'};
 fs.writeFileSync(path.join(dir,'ui.json'),JSON.stringify(summary,null,2));console.log(JSON.stringify(summary));
}finally{b?.close();await c.closePools()}})().catch(e=>{console.error(e.message);process.exitCode=1});
