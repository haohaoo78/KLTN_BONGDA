"use strict";
const fs=require('node:fs/promises'),path=require('node:path'),assert=require('node:assert/strict');
const {createContext}=require('../system-test-data/runtime.cjs');
async function main(){const root=path.resolve(__dirname,'../..'),c=await createContext(root,{runId:'20261203162011685',resume:true});try{
 const tournamentId=c.state.tournaments.TEST04.id,matchId=c.state.finalMatchId;
 const workspace=await c.api('btc','GET',`/tournaments/${tournamentId}/referee-team/assignments`),row=workspace.matches.find(r=>r.matchId===matchId);
 assert.equal(row.status,'PUBLISHED');assert(row.publication);assert.equal(row.slots.length,1);
 assert.equal(row.slots[0].refereeId,c.state.accounts.referee08.userId??c.state.accounts.referee08.id);
 const workflow=(await c.api('btc','GET',`/tournaments/${tournamentId}/workflow-state`)).workflow;
 assert.equal(workflow.currentStep,7);
 const context=await c.api('referee08','GET',`/matches/${matchId}/referee-context`);
 const checks=[];
 for(const key of ['referee07','t01.captain','t01.player08','viewer01']){
  try{await c.api(key,'POST',`/matches/${matchId}/clock-actions`,{action:'START_MATCH',expectedVersion:0});throw Error('Unexpected clock access: '+key);}
  catch(e){assert([403,404].includes(e.status),'Expected role/ownership rejection for '+key+': '+e.status);checks.push({actor:key,status:e.status,code:e.body?.error?.code});}
 }
 const publicState=await c.api(null,'GET',`/matches/${matchId}/live-state`);
 const out={observedAt:new Date().toISOString(),matchId,tournamentId,publication:{status:row.status,refereeId:row.slots[0].refereeId,workflowStep:workflow.currentStep},refereeContextKeys:Object.keys(context),checks,publicStateKeys:Object.keys(publicState),case:'C08',result:'PASS'};
 await fs.writeFile(path.join(root,'output/acceptance-20261204/C08-publication.json'),JSON.stringify(out,null,2));console.log(JSON.stringify(out));
}finally{await c.closePools();}}
if(require.main===module)main().catch(e=>{console.error(e.message);process.exitCode=1;});
module.exports={main};
