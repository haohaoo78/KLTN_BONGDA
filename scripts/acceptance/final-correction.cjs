"use strict";
const fs=require('node:fs/promises'),path=require('node:path'),assert=require('node:assert/strict');
const {createContext}=require('../system-test-data/runtime.cjs');
async function main(){const root=path.resolve(__dirname,'../..'),file=path.join(root,'output/acceptance-20261204/D12-D13-correction.json'),c=await createContext(root,{runId:'20261203162011685',resume:true});
 const result={startedAt:new Date().toISOString(),checks:[],previousAttempts:[]};
 try{const old=JSON.parse(await fs.readFile(file,'utf8'));result.previousAttempts=[...(old.previousAttempts??[]),{startedAt:old.startedAt,checks:old.checks,passed:old.passed}];}catch{}
 const check=async(id,fn)=>{const row={id,status:'RUNNING'};result.checks.push(row);try{row.evidence=await fn();row.status='PASS';console.log('PASS '+id);}catch(e){row.status='FAIL';row.error={code:e.body?.error?.code,message:e.message};throw e;}finally{await fs.writeFile(file,JSON.stringify(result,null,2));}};
 try{
  const before=JSON.parse(await fs.readFile(path.join(root,'output/acceptance-20261204/D01-D10-preparation.json'),'utf8'));
  const matchId=c.state.finalMatchId,teamId=c.state.teams.T01.id,awayId=c.state.teams.T05.id,endpoint=`/matches/${matchId}/squads/${teamId}`;
  let home=await c.api('t01.captain','GET',endpoint);const away=await c.api('t05.captain','GET',`/matches/${matchId}/squads/${awayId}`);
  const player=shirt=>{const p=home.roster.players.find(p=>p.jerseyNumber===shirt);assert(p);return p;};
  if(Date.parse(home.demoTime.effectiveNow)>=Date.parse(home.demoTime.scheduledDate)){
   await check('D09.WINDOW_LOCK',async()=>{try{await c.api('t01.captain','POST',endpoint+'/field-response',{expectedRevision:home.squad.revision,choice:'ADJUSTING',accepted:true});assert.fail('Expired preparation was editable');}catch(e){assert.equal(e.body?.error?.code,'SQUAD_MATCH_LOCKED',e.message);return {httpStatus:e.status,code:e.body.error.code,effectiveNow:home.demoTime.effectiveNow};}});
   const clock=(await c.api('referee08','GET',`/matches/${matchId}/clock`)).clock;assert.equal(clock.phase,'NOT_STARTED','Never rewind a started match');
   let demo=await c.api('referee08','GET',`/matches/${matchId}/demo-time`);assert(demo.enabled);
   demo=await c.api('referee08','POST',`/matches/${matchId}/demo-time`,{action:'DISABLE',expectedRevision:demo.revision,expectedClockVersion:clock.version});
   demo=await c.api('referee08','POST',`/matches/${matchId}/demo-time`,{action:'PREMATCH',expectedRevision:demo.revision,expectedClockVersion:clock.version});
   result.preMatchDemoNavigation={reason:'The recorded expired-window test passed. Continue other preparation cases using the existing reversible pre-match Demo navigation.',phase:clock.phase,effectiveNow:demo.effectiveNow,revision:demo.revision};
   home=await c.api('t01.captain','GET',endpoint);
  }
  await check('D12.RECEIVED',async()=>{
   assert.equal(home.squad.status,'CHANGES_REQUESTED');assert(home.squad.note.includes('Lê Minh An'));assert(home.squad.note.includes('33'));assert(home.squad.note.includes('Nguyễn Minh An'));
   assert.equal(away.squad.status,'SUBMITTED');assert.equal(away.squad.revision,before.beforeCorrection.away.revision);assert.equal(away.squad.note,null);
   return {homeRevision:home.squad.revision,note:home.squad.note,awayRevision:away.squad.revision,awayUnaffected:true};
  });
  await check('D12.WRONG_TEAM_DENIED',async()=>{try{await c.api('t05.captain','PUT',endpoint,{entries:home.squad.entries,expectedRevision:home.squad.revision,submit:true});assert.fail('Another captain changed the home squad');}catch(e){assert.equal(e.status,403,e.message);return {httpStatus:e.status,code:e.body?.error?.code};}});
  await check('D13.MANDATORY_CHANGE',async()=>{try{await c.api('t01.captain','POST',endpoint+'/field-response',{expectedRevision:home.squad.revision,choice:'KEEP',accepted:true});assert.fail('Mandatory mismatch was ignored');}catch(e){assert.equal(e.body?.error?.code,'SQUAD_MANDATORY_CORRECTION',e.message);return {httpStatus:e.status,code:e.body.error.code};}});
  await c.api('t01.captain','POST',endpoint+'/field-response',{expectedRevision:home.squad.revision,choice:'ADJUSTING',accepted:true});
  home=await c.api('t01.captain','GET',endpoint);
  const entries=home.squad.entries.filter(e=>e.playerId!==player(19).id).map(e=>e.playerId===player(3).id?{...e,jerseyNumber:33}:e);
  const replacement=player(20);assert(replacement.eligible);entries.push({playerId:replacement.id,jerseyNumber:replacement.jerseyNumber,position:replacement.position,isStarting:false});
  await c.api('t01.captain','PUT',endpoint,{expectedRevision:home.squad.revision,entries,submit:true});
  const updated=await c.api('t01.captain','GET',endpoint);
  await check('D13.PRESERVE_UNCHANGED',async()=>{
   const id=player(2).id,prior=before.beforeCorrection.home.fieldChecks.find(p=>p.playerId===id),next=updated.squad.fieldChecks.find(p=>p.playerId===id);
   assert(prior&&next);assert.equal(next.status,'PRESENT_VALID');assert.equal(next.checkedAt,prior.checkedAt);return {playerId:id,checkedAt:next.checkedAt,status:next.status};
  });
  await check('D13.RECHECK_CHANGED',async()=>{const id=player(3).id;assert.equal(updated.squad.entries.find(p=>p.playerId===id).jerseyNumber,33);assert(!updated.squad.fieldChecks.some(p=>p.playerId===id));return {playerId:id,shirt:33,requiresRecheck:true};});
  await check('D13.NEW_AND_REMOVED',async()=>{assert(updated.squad.entries.some(p=>p.playerId===player(20).id));assert(!updated.squad.fieldChecks.some(p=>p.playerId===player(20).id));assert(!updated.squad.entries.some(p=>p.playerId===player(19).id));assert(!updated.squad.fieldChecks.some(p=>p.playerId===player(19).id));return {added:player(20).id,removed:player(19).id};});
  await check('D13.PROBLEM_PERSISTS',async()=>{assert.equal(updated.squad.fieldChecks.find(p=>p.playerId===player(1).id).status,'ABSENT');assert.equal(updated.squad.status,'SUBMITTED');assert.equal(updated.squad.valid,true);return {absentPlayer:player(1).id,status:updated.squad.status,revision:updated.squad.revision,stillNeedsFieldReview:true};});
  result.after=updated.squad;result.passed=true;result.finishedAt=new Date().toISOString();await fs.writeFile(file,JSON.stringify(result,null,2));
 }catch(e){result.passed=false;await fs.writeFile(file,JSON.stringify(result,null,2));throw e;}finally{await c.closePools();}
}
module.exports={main};
