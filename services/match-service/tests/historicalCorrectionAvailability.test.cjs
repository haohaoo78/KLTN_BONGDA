const {test}=require('node:test'),assert=require('node:assert/strict');
const {matchFieldAvailability}=require('../dist/services/matchFieldAvailability');
const players=[{playerId:'p',isStarting:true},{playerId:'bench',isStarting:false}];
test('ordinary event operations never infer presence from historical lineups',async()=>{
 let calls=0;const q={query:async()=>{calls++;return{rows:[]};}};
 const result=await matchFieldAvailability(q,'m',players);assert.equal(calls,1);assert.equal(result.present.size,0);assert.equal(result.players[0].isStarting,false);
});
test('reviewed correction can read an existing approved legacy lineup without writing field checks',async()=>{
 const queries=[];const q={query:async sql=>{queries.push(sql);assert.match(sql,/^\s*SELECT/i);return{rows:queries.length===1?[]:[{player_id:'p'}]};}};
 const result=await matchFieldAvailability(q,'m',players,true);assert(result.present.has('p'));assert.equal(result.players[0].isStarting,true);assert.equal(result.players[1].isStarting,false);assert.match(queries[1],/report.status='APPROVED'/);assert.match(queries[1],/confirmed_at IS NOT NULL/);
});
test('a recorded absence or ineligibility cannot be overridden by historical correction fallback',async()=>{
 for(const status of ['ABSENT','INELIGIBLE','MISMATCH']){let calls=0;const q={query:async()=>{calls++;return{rows:[{player_id:'p',status}]};}};
  const result=await matchFieldAvailability(q,'m',players,true);assert.equal(calls,1);assert(!result.present.has('p'));assert.equal(result.players[0].isStarting,false);
 }
});
test('missing signed legacy evidence remains unconfirmed in a reviewed correction',async()=>{
 const result=await matchFieldAvailability({query:async()=>({rows:[]})},'m',players,true);assert.equal(result.present.size,0);assert.equal(result.players[0].isStarting,false);
});
