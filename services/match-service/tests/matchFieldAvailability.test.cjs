const test=require('node:test');
const assert=require('node:assert/strict');
const {matchFieldAvailability}=require('../dist/services/matchFieldAvailability');

test('only starters confirmed present remain active at kickoff',async()=>{
 const players=[
  {playerId:'present',isStarting:true},
  {playerId:'absent',isStarting:true},
  {playerId:'unchecked',isStarting:true},
  {playerId:'substitute',isStarting:false},
 ];
 const client={query:async(sql,params)=>{
  assert.match(sql,/match_player_field_checks/);assert.deepEqual(params,['match']);
  return{rows:[{player_id:'present',status:'PRESENT_VALID'},{player_id:'absent',status:'ABSENT'}]};
 }};
 const result=await matchFieldAvailability(client,'match',players);
 assert.deepEqual(result.players.map(player=>player.isStarting),[true,false,false,false]);
 assert.equal(result.present.has('present'),true);
 assert.equal(result.present.has('absent'),false);
 assert.equal(result.statuses.get('absent'),'ABSENT');
});
