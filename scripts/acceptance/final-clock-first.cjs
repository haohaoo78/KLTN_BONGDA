"use strict";
const fs=require('node:fs/promises'),path=require('node:path'),assert=require('node:assert/strict');
const {createContext}=require('../system-test-data/runtime.cjs');
async function main(){const root=path.resolve(__dirname,'../..'),file=path.join(root,'output/acceptance-20261204/E-first-half.json'),c=await createContext(root,{runId:'20261203162011685',resume:true}),report={startedAt:new Date().toISOString(),checks:[]};
 const save=()=>fs.writeFile(file,JSON.stringify(report,null,2));
 async function check(id,fn){const row={id,status:'RUNNING'};report.checks.push(row);await save();try{row.evidence=await fn();row.status='PASS';console.log('PASS '+id);}catch(e){row.status='FAIL';row.error={code:e.body?.error?.code,message:e.message};throw e;}finally{await save();}}
 try{
  const matchId=c.state.finalMatchId,base=`/matches/${matchId}`,homeId=c.state.teams.T01.id;
  const clock=async()=>(await c.api('referee08','GET',base+'/clock')).clock;
  const act=async(action,options={})=>{const current=await clock();return(await c.api('referee08','POST',base+'/clock-actions',{action,expectedVersion:current.version,...options})).clock;};
  const demo=async(action)=>{const current=await clock(),w=await c.api('referee08','GET',base+'/demo-time');return c.api('referee08','POST',base+'/demo-time',{action,expectedRevision:w.revision,expectedClockVersion:current.version});};
  const denied=async(fn,code)=>{try{await fn();assert.fail('Unexpected operation success');}catch(e){assert.equal(e.body?.error?.code,code,e.message);return {httpStatus:e.status,code};}};
  const context=await c.api('referee08','GET',base+'/referee-context');assert.equal(context.match.status,'LINEUP_CONFIRMED');assert.equal(context.clock.phase,'NOT_STARTED');
  const navigation=await c.api('referee08','GET',base+'/demo-time');
  if(Date.parse(navigation.effectiveNow)>=Date.parse(navigation.scheduledDate)-120000){if(navigation.enabled)await demo('DISABLE');await demo('PREMATCH');report.preMatchNavigation='Existing reversible Demo navigation used before the match started to arrange the early-kickoff test.';}
  await check('E01.EARLY_KICKOFF',()=>denied(()=>act('START_MATCH'),'MATCH_KICKOFF_NOT_REACHED'));
  await check('D09.READY_LOCK',async()=>{const w=await c.api('t01.captain','GET',base+'/squads/'+homeId);return denied(()=>c.api('t01.captain','PUT',base+'/squads/'+homeId,{entries:w.squad.entries,expectedRevision:w.squad.revision,submit:true}),'SQUAD_MATCH_LOCKED');});
  await check('E10.KICKOFF_NOT_AUTO',async()=>{await demo('KICKOFF');const current=await clock();assert.equal(current.phase,'NOT_STARTED');assert.equal(current.isRunning,false);return {phase:current.phase,isRunning:current.isRunning};});
  await check('E01.START',async()=>{const current=await act('START_MATCH');assert.equal(current.phase,'FIRST_HALF');assert.equal(current.isRunning,true);return {phase:current.phase,displaySeconds:current.displayElapsedSeconds};});
  await check('E03.CONTINUOUS_INTERRUPTION',async()=>{
   const before=await clock(),paused=await act('SUSPEND_PLAY',{reasonCode:'INJURY',countsTowardsAddedTime:false,note:'Nghiệm thu gián đoạn: trọng tài xác định không tính vào bù giờ.'});
   assert.equal(paused.isRunning,true);assert.equal(paused.interruption,'PLAY_SUSPENDED');
   await new Promise(resolve=>setTimeout(resolve,2100));const reloaded=await clock();assert(reloaded.elapsedSeconds>=before.elapsedSeconds+2);
   return {before:before.elapsedSeconds,afterReload:reloaded.elapsedSeconds,isRunning:reloaded.isRunning,activeInterruption:reloaded.interruptions.find(i=>!i.endedAt)};
  });
  await check('E05.NO_OVERLAP',()=>denied(()=>act('SUSPEND_PLAY',{reasonCode:'SUBSTITUTION',countsTowardsAddedTime:true}),'MATCH_PLAY_SUSPENDED'));
  await check('E04.EXCLUDED_INTERRUPTION',async()=>{const current=await act('RESUME'),last=current.interruptions.at(-1);assert(last.endedAt);assert(last.durationMilliseconds>=2000);assert.equal(last.countsTowardsAddedTime,false);assert.equal(current.interruptionSummary.addedMilliseconds,0);return {interruption:last,summary:current.interruptionSummary};});
  await check('E12.GOAL_E18.IDEMPOTENT',async()=>{
   await demo('ADVANCE_MINUTE');const current=await clock(),squad=await c.api('t01.captain','GET',base+'/squads/'+homeId),p=squad.squad.entries.find(p=>p.isStarting&&p.jerseyNumber===9);assert(p);
   const body={operationId:c.id('acceptance-20261204:final:home-goal-1'),matchId,teamId:homeId,playerId:p.playerId,eventType:'GOAL',description:'Nghiệm thu bàn thắng hợp lệ và chống ghi trùng.',phase:current.phase,periodElapsedSeconds:current.elapsedSeconds,expectedClockVersion:current.version};
   const first=(await c.api('referee08','POST','/match-events',body)).event,again=(await c.api('referee08','POST','/match-events',body)).event;assert.equal(first.id,again.id);
   const state=await c.api(null,'GET',base+'/live-state');assert.equal(state.events.filter(e=>e.id===first.id).length,1);assert.equal(state.stageScores.total.home,1);
   report.homeGoal=first;return {eventId:first.id,duplicateEventId:again.id,publicScore:state.stageScores.total};
  });
  await check('E10.PERIOD_END_DEMO',async()=>{const before=await clock();await demo('PERIOD_END');const after=await clock();assert.equal(after.phase,'FIRST_HALF');assert.equal(after.interruptions.length,before.interruptions.length);assert(after.elapsedSeconds>=25*60);return {elapsedSeconds:after.elapsedSeconds,phase:after.phase,interruptions:after.interruptions.length};});
  await check('E06.REQUIRES_DECLARATION',()=>denied(()=>act('END_PERIOD'),'ADDED_TIME_NOT_DECLARED'));
  await check('E06.ZERO_DECLARED',async()=>{const current=await act('DECLARE_ADDED_TIME',{addedTimeSeconds:0});assert(current.addedTimeDeclaredAt);assert.equal(current.addedTimeSeconds,0);return {declaredAt:current.addedTimeDeclaredAt,seconds:current.addedTimeSeconds,summary:current.interruptionSummary};});
  await check('E09.HALFTIME_GUARD',async()=>{const ended=await act('END_PERIOD');assert.equal(ended.phase,'HALF_TIME');assert.equal(ended.breakDurationSeconds,600);const rejection=await denied(()=>act('START_NEXT_PERIOD'),'CLOCK_BREAK_NOT_COMPLETE');return {phase:ended.phase,breakEndsAt:ended.breakEndsAt,breakDurationSeconds:ended.breakDurationSeconds,rejection};});
  await check('E10.HALFTIME_DEMO',async()=>{await demo('HALF_TIME_END');const current=await clock();assert.equal(current.phase,'HALF_TIME');assert.equal(current.isRunning,false);report.halftime=current;return {phase:current.phase,notAutoStarted:true,breakEndsAt:current.breakEndsAt,serverNow:current.serverNow};});
  await check('E02.CUMULATIVE_SECOND_HALF',async()=>{const current=await act('START_NEXT_PERIOD');assert.equal(current.phase,'SECOND_HALF');assert(current.displayElapsedSeconds>=25*60&&current.displayElapsedSeconds<26*60);assert.equal(current.interruptionSummary.count,0);report.secondHalf=current;return {phase:current.phase,elapsedSeconds:current.elapsedSeconds,displayElapsedSeconds:current.displayElapsedSeconds,summary:current.interruptionSummary};});
  report.passed=true;report.finishedAt=new Date().toISOString();await save();
 }catch(e){report.passed=false;await save();throw e;}finally{await c.closePools();}
}
module.exports={main};
