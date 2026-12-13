const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),ts=require('typescript'),React=require('react');
const settle=()=>new Promise(r=>setImmediate(r));
const presentation={exports:{}};
new Function('exports',ts.transpileModule(fs.readFileSync(path.join(__dirname,'../src/components/operationsPresentation.ts'),'utf8'),{
 compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}
}).outputText)(presentation.exports);
function nodes(tree){const list=[];function visit(n){if(Array.isArray(n))return n.forEach(visit);if(!n||typeof n!=='object')return;list.push(n);visit(n.props?.children)}visit(tree);return list}
function harness(file,imports,props,exportName){
 const names=['useState','useEffect','useRef','useCallback','useMemo'],original=Object.fromEntries(names.map(k=>[k,React[k]])),slots=[];let cursor=0,effects=[];
 const same=(a,b)=>a&&b&&a.length===b.length&&a.every((v,i)=>Object.is(v,b[i]));
 React.useState=initial=>{const i=cursor++;if(!slots[i])slots[i]={value:typeof initial==='function'?initial():initial};return[slots[i].value,v=>{slots[i].value=typeof v==='function'?v(slots[i].value):v}]};
 React.useRef=initial=>{const i=cursor++;return slots[i]??(slots[i]={current:initial})};
 React.useMemo=(fn,deps)=>{const i=cursor++;if(!slots[i]||!same(slots[i].deps,deps))slots[i]={value:fn(),deps};return slots[i].value};React.useCallback=(fn,deps)=>React.useMemo(()=>fn,deps);
 React.useEffect=(fn,deps)=>{const i=cursor++;if(!slots[i]||!same(slots[i].deps,deps)){const old=slots[i];slots[i]={deps};effects.push(()=>{old?.cleanup?.();slots[i].cleanup=fn()})}};
 const prevWindow=global.window,listeners=new Map();global.window={location:{search:'?manageTournament=t1'},setTimeout:()=>1,clearTimeout(){},setInterval:()=>1,clearInterval(){},addEventListener:(event,fn)=>listeners.set(event,fn),removeEventListener:event=>listeners.delete(event)};
 const source=fs.readFileSync(path.join(__dirname,'../src/components',file),'utf8'),mod={exports:{}};
 const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText+(file==='MatchOperationsPanel.tsx'?'\nexports.ReportTabForTest = BtcStep7OperationsTab;':'');
 new Function('require','module','exports',code)(name=>name==='react'?React:name==='react/jsx-runtime'?require(name):name==='./operationsPresentation'?presentation.exports:imports[name]??(name.includes('DialogProvider')?{useDialog:()=>({confirm:async()=>true})}:name.includes('api/client')?{NOTIFICATION_REALTIME_EVENT:'notify'}:name.includes('useMatchFeedInvalidation')?{useMatchFeedInvalidation(){}}:new Proxy({},{get:(_,key)=>String(key)})),mod,mod.exports);
 const component=mod.exports[exportName??file.replace('.tsx','')];
 const render=()=>{cursor=0;effects=[];const tree=component(props);effects.forEach(fn=>fn());return tree};
 return{render,props,notify:()=>listeners.get('notify')?.(),load:async()=>{let tree;for(let i=0;i<8;i++){tree=render();await settle()}return render()},close(){slots.forEach(s=>s?.cleanup?.());Object.assign(React,original);global.window=prevWindow}};
}
function reportHarness(){
 const calls=[],pending=[];let defer=false;
 const api={getAllMatches:async id=>defer?new Promise(resolve=>pending.push({id,resolve})):{items:[{id:'own',tournamentId:id,status:'SCHEDULED'},{id:'foreign',tournamentId:'other',status:'VERIFIED'}]},getManagedMatchResult:async id=>{calls.push(id);return{result:{id,homeScore:0,awayScore:0}}},getManagedMatchReport:async()=>({report:null}),getResultCorrectionRequests:async()=>({requests:[]}),getForfeitDecisions:async()=>({decisions:[]}),getComplaintAppeals:async()=>({appeals:[]}),getTournamentComplaints:async()=>({complaints:[]})};
 const h=harness('MatchOperationsPanel.tsx',{'../api/competition':api},{mode:'btc',activePanel:'reports',tournaments:[{id:'t1',name:'Tournament 1'}],teamNames:new Map(),onNotice(){}});
 return Object.assign(h,{calls,pending,setDefer:v=>defer=v});
}
test('only current tournament matches can load reports or results',async()=>{const h=reportHarness();try{const tree=await h.load();assert.deepEqual(h.calls,['own']);assert.deepEqual(tree.props.items.map(x=>x.match.id),['own']);assert.equal(tree.props.selected.match.tournamentId,'t1')}finally{h.close()}});
test('late responses and old selections cannot leak into another tournament',async()=>{const h=reportHarness();try{
 await h.load();h.setDefer(true);h.props.tournaments=[{id:'t2',name:'Tournament 2'}];let tree=h.render();assert.deepEqual(tree.props.items,[]);assert.equal(tree.props.selected,null);
 h.props.tournaments=[{id:'t3',name:'Tournament 3'}];h.render();h.pending.find(x=>x.id==='t3').resolve({items:[{id:'new',tournamentId:'t3',status:'FINISHED'}]});await h.load();
 h.pending.find(x=>x.id==='t2').resolve({items:[{id:'old',tournamentId:'t2',status:'FINISHED'}]});await settle();tree=h.render();assert.deepEqual(tree.props.items.map(x=>x.match.id),['new']);assert(!h.calls.includes('old'));
}finally{h.close()}});
test('report tab excludes empty future fixtures but retains results, reports and completed matches awaiting reports',()=>{
 const row=(id,status,report=null,result=null)=>({match:{id,status,tournamentId:'t1'},report,result,tournamentName:'Tournament 1'});
 const props={activePanel:'reports',items:[row('future','SCHEDULED'),row('live','IN_PROGRESS'),row('result','SCHEDULED',null,{homeScore:0,awayScore:0}),row('report','VERIFIED',{status:'APPROVED',submittedAt:'2026-12-03'}),row('ended','FINISHED')],reportFilter:'ALL',teamNames:new Map(),matchLookup:new Map(),complaints:[],appeals:[],correctionRequests:[]};
 const h=harness('MatchOperationsPanel.tsx',{},props,'ReportTabForTest');try{let tree=h.render();assert.deepEqual(nodes(tree).filter(x=>x.type==='tr'&&x.key).map(x=>x.key),['ended','result','report']);
 props.reportFilter='OFFICIAL';tree=h.render();assert.deepEqual(nodes(tree).filter(x=>x.type==='tr'&&x.key).map(x=>x.key),['report']);
 }finally{h.close()}
});
function workflowHarness({startStep=6,tournamentStatus='PREPARING',schedulesPublished=true}={}){
 let step=startStep,readiness={allAssignmentsPublished:false,canOpenOperations:false,stats:{total:2,published:0,ready:0,inProgress:0}};const writes=[], transitions=[];
 let published=schedulesPublished;
 let tournament={id:'t1',name:'Tournament 1',status:tournamentStatus,competitionFormat:'ROUND_ROBIN',maxTeams:4,minTeams:2};
 const api={getTournament:async()=>({tournament}),getTournamentWorkflowState:async()=>({workflow:{currentStep:step}}),updateTournamentWorkflowStep:async(id,value)=>{writes.push([id,value]);step=value;return{workflow:{currentStep:step}}},getTournamentRegistrations:async()=>({registrations:[]}),getTournamentWithdrawalRequests:async()=>({withdrawalRequests:[]}),getTournamentRegistrationReviewSummary:async()=>({pendingApprovalReviewCount:0}),getDrawManagement:async()=>({latestVersion:{id:'draw',status:'PUBLISHED'}}),getManagedTournamentFixtures:async()=>({stages:[{drawVersionId:'draw',status:'PUBLISHED',matches:[{}]}]}),getAllMatches:async()=>({items:[{id:'match'}]}),getManagedTournamentSchedules:async()=>({schedules:[{matchId:'match',status:'PUBLISHED'}]}),getTournamentOperationsSummary:async()=>({stats:{total:1,resolved:0,needsOrganizer:0},blockers:[{code:'MATCH_UNRESOLVED',matchId:'match'}],canComplete:false,synchronization:{pending:0,disciplinePending:0}})};
 const getPublishedSchedules=api.getManagedTournamentSchedules;
 api.getManagedTournamentSchedules=async()=>published ? getPublishedSchedules() : {schedules:[]};
 api.updateTournament=async(id,patch)=>{
   transitions.push([id,patch.status]);
   tournament={...tournament,...patch};
   return {tournament};
 };
 const saveStep=api.updateTournamentWorkflowStep;
 api.updateTournamentWorkflowStep=async(id,value)=>{
   if(value===6 && tournament.status==='ROSTER_LOCKED')throw new Error('WORKFLOW_STEP_LOCKED');
   return saveStep(id,value);
 };
 let response;
 const readinessApi={getTournamentOperationReadiness:async()=>response?response:({readiness})};
 const h=harness('BtcTournamentWorkspace.tsx',{'../api/competition':api,'../api/matchOperationReadiness':readinessApi},{view:'mine',assignedTournaments:[tournament],institutions:[],userInstitutionId:null,creating:false,onCreateTournament:async()=>{},teamNames:new Map(),onNotice(){},onOpenSection(){}});
 return Object.assign(h,{writes,transitions,publishSchedules:()=>{published=true},setReadiness:value=>{readiness={...readiness,...value}},defer:promise=>response=promise});
}
test('official schedule publication opens Step 6 once, but reopening Step 5 stays there through refresh', async()=>{
 const h=workflowHarness({schedulesPublished:false});
 const panel=(tree,name)=>nodes(tree).find(node=>node.type===name);
 const step5=tree=>nodes(tree).find(node=>node.type==='button' && node.props.title==='Lập lịch thi đấu');
 try{
   let tree=await h.load();
   assert(panel(tree,'OfficialScheduleWorkspace'));
   h.notify();
   tree=await h.load();
   assert(panel(tree,'OfficialScheduleWorkspace'), 'a draft refresh must not advance');
   h.publishSchedules();
   panel(tree,'OfficialScheduleWorkspace').props.onPublished();
   tree=await h.load();
   assert(panel(tree,'Step6RefereeWorkspace'));
   step5(tree).props.onClick();
   tree=await h.load();
   assert(panel(tree,'OfficialScheduleWorkspace'));
   assert.equal(step5(tree).props['aria-current'],'step');
   h.notify();
   tree=await h.load();
   assert(panel(tree,'OfficialScheduleWorkspace'));
   assert.equal(step5(tree).props['aria-current'],'step');
   assert.deepEqual(h.transitions,[]);
   assert.deepEqual(h.writes,[]);
 }finally{h.close()}
});
test('viewing a completed schedule from Step 7 does not write back an older workflow step', async()=>{
 const h=workflowHarness({startStep:7});
 h.setReadiness({canOpenOperations:true});
 try{
   let tree=await h.load();
   assert(nodes(tree).some(node=>node.type==='MatchAdministrationWorkspace'));
   nodes(tree).find(node=>node.type==='button' && node.props.title==='Lập lịch thi đấu').props.onClick();
   h.notify();
   tree=await h.load();
   assert(nodes(tree).some(node=>node.type==='OfficialScheduleWorkspace'));
   assert.deepEqual(h.writes,[]);
 }finally{h.close()}
});
test('opening Step 5 directly from a published diagram transitions the tournament before saving the step', async()=>{
 const h=workflowHarness({startStep:5,tournamentStatus:'ROSTER_LOCKED',schedulesPublished:false});
 try{
   const tree=await h.load();
   assert(nodes(tree).some(node=>node.type==='FixtureDiagramPanel'));
   const step5=nodes(tree).find(node=>node.type==='button' && node.props.title==='Lập lịch thi đấu');
   assert(step5 && !step5.props.disabled);
   step5.props.onClick();
   const after=await h.load();
   assert.deepEqual(h.transitions,[['t1','PREPARING']]);
   assert.deepEqual(h.writes,[['t1',6]]);
   assert(nodes(after).some(node=>node.type==='OfficialScheduleWorkspace'));
 }finally{h.close()}
});
test('publishing the fixture diagram opens scheduling without a separate Continue click', async()=>{
 let published=false, fails=true;
 const actions=[];
 const api={
   getManagedTournamentFixtures:async()=>({bracket:[],stages:[{drawVersionId:'draw',stage:'GROUP',status:published?'PUBLISHED':'DRAFT',matches:[{id:'match',status:'SCHEDULED'}]}]}),
   getDrawManagement:async()=>({latestVersion:{id:'draw',status:'PUBLISHED',config:{}},eligibleTeams:[],ineligibleTeams:[]}),
   getFixtureGroupStandings:async()=>({groups:[]}),
   getHybridLotDrawHistory:async()=>({lotDraws:[]}),
   publishTournamentFixtureStructure:async()=>{
     actions.push('publish');
     if(fails)throw new Error('Publication rejected');
     published=true;
   },
 };
 const h=harness('FixtureDiagramPanel.tsx',{
   '../api/competition':api,
   '../utils/officialFixtureViewState':{buildOfficialFixturePresentation:()=>({state:{}})},
 },{tournaments:[{id:'t1',status:'ROSTER_LOCKED'}],teamNames:new Map(),onNotice(){},onContinue:async()=>{assert(published);actions.push('schedule')}});
 try{
   const fixtureView=tree=>nodes(tree).find(node=>node.type==='DrawDemoFixtureWorkspace').props.officialData;
   await fixtureView(await h.load()).onPublish();
   assert.deepEqual(actions,['publish']);
   fails=false;
   await fixtureView(await h.load()).onPublish();
   assert.deepEqual(actions,['publish','publish','schedule']);
 }finally{h.close()}
});
test('publication reloads readiness, persists step 7 and opens it without manual reload, including partial publication',async()=>{const h=workflowHarness();try{
 let tree=await h.load();const step6=nodes(tree).find(x=>x.type==='Step6RefereeWorkspace');assert(step6);h.setReadiness({canOpenOperations:true,allAssignmentsPublished:false,stats:{total:2,published:1,ready:1,inProgress:0}});
 await step6.props.onPublished();tree=await h.load();assert.deepEqual(h.writes,[['t1',7]]);assert(nodes(tree).some(x=>x.type==='MatchAdministrationWorkspace'));
}finally{h.close()}});
test('publication does not bypass backend readiness or navigate after a draft notice',async()=>{const h=workflowHarness();try{
 let tree=await h.load();let step6=nodes(tree).find(x=>x.type==='Step6RefereeWorkspace');await step6.props.onPublished();tree=await h.load();assert.deepEqual(h.writes,[]);assert(nodes(tree).some(x=>x.type==='Step6RefereeWorkspace'));
 h.setReadiness({canOpenOperations:true});step6=nodes(tree).find(x=>x.type==='Step6RefereeWorkspace');step6.props.onNotice('Đã lưu nháp');await h.load();assert.deepEqual(h.writes,[]);
}finally{h.close()}});
test('notification refresh during publication cannot put the workspace back on step 6',async()=>{const h=workflowHarness();try{
 const tree=await h.load(),step6=nodes(tree).find(x=>x.type==='Step6RefereeWorkspace');let resolve;const ready=new Promise(r=>resolve=r);h.defer(ready);
 const publication=step6.props.onPublished();h.notify();h.render();resolve({readiness:{canOpenOperations:true,allAssignmentsPublished:false,stats:{total:2,published:1,ready:1,inProgress:0}}});await publication;
 const after=await h.load();assert(nodes(after).some(x=>x.type==='MatchAdministrationWorkspace'));assert(h.writes.every(x=>x[1]===7));
}finally{h.close()}});

