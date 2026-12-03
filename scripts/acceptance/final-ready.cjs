"use strict";
const fs=require('node:fs/promises'),path=require('node:path'),assert=require('node:assert/strict');
const {createContext}=require('../system-test-data/runtime.cjs');
async function main(){const root=path.resolve(__dirname,'../..'),c=await createContext(root,{runId:'20261203162011685',resume:true}),report={startedAt:new Date().toISOString(),checked:[],teams:[]},file=path.join(root,'output/acceptance-20261204/D10-D13-ready.json');
 try{const matchId=c.state.finalMatchId;
  for(const key of ['T01','T05']){
   const teamId=c.state.teams[key].id,endpoint=`/matches/${matchId}/squads/${teamId}`;
   let view=await c.api('referee08','GET',endpoint);
   for(const entry of view.squad.entries){
    if(view.squad.fieldChecks.some(check=>check.playerId===entry.playerId&&check.status==='PRESENT_VALID'))continue;
    await c.api('referee08','PUT',endpoint+`/players/${entry.playerId}/field-check`,{status:'PRESENT_VALID'});
    report.checked.push({teamId,playerId:entry.playerId,status:'PRESENT_VALID'});
    console.log('Checked '+key+' shirt '+entry.jerseyNumber);
   }
   view=await c.api('referee08','GET',endpoint);assert.equal(view.squad.fieldChecks.length,view.squad.entries.length);
   assert(view.squad.fieldChecks.every(check=>check.status==='PRESENT_VALID'));
   if(!view.squad.reviewedAt)await c.api('referee08','POST',endpoint+'/review',{expectedRevision:view.squad.revision,action:'APPROVE',note:'Nghiệm thu: đã đối chiếu từng cầu thủ thực tế và xử lý yêu cầu điều chỉnh.'});
   view=await c.api('referee08','GET',endpoint);assert(view.squad.reviewedAt);assert(view.squad.valid);
   report.teams.push({key,teamId,entries:view.squad.entries,checks:view.squad.fieldChecks,revision:view.squad.revision,reviewedAt:view.squad.reviewedAt});
   await fs.writeFile(file,JSON.stringify(report,null,2));
  }
  const context=await c.api('referee08','GET',`/matches/${matchId}/referee-context`);
  assert.equal(context.match.status,'LINEUP_CONFIRMED');assert.equal(context.clock.phase,'NOT_STARTED');
  report.result={matchStatus:context.match.status,clockPhase:context.clock.phase,notAutoStarted:true,ready:context.preparation.ready};assert.equal(report.result.ready,true);
  report.passed=true;report.finishedAt=new Date().toISOString();await fs.writeFile(file,JSON.stringify(report,null,2));console.log('PASS D10-D13 both teams verified; match did not auto-start.');
 }catch(e){report.passed=false;report.error={code:e.body?.error?.code,message:e.message};await fs.writeFile(file,JSON.stringify(report,null,2));throw e;}finally{await c.closePools();}}
module.exports={main};
