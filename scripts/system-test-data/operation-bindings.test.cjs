const {test}=require('node:test'),assert=require('node:assert/strict');
const {planOperationBindings}=require('./operation-bindings.cjs');
const match={matchId:'fixture',eligible:true,baseRegulationVersion:1,bindingRevision:0,supplementId:null};
const v={id:'published',status:'PUBLISHED',baseRegulationVersion:1,revision:1};
test('binds the latest published supplement of the exact base, never a newer draft or another base',()=>{
 assert.deepEqual(planOperationBindings([match],[v,{...v,id:'new-published',revision:2},{...v,id:'draft',revision:3,status:'DRAFT'},{...v,id:'other-base',baseRegulationVersion:2,revision:4}]),[{supplementId:'new-published',matches:[{matchId:'fixture',expectedBindingRevision:0}]}]);
});
test('a resumed run preserves every existing binding and locked fixture',()=>{
 assert.deepEqual(planOperationBindings([{...match,supplementId:'older'},{...match,matchId:'used',eligible:false}],[v]),[]);
});
test('missing published base/version is a failure, not an invented rule',()=>{
 assert.throws(()=>planOperationBindings([match],[{...v,status:'DRAFT'}]),/No published supplement/);
 assert.throws(()=>planOperationBindings([{...match,baseRegulationVersion:null}],[v]),/official base/);
 assert.throws(()=>planOperationBindings([{...match,needsBaseVersionConfirmation:true}],[v]),/official base/);
});
test('empty unpublished fixture stage needs no manual apply or invented fixture',()=>{
 assert.deepEqual(planOperationBindings([],[]),[]);
});