test('completion reasons preserve real blockers, distinguish deadlines and open the exact related dossier',()=>{
 const {completionChecks,blockerDossiers,blockerFocus,focusDossier,waitingForDeadline,operationRoundLabel}=presentation.exports;
 const wait={code:'COMPLAINT_WINDOW_OPEN',matchId:'m',deadlineAt:'2026-12-10T12:00:00Z'};
 const caseBlocker={code:'CORRECTIONS_PENDING'};
 const checks=completionChecks({blockers:[wait,caseBlocker,{code:'NEW_SERVER_REASON'}]});
 assert.equal(checks.filter(check=>!check.blockers.length).length,5);
 assert.equal(checks.find(check=>check.blockers[0]===wait).blockers.every(waitingForDeadline),true);
 assert.deepEqual(blockerFocus(wait,{id:'m'}),{tab:'matches',matchId:'m',complaintWindow:true});
 const correction={id:'specific',matchId:'m',kind:'CORRECTION'};
 assert.deepEqual(blockerDossiers(caseBlocker,[correction,{id:'other',matchId:'m',kind:'REPORT'}]),[correction]);
 assert.deepEqual(focusDossier(correction),{tab:'cases',matchId:'m',kind:'CORRECTION',dossierId:'specific'});
 assert.equal(operationRoundLabel({stage:'KNOCKOUT',roundNumber:3},3),'Chung kết');
 assert.equal(operationRoundLabel({stage:'KNOCKOUT',roundNumber:2},3),'Bán kết');
 assert.equal(operationRoundLabel({stage:'KNOCKOUT',roundNumber:3,slotType:'THIRD_PLACE'},3),'Tranh hạng ba');
});
