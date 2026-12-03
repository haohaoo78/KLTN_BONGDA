"use strict";
const fs=require('node:fs/promises'),path=require('node:path'),assert=require('node:assert/strict');
const {createContext}=require('../system-test-data/runtime.cjs');
async function main(){const root=path.resolve(__dirname,'../..'),file=path.join(root,'output/acceptance-20261204/E-second-half.json'),c=await createContext(root,{runId:'20261203162011685',resume:true}),report={startedAt:new Date().toISOString(),checks:[]};
 const save=()=>fs.writeFile(file,JSON.stringify(report,null,2));
 async function check(id,fn){const row={id,status:'RUNNING'};report.checks.push(row);await save();try{row.evidence=await fn();row.status='PASS';console.log('PASS '+id);}catch(e){row.status='FAIL';row.error={code:e.body?.error?.code,message:e.message};throw e;}finally{await save();}}
 try{
  const matchId=c.state.finalMatchId,base=`/matches/${matchId}`,homeId=c.state.teams.T01.id,awayId=c.state.teams.T05.id;
  const clock=async()=>(await c.api('referee08','GET',base+'/clock')).clock;
  const act=async(action,options={})=>{const now=await clock();return(await c.api('referee08','POST',base+'/clock-actions',{action,expectedVersion:now.version,...options})).clock;};
  const demo=async(action)=>{const now=await clock(),d=await c.api('referee08','GET',base+'/demo-time');return c.api('referee08','POST',base+'/demo-time',{action,expectedRevision:d.revision,expectedClockVersion:now.version});};
  const squads={};for(const [key,id]of [['T01',homeId],['T05',awayId]])squads[key]=await c.api('referee08','GET',base+'/squads/'+id);
  const player=(key,shirt)=>{const p=squads[key].roster.players.find(p=>p.jerseyNumber===shirt);assert(p);return p.id;};
  const event=async(name,key,shirt,eventType,extra={})=>{const now=await clock();return(await c.api('referee08','POST','/match-events',{operationId:c.id('acceptance-20261204:final:'+name),matchId,teamId:key==='T01'?homeId:awayId,playerId:player(key,shirt),eventType,phase:now.phase,periodElapsedSeconds:now.elapsedSeconds,expectedClockVersion:now.version,description:'Nghiệm thu diễn biến trận đấu qua API trọng tài hiện hành.',...extra})).event;};
  const denied=async(fn,code)=>{try{await fn();assert.fail('Unexpected operation success');}catch(e){assert.equal(e.body?.error?.code,code,e.message);return {httpStatus:e.status,code};}};
  assert.equal((await clock()).phase,'SECOND_HALF');
  await check('E13.SUBSTITUTION',async()=>{const out=await event('substitution-1','T01',5,'SUBSTITUTION_OUT',{relatedPlayerId:player('T01',16)});const state=await c.api(null,'GET',base+'/live-state');assert(state.events.some(e=>e.playerId===player('T01',16)&&e.eventType==='SUBSTITUTION_IN'));assert(state.lineups.find(p=>p.playerId===player('T01',5)).isStarting);assert(!state.lineups.find(p=>p.playerId===player('T01',16)).isStarting);return {outgoing:out.playerId,incoming:player('T01',16),officialStartingLineupPreserved:true};});
  await check('E12.AWAY_GOAL',async()=>{const goal=await event('away-goal-1','T05',9,'GOAL'),state=await c.api(null,'GET',base+'/live-state');assert.deepEqual(state.stageScores.total,{home:1,away:1});return {eventId:goal.id,score:state.stageScores.total};});
  await check('E14.SECOND_YELLOW',async()=>{const yellow=await event('yellow-1','T01',4,'YELLOW_CARD'),second=await event('second-yellow','T01',4,'SECOND_YELLOW_CARD');return {playerId:player('T01',4),firstYellow:yellow.id,secondYellow:second.id};});
  await check('E14.DIRECT_RED',async()=>{const red=await event('direct-red','T01',6,'RED_CARD');return {playerId:player('T01',6),eventId:red.id};});
  await check('E07.COUNTED_INTERRUPTION',async()=>{await act('SUSPEND_PLAY',{reasonCode:'DISCIPLINE',countsTowardsAddedTime:true,note:'Nghiệm thu ghi nhận thời gian thực bị mất, không cộng giây cố định.'});await new Promise(resolve=>setTimeout(resolve,2100));const current=await act('RESUME');assert(current.interruptionSummary.addedMilliseconds>=2000);assert.equal(current.interruptionSummary.suggestedMinutes,Math.ceil(current.interruptionSummary.addedMilliseconds/60000));return current.interruptionSummary;});
  await check('E07.ANNOUNCE_OVERRIDE',async()=>{await demo('PERIOD_END');const current=await act('DECLARE_ADDED_TIME',{addedTimeSeconds:120});assert.equal(current.addedTimeSeconds,120);assert(current.addedTimeDeclaredAt);return {officialSeconds:current.addedTimeSeconds,suggestedMinutes:current.interruptionSummary.suggestedMinutes,displaySeconds:current.displayElapsedSeconds};});
  await check('E07.MINIMUM_ADDED_TIME',()=>denied(()=>act('END_PERIOD'),'CLOCK_PERIOD_NOT_COMPLETE'));
  await check('E08.INTERRUPTION_DURING_ADDED_TIME',async()=>{await act('SUSPEND_PLAY',{reasonCode:'SUBSTITUTION',countsTowardsAddedTime:true,note:'Gián đoạn thực tế trong bù giờ.'});await new Promise(resolve=>setTimeout(resolve,2100));const current=await act('RESUME');assert.equal(current.addedTimeSeconds,120);assert.equal(current.interruptionSummary.count,2);return {summary:current.interruptionSummary,officialSeconds:current.addedTimeSeconds};});
  await check('E08.DECLARATION_IMMUTABLE',()=>denied(()=>act('DECLARE_ADDED_TIME',{addedTimeSeconds:180}),'ADDED_TIME_ALREADY_DECLARED'));
  await check('E08.OVERRUN_NOT_AUTO_ENDED',async()=>{await demo('PERIOD_END');await demo('ADVANCE_MINUTE');const current=await clock();assert.equal(current.phase,'SECOND_HALF');assert.equal(current.isRunning,true);assert(current.displayElapsedSeconds>=53*60);assert.equal(current.addedTimeSeconds,120);return {phase:current.phase,isRunning:current.isRunning,displaySeconds:current.displayElapsedSeconds,announcedSeconds:current.addedTimeSeconds};});
  await check('E17.KNOCKOUT_TIE_REQUIRES_WINNER',async()=>{await act('END_PERIOD');assert.equal((await clock()).phase,'REGULATION_COMPLETE');return denied(()=>act('END_MATCH'),'MATCH_WINNER_REQUIRED');});
  await check('E17.SHOOTOUT_SETUP',async()=>{
   await act('START_PENALTIES');const w=await c.api('referee08','GET',base+'/shootout');assert(!w.current);assert.equal(w.issues.length,0);
   const home=w.candidates.filter(p=>p.teamId===homeId),away=w.candidates.filter(p=>p.teamId===awayId),n=Math.min(home.length,away.length),keepers={[homeId]:player('T01',2),[awayId]:player('T05',2)};
   assert.equal(home.length,5,'Two sent-off players cannot take part');assert.equal(away.length,7);
   const choose=rows=>[rows.find(p=>p.position==='GK'),...rows.filter(p=>p.position!=='GK')].slice(0,n).map(p=>{assert(p);return p.playerId;});
   const now=await clock();await c.api('referee08','POST',base+'/shootout/actions',{action:'SETUP',operationId:c.id('acceptance-20261204:final:shootout-setup'),expectedVersion:0,expectedClockVersion:now.version,firstTeamId:homeId,eligiblePlayerIds:[...choose(home),...choose(away)],keepers});
   return {homeCandidates:home.length,awayCandidates:away.length,equalizedPlayersPerTeam:n,keepers};
  });
  await check('E17.SHOOTOUT_KICKS',async()=>{
   const scored=[true,true,true,true,true,true,true,false,false,false];
   for(let turn=0;turn<10;turn++){const w=await c.api('referee08','GET',base+'/shootout');if(w.current.winnerTeamId)break;const current=await clock();await c.api('referee08','POST',base+'/shootout/actions',{action:'KICK',operationId:c.id('acceptance-20261204:final:kick-'+turn),expectedVersion:w.current.version,expectedClockVersion:current.version,playerId:w.current.nextPlayerIds[0],scored:scored[turn]});console.log('Shootout turn '+(turn+1));}
   const w=await c.api('referee08','GET',base+'/shootout');assert.equal(w.current.winnerTeamId,homeId);assert.deepEqual(w.current.score,{home:4,away:3});report.shootout=w.current;return {score:w.current.score,winnerTeamId:w.current.winnerTeamId,attempts:w.current.attempts.length};
  });
  await check('E17.FINISH_FIELD',async()=>{await act('END_PERIOD');const context=await c.api('referee08','GET',base+'/referee-context');assert.equal(context.match.status,'FINISHED');assert.equal(context.clock.phase,'ENDED');report.contextAfter=context;return {status:context.match.status,phase:context.clock.phase,notYetAnOfficialApprovedReport:true};});
  report.passed=true;report.finishedAt=new Date().toISOString();await save();
 }catch(e){report.passed=false;await save();throw e;}finally{await c.closePools();}
}
module.exports={main};
