const {test}=require('node:test'),assert=require('node:assert/strict');
const {operationRules}=require('./competition.cjs'),{assertPreparedRules}=require('./competition-rules.cjs');
test('seed scheduling profile shares the same half and interval declarations as match operation rules',()=>{
 const {resources}=require('./competition.cjs'),rules=operationRules().values;
 const r=resources({startDate:'2026-12-22',endDate:'2027-01-10'},{rules:{publishedVersion:1}},[]);
 assert.equal(r.groupTiming.halfMinutes,rules.periodMinutes);assert.equal(r.groupTiming.halftimeBreakMinutes,rules.halfTimeMinutes);
 assert.equal(r.knockoutTiming.halfMinutes,rules.periodMinutes);assert.equal(r.knockoutTiming.halftimeBreakMinutes,rules.halfTimeMinutes);
});
test('the single preparation entry creates and publishes complete rules for all four official tournaments',async()=>{
 const {buildManifest}=require('./manifest.cjs'),path=require('node:path');
 const manifest=buildManifest(path.resolve(__dirname,'../..'),{baseDate:'2026-12-04'}),tours={},versions={},calls=[];
 const c={manifest,state:{accounts:{btc:{email:'fixture',fullName:'BTC'}},institutions:{IUH:{id:'school'}}},async save(){},log(){},
  async api(actor,method,url,body){calls.push({actor,method,url});
   if(method==='POST'&&url==='/tournaments'){const spec=manifest.tournaments.find(x=>x.name===body.name);const t={...body,id:spec.key,status:'OPEN_REGISTRATION',rules:{...body,publishedVersion:1,publishedAt:'2026-12-04'}};tours[t.id]=t;return{tournament:t};}
   const id=url.split('/')[2],t=tours[id];assert(t,'Known official tournament');
   if(url.endsWith('/regulation-operation-rules')){
    if(method==='GET')return{versions:versions[id]?[versions[id]]:[]};
    assert.equal(method,'POST');const v={id:'rules-'+id,tournamentId:id,revision:1,status:'DRAFT',baseRegulationVersion:1,rules:body.rules,baseSnapshot:{regulationVersion:1,competitionFormat:t.competitionFormat,footballFormat:7}};versions[id]=v;return{version:v};
   }
   if(url.endsWith('/publish')){const v=versions[id];v.status='PUBLISHED';v.publishedAt='2026-12-04';return{version:v};}
   if(url.endsWith('/workflow-state'))return{};
   if(method==='GET'&&url==='/tournaments/'+id)return{tournament:t};
   throw Error('Unexpected preparation operation: '+method+' '+url);
  }};
 await require('./competition.cjs').prepareCompetitions(c);
 assert.deepEqual(Object.keys(c.state.ruleReadiness),['TEST01','TEST02','TEST03','TEST04']);
 assert.equal(Object.keys(versions).length,4);assert.equal(Object.keys(tours).length,4);
 assert.equal(tours.TEST02.roundRobinLegs,2);assert.equal(tours.TEST03.competitionConfig.groupCount,4);
 assert(calls.every(x=>!x.url.includes('/fixtures')&&!x.url.includes('/draw-management')),'Initial pending tournaments stay at their requested stage');
});
for(const [key,format]of [['TEST01','KNOCKOUT'],['TEST02','ROUND_ROBIN'],['TEST03','GROUP_AND_KNOCKOUT'],['TEST04','KNOCKOUT']])test(key+' validates its complete initial rules before registration',()=>{
 const t={id:key,competitionFormat:format,footballFormat:7,rules:{publishedVersion:1,publishedAt:'2026-12-04',matchDurationMinutes:50}};
 const v={id:'v',tournamentId:key,status:'PUBLISHED',publishedAt:'2026-12-04',baseRegulationVersion:1,revision:1,baseSnapshot:{regulationVersion:1,competitionFormat:format,footballFormat:7},rules:operationRules()};
 assert.equal(assertPreparedRules(t,v,operationRules()).competitionFormat,format);
 assert.equal(v.rules.values.headToHeadPolicy,'POINTS_GOAL_DIFFERENCE_GOALS_FOR');assert.equal(v.rules.values.noLineupForfeitPolicy,'FORFEIT_0_3');
 const broken=structuredClone(v);delete broken.rules.values.headToHeadPolicy;assert.throws(()=>assertPreparedRules(t,broken,operationRules()),/headToHeadPolicy/);
 assert.throws(()=>assertPreparedRules(t,{...v,baseRegulationVersion:2},operationRules()),/does not match/);
 assert.throws(()=>assertPreparedRules(t,{...v,tournamentId:'other'},operationRules()),/another tournament/);
});
