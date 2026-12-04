"use strict";
const fs=require('node:fs/promises'),path=require('node:path'),assert=require('node:assert/strict');
const {createContext}=require('../system-test-data/runtime.cjs');
const {ensureOperationBindings}=require('../system-test-data/operation-bindings.cjs');
async function main(){
 const root=path.resolve(__dirname,'../..'),c=await createContext(root,{runId:'20261203162011685',resume:true}),result={observedAt:new Date().toISOString(),tournaments:[]};
 try{for(const key of ['TEST02','TEST04']){
  const tid=c.state.tournaments[key].id,before=(await c.api('btc','GET',`/tournaments/${tid}`)).tournament;
  const bindings=await ensureOperationBindings(c,tid);assert.equal(bindings.appliedMatchIds.length,0,'Already applied rules must not be written again');
  const after=(await c.api('btc','GET',`/tournaments/${tid}`)).tournament;assert.equal(after.status,before.status);
  const standings=key==='TEST02'?await c.api('btc','GET',`/tournaments/${tid}/fixtures/group-standings`):null;
  result.tournaments.push({key,tournamentId:tid,status:after.status,bindings,standings});console.log('PASS '+key+' existing bindings preserved; no reset/replay');
 }result.passed=true;await fs.writeFile(path.join(root,'output/acceptance-20261204/C03-script-rules-recheck.json'),JSON.stringify(result,null,2));}finally{await c.closePools();}
}
module.exports={main};
