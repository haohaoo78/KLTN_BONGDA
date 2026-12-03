const path=require('node:path');
(async()=>{const root=process.cwd(),c=await require('../scripts/system-test-data/runtime.cjs').createContext(root,{runId:'20261203035233710',resume:true});let browser;try{
c.manifest=require('../scripts/system-test-data/manifest.cjs').buildManifest(root,{baseDate:c.state.baseDate});
browser=await require('../scripts/system-test-data/demo-browser.cjs').prepareDemoBrowser(c,{screenshotsOnly:true,actorKeys:['t01.captain','t01.player08']});
const result=await browser.capture('on');if(!result.passed)throw Error('Loaded screenshots failed');
console.log(JSON.stringify({passed:result.passed,screenshots:result.actors.map(a=>a.screenshot)}));
}finally{if(browser)await browser.close();await c.closePools();}})().catch(e=>{console.error(e.message);process.exitCode=1});
