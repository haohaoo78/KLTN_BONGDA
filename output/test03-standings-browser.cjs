const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {createContext}=require('../scripts/system-test-data/runtime.cjs');
(async()=>{const ctx=await createContext(process.cwd(),{runId:'20261203035233710',resume:true});let browser;try{
 const login=async email=>{const r=await fetch('http://localhost:8080/api/auth/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email,password:ctx.password})});assert(r.ok);await r.body?.cancel();return r.headers.getSetCookie().map(v=>v.split(';')[0]).join('; ')};
 const driver={exports:{}};new Function('require','module','exports',fs.readFileSync('output/preparation-browser.cjs','utf8'))(n=>n==='./preparation-audit.cjs'?{login,dir:path.resolve('output')}:require(n),driver,driver.exports);
 browser=await driver.exports.browser();const p=await browser.page(ctx.manifest.accounts.find(a=>a.key==='btc').email,'/btc?section=managedTournaments&manageTournament=4c7ce669-959b-469e-884f-7cc395cf2f90');
 await p.wait("!!document.querySelector('[aria-label=\"Sơ đồ thi đấu chính thức\"]')");
 await p.wait("document.querySelector('[aria-label=\"Sơ đồ thi đấu chính thức\"]').innerText.includes('Bảng D')");
 const text=await p.evaluate('document.body.innerText');assert(!text.includes('Chưa có phiên bản điều lệ chính thức để tính bảng xếp hạng.'));
 await p.evaluate("document.querySelector('[aria-label=\"Sơ đồ thi đấu chính thức\"]').scrollIntoView({block:'start'})");await p.screenshot('test03-step4-fixed');
 fs.writeFileSync('output/test03-standings-ui.json',JSON.stringify({passed:true,missingOfficialRules:false,headToHeadPolicyWarning:text.includes('Điều lệ chưa xác định nội dung tiêu chí đối đầu.'),url:'/btc?section=managedTournaments&manageTournament=4c7ce669-959b-469e-884f-7cc395cf2f90',verifiedAt:new Date().toISOString()},null,2));console.log('TEST03 Step 4 browser verification passed');
}finally{browser?.close();await ctx.closePools()}})().catch(e=>{console.error(e.message);process.exitCode=1});
