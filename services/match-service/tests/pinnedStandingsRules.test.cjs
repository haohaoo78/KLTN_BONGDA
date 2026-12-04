const test=require('node:test'),assert=require('node:assert/strict');
process.env.DATABASE_URL='postgresql://unused@127.0.0.1:1/unit';process.env.DISCIPLINE_DATABASE_URL=process.env.DATABASE_URL;process.env.SCHEDULING_DATABASE_URL=process.env.DATABASE_URL;
const fixtures=require('../dist/services/fixtureGenerationService');
const {computeCompetitionStandings}=require('../dist/repositories/competitionProjectionRepository');
async function table(frozen,bound){
 const old=fixtures.getPublishedDraw;
 fixtures.getPublishedDraw=async()=>({id:'draw',groups:[{id:'g',name:'A',assignments:[{teamId:'a'},{teamId:'b'}]}],config:{fixtureRegulationSnapshot:{regulationVersion:1,competitionFormat:'ROUND_ROBIN',rankingCriteria:['POINTS','HEAD_TO_HEAD'],rules:{roundRobinLegs:1,pointsForWin:3,pointsForDraw:1,pointsForLoss:0},operationRulesSnapshot:frozen}}});
 const q={query:async(sql)=>sql.includes('SELECT m.id,b.source')?{rows:[{source:bound},{source:bound}]}:{rows:[],rowCount:0}};
 try{return await computeCompetitionStandings('tour',q);}finally{fixtures.getPublishedDraw=old;}
}
test('an untouched group uses the published draw supplement before any match binding exists',async()=>{
 const t=await table({baseRegulationVersion:1,rules:{values:{headToHeadPolicy:'POINTS'}}},null);
 assert.equal(t.groups[0].standings.length,2);assert(!t.groups[0].rankingIssues.some(x=>x.includes('chưa xác định nội dung')));
});
test('a foreign-base snapshot cannot supply a missing ranking policy',async()=>{
 const t=await table({baseRegulationVersion:2,rules:{values:{headToHeadPolicy:'POINTS'}}},null);
 assert(t.groups[0].rankingIssues.some(x=>x.includes('chưa xác định nội dung')));
});
test('explicit uniform match bindings still supply rules for old draws',async()=>{
 const t=await table(null,{supplement:{rules:{values:{headToHeadPolicy:'POINTS'}}}});
 assert(!t.groups[0].rankingIssues.some(x=>x.includes('chưa xác định nội dung')));
});
