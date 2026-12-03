"use strict";
const fs=require('node:fs/promises'),path=require('node:path'),assert=require('node:assert/strict');
const {createContext}=require('../system-test-data/runtime.cjs');
async function main(){const root=path.resolve(__dirname,'../..'),file=path.join(root,'output/acceptance-20261204/D01-D10-preparation.json');
 const c=await createContext(root,{runId:'20261203162011685',resume:true});
 let report;try{report=JSON.parse(await fs.readFile(file,'utf8'));}catch{report={startedAt:new Date().toISOString(),checks:[]};}
 const save=()=>fs.writeFile(file,JSON.stringify(report,null,2));
 async function check(id,fn){if(report.checks.some(r=>r.id===id&&r.status==='PASS')){console.log('KEEP '+id);return;}
  const row={id,status:'RUNNING'};report.checks.push(row);await save();try{row.evidence=await fn();row.status='PASS';console.log('PASS '+id);}catch(e){row.status='FAIL';row.error={code:e.body?.error?.code,message:e.message};throw e;}finally{await save();}}
 try{
  const matchId=c.state.finalMatchId,homeId=c.state.teams.T01.id,awayId=c.state.teams.T05.id;
  const workspace=(key,id)=>c.api(key,'GET',`/matches/${matchId}/squads/${id}`);
  let home=await workspace('t01.captain',homeId),away=await workspace('t05.captain',awayId);
  assert.equal(home.squad.status,'SUBMITTED');assert.equal(away.squad.status,'SUBMITTED');
  const player=(shirt)=>{const p=home.roster.players.find(p=>p.jerseyNumber===shirt);assert(p,'Roster shirt '+shirt);return p;};
  await check('D07.UPDATE',async()=>{
   const entries=home.squad.entries.filter(e=>e.playerId!==player(20).id);
   await c.api('t01.captain','PUT',`/matches/${matchId}/squads/${homeId}`,{entries,expectedRevision:home.squad.revision,submit:true});
   home=await workspace('t01.captain',homeId);assert.equal(home.squad.entries.length,16);return {revision:home.squad.revision,players:16,availableReplacement:player(20).id};
  });
  await check('D01.API',async()=>{
   try{await c.api('referee08','PUT',`/matches/${matchId}/squads/${homeId}/players/${player(2).id}/field-check`,{status:'PRESENT_VALID'});assert.fail('Early field check accepted');}
   catch(e){assert.equal(e.body?.error?.code,'SQUAD_FIELD_CHECK_NOT_OPEN',e.message);return {httpStatus:e.status,code:e.body.error.code};}
  });
  await check('D10.OPEN',async()=>{
   const demo=await c.api('referee08','GET',`/matches/${matchId}/demo-time`),clock=(await c.api('referee08','GET',`/matches/${matchId}/clock`)).clock;
   assert.equal(clock.phase,'NOT_STARTED');
   if(demo.activeAction!=='PREMATCH')await c.api('referee08','POST',`/matches/${matchId}/demo-time`,{action:'PREMATCH',expectedRevision:demo.revision,expectedClockVersion:clock.version});
   const current=(await c.api('referee08','GET',`/matches/${matchId}/clock`)).clock;assert.equal(current.phase,'NOT_STARTED');return {phase:current.phase,matchDidNotAutoStart:true};
  });
  for(const [shirt,status,reason] of [[2,'PRESENT_VALID',null],[19,'PRESENT_VALID',null],[3,'MISMATCH','Số áo tại sân là 33, khác số 3 trên danh sách đã gửi.'],[1,'ABSENT','Thủ môn dự bị chưa có mặt tại sân; không yêu cầu tự động thay người.']]){
   await check('D10.PLAYER.'+shirt,async()=>{await c.api('referee08','PUT',`/matches/${matchId}/squads/${homeId}/players/${player(shirt).id}/field-check`,{status,...(reason?{reason}:{})});return {playerId:player(shirt).id,shirt,status,reason};});
  }
  await check('D10.SEPARATE_TEAMS',async()=>{
   home=await workspace('t01.captain',homeId);away=await workspace('t05.captain',awayId);
   assert.equal(away.squad.fieldChecks.length,0);assert.equal(home.squad.fieldChecks.length,4);
   report.beforeCorrection={home:home.squad,away:away.squad};return {homeChecked:4,homeUnchecked:home.squad.entries.length-4,awayChecked:0};
  });
  report.passed=true;report.finishedAt=new Date().toISOString();await save();
 }catch(e){report.passed=false;await save();throw e;}finally{await c.closePools();}
}
module.exports={main};
