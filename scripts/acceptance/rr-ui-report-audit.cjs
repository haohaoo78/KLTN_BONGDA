"use strict";
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs/promises');
const {createContext}=require('../system-test-data/runtime.cjs');
async function main(){const root=path.resolve(__dirname,'../..'),c=await createContext(root,{runId:'20261203162011685',resume:true});try{
 const id='155389d0-959d-4048-babd-647228cb734a',base=`/matches/${id}`;
 const report=(await c.api('referee01','GET',base+'/report/manage')).report,live=await c.api(null,'GET',base+'/live-state');
 assert.equal(report.status,'APPROVED');assert.equal(live.match.status,'VERIFIED');assert.equal(report.submissionSnapshots.length,2);
 assert(!JSON.stringify(report.submissionSnapshots[0]).includes('Bổ sung lần 2 theo ý kiến'));
 assert(JSON.stringify(report.submissionSnapshots[1]).includes('Bổ sung lần 2 theo ý kiến'));
 assert(report.reviewHistory.some(r=>r.status==='REVISION_REQUIRED'&&r.reviewNote==='không'));
 assert.equal(live.result.homeScore,0);assert.equal(live.result.awayScore,0);
 const evidence={observedAt:new Date().toISOString(),matchId:id,report,result:live.result,matchStatus:live.match.status,passed:true};
 await fs.writeFile(path.join(root,'output/acceptance-20261204/C12-UI-revision-confirmation-audit.json'),JSON.stringify(evidence,null,2));
 console.log(JSON.stringify({passed:true,status:report.status,matchStatus:live.match.status,version:report.version,submissions:report.submissionSnapshots.length,reviewHistory:report.reviewHistory,result:live.result},null,2));
}finally{await c.closePools();}}
module.exports={main};
