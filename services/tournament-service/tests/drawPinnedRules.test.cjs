const test=require('node:test'),assert=require('node:assert/strict');
process.env.DATABASE_URL='postgresql://unused@127.0.0.1:1/unit';
const {readDrawRegulationSnapshot}=require('../dist/repositories/drawRegulationSnapshotRepository');
test('draw snapshot freezes only the published supplement matching its base',async()=>{
 const snapshot=await readDrawRegulationSnapshot({query:async(sql)=>{
  assert.match(sql,/o.status='PUBLISHED'/);assert.match(sql,/o.base_regulation_version=r.published_version/);
  assert.match(sql,/ORDER BY o.revision DESC LIMIT 1/);
  return {rows:[{competition_format:'ROUND_ROBIN',ranking_criteria:['POINTS','HEAD_TO_HEAD'],rules:{published_version:2},operation_rules:{id:'pinned',baseRegulationVersion:2,revision:3,rules:{values:{headToHeadPolicy:'POINTS'}}}}]};
 }},'tour');
 assert.equal(snapshot.operationRulesSnapshot.id,'pinned');assert.equal(snapshot.operationRulesSnapshot.rules.values.headToHeadPolicy,'POINTS');
});
test('rule source uses the pinned version rather than the latest published supplement',async()=>{
 const db=require('../dist/lib/db'),old=db.getPool;let requested;
 db.getPool=()=>({query:async(sql,args)=>{
  if(sql.includes('FROM tournament_draw_versions'))return {rowCount:1,rows:[{football_format:7,config:{fixtureRegulationSnapshot:{regulationVersion:1,competitionFormat:'ROUND_ROBIN',rules:{},operationRulesSnapshot:{id:'pinned'}}}}]};
  requested=args[1];return {rowCount:1,rows:[{id:args[1],tournament_id:'tour',base_regulation_version:1,revision:2,status:'PUBLISHED',rules:{values:{}},created_at:new Date(),published_at:new Date()}]};
 }});
 try{const r=await require('../dist/repositories/matchOperationRulesRepository').readMatchRulesSource('tour','draw',null);assert.equal(requested,'pinned');assert.equal(r.supplement.id,'pinned');
 const override=await require('../dist/repositories/matchOperationRulesRepository').readMatchRulesSource('tour','draw','explicit');assert.equal(override.supplement.id,'explicit');}finally{db.getPool=old;}
});
test('old draws without a pinned version remain unknown instead of adopting current rules',async()=>{
 const db=require('../dist/lib/db'),old=db.getPool;let count=0;
 db.getPool=()=>({query:async()=>{count++;return {rowCount:1,rows:[{football_format:7,config:{fixtureRegulationSnapshot:{regulationVersion:1,rules:{}}}}]};}});
 try{const r=await require('../dist/repositories/matchOperationRulesRepository').readMatchRulesSource('tour','old-draw',null);assert.equal(count,1);assert.equal(r.supplement,null);}finally{db.getPool=old;}
});
