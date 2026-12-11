"use strict";
const test=require('node:test'),assert=require('node:assert/strict');
const {drainBatch,checkRuntime}=require('./organization-outbox-drain.cjs');
const userIds=Array.from({length:524},(_,i)=>`00000000-0000-5000-8000-${String(i).padStart(12,'0')}`);
const command={namespace:'sanco-official-demo-v2',runId:'test-run',seedAuthorized:'OFFICIAL_RESET_COMPLETED_EMAIL_DISABLED',userIds};
const env={SFL_OFFICIAL_SEED_NAMESPACE:command.namespace,SFL_OFFICIAL_SEED_RUN_ID:command.runId,SFL_DATA_MODE:'demo',
 SFL_OFFICIAL_SEED_TARGETS:'{"sfl_team":"sfl_demo_team"}',DATABASE_URL:'postgresql://unused@localhost:1/sfl_demo_team'};
function fixture({outside=0,pending=0,error}={}){
 const calls={batch:[],closed:0,queries:[]};
 const load=()=>({pool:{query:async(sql,params)=>{calls.queries.push({sql,params});assert.doesNotMatch(sql,/\b(?:DELETE|UPDATE|INSERT|TRUNCATE)\b/i);return {rows:[sql.includes('ANY(')?{count:outside}:{pending,delivered:1628-pending}]};}},processBatch:async limit=>{calls.batch.push(limit);if(error)throw error;},close:async()=>{calls.closed++;}});
 return{calls,load};
}
test('seed drain executes the existing worker and only reads its actual completion',async()=>{
 const {calls,load}=fixture();const result=await drainBatch(command,env,load);
 assert.deepEqual(calls.batch,[100]);assert.equal(result.pending,0);assert.equal(result.delivered,1628);assert.equal(calls.closed,1);assert.deepEqual(calls.queries[0].params,[userIds]);
});
test('delayed and processing work remains pending, not falsely marked delivered',async()=>{
 const {calls,load}=fixture({pending:8});const result=await drainBatch(command,env,load);assert.equal(result.pending,8);assert.equal(calls.closed,1);
});
test('non-fixture work prevents draining before the worker is invoked',async()=>{
 const {calls,load}=fixture({outside:1});await assert.rejects(drainBatch(command,env,load),/outside the authorized seed/);assert.deepEqual(calls.batch,[]);assert.equal(calls.closed,1);
});
test('worker failures propagate and release connections',async()=>{
 const {calls,load}=fixture({error:Error('upstream unavailable')});await assert.rejects(drainBatch(command,env,load),/upstream unavailable/);assert.equal(calls.closed,1);
});
test('missing authorization, run mismatch or wrong database never loads business modules',async()=>{
 for(const [c,e]of[[{...command,seedAuthorized:'NO'},env],[command,{...env,SFL_OFFICIAL_SEED_RUN_ID:'other'}],[command,{...env,DATABASE_URL:'postgresql://unused@localhost:1/other'}],[{...command,userIds:userIds.slice(1)},env]])await assert.rejects(drainBatch(c,e,()=>{throw Error('must not load');}),err=>err.code==='ERR_ASSERTION');
});
test('pre-reset probe reads the real schema without processing or sending any work',async()=>{
 let closed=0;
 const result=await checkRuntime(()=>({pool:{query:async sql=>{assert.doesNotMatch(sql,/\b(?:DELETE|UPDATE|INSERT|TRUNCATE)\b/i);return{rows:[{database:'sfl_demo_team',pending:8}]};}},processBatch:()=>{throw Error('probe must never process work');},close:async()=>{closed++;}}),env);
 assert.equal(result.pending,8);assert.equal(result.readOnly,true);assert.equal(result.workerAvailable,true);assert.equal(closed,1);
});
test('pre-reset probe rejects absent compiled worker and wrong database, releasing connections',async()=>{
 for(const [processBatch,database]of[[undefined,'sfl_demo_team'],[()=>{},'sfl_team']]){
  let closed=0;await assert.rejects(checkRuntime(()=>({pool:{query:async()=>({rows:[{database,pending:0}]})},processBatch,close:async()=>{closed++;}}),env));assert.equal(closed,1);
 }
});
