const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync, existsSync } = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const root = path.resolve(__dirname, '../src');
const cache = new Map();
function load(file) {
  file = path.resolve(file);
  if (cache.has(file)) return cache.get(file).exports;
  const module = { exports: {} }; cache.set(file, module);
  // Environment substitution is restricted to this test loader; production uses Vite.
  const source = readFileSync(file, 'utf8').replaceAll('import.meta.env', '({})');
  const compiled = ts.transpileModule(source, { fileName: file, compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  const localRequire = (name) => {
    if (name.endsWith('.css')) return {};
    if (!name.startsWith('.')) return require(name);
    const base = path.resolve(path.dirname(file), name);
    const target = [base, `${base}.ts`, `${base}.tsx`].find((entry) => existsSync(entry));
    if (!target) throw new Error(`Missing test module ${base}`);
    return load(target);
  };
  new Function('require', 'module', 'exports', compiled)(localRequire, module, module.exports);
  return module.exports;
}
const modules = (file) => load(path.join(root, 'components/referee', file));
test('result correction requires the final referee, published crew and an official result', () => {
  const { correctionUnavailableReason } = modules('refereeOperation.ts');
  const context = {
    assignment: { isFinalAuthority: true, capabilities: ['READ', 'FINALIZE'] },
    readiness: { crewPublished: true, tournamentStatus: 'COMPLETED' },
    match: { status: 'LOCKED' },
    result: { status: 'APPROVED' },
  };
  assert.equal(correctionUnavailableReason(context), null);
  assert.equal(correctionUnavailableReason({ ...context, match: { status: 'VERIFIED' } }), null);
  assert.match(correctionUnavailableReason({ ...context, assignment: { ...context.assignment, isFinalAuthority: false } }), /quyền xác nhận/);
  assert.match(correctionUnavailableReason({ ...context, match: { status: 'FINISHED' } }), /được công nhận/);
  assert.match(correctionUnavailableReason({ ...context, result: { status: 'PENDING' } }), /được công nhận/);
  assert.match(correctionUnavailableReason({ ...context, readiness: { crewPublished: false } }), /chưa xác minh/i);
});
test('incident report requires record-event permission and a published active crew', () => {
  const { canReportMatchIncident } = modules('refereeOperation.ts');
  const context = { assignment: { capabilities: ['READ', 'RECORD_EVENT'] }, readiness: { crewPublished: true, tournamentStatus: 'IN_PROGRESS' } };
  assert.equal(canReportMatchIncident(context), true);
  assert.equal(canReportMatchIncident({ ...context, assignment: { capabilities: ['READ'] } }), false);
  assert.equal(canReportMatchIncident({ ...context, readiness: undefined }), false);
  assert.equal(canReportMatchIncident({ ...context, readiness: { ...context.readiness, crewPublished: false } }), false);
  assert.equal(canReportMatchIncident({ ...context, readiness: { ...context.readiness, tournamentStatus: 'PAUSED' } }), false);
});
test('public statistics show an official goalless result without inventing unrecorded event counts',()=>{
 const {PublicMatchDetailView}=load(path.join(root,'components/PublicMatchDetailView.tsx'));
 const original=Object.fromEntries(['useState','useEffect','useMemo','useRef'].map(k=>[k,React[k]]));
 React.useState=initial=>[typeof initial==='function'?initial():initial==='overview'?'statistics':initial,()=>{}];
 React.useEffect=()=>{};React.useMemo=fn=>fn();React.useRef=value=>({current:value});
 try{
  const props={match:{id:'m',status:'VERIFIED',homeTeamId:'h',awayTeamId:'a'},state:{events:[],lineups:[],clock:null,clockTimeline:[],result:{homeScore:0,awayScore:0},stageScores:{total:{home:0,away:0}}},teamNames:new Map([['h','Home'],['a','Away']]),teamLogos:new Map(),players:new Map(),fixtures:null,standings:null,tournament:null,connected:false,loading:false,error:'',onBack(){},onRetry(){}};
  const html=renderToStaticMarkup(React.createElement(PublicMatchDetailView,props));
  assert.match(html,/<th>Bàn thắng<\/th><td>0<\/td><td>0<\/td>/);
  assert.match(html,/<th>Thẻ vàng<\/th><td>Chưa ghi nhận sự kiện<\/td>/);
  assert.doesNotMatch(html,/Chưa có dữ liệu kết quả/);
 }finally{Object.assign(React,original);}
});
test('public clock timeline labels the resulting half without exposing internal phase codes',()=>{
 const {PublicMatchDetailView}=load(path.join(root,'components/PublicMatchDetailView.tsx'));
 const original=Object.fromEntries(['useState','useEffect','useMemo','useRef'].map(k=>[k,React[k]]));
 React.useState=initial=>[typeof initial==='function'?initial():initial==='overview'?'timeline':initial,()=>{}];
 React.useEffect=()=>{};React.useMemo=fn=>fn();React.useRef=value=>({current:value});
 try{
  const clockTimeline=[
   {id:1,kind:'START_MATCH',label:'Trận bắt đầu',phase:'NOT_STARTED',nextPhase:'FIRST_HALF',occurredAt:'2026-11-29T14:36:41Z'},
   {id:2,kind:'END_PERIOD',label:'Kết thúc hiệp',phase:'FIRST_HALF',nextPhase:'HALF_TIME',occurredAt:'2026-11-29T15:50:39Z'},
   {id:3,kind:'START_NEXT_PERIOD',label:'Bắt đầu hiệp tiếp theo',phase:'HALF_TIME',nextPhase:'SECOND_HALF',occurredAt:'2026-11-29T16:07:24Z'}
  ];
  const props={match:{id:'m',status:'IN_PROGRESS',homeTeamId:'h',awayTeamId:'a'},state:{events:[],lineups:[],clock:null,clockTimeline},teamNames:new Map([['h','Home'],['a','Away']]),teamLogos:new Map(),players:new Map(),fixtures:null,standings:null,tournament:null,connected:true,loading:false,error:'',onBack(){},onRetry(){}};
  const html=renderToStaticMarkup(React.createElement(PublicMatchDetailView,props));
  assert.match(html,/Trận bắt đầu · Hiệp 1/);
  assert.match(html,/Kết thúc hiệp · Hiệp 1/);
  assert.match(html,/Bắt đầu hiệp tiếp theo · Hiệp 2/);
  assert.doesNotMatch(html,/NOT_STARTED/);
 }finally{Object.assign(React,original);}
});
test('public overview distinguishes live score from an official result',()=>{
 const {PublicMatchDetailView}=load(path.join(root,'components/PublicMatchDetailView.tsx'));
 const original=Object.fromEntries(['useState','useEffect','useMemo','useRef'].map(k=>[k,React[k]]));
 React.useState=initial=>[typeof initial==='function'?initial():initial,()=>{}];
 React.useEffect=()=>{};React.useMemo=fn=>fn();React.useRef=value=>({current:value});
 try{
  const props={match:{id:'m',status:'IN_PROGRESS',homeTeamId:'h',awayTeamId:'a'},state:{events:[],lineups:[],clock:null,clockTimeline:[],result:null,provisionalResult:null,stageScores:{regulation:{home:1,away:0},total:{home:1,away:0}}},teamNames:new Map([['h','Home'],['a','Away']]),teamLogos:new Map(),players:new Map(),fixtures:null,standings:null,tournament:null,connected:true,loading:false,error:'',onBack(){},onRetry(){}};
  const html=renderToStaticMarkup(React.createElement(PublicMatchDetailView,props));
  assert.match(html,/<h3>Tỷ số trực tiếp<\/h3>/);
  assert.match(html,/Hai hiệp chính: 1 – 0/);
  assert.doesNotMatch(html,/<h3>Kết quả chính thức<\/h3>/);
  props.match={...props.match,status:'SCHEDULED',round:'Bảng A · Lượt 1 · Vòng 2',leg:1};
  props.state.stageScores={regulation:{home:0,away:0},total:{home:0,away:0}};
  const upcoming=renderToStaticMarkup(React.createElement(PublicMatchDetailView,props));
  assert.match(upcoming,/Trận chưa diễn ra\./);
  assert.doesNotMatch(upcoming,/Hai hiệp chính: 0 – 0/);
  assert.doesNotMatch(upcoming,/Bảng A · Lượt 1 · Vòng 2 · Lượt 1/);
 }finally{Object.assign(React,original);}
});
test('previous lineup approval does not claim readiness after eligibility changes',()=>{
 const {RefereeLineups}=modules('RefereeMatchDetailPage.tsx');
 const squad={teamId:'home',status:'SUBMITTED',reviewedAt:'2026-11-29T00:00:00Z',valid:false,issues:[{code:'SQUAD_PLAYER_INELIGIBLE',playerId:'p',message:'Cầu thủ đang bị treo giò trong trận này.'}]};
 const context={home:{id:'home',name:'Home'},away:{id:'away',name:'Away'},lineups:[],playerNames:{p:'Test player'},preparation:{squads:[squad]}};
 let html=renderToStaticMarkup(React.createElement(RefereeLineups,{context}));
 assert.match(html,/Đã kiểm tra trước đó · đội hình cần cập nhật/);
 assert.match(html,/Test player: /);
 assert.doesNotMatch(html,/✓ Đã gửi · trọng tài đã kiểm tra/);
 squad.valid=true;squad.issues=[];
 html=renderToStaticMarkup(React.createElement(RefereeLineups,{context}));
 assert.match(html,/✓ Đã gửi · trọng tài đã kiểm tra/);
});
test('report preparation and confirmation use independent MANAGE_REPORT and final authority capabilities',()=>{
 const {canPrepareReport,canConfirmReport}=modules('reportDocumentModel.ts');
 const context={match:{status:'FINISHED'},assignment:{isFinalAuthority:false,capabilities:['MANAGE_REPORT']},report:null};
 assert.equal(canPrepareReport(context),true);assert.equal(canConfirmReport(context),false);
 context.report={status:'PENDING',requiresOrganizerReview:false};assert.equal(canPrepareReport(context),false);
 context.assignment={isFinalAuthority:true,capabilities:['FINALIZE']};assert.equal(canConfirmReport(context),true);
 context.report.requiresOrganizerReview=true;assert.equal(canConfirmReport(context),false);
});
test('historical report document takes names, crew, lineups, events and notes only from the selected frozen submission',()=>{
 const {reportDocumentFromSubmission}=modules('reportDocumentModel.ts');
 const snapshot={submittedAt:'2026-11-27T01:00:00Z',version:2,context:{tournament:{name:'Giải đã lưu'},home:{id:'h',name:'Tên đội cũ',logoUrl:null},away:{id:'a',name:'Đội khách cũ',logoUrl:null},crew:[{refereeId:'r',fullName:'Trọng tài lúc nộp',label:'Trọng tài chính'}],playerNames:{p:'Cầu thủ lúc nộp'}},report:{notes:'Ghi chú cũ',homeScoreAtHalfTime:1,awayScoreAtHalfTime:0},lineups:[{teamId:'h',playerId:'p',isStarting:true}],events:[],result:{homeScore:1,awayScore:0},clock:null};
 const document=reportDocumentFromSubmission(snapshot,0);assert.equal(document.home.name,'Tên đội cũ');assert.equal(document.lineups[0].fullName,'Cầu thủ lúc nộp');assert.equal(document.fields.notes,'Ghi chú cũ');assert.equal(document.crew[0].fullName,'Trọng tài lúc nộp');
 const legacy=reportDocumentFromSubmission({...snapshot,context:undefined,report:undefined},0);assert(legacy.missing.length);assert.notEqual(legacy.home.name,'Tên đội cũ');assert.equal(legacy.lineups[0].fullName,null);
});
test('report API and print document retain real routes and no manual-score submission',()=>{
 const api=readFileSync(path.join(root,'api/competition.ts'),'utf8'),after=readFileSync(path.join(root,'components/referee/RefereeAfterMatchPanel.tsx'),'utf8');
 assert.match(api,/match-reports\/\$\{encodeURIComponent\(reportId\)\}\/confirm/);assert.match(after,/SAVE_DRAFT/);assert.match(after,/expectedVersion: version/);assert.doesNotMatch(after,/recordMatchResult\(/);assert.match(after,/maxLength=\{100\}/);assert.match(after,/window\.print\(\)/);
});
const {selectMatchLaw,resolveMatchOperationRules}=require('@sfl/shared');
test('team event selection respects on-field, dismissal, temporary leave, second yellow and re-entry rules',()=>{
 const {eventPlayers,playerState}=modules('refereeEventPresentation.ts');
 const lineups=[{playerId:'h1',teamId:'h'},{playerId:'h2',teamId:'h'},{playerId:'h3',teamId:'h'},{playerId:'h4',teamId:'h'},{playerId:'h5',teamId:'h'},{playerId:'a1',teamId:'a'}];
 const c={lineups,operationRules:{rules:{values:{returnSubstitutes:'NO'}}}};
 const state={onField:new Set(['h1','a1']),dismissed:new Set(['h4']),temporarilyOff:new Set(['h3']),used:new Set(['h5']),yellow:new Map([['h1',1]])};
 const ids=(type,incoming=false)=>eventPlayers(c,state,'h',type,incoming).map(p=>p.playerId);
 assert.deepEqual(ids('GOAL'),['h1']);assert.deepEqual(ids('OWN_GOAL'),['h1']);assert.deepEqual(ids('PENALTY_GOAL'),['h1']);
 assert.deepEqual(ids('SECOND_YELLOW_CARD'),['h1']);assert.deepEqual(ids('YELLOW_CARD'),['h1']);assert.deepEqual(ids('RED_CARD'),['h1']);
 assert.deepEqual(ids('PLAYER_RETURN'),['h3']);assert.deepEqual(ids('SUBSTITUTION_OUT'),['h1','h3']);assert.deepEqual(ids('SUBSTITUTION_OUT',true),['h2']);
 c.operationRules.rules.values.returnSubstitutes='YES';assert.deepEqual(ids('SUBSTITUTION_OUT',true),['h2','h5']);assert.equal(playerState(state,'h4'),'Bị truất quyền');
});
test('yellow picker retains a booked on-field player and records their next caution as second yellow',()=>{
 const {eventForPlayer,eventPlayers}=modules('refereeEventPresentation.ts');
 const {RefereePlayerPicker}=modules('RefereeTeamPanel.tsx');
 const state={onField:new Set(['h1','h2']),dismissed:new Set(['h4']),temporarilyOff:new Set(['h3']),used:new Set(['h5']),yellow:new Map([['h1',1],['h3',1]])};
 const c={lineups:[{playerId:'h1',teamId:'h',fullName:'Đã cảnh cáo',jerseyNumber:9},{playerId:'h2',teamId:'h',fullName:'Chưa cảnh cáo',jerseyNumber:10},{playerId:'h3',teamId:'h',fullName:'Rời sân'},{playerId:'h4',teamId:'h',fullName:'Truất quyền'},{playerId:'h5',teamId:'h',fullName:'Đã thay ra'},{playerId:'h6',teamId:'h',fullName:'Dự bị'}]};
 for(const type of ['YELLOW_CARD','RED_CARD'])assert.deepEqual(eventPlayers(c,state,'h',type).map(p=>p.playerId),['h1','h2']);
 assert.deepEqual(eventPlayers(c,state,'h','SECOND_YELLOW_CARD').map(p=>p.playerId),['h1']);
 assert.equal(eventForPlayer('YELLOW_CARD',state,'h1'),'SECOND_YELLOW_CARD');assert.equal(eventForPlayer('YELLOW_CARD',state,'h2'),'YELLOW_CARD');assert.equal(eventForPlayer('RED_CARD',state,'h1'),'RED_CARD');
 const html=renderToStaticMarkup(React.createElement(RefereePlayerPicker,{context:c,playing:state,teamId:'h',type:'YELLOW_CARD',value:'h1',label:'Cầu thủ nhận thẻ',onChange(){}}));
 assert.match(html,/Đã cảnh cáo/);assert.match(html,/1 thẻ vàng/);assert.doesNotMatch(html,/Dự bị|Đã thay ra|Rời sân|Truất quyền/);
});
test('a pending dismissal offers a fixed replacement only when the existing match law permits it',()=>{
 const {pendingReplacements}=modules('refereeEventPresentation.ts');
 const state={reductions:[{teamId:'h',playerId:'red1',released:false,replaced:false},{teamId:'h',playerId:'red2',released:true,replaced:true},{teamId:'a',playerId:'away',released:true,replaced:false}]};
 const c={operationRules:{rules:{values:{redCardReduction:'REST_OF_MATCH'}}}};
 assert.deepEqual(pendingReplacements(c,state,'h'),[]);
 c.operationRules.rules.values.redCardReduction='FUTSAL_TWO_MINUTES';assert.deepEqual(pendingReplacements(c,state,'h').map(r=>r.playerId),['red1']);
});
function operationRules(method='PENALTIES_ONLY',stage='GROUP'){
  const rules=selectMatchLaw('VFF_7_433_2023');Object.assign(rules.values,{periodMinutes:25,halfTimeMinutes:10,groupDrawPolicy:'ALLOW_DRAW'});
  return resolveMatchOperationRules({regulationVersion:1,footballFormat:7,competitionFormat:'GROUP_AND_KNOCKOUT',rankingCriteria:[],rules:{matchDurationMinutes:50,knockoutDecisionMethod:method,extraTimeMinutes:20}},{id:'qa-rules',rules},stage);
}
test('periodic squad refresh preserves unsaved player choices',()=>{
  const {canApplySquadRefresh}=load(path.join(root,'api/matchSquad.ts'));
  assert.equal(canApplySquadRefresh(false,0,0),true);
  assert.equal(canApplySquadRefresh(true,2,2),false);
  assert.equal(canApplySquadRefresh(true,2,2,true),true);
});
test('a delayed response cannot erase edits made after an explicit refresh began',()=>{
  const {canApplySquadRefresh}=load(path.join(root,'api/matchSquad.ts'));
  assert.equal(canApplySquadRefresh(true,2,3,true),false);
  assert.equal(canApplySquadRefresh(true,2,3),false);
});
const squadSourceSample=()=>({squad:{revision:1,issues:[]},roster:{revision:'r1',players:[{id:'p1',eligible:true,reasons:[]}]},rules:{revision:1},match:{status:'SCHEDULED'},schedule:{status:'PUBLISHED'},tournament:{status:'PREPARING'},history:[]});
test('unchanged squad polling does not invent a remote-change warning',()=>{
  const {squadWorkspaceSource}=load(path.join(root,'api/matchSquad.ts')),a=squadSourceSample(),b=squadSourceSample();
  b.history=[{action:'READ'}];assert.equal(squadWorkspaceSource(a),squadWorkspaceSource(b));
});
test('squad source detects real review, eligibility, rules and match-status changes',()=>{
  const {squadWorkspaceSource}=load(path.join(root,'api/matchSquad.ts')),base=squadWorkspaceSource(squadSourceSample());
  for(const mutate of [d=>d.squad.revision++,d=>d.roster.players[0].eligible=false,d=>d.rules.revision++,d=>d.match.status='LINEUP_CONFIRMED']){const d=squadSourceSample();mutate(d);assert.notEqual(squadWorkspaceSource(d),base);}
});
const matchId = '11111111-1111-4111-8111-111111111111';
const item = { match: { id: matchId, status: 'SCHEDULED', stage: 'GROUP' }, schedule: { scheduledDate: '2026-12-17T18:30:00Z' },
  home: { id: 'h', name: 'Đội A', logoUrl: null }, away: { id: 'a', name: 'Đội B', logoUrl: null },
  tournament: { id: 't', name: 'Giải sinh viên', footballFormat: 7 }, roundLabel: 'Vòng 1', groupName: 'Bảng A', venueName: 'Sân 1',
  assignment: { position: 'REFEREE', label: 'Trọng tài chính', isFinalAuthority: true, capabilities: ['READ','RECORD_EVENT','EDIT_EVENT','MANAGE_REPORT','FINALIZE'] }, result: null, report: null,operationRules:operationRules(),events:[] };

function shootoutContext(winner=null){const {projectShootout}=require('@sfl/shared');const state={homeId:'h',awayId:'a',firstTeamId:'h',initialKicks:5,eligible:{h:['h1'],a:['a1']},keepers:{h:'h1',a:'a1'},cycleIds:{h1:'h1',a1:'a1'},unavailable:[],attempts:[]};return {...item,match:{...item.match,status:'IN_PROGRESS',stage:'KNOCKOUT'},clock:{phase:'PENALTIES',isRunning:false,version:9},lineups:[{id:'lh',playerId:'h1',teamId:'h',jerseyNumber:1,fullName:'Nguyễn Văn Một',position:'GK'},{id:'la',playerId:'a1',teamId:'a',jerseyNumber:2,fullName:'Trần Văn Hai',position:'GK'}],shootout:{current:{...state,...projectShootout(state),version:2,winnerTeamId:winner},candidates:[],requiresEqualNumbers:true,issues:[]}};}
test('shootout panel exists only in PENALTIES on the existing operation page',()=>{const {RefereeShootoutPanel}=modules('RefereeShootoutPanel.tsx'),c=shootoutContext();assert.equal(renderToStaticMarkup(React.createElement(RefereeShootoutPanel,{context:{...c,clock:{...c.clock,phase:'REGULATION_COMPLETE'}},refresh(){}})),'');const html=renderToStaticMarkup(React.createElement(RefereeShootoutPanel,{context:c,refresh(){}}));assert.match(html,/Luân lưu|Cầu thủ thực hiện/);assert.match(html,/Nguyễn Văn Một/);assert.doesNotMatch(html,/nhập UUID|Xác nhận nhận nhiệm vụ/);});
test('READ-only shootout view has no recording, setup or keeper replacement controls',()=>{const {RefereeShootoutPanel}=modules('RefereeShootoutPanel.tsx'),c=shootoutContext();c.assignment={...c.assignment,capabilities:['READ'],isFinalAuthority:false};const html=renderToStaticMarkup(React.createElement(RefereeShootoutPanel,{context:c,refresh(){}}));assert.doesNotMatch(html,/Cầu thủ thực hiện|Lưu thay thủ môn|Bắt đầu ghi nhận loạt sút/);});
test('shootout completion hides new kicks and enables only the authoritative clock ending',()=>{const {RefereeShootoutPanel}=modules('RefereeShootoutPanel.tsx'),{clockActions}=modules('refereeOperation.ts'),c=shootoutContext('h');const html=renderToStaticMarkup(React.createElement(RefereeShootoutPanel,{context:c,refresh(){}}));assert.match(html,/Kết quả trận chưa được công nhận/);assert.doesNotMatch(html,/Cầu thủ thực hiện/);assert.deepEqual(clockActions(c),['END_PERIOD']);c.shootout.issues=['Cần cân bằng số người'];assert.deepEqual(clockActions(c),[]);});
test('aggregate penalty fields cannot make clock ending available without per-kick winner',()=>{const {clockActions}=modules('refereeOperation.ts'),c=shootoutContext();c.result={homePenaltyScore:4,awayPenaltyScore:3};assert.deepEqual(clockActions(c),[]);});

test('server readiness distinguishes preparation from the right to start',()=>{
  const {clockActions}=modules('refereeOperation.ts');
  const context={...item,match:{...item.match,status:'LINEUP_CONFIRMED'},clock:{phase:'NOT_STARTED',isRunning:false},readiness:{crewPublished:true,tournamentStatus:'IN_PROGRESS',canPrepare:true,canStart:false}};
  assert.deepEqual(clockActions(context,Date.parse(item.schedule.scheduledDate)+1000),[]);
  assert.deepEqual(clockActions({...context,readiness:{...context.readiness,canStart:true}},Date.parse(item.schedule.scheduledDate)+1000),['START_MATCH']);
});
test('voided crew and paused tournament expose no clock operation buttons',()=>{
  const {clockActions}=modules('refereeOperation.ts');
  const context={...item,match:{...item.match,status:'IN_PROGRESS'},clock:{phase:'FIRST_HALF',isRunning:true},readiness:{crewPublished:false,tournamentStatus:'IN_PROGRESS'}};
  assert.deepEqual(clockActions(context),[]);
  assert.deepEqual(clockActions({...context,readiness:{crewPublished:true,tournamentStatus:'PAUSED'}}),[]);
});

test('six referee routes resolve without matching an invalid or unrelated path', () => {
  const { parseRefereeRoute, refereePaths } = modules('refereeRoutes.ts');
  for (const page of ['overview','assignments','reports']) assert.equal(parseRefereeRoute(refereePaths[page]).page, page);
  for (const page of ['assignment','operation','report']) assert.deepEqual(parseRefereeRoute(refereePaths[page](matchId)), {page, matchId});
  assert.equal(parseRefereeRoute('/referee/assignments/not-a-match').page, 'notFound');
  assert.equal(parseRefereeRoute('/btc').page, 'notFound');
});
test('overview prioritizes assignments and actionable matches without operation inputs', () => {
  const { RefereeOverviewPage } = modules('RefereeOverviewPage.tsx');
  const html = renderToStaticMarkup(React.createElement(RefereeOverviewPage, { items: [item], fullName: 'Tên trọng tài' }));
  assert.match(html, /<strong>1<\/strong> trận được phân công/);
  assert.match(html, /<strong>0<\/strong> trận có việc cần xử lý/);
  assert.match(html, /Tên trọng tài/); assert.match(html, /Đội A/);
  assert.doesNotMatch(html, /<(form|input|select|textarea)\b/);
  assert.doesNotMatch(html, /Bắt đầu trận|Ghi nhận bàn thắng|LINEUP_CONFIRMED|PUBLISHED/);
});
test('assignment filters intersect all fields and use Vietnamese local calendar dates', () => {
  const { filterRefereeAssignments: filter, emptyAssignmentFilters: defaults } = modules('RefereeAssignmentsPage.tsx');
  assert.equal(filter([item], {...defaults, from:'2026-12-18',to:'2026-12-18'}).length, 1);
  for (const value of [{ search:'không tồn tại' }, {tournamentId:'other'}, {position:'OTHER'}, {status:'FINISHED'}, {to:'2026-12-17'}, {from:'2026-12-19'}]) assert.equal(filter([item], {...defaults,...value}).length, 0);
  assert.equal(filter([item], {...defaults,search:'đội a',position:'REFEREE',status:'SCHEDULED',tournamentId:'t'}).length, 1);
});
test('assignment page links details and never offers accept/refuse assignment', () => {
  const { RefereeAssignmentsPage } = modules('RefereeAssignmentsPage.tsx');
  const html = renderToStaticMarkup(React.createElement(RefereeAssignmentsPage, {items:[item]}));
  assert.match(html, /Lịch phân công/); assert.match(html, new RegExp(`/referee/assignments/${matchId}`));
  assert.doesNotMatch(html, /Chấp nhận|Từ chối nhiệm vụ|Xác nhận nhận/);
});
test('assignments stay grouped by tournament before local calendar day', () => {
  const { RefereeAssignmentsPage } = modules('RefereeAssignmentsPage.tsx');
  const first = {...item, tournament:{...item.tournament,id:'a',name:'Giải A'}, match:{...item.match,id:'first'},schedule:{...item.schedule,scheduledDate:'2026-12-17T17:30:00Z'}};
  const nextDay = {...first,match:{...item.match,id:'next'},schedule:{...item.schedule,scheduledDate:'2026-12-18T17:30:00Z'}};
  const other = {...first,tournament:{...item.tournament,id:'b',name:'Giải B'},match:{...item.match,id:'other'}};
  const inputs=[nextDay,other,first];
  const html=renderToStaticMarkup(React.createElement(RefereeAssignmentsPage,{items:inputs}));
  const groups=[...html.matchAll(/<section class="rf-assignment-day"><header>(.*?)<\/header>/g)].map(match=>match[1]);
  assert.equal(groups.length,3);
  assert.match(groups[0],/Giải A/);assert.match(groups[0],/18\/12\/2026/);
  assert.match(groups[1],/Giải A/);assert.match(groups[1],/19\/12\/2026/);
  assert.match(groups[2],/Giải B/);
  assert.deepEqual(inputs.map(row=>row.match.id),['next','other','first']);
});
test('match details show identity, rules, lineup and own duty without operation forms', () => {
  const { RefereeMatchDetailPage } = modules('RefereeMatchDetailPage.tsx');
  const context = {...item, clock:{serverNow:'2026-12-17T17:30:00Z'}, rules:{matchDurationMinutes:50,knockoutDecisionMethod:'PENALTIES_ONLY'}, crew:[{refereeId:'u',fullName:'Trọng tài thử',label:'Trọng tài chính',isFinalAuthority:true,isMe:true}],lineups:[]};
  const html=renderToStaticMarkup(React.createElement(RefereeMatchDetailPage,{context}));
  for (const text of ['Điều lệ áp dụng','Tổ trọng tài','Đội hình thi đấu','Nhiệm vụ của bạn']) assert.match(html,new RegExp(text));
  assert.doesNotMatch(html,/Bắt đầu trận|Ghi nhận bàn thắng|\/operation"/);
});
test('operation permissions come from capabilities and final authority, never from a role selector', () => {
  const {clockActions,canRecordEvents}=modules('refereeOperation.ts');
  const context={...item,match:{...item.match,status:'IN_PROGRESS'},clock:{phase:'FIRST_HALF',isRunning:true}};
  assert.deepEqual(clockActions(context),['SUSPEND_PLAY','DECLARE_ADDED_TIME']); assert.equal(canRecordEvents(context),true);
  const assistant={...context,assignment:{...item.assignment,isFinalAuthority:false,capabilities:['READ','RECORD_EVENT']}};
  assert.deepEqual(clockActions(assistant),[]); assert.equal(canRecordEvents(assistant),true);
  const observer={...context,assignment:{...item.assignment,isFinalAuthority:false,capabilities:['READ']}};
  assert.deepEqual(clockActions(observer),[]); assert.equal(canRecordEvents(observer),false);
});
test('kickoff and decision rules constrain operation actions', () => {
  const {clockActions}=modules('refereeOperation.ts');
  const waiting={...item,match:{...item.match,status:'LINEUP_CONFIRMED'},clock:{phase:'NOT_STARTED',isRunning:false}};
  assert.deepEqual(clockActions(waiting,Date.parse('2026-01-01')),[]);
  assert.deepEqual(clockActions(waiting,Date.parse('2027-01-01')),['START_MATCH']);
  const completed={...item,match:{...item.match,stage:'KNOCKOUT',status:'IN_PROGRESS'},clock:{phase:'REGULATION_COMPLETE',isRunning:false},operationRules:operationRules('PENALTIES_ONLY','KNOCKOUT')};
  assert.deepEqual(clockActions(completed),['START_PENALTIES']);
  assert.deepEqual(clockActions({...completed,operationRules:operationRules('EXTRA_TIME_THEN_PENALTIES','KNOCKOUT')}),['START_EXTRA_TIME']);
  assert.deepEqual(clockActions({...completed,events:[{eventType:'GOAL',teamId:'h',phase:'FIRST_HALF'}]}),['END_MATCH']);
});
test('score aggregation counts own goals against the event team and respects halftime', () => {
  const {scoreFromEvents}=modules('refereeOperation.ts');
  const events=[{eventType:'GOAL',teamId:'h',minute:10,phase:'FIRST_HALF'},{eventType:'OWN_GOAL',teamId:'h',minute:28,phase:'FIRST_HALF'},{eventType:'PENALTY_GOAL',teamId:'a',minute:30,phase:'SECOND_HALF'},{eventType:'RED_CARD',teamId:'h',minute:15,phase:'FIRST_HALF'}];
  assert.deepEqual(scoreFromEvents(events,'h','a'),{home:1,away:2});
  assert.deepEqual(scoreFromEvents(events,'h','a','FIRST_HALF'),{home:1,away:1});
});
test('event minute continues across halves and includes running delta', () => {
  const {eventMinuteForClock,clockSeconds}=modules('refereeOperation.ts');
  assert.equal(eventMinuteForClock(45*60+5*60,30),50);
  assert.equal(eventMinuteForClock(119*60,120),121);
  assert.equal(clockSeconds(61),'01:01');
});
test('missing clock policy, administrative interruption and legacy clock review hide clock controls',()=>{
 const {clockActions}=modules('refereeOperation.ts'),base={...item,match:{...item.match,status:'IN_PROGRESS'},clock:{phase:'FIRST_HALF',isRunning:true,elapsedSeconds:1500}};
 assert.deepEqual(clockActions({...base,operationRules:null}),[]);
 assert.deepEqual(clockActions({...base,clock:{...base.clock,reviewRequired:true}}),[]);
 for(const interruption of ['POSTPONED','CANCELLED','ABANDONED'])assert.deepEqual(clockActions({...base,clock:{...base.clock,interruption}}),[]);
 assert.deepEqual(clockActions(base),['SUSPEND_PLAY','DECLARE_ADDED_TIME','END_PERIOD']);
});
test('event form captures actual period and revision without inferring the half from the minute',()=>{
 const {currentEventTiming}=modules('refereeOperation.ts');
 assert.deepEqual(currentEventTiming({...item,clock:{phase:'FIRST_HALF',version:9}},28*60),{phase:'FIRST_HALF',periodElapsedSeconds:1680,minute:28,expectedClockVersion:9});
 assert.equal(currentEventTiming({...item,clock:{phase:'SECOND_HALF',version:10}},0).minute,25);
});
test('operation initially shows only pre-match and no event entry forms', () => {
  const {RefereeOperationPage}=modules('RefereeOperationPage.tsx');
  const {DialogProvider}=load(path.join(root,'components/DialogProvider.tsx'));
  const context={...item,rules:{},lineups:[],events:[],crew:[],clock:{phase:'NOT_STARTED',isRunning:false,elapsedSeconds:0,version:0},playerNames:{}};
  const html=renderToStaticMarkup(React.createElement(DialogProvider,null,React.createElement(RefereeOperationPage,{context,refresh:()=>{}})));
  assert.match(html,/Chuẩn bị trận đấu/);assert.doesNotMatch(html,/rf-scoreboard|rf-event-form|rf-report-form|role="dialog"/);
  assert.doesNotMatch(html,/Chuyển nhiệm vụ|Phân công tự động/);
});
test('report list contains finished/recorded reports only and has no operation form', () => {
  const {RefereeReportsPage,reportableAssignments}=modules('RefereeReportsPage.tsx');
  assert.equal(reportableAssignments([item]).length,0);
  const finished={...item,match:{...item.match,status:'FINISHED'}};
  assert.equal(reportableAssignments([finished]).length,1);
  const html=renderToStaticMarkup(React.createElement(RefereeReportsPage,{items:[finished]}));
  assert.match(html,/Xem biên bản/);assert.doesNotMatch(html,/rf-event-form|Bắt đầu trận|rf-scoreboard/);
});
test('report detail is read-only and does not invent a report before the match', () => {
  const {RefereeReportDetailPage}=modules('RefereeReportsPage.tsx');
  const context={...item,rules:{},lineups:[],events:[],crew:[],clock:{phase:'NOT_STARTED',isRunning:false,elapsedSeconds:0,version:0},playerNames:{}};
  const html=renderToStaticMarkup(React.createElement(RefereeReportDetailPage,{context}));
  assert.match(html,/Biên bản chưa được gửi/);assert.doesNotMatch(html,/<(form|input|textarea)\b|Xác nhận kết quả &amp;/);
});
test('live operation shows capability tools with event modal closed initially', () => {
  const {RefereeOperationPage}=modules('RefereeOperationPage.tsx');const {DialogProvider}=load(path.join(root,'components/DialogProvider.tsx'));
  const context={...item,match:{...item.match,status:'IN_PROGRESS'},rules:{},lineups:[],events:[],crew:[],clock:{phase:'FIRST_HALF',isRunning:true,elapsedSeconds:60,totalElapsedSeconds:60,version:1},playerNames:{}};
  const render=(value)=>renderToStaticMarkup(React.createElement(DialogProvider,null,React.createElement(RefereeOperationPage,{context:value,refresh:()=>{}})));
  const html=render(context);assert.match(html,/rf-scoreboard/);assert.match(html,/rf-operation-team-grid/);assert.match(html,/Tạm dừng thi đấu/);assert.match(html,/Công bố bù giờ/);assert.doesNotMatch(html,/Kết thúc hiệp|rf-event-form|rf-report-form|Chuẩn bị trận đấu/);
  const observer=render({...context,assignment:{...item.assignment,isFinalAuthority:false,capabilities:['READ']}});
  assert.doesNotMatch(observer,/Kết thúc hiệp|Tạm dừng thi đấu|Công bố bù giờ/);assert.match(observer,/class="rf-team-event rf-kind-goal" disabled/);
});
test('post-match draft is initialized from recorded events and has no live toolbox', () => {
  const {RefereeOperationPage}=modules('RefereeOperationPage.tsx');const {DialogProvider}=load(path.join(root,'components/DialogProvider.tsx'));
  const context={...item,match:{...item.match,status:'FINISHED'},rules:{matchDurationMinutes:50},lineups:[],events:[{id:'g',teamId:'h',eventType:'GOAL',minute:10}],crew:[],clock:{phase:'ENDED',isRunning:false,elapsedSeconds:1500,totalElapsedSeconds:3000,version:5},playerNames:{}};
  const html=renderToStaticMarkup(React.createElement(DialogProvider,null,React.createElement(RefereeOperationPage,{context,refresh:()=>{}})));
  assert.match(html,/rf-report-form/);assert.match(html,/Lưu nháp biên bản/);assert.match(html,/Xác nhận kết quả &amp; biên bản/);assert.doesNotMatch(html,/rf-toolbox|rf-event-form|rf-scoreboard/);
});
test('crew detail handles one to more than four people without creating new duty enums', () => {
  const {RefereeCrewCard}=modules('RefereeMatchDetailPage.tsx');
  for(const count of [1,2,3,4,5]){const crew=Array.from({length:count},(_,index)=>({refereeId:`u${index}`,fullName:`Người ${index}`,label:`Vị trí ${index}`,isMe:index===0,isFinalAuthority:index===0}));const html=renderToStaticMarkup(React.createElement(RefereeCrewCard,{context:{...item,crew}}));assert.equal((html.match(/<li /g)||[]).length,count);assert.equal((html.match(/class="is-me"/g)||[]).length,1);}
});
test('assignment search includes a group when the round label does not repeat it', () => {
  const {filterRefereeAssignments:filter,emptyAssignmentFilters:defaults}=modules('RefereeAssignmentsPage.tsx');
  assert.equal(filter([{...item,groupName:'Bảng D',roundLabel:'Lượt 2 · Vòng 3'}],{...defaults,search:'bảng d'}).length,1);
  assert.equal(filter([{...item,groupName:null}],{...defaults,search:'bảng d'}).length,0);
});
test('round labels retain the group once and preserve labels for existing operation/report pages',()=>{
  const {roundDescription}=modules('RefereeShared.tsx');
  assert.equal(roundDescription({groupName:'Bảng A',roundLabel:'Bảng A · Lượt 1 · Vòng 2'}),'Bảng A · Lượt 1 · Vòng 2');
  assert.equal(roundDescription({groupName:'Bảng A',roundLabel:'Vòng 2'}),'Bảng A · Vòng 2');
  assert.equal(roundDescription({groupName:null,roundLabel:'Tứ kết'}),'Tứ kết');
});

// Effects are exercised only in this isolated test harness; production uses React.
function hookHarness() {
  const originals=Object.fromEntries(['useState','useEffect','useCallback'].map(key=>[key,React[key]]));
  const slots=[];let cursor=0,effects=[];
  const same=(a,b)=>a&&b&&a.length===b.length&&a.every((v,i)=>Object.is(v,b[i]));
  React.useState=(initial)=>{const index=cursor++;if(!slots[index])slots[index]={value:typeof initial==='function'?initial():initial};return [slots[index].value,next=>{slots[index].value=typeof next==='function'?next(slots[index].value):next;}];};
  React.useCallback=(callback,deps)=>{const index=cursor++;if(!slots[index]||!same(slots[index].deps,deps))slots[index]={value:callback,deps};return slots[index].value;};
  React.useEffect=(effect,deps)=>{const index=cursor++;if(!slots[index]||!same(slots[index].deps,deps)){const old=slots[index];slots[index]={deps};effects.push(()=>{old?.cleanup?.();slots[index].cleanup=effect();});}};
  return {render:callback=>{cursor=0;effects=[];const result=callback();effects.forEach(effect=>effect());return result;},close:()=>{slots.forEach(slot=>slot?.cleanup?.());Object.assign(React,originals);}};
}
const settle=()=>new Promise(resolve=>setImmediate(resolve));
test('open match clears private context after access is revoked and keeps no stale fallback',async()=>{
  const api=load(path.join(root,'api/refereePortal.ts')),original=api.getRefereeContext;
  const {ApiError}=load(path.join(root,'api/client.ts'));
  const {useRefereeContext}=modules('useRefereeContext.ts');const harness=hookHarness();
  const requests=[];api.getRefereeContext=()=>new Promise((resolve,reject)=>requests.push({resolve,reject}));
  try{
    const render=()=>harness.render(()=>useRefereeContext(matchId,0));
    assert.equal(render().loading,true);
    requests[0].resolve(item);await settle();assert.equal(render().context,item);
    render().refresh();render();assert.equal(render().loading,true);
    requests[1].reject(new ApiError(403,'Không còn quyền truy cập','REFEREE_MATCH_FORBIDDEN'));await settle();
    const revoked=render();assert.equal(revoked.context,null);assert.equal(revoked.accessDenied,true);assert.equal(revoked.loading,false);assert.match(revoked.error,/Không còn quyền/);
    revoked.refresh();render();requests[2].reject(new ApiError(503,'Máy chủ không khả dụng'));await settle();
    assert.equal(render().context,null);assert.equal(render().accessDenied,false);assert.match(render().error,/không khả dụng/);
  }finally{harness.close();api.getRefereeContext=original;}
});
test('switching match URLs never exposes the previous context or an out-of-order response',async()=>{
  const api=load(path.join(root,'api/refereePortal.ts')),original=api.getRefereeContext;
  const {useRefereeContext}=modules('useRefereeContext.ts');const harness=hookHarness();
  const requests=[];api.getRefereeContext=id=>new Promise((resolve,reject)=>requests.push({id,resolve,reject}));
  try{
    let id=matchId;const render=()=>harness.render(()=>useRefereeContext(id,0));
    render();requests[0].resolve(item);await settle();assert.equal(render().context,item);
    render().refresh();render();
    id='22222222-2222-4222-8222-222222222222';assert.equal(render().context,null);
    const next={...item,match:{...item.match,id}};requests[2].resolve(next);await settle();assert.equal(render().context,next);
    requests[1].reject(new Error('Previous match error'));await settle();assert.equal(render().context,next);assert.equal(render().error,null);
    render().refresh();render();const updated={...next,assignment:{...next.assignment,isFinalAuthority:false,capabilities:['READ']}};
    requests[3].resolve(updated);await settle();assert.deepEqual(render().context.assignment.capabilities,['READ']);
  }finally{harness.close();api.getRefereeContext=original;}
});
test('personal refresh uses SSE, focus, reconnect and a visible-tab read check with cleanup',()=>{
  const originalGlobals={window:global.window,document:global.document,EventSource:global.EventSource};
  const windowTarget=new EventTarget(),documentTarget=new EventTarget(),timers=new Map();let stream;
  windowTarget.setInterval=(callback,delay)=>{assert.equal(delay,30000);timers.set(1,callback);return 1;};windowTarget.clearInterval=id=>timers.delete(id);
  documentTarget.visibilityState='visible';global.window=windowTarget;global.document=documentTarget;
  global.EventSource=class extends EventTarget{constructor(url,options){super();assert.match(url,/\/api\/matches\/live\/stream$/);assert.equal(options.withCredentials,true);stream=this;}close(){this.closed=true;}};
  const harness=hookHarness();let count=0;
  try{
    const connection=[];const {useRefereeRefresh}=modules('useRefereeRefresh.ts');harness.render(()=>useRefereeRefresh(()=>count++,value=>connection.push(value)));
    stream.onopen();assert.deepEqual(connection,[true]);assert.equal(count,0);
    stream.onerror();stream.onopen();assert.deepEqual(connection,[true,false,true]);assert.equal(count,1);
    stream.dispatchEvent(new Event('sync-required'));assert.equal(count,2);count=0;
    windowTarget.dispatchEvent(new Event('focus'));assert.equal(count,1);
    documentTarget.visibilityState='hidden';timers.get(1)();windowTarget.dispatchEvent(new Event('focus'));assert.equal(count,1);
    documentTarget.visibilityState='visible';documentTarget.dispatchEvent(new Event('visibilitychange'));windowTarget.dispatchEvent(new Event('online'));timers.get(1)();stream.dispatchEvent(new Event('match-update'));assert.equal(count,5);
    harness.close();assert.equal(stream.closed,true);assert.equal(timers.size,0);windowTarget.dispatchEvent(new Event('focus'));assert.equal(count,5);
  }finally{harness.close();for(const [key,value] of Object.entries(originalGlobals)){if(value===undefined)delete global[key];else global[key]=value;}}
});
test('no-assignment overview and list show genuine empty states without operation inputs',()=>{
  const {RefereeOverviewPage}=modules('RefereeOverviewPage.tsx');const {RefereeAssignmentsPage}=modules('RefereeAssignmentsPage.tsx');
  const overview=renderToStaticMarkup(React.createElement(RefereeOverviewPage,{items:[],fullName:'Trọng tài chưa được giao trận'}));
  const list=renderToStaticMarkup(React.createElement(RefereeAssignmentsPage,{items:[]}));
  assert.match(overview,/Không có trận cần tác nghiệp ngay/);assert.match(list,/Chưa có phân công chính thức/);
  assert.doesNotMatch(overview+list,/Chấp nhận nhiệm vụ|Từ chối nhiệm vụ|Bắt đầu trận|rf-event-form/);
});
module.exports = { load, modules, item, matchId };

test('assignment navigation follows the field-check window, match state and published capabilities', () => {
  const { assignmentAction } = modules('refereeWorkspacePresentation.ts');
  const now = Date.parse('2026-12-17T18:10:00Z');
  const at = effectiveNow => ({ effectiveNow, checkedAt: new Date(now).toISOString(), preparationMinutes: 30,
    canPrepare: true, canStart: false, canOperate: true, canWorkOnReport: true });
  const prep = { ...item, workflow: at(new Date(now).toISOString()) };
  assert.equal(assignmentAction(prep, now).label, 'Kiểm tra đội hình trước trận');
  for (const time of ['2026-12-17T17:59:59Z', '2026-12-17T18:45:00Z']) {
    assert.equal(assignmentAction({ ...prep, workflow: at(time) }, now).label, 'Xem phân công');
  }
  assert.match(assignmentAction({ ...prep, workflow: { ...prep.workflow, canPrepare: false } }, now).href, /\/assignments\//);
  const live = { ...prep, match: { ...item.match, status: 'IN_PROGRESS' } };
  assert.equal(assignmentAction(live, now).label, 'Điều hành trận đấu');
  const reader = { ...item.assignment, capabilities: ['READ'], isFinalAuthority: false };
  assert.equal(assignmentAction({ ...live, assignment: reader }, now).label, 'Xem phân công');
  const post = { ...prep, match: { ...item.match, status: 'FINISHED' } };
  assert.equal(assignmentAction({ ...post, assignment: { ...reader, capabilities: ['READ', 'MANAGE_REPORT'] } }, now).label, 'Hoàn thiện biên bản');
  const pending = { status: 'PENDING', requiresOrganizerReview: false };
  assert.equal(assignmentAction({ ...post, report: pending }, now).label, 'Kiểm tra & xác nhận biên bản');
  assert.match(assignmentAction({ ...post, report: { ...pending, requiresOrganizerReview: true } }, now).href, /\/reports\//);
  assert.equal(assignmentAction({ ...post, workflow: null }, now).label, 'Xem phân công');
  assert.equal(assignmentAction({ ...post, match: { ...item.match, status: 'VERIFIED' }, report: { status: 'APPROVED' } }, now).label, 'Xem biên bản đã hoàn thành');
});

test('referee notices resolve assigned match names and suppress invalid or revoked destinations', () => {
  const { refereeNotice } = modules('refereeWorkspacePresentation.ts');
  const payload = { title: 'Phân công trọng tài', body: `Trận ${matchId}`, data: { matchId } };
  assert.match(refereeNotice(payload, [item]).body, /Đội A – Đội B/);
  assert.match(refereeNotice(payload, [item]).href, /\/assignments\//);
  for (const [notice, rows] of [[payload, []], [{ ...payload, data: { matchId, kind: 'REPLACED_OUT' } }, [item]]]) {
    const view = refereeNotice(notice, rows);
    assert.equal(view.href, null);
    assert.doesNotMatch(view.body, new RegExp(matchId));
  }
});

test('shootout selection posts a real API command with both versions and an operation ID',async()=>{
 const api=load(path.join(root,'api/matchShootout.ts')),saved=api.changeMatchShootout,originals=Object.fromEntries(['useState','useRef','useEffect'].map(k=>[k,React[k]])),slots=[];let cursor=0,refreshes=0;
 React.useState=initial=>{const i=cursor++;if(!slots[i])slots[i]={value:typeof initial==='function'?initial():initial};return [slots[i].value,v=>{slots[i].value=typeof v==='function'?v(slots[i].value):v;}];};React.useRef=initial=>{const i=cursor++;return slots[i]??(slots[i]={current:initial});};React.useEffect=()=>{};
 const calls=[];api.changeMatchShootout=async(id,input)=>{calls.push({id,input});return {};};
 try{const {RefereeShootoutPanel}=modules('RefereeShootoutPanel.tsx'),context=shootoutContext(),render=()=>{cursor=0;return RefereeShootoutPanel({context,refresh:()=>refreshes++});},nodes=tree=>{const a=[];function walk(n){if(Array.isArray(n))return n.forEach(walk);if(!n||typeof n!=='object')return;a.push(n);walk(n.props?.children);}walk(tree);return a;};
 let tree=render();const label=nodes(tree).find(n=>n.type==='label'&&n.props.children?.[0]==='Cầu thủ thực hiện');nodes(label).find(n=>n.type==='select').props.onChange({target:{value:'h1'}});tree=render();nodes(tree).find(n=>n.type==='button'&&n.props.children==='● Thành công').props.onClick();await settle();assert.equal(calls.length,1);assert.equal(calls[0].id,matchId);assert.equal(calls[0].input.action,'KICK');assert.equal(calls[0].input.playerId,'h1');assert.equal(calls[0].input.scored,true);assert.equal(calls[0].input.expectedVersion,2);assert.equal(calls[0].input.expectedClockVersion,9);assert.match(calls[0].input.operationId,/^[0-9a-f-]{36}$/);assert.equal(refreshes,1);
 }finally{Object.assign(React,originals);api.changeMatchShootout=saved;}
});

test('event tools keep goals disabled during suspension while allowing lawful cards',()=>{
 const {canRecordEvents,canRecordAdministrativeEvent}=modules('refereeOperation.ts');
 const c={...item,match:{...item.match,status:'IN_PROGRESS'},clock:{phase:'FIRST_HALF',isRunning:false,interruption:'PLAY_SUSPENDED'}};
 assert.equal(canRecordEvents(c),false);assert.equal(canRecordAdministrativeEvent(c),true);
 assert.equal(canRecordAdministrativeEvent({...c,assignment:{...c.assignment,capabilities:['READ']}}),false);
});
test('substitution modal selects two real lineup players and sends a single idempotent API operation',async()=>{
 const api=load(path.join(root,'api/competition.ts')),dialog=load(path.join(root,'components/DialogProvider.tsx')),originalApi=api.createMatchEvent,originalCorrection=api.correctMatchEvent,originalDialog=dialog.useDialog;
 const originals=Object.fromEntries(['useState','useRef','useEffect'].map(k=>[k,React[k]])),slots=[];let cursor=0;
 React.useState=initial=>{const i=cursor++;if(!slots[i])slots[i]={value:typeof initial==='function'?initial():initial};return [slots[i].value,v=>{slots[i].value=typeof v==='function'?v(slots[i].value):v;}];};
 React.useRef=initial=>{const i=cursor++;if(!slots[i])slots[i]={current:initial};return slots[i];};React.useEffect=()=>{};
 dialog.useDialog=()=>({confirm:async()=>true,prompt:async()=>null});const calls=[];api.createMatchEvent=async input=>{calls.push(input);return {event:{id:'persisted-event'}};};
 try{
  const {RefereeOperationPage}=modules('RefereeOperationPage.tsx'),lineups=[{id:'l1',teamId:'h',playerId:'starter',fullName:'Cầu thủ xuất phát',jerseyNumber:1,isStarting:true},{id:'l2',teamId:'h',playerId:'bench',fullName:'Cầu thủ dự bị',jerseyNumber:7,isStarting:false}];
  const context={...item,match:{...item.match,status:'IN_PROGRESS'},lineups,events:[],crew:[],clock:{phase:'FIRST_HALF',isRunning:true,elapsedSeconds:60,totalElapsedSeconds:60,version:2},playerNames:{}};
  const render=()=>{cursor=0;return RefereeOperationPage({context,refresh:()=>{}});};
  const nodes=tree=>{const list=[];function visit(node){if(Array.isArray(node)){node.forEach(visit);return;}if(!node||typeof node!=='object')return;list.push(node);visit(node.props?.children);}visit(tree);return list;};
  let tree=render();assert.equal(nodes(tree).find(n=>n.type?.name==='Modal').props.open,false);
  nodes(tree).find(n=>n.type?.name==='RefereeTeamPanel'&&n.props.tone==='home').props.onEvent('SUBSTITUTION_OUT','h');tree=render();
  const modal=nodes(tree).find(n=>n.type?.name==='Modal');assert.equal(modal.props.open,true);
  const pickers=nodes(modal).filter(n=>n.type?.name==='RefereePlayerPicker');assert.equal(pickers.length,2);assert.equal(pickers[0].props.teamId,'h');assert.equal(pickers[1].props.incoming,true);pickers[0].props.onChange('starter');pickers[1].props.onChange('bench');tree=render();
  const form=nodes(tree).find(n=>n.type==='form'&&n.props.className==='rf-event-form');form.props.onSubmit({preventDefault(){}});await settle();
  assert.equal(calls.length,1);assert.equal(calls[0].eventType,'SUBSTITUTION_OUT');assert.equal(calls[0].playerId,'starter');assert.equal(calls[0].relatedPlayerId,'bench');assert.match(calls[0].operationId,/^[0-9a-f-]{36}$/);assert.equal(calls[0].expectedClockVersion,2);assert.equal(nodes(render()).find(n=>n.type?.name==='Modal').props.open,false);
  const yellow={id:'yellow',matchId,teamId:'h',playerId:'starter',eventType:'YELLOW_CARD',phase:'FIRST_HALF',periodElapsedSeconds:30,minute:0,eventSequence:'1',createdAt:'2026-12-18T01:00:00Z',revision:1};
  context.events=[yellow];tree=render();nodes(tree).find(n=>n.type?.name==='RefereeTeamPanel'&&n.props.tone==='home').props.onEvent('YELLOW_CARD','h');tree=render();
  nodes(tree).find(n=>n.type?.name==='RefereePlayerPicker').props.onChange('starter');tree=render();assert.match(nodes(tree).find(n=>n.type?.name==='Modal').props.title,/thẻ vàng thứ hai/);
  nodes(tree).find(n=>n.type==='form'&&n.props.className==='rf-event-form').props.onSubmit({preventDefault(){}});await settle();assert.equal(calls[1].eventType,'SECOND_YELLOW_CARD');assert.equal(calls[1].playerId,'starter');
  context.operationRules=operationRules();context.operationRules.rules.values.redCardReduction='FUTSAL_TWO_MINUTES';context.events=[{...yellow,id:'red',eventType:'RED_CARD'}];tree=render();
  nodes(tree).find(n=>n.type?.name==='RefereeTeamPanel'&&n.props.tone==='home').props.onEvent('REPLACEMENT_IN','h','starter');tree=render();
  const replacementModal=nodes(tree).find(n=>n.type?.name==='Modal'),replacementPickers=nodes(replacementModal).filter(n=>n.type?.name==='RefereePlayerPicker');assert.equal(replacementPickers.length,1,'Dismissed player is fixed; only the incoming player can be selected');assert.equal(replacementPickers[0].props.label,'Cầu thủ vào sân');
  replacementPickers[0].props.onChange('bench');tree=render();nodes(tree).find(n=>n.type==='form'&&n.props.className==='rf-event-form').props.onSubmit({preventDefault(){}});await settle();assert.equal(calls[2].eventType,'REPLACEMENT_IN');assert.equal(calls[2].playerId,'bench');assert.equal(calls[2].relatedPlayerId,'starter');
  const goal={id:'goal',matchId,teamId:'h',playerId:'starter',eventType:'GOAL',phase:'FIRST_HALF',periodElapsedSeconds:60,minute:1,eventSequence:'1',createdAt:'2026-12-18T01:00:00Z',revision:1};
  context.events=[goal,{...goal,id:'out',eventType:'SUBSTITUTION_OUT',periodElapsedSeconds:120,eventSequence:'2',substitutionId:'pair',relatedPlayerId:'bench'},{...goal,id:'in',playerId:'bench',eventType:'SUBSTITUTION_IN',periodElapsedSeconds:120,eventSequence:'3',substitutionId:'pair',relatedPlayerId:'starter'}];context.clock={...context.clock,phase:'SECOND_HALF',version:3};
  const corrections=[];api.correctMatchEvent=async(id,input)=>{corrections.push({id,input});return {event:{id:'corrected-goal'}};};tree=render();nodes(tree).find(n=>n.type?.name==='RefereeTimeline').props.onEdit(goal);tree=render();
  const editModal=nodes(tree).find(n=>n.type?.name==='Modal');assert.equal(editModal.props.open,true);const picker=nodes(editModal).find(n=>n.type?.name==='RefereePlayerPicker');assert(picker.props.playing.onField.has('starter'),'The original on-field player remains selectable even after being substituted');
  nodes(editModal).find(n=>n.type==='input'&&n.props.minLength===5).props.onChange({target:{value:'Correct the recorded goal with an audited reason'}});tree=render();nodes(tree).find(n=>n.type==='form'&&n.props.className==='rf-event-form').props.onSubmit({preventDefault(){}});await settle();assert.equal(corrections.length,1);assert.equal(corrections[0].id,'goal');assert.equal(corrections[0].input.phase,'FIRST_HALF');assert.equal(corrections[0].input.expectedClockVersion,3);assert.equal(corrections[0].input.expectedRevision,1);assert.equal(calls.length,3);
 }finally{Object.assign(React,originals);api.createMatchEvent=originalApi;api.correctMatchEvent=originalCorrection;dialog.useDialog=originalDialog;}
});
