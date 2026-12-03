const fs=require('node:fs'),path=require('node:path');
const {createContext}=require('../scripts/system-test-data/runtime.cjs');
(async()=>{const c=await createContext(process.cwd(),{runId:'20261203035233710',resume:true});let b;try{
 const dir=path.resolve('output/btc-step7');fs.mkdirSync(dir,{recursive:true});
 const login=async email=>{const r=await fetch('http://localhost:8080/api/auth/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email,password:c.password})});if(!r.ok)throw Error('Login failed');await r.body?.cancel();return r.headers.getSetCookie().map(v=>v.split(';')[0]).join('; ')};
 const mod={exports:{}};new Function('require','module','exports',fs.readFileSync('output/preparation-browser.cjs','utf8'))(n=>n==='./preparation-audit.cjs'?{login,dir}:require(n),mod,mod.exports);
 b=await mod.exports.browser();const p=await b.page(c.manifest.accounts.find(a=>a.key==='btc').email,'/btc?section=managedTournaments&manageTournament=4c7ce669-959b-469e-884f-7cc395cf2f90');
 await p.wait("document.body.innerText.includes('KHÔNG GIAN ĐIỀU HÀNH GIẢI')");
 const output={};for(const id of ['4c7ce669-959b-469e-884f-7cc395cf2f90','b59b7df2-188c-45f0-8c6b-daa0c80d0889']){
  const r=await p.request('/tournaments/'+id+'/matches?limit=100&offset=0');const readiness=await p.request('/tournaments/'+id+'/fixtures/operation-readiness');
  output[id]={status:r.status,count:r.body?.items?.length,scopes:[...new Set(r.body?.items?.map(x=>x.tournamentId))],readiness};
 }
 await p.click('Biên bản & kết quả');await p.wait("!document.body.innerText.includes('Đang tải hồ sơ…')" );await p.screenshot('baseline-reports');output.text=await p.evaluate('document.body.innerText');output.buttons=await p.evaluate("[...document.querySelectorAll('button')].map(x=>({text:x.innerText,disabled:x.disabled}))");
 fs.writeFileSync(path.join(dir,'baseline.json'),JSON.stringify(output,null,2));console.log(JSON.stringify({text:output.text,scopes:Object.fromEntries(Object.entries(output).filter(([k,v])=>v.scopes).map(([k,v])=>[k,{count:v.count,scopes:v.scopes}]))}));
}finally{b?.close();await c.closePools()}})().catch(e=>{console.error(e.message);process.exitCode=1});


