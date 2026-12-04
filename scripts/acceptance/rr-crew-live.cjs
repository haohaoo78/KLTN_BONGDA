"use strict";
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs/promises');
const {createContext}=require('../system-test-data/runtime.cjs');
async function main(){const root=path.resolve(__dirname,'../..'),file=path.join(root,'output/acceptance-20261204/C10-C12-crew-live.json'),c=await createContext(root,{runId:'20261203162011685',resume:true});let report;try{report=JSON.parse(await fs.readFile(file,'utf8'));}catch{report={startedAt:new Date().toISOString(),matches:[]};}const save=()=>fs.writeFile(file,JSON.stringify(report,null,2));
 async function denied(fn){try{await fn();throw Error('Operation unexpectedly accepted');}catch(e){assert.equal(e.status,403,e.message);return {status:e.status,code:e.body?.error?.code};}}
 try{
  if(report.error){(report.previousAttempts??=[]).push({error:report.error,at:new Date().toISOString()});delete report.error;}
  const tid=c.state.tournaments.TEST02.id,tour=(await c.api('btc','GET',`/tournaments/${tid}`)).tournament;
  if(tour.status==='PREPARING'){const started=(await c.api('btc','POST',`/tournaments/${tid}/operations/start`,{})).tournament;assert.equal(started.status,'IN_PROGRESS');report.organizerStart={before:tour.status,after:started.status};await save();console.log('BTC confirmed tournament operations through existing API');}
  else assert.equal(tour.status,'IN_PROGRESS');
  for(const [index,id] of ['69ef29b4-f0ce-43df-92f8-88d81228b5f8','8f52bac7-02e9-4959-bd32-1230bf3d2f74','6bc4d563-1fef-467f-8186-518f8b7c0445'].entries()){
  let row=report.matches.find(x=>x.matchId===id);if(row?.status==='PASS'){console.log('KEEP crew '+row.crewSize);continue;}if(!row){row={matchId:id,crewSize:index+2,status:'RUNNING',requests:[]};report.matches.push(row);await save();}
  const base=`/matches/${id}`,clock=async()=>(await c.api('referee01','GET',base+'/clock')).clock;let ctx=await c.api('referee01','GET',base+'/referee-context'),now=await clock();assert(ctx.preparation.ready);
  const actors=['referee01','referee02',...(index>0?['referee03']:[]),...(index>1?['referee04']:[])];for(const actor of actors){const a=await c.api(actor,'GET',base+'/referee-context');assert(a.assignment.capabilities.includes('RECORD_EVENT'));}
  if(now.phase==='NOT_STARTED'){const d=await c.api('referee01','GET',base+'/demo-time');if(!d.enabled||d.activeAction!=='KICKOFF')await c.api('referee01','POST',base+'/demo-time',{action:'KICKOFF',expectedRevision:d.revision,expectedClockVersion:now.version});const effective=await c.api('referee01','GET',base+'/demo-time');assert(Date.parse(effective.effectiveNow)>=Date.parse(effective.scheduledDate));now=await clock();await c.api('referee01','POST',base+'/clock-actions',{action:'START_MATCH',expectedVersion:now.version});}
  now=await clock();assert.equal(now.phase,'FIRST_HALF');
  if(!row.requests.length){const home=(await c.api('referee01','GET',base+'/squads/'+ctx.match.homeTeamId)).squad.entries,away=(await c.api('referee01','GET',base+'/squads/'+ctx.match.awayTeamId)).squad.entries,hs=home.filter(p=>p.isStarting&&p.position!=='GK'),as=away.filter(p=>p.isStarting&&p.position!=='GK'),bench=away.find(p=>!p.isStarting&&p.position!=='GK');assert(hs.length>=2&&as.length>=2&&bench);
   const specs=[{teamId:ctx.match.homeTeamId,playerId:hs[0].playerId,eventType:'GOAL'},{teamId:ctx.match.awayTeamId,playerId:as[0].playerId,eventType:'YELLOW_CARD'},...(index>0?[{teamId:ctx.match.homeTeamId,playerId:hs[1].playerId,eventType:'YELLOW_CARD'}]:[]),...(index>1?[{teamId:ctx.match.awayTeamId,playerId:as[1].playerId,eventType:'SUBSTITUTION_OUT',relatedPlayerId:bench.playerId}]:[])];
   row.requests=specs.map((spec,i)=>({actor:actors[i],body:{...spec,matchId:id,operationId:c.id(`acceptance:crew-live:${id}:${actors[i]}`),phase:now.phase,periodElapsedSeconds:now.elapsedSeconds,expectedClockVersion:now.version,description:'Nghiệm thu phối hợp tổ trọng tài nhiều người qua dữ liệu và API thật.'}}));await save();
  }
  // Distinct officials send their own events concurrently. Inspect every result.
  const outcomes=await Promise.allSettled(row.requests.map(r=>c.api(r.actor,'POST','/match-events',r.body)));row.outcomes=outcomes.map((o,i)=>o.status==='fulfilled'?{actor:row.requests[i].actor,event:o.value.event}:{actor:row.requests[i].actor,error:{message:o.reason.message,code:o.reason.body?.error?.code,status:o.reason.status}});await save();for(const o of outcomes){if(o.status==='rejected')throw o.reason;}
  const events=outcomes.map(o=>o.value.event);assert.equal(new Set(events.map(e=>e.id)).size,actors.length);row.permissions=[];
  for(const r of row.requests.slice(1)){row.permissions.push({actor:r.actor,editDenied:await denied(()=>c.api(r.actor,'PUT',`/match-events/${events[0].id}`,{...row.requests[0].body,operationId:c.id(`denied-edit:${id}:${r.actor}`),correctionReason:'Nghiệm thu từ chối sửa sự kiện ngoài quyền.',expectedRevision:events[0].revision??1}))});}
  const repeated=await c.api(row.requests[1].actor,'POST','/match-events',row.requests[1].body);assert.equal(repeated.event.id,events[1].id);row.idempotentEventId=repeated.event.id;
  const publicState=await c.api(null,'GET',base+'/live-state');assert.deepEqual(publicState.stageScores.total,{home:1,away:0});for(const event of events)assert.equal(publicState.events.filter(e=>e.id===event.id).length,1);
  row.actors=[];for(const actor of actors){ctx=await c.api(actor,'GET',base+'/referee-context');for(const event of events)assert(ctx.events.some(e=>e.id===event.id));row.actors.push({actor,assignment:ctx.assignment,eventIds:ctx.events.map(e=>e.id)});}
  row.score=publicState.stageScores.total;row.status='PASS';await save();console.log('PASS crew '+actors.length+': concurrent events, edit restriction, idempotency, shared score and actor synchronization');
 }
 report.passed=true;report.finishedAt=new Date().toISOString();await save();
 }catch(e){report.passed=false;report.error={message:e.message,code:e.body?.error?.code};await save();throw e;}finally{await c.closePools();}}
module.exports={main};
