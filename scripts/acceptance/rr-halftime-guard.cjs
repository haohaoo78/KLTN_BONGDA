"use strict";
const fs=require('node:fs/promises'),path=require('node:path'),assert=require('node:assert/strict');
const {createContext}=require('../system-test-data/runtime.cjs');
async function main(){const root=path.resolve(__dirname,'../..'),c=await createContext(root,{runId:'20261203162011685',resume:true});try{
 const p=`/tournaments/${c.state.tournaments.TEST02.id}`,before=await c.api('btc','GET',p+'/schedules/context');
 assert.equal(before.resources.groupTiming.halftimeBreakMinutes,6,'Negative case must still have the recorded six-minute draft');
 assert.equal(before.tournamentContext.rules.halfTimeMinutesByStage.GROUP,10,'New backend must resolve the actual match rule before this test');
 assert(before.schedules.every(s=>s.status==='DRAFT'));
 let rejection;try{await c.api('btc','POST',p+'/schedules/publish',{});assert.fail('Incorrect six-minute schedule was published');}catch(e){assert.equal(e.status,409,e.message);assert(JSON.stringify(e.body).includes('giữa hiệp'),JSON.stringify(e.body));rejection={status:e.status,body:e.body};}
 const after=await c.api('btc','GET',p+'/schedules/context');assert(after.schedules.every(s=>s.status==='DRAFT'));assert.equal(after.schedules.length,42);
 await fs.writeFile(path.join(root,'output/acceptance-20261204/C04-TEST02-halftime-publication-guard.json'),JSON.stringify({passed:true,observedAt:new Date().toISOString(),expected:10,actual:6,rejection,preservedDraftCount:after.schedules.length},null,2));console.log('PASS C04: Docker rejects six-minute break against ten-minute published rules; all42 schedules remain drafts.');
}finally{await c.closePools();}}
module.exports={main};
