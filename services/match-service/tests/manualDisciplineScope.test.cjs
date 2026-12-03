const {test}=require('node:test'),assert=require('node:assert/strict');
const {manualDisciplineScope}=require('../dist/discipline/services/manualDisciplineScope');
const rules=scope=>({base:{regulationVersion:3},supplement:{id:'published-supplement'},rules:{values:{disciplineScope:scope,concurrentSanctions:'SEQUENTIAL',suspensionStarts:'NEXT_TEAM_MATCH'}}});
test('a manual stage sanction keeps its source stage and published policy identity',()=>{
 const result=manualDisciplineScope(rules('STAGE'),'GROUP');assert.equal(result.scopeStage,'GROUP');assert.equal(result.ruleSnapshot.scope,'STAGE');assert.equal(result.ruleSnapshot.baseVersion,3);assert.equal(result.ruleSnapshot.supplementId,'published-supplement');
});
test('a tournament-wide sanction is not narrowed when the team advances',()=>{
 const result=manualDisciplineScope(rules('TOURNAMENT'),'GROUP');assert.equal(result.scopeStage,null);assert.equal(result.ruleSnapshot.scope,'TOURNAMENT');
});
test('missing scope or missing source stage is never invented for a manual sanction',()=>{
 for(const [scope,stage]of [[null,'GROUP'],['STAGE',null]])assert.throws(()=>manualDisciplineScope(rules(scope),stage),e=>e.code==='DISCIPLINE_RULES_UNDEFINED');
});
