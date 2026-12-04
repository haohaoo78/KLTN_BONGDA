"use strict";
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs/promises');
const {createContext}=require('../system-test-data/runtime.cjs');
async function main(){const root=path.resolve(__dirname,'../..'),c=await createContext(root,{runId:'20261203162011685',resume:true}),report={observedAt:new Date().toISOString(),checks:[]};
 const save=()=>fs.writeFile(path.join(root,'output/acceptance-20261204/C10-C12-crew-permissions.json'),JSON.stringify(report,null,2));
 try{const tid=c.state.tournaments.TEST02.id,p=`/tournaments/${tid}/referee-team`,cfg=await c.api('btc','GET',`${p}/configuration`),w=await c.api('btc','GET',`${p}/assignments`);
 const selected=[w.matches.find(m=>m.matchId==='69ef29b4-f0ce-43df-92f8-88d81228b5f8'),...cfg.configuration.overrides.map(o=>w.matches.find(m=>m.matchId===o.matchId))];
 for(const m of selected){assert.equal(m.status,'PUBLISHED');assert.equal(m.crew.length,m.positions.length);const actors=m.positions.length===2?['referee01','referee02']:m.positions.length===3?['referee01','referee02','referee03']:['referee01','referee02','referee03','referee04'];
  for(const actor of actors){const ctx=await c.api(actor,'GET',`/matches/${m.matchId}/referee-context`),a=ctx.assignment,expected=m.positions.find(p=>p.code===a.position);assert(expected);assert.deepEqual([...a.capabilities].filter(x=>x!=='READ').sort(),[...expected.capabilities].sort());
   const check={crewSize:actors.length,matchId:m.matchId,actor,position:a.position,capabilities:a.capabilities,phase:ctx.clock.phase};report.checks.push(check);
   if(!a.capabilities.includes('FINALIZE')){try{await c.api(actor,'POST',`/matches/${m.matchId}/clock-actions`,{action:'START_MATCH',expectedVersion:ctx.clock.version});throw Error('Non-final referee was allowed to start match');}catch(e){assert.equal(e.status,403,e.message);check.startDenied={httpStatus:e.status,code:e.body?.error?.code};}}
   await save();console.log('PASS crew '+actors.length+' '+actor+' '+a.position);
  }
  const after=await c.api('referee01','GET',`/matches/${m.matchId}/clock`);assert.equal(after.clock.phase,'NOT_STARTED');
 }
 report.passed=true;await save();
 }catch(e){report.passed=false;report.error={message:e.message,code:e.body?.error?.code};await save();throw e;}finally{await c.closePools();}}
module.exports={main};
