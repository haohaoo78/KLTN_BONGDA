const test=require('node:test'),assert=require('node:assert/strict');
process.env.DATABASE_URL='postgresql://unused@127.0.0.1:1/unit';
const {readDrawRegulationSnapshot}=require('../dist/repositories/drawRegulationSnapshotRepository');

test('live draw publication captures the official rules and ordered ranking criteria using its transaction',async()=>{
 const snapshot=await readDrawRegulationSnapshot({query:async(sql,args)=>{
  assert.match(sql,/FOR SHARE OF t,r/);assert.match(sql,/regulation_versions/);assert.deepEqual(args,['t']);
  return {rows:[{competition_format:'GROUP_AND_KNOCKOUT',ranking_criteria:['POINTS','GOAL_DIFFERENCE'],rules:{tournament_id:'t',published_version:3,published_at:'2026-01-01',updated_at:'2026-01-02',published_by:'actor',points_for_win:5,points_for_draw:2,points_for_loss:0,advancing_teams_per_group:2,round_robin_legs:2,competition_config:{thirdPlaceMatch:true}}}]};
 }},'t');
 assert.equal(snapshot.regulationVersion,3);assert.equal(snapshot.competitionFormat,'GROUP_AND_KNOCKOUT');
 assert.deepEqual(snapshot.rankingCriteria,['POINTS','GOAL_DIFFERENCE']);assert.equal(snapshot.rules.pointsForWin,5);
 assert.equal(snapshot.rules.roundRobinLegs,2);assert.equal(snapshot.rules.competitionConfig.thirdPlaceMatch,true);
 assert.equal(snapshot.rules.publishedVersion,3);assert(!('tournamentId'in snapshot.rules));assert(!('updatedAt'in snapshot.rules));
});

test('missing or unpublished official rules cannot produce a published draw snapshot',async()=>{
 await assert.rejects(()=>readDrawRegulationSnapshot({query:async()=>({rows:[]})},'t'),e=>e.statusCode===409||e.code==='DRAW_REGULATION_REQUIRED');
});

test('the final live pick persists its regulation snapshot with the published draw config',async()=>{
 const db=require('../dist/lib/db'),draws=require('../dist/repositories/drawWorkflowRepository'),time=require('../dist/services/tournamentTime');
 const originals=[db.getPool,draws.getLatestDrawVersion,time.tournamentNow];let stored,committed=false,released=false;
 const now=new Date(),session={id:'s',tournament_id:'t',created_by:'actor',method:'RANDOM',status:'LIVE',total_picks:1,revealed_count:0,hidden_plan:{groups:[{name:'A',maxTeams:2,assignments:[{teamId:'a',position:1,seedGroup:null},{teamId:'b',position:2,seedGroup:null}]}],drawOrder:[{groupIndex:0,groupName:'A',teamId:'b',position:2,seedGroup:null}]},created_at:now,scheduled_at:now,completed_at:null,finalized_at:null};
 const q=async(sql,args=[])=>{
  if(sql==='COMMIT'){committed=true;return {rows:[]}}
  if(/SELECT \* FROM tournament_live_draw_sessions/.test(sql))return {rows:[session],rowCount:1};
  if(/SELECT status FROM tournaments/.test(sql))return {rows:[{status:'ROSTER_LOCKED'}],rowCount:1};
  if(/SELECT team_id FROM tournament_registration_reservations/.test(sql))return {rows:[{team_id:'a'},{team_id:'b'}]};
  if(/SELECT t.competition_format/.test(sql))return {rows:[{competition_format:'GROUP_AND_KNOCKOUT',ranking_criteria:['POINTS'],rules:{published_version:2,points_for_win:4,round_robin_legs:1}}]};
  if(/INSERT INTO tournament_draw_versions/.test(sql)){stored=JSON.parse(args[3]);return {rows:[{id:'d'}]}}
  if(/INSERT INTO tournament_draw_groups/.test(sql))return {rows:[{id:'g'}]};
  if(/UPDATE tournament_live_draw_sessions SET revealed_count/.test(sql))return {rows:[{...session,revealed_count:1,status:'FINALIZED',completed_at:now,finalized_at:now}]};
  return {rows:[],rowCount:0};
 };
 db.getPool=()=>({connect:async()=>({query:q,release(){released=true}})});
 time.tournamentNow=async()=>now;draws.getLatestDrawVersion=async()=>({id:'d',status:'PUBLISHED',config:stored});
 try{const {advanceLiveDraw}=require('../dist/repositories/liveDrawRepository');const out=await advanceLiveDraw('t',0,'actor','key');
  assert(committed&&released);assert.equal(out.draw.config.fixtureRegulationSnapshot.regulationVersion,2);
  assert.equal(stored.fixtureRegulationSnapshot.rules.pointsForWin,4);assert.equal(stored.groups[0].assignments.length,2);
 }finally{[db.getPool,draws.getLatestDrawVersion,time.tournamentNow]=originals}
});
