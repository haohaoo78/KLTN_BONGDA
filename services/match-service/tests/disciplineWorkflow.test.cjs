const {test}=require('node:test'),assert=require('node:assert/strict');
process.env.DATABASE_URL='postgresql://unused@127.0.0.1:1/admin_unit';
process.env.SCHEDULING_DATABASE_URL=process.env.DATABASE_URL;process.env.DISCIPLINE_DATABASE_URL=process.env.DATABASE_URL;
const service=require('../dist/discipline/services/disciplineService');
const repo=require('../dist/discipline/repositories/disciplineRepository');
const projection=require('../dist/discipline/services/disciplineProjection');
const reject=(promise,code)=>assert.rejects(promise,e=>e.code===code);
test('manual decisions require a case, reason and applicable clause',async()=>{
 await reject(service.issueDisciplinaryDecision({action:'WARNING'},'actor'),'DISCIPLINE_BASIS_REQUIRED');
 await reject(service.issueDisciplinaryDecision({complaintId:'case',action:'WARNING',notes:'short'},'actor'),'DISCIPLINE_BASIS_REQUIRED');
 await reject(service.issueDisciplinaryDecision({complaintId:'case',notes:'Reason and clause'},'actor'),'INVALID_ACTION');
});
test('duration cannot be ambiguous, nonintegral, negative or an invalid date',async()=>{
 const input={complaintId:'case',playerId:'player',action:'SUSPEND',notes:'Authorized reason and clause'};
 await reject(service.issueDisciplinaryDecision({...input,additionalMatchesSuspended:1,startDate:'2026-12-01',endDate:'2026-12-05'},'actor'),'SUSPENSION_DURATION_AMBIGUOUS');
 for(const value of [-1,0,1.5])await reject(service.issueDisciplinaryDecision({...input,additionalMatchesSuspended:value},'actor'),'INVALID_MATCH_SUSPENSION');
 await reject(service.issueDisciplinaryDecision({...input,startDate:'invalid',endDate:'invalid'},'actor'),'INVALID_DATES');
});
test('invalid complaint shape is a client error, never a server trim failure',async()=>{
 for(const input of [{},{description:'valid description'},{description:7,complaintType:'RESULT'},{description:'A valid description',complaintType:'RESULT',evidence:7}])await reject(service.submitComplaint(input),'COMPLAINT_INVALID');
});

test('appeals reject malformed or oversized grounds before loading a dossier',async()=>{
 for(const input of [{},{description:8},{description:'  '},{description:'a'.repeat(4001)},{description:'Valid',evidence:5},{description:'Valid',evidence:'a'.repeat(8001)}]){
  await reject(service.submitComplaintAppeal(input),'APPEAL_INVALID');
 }
});
test('appeal availability and submission share the same decision window', async () => {
 const deadlines = require('../dist/services/complaintDeadlineService');
 const originalDeadline = deadlines.complaintDeadline;
 const originalFind = repo.findComplaintById;
 const originalCreate = repo.createComplaintAppeal;
 const complaint = {id:'case', matchId:'match', status:'REJECTED', submittedBy:'captain', reviewedAt:'2026-12-12T10:00:00Z'};
 const appeal = {id:'appeal', complaintId:'case', status:'PENDING'};
 const deadline = '2026-12-13T10:00:00Z';
 let expired = false;
 let checks = 0;
 let created = 0;
 deadlines.complaintDeadline = async (matchId, anchor) => {
  checks++;
  assert.equal(matchId, complaint.matchId);
  assert.equal(anchor, complaint.reviewedAt);
  return {deadline, expired};
 };
 repo.findComplaintById = async () => complaint;
 repo.createComplaintAppeal = async () => { created++; return appeal; };
 try {
  for (const [item, actor, existing] of [
   [{...complaint, status:'UNDER_REVIEW'}, 'captain', null],
   [complaint, 'another-captain', null],
   [{...complaint, reviewedAt:null}, 'captain', null],
   [complaint, 'captain', appeal],
  ]) {
   const result = await service.getComplaintAppealAvailability(item, actor, existing);
   assert.equal(result.canSubmit, false);
   assert.ok(result.reason);
  }
  assert.equal(checks, 0);
  assert.deepEqual(await service.getComplaintAppealAvailability(complaint, 'captain', null), {canSubmit:true, deadlineAt:deadline, reason:null});
  const input = {complaintId:'case', submittedBy:'captain', description:'Cần xem lại minh chứng.'};
  assert.equal(await service.submitComplaintAppeal(input), appeal);
  expired = true;
  const result = await service.getComplaintAppealAvailability(complaint, 'captain', null);
  assert.equal(result.canSubmit, false);
  assert.equal(result.deadlineAt, deadline);
  await reject(service.submitComplaintAppeal(input), 'APPEAL_WINDOW_CLOSED');
  assert.equal(created, 1);
 } finally {
  deadlines.complaintDeadline = originalDeadline;
  repo.findComplaintById = originalFind;
  repo.createComplaintAppeal = originalCreate;
 }
});
test('a lift must have an audited reason',async()=>{
 await reject(service.liftSuspension('s','actor',undefined),'SUSPENSION_REVIEW_REASON_REQUIRED');
 await reject(service.liftSuspension('s','actor','short'),'SUSPENSION_REVIEW_REASON_REQUIRED');
});
test('a future match-count sanction does not suspend the player before its effective date',async()=>{
 const saved=repo.listSuspensions,sync=projection.assertDisciplineSynchronized;
 repo.listSuspensions=async()=>[{isActive:true,matchesSuspended:2,startDate:'2099-01-01T00:00:00Z'}];projection.assertDisciplineSynchronized=async()=>{};
 try{assert.equal(await service.checkPlayerSuspension('p','t'),false);repo.listSuspensions=async()=>[{isActive:true,matchesSuspended:2,startDate:'2000-01-01T00:00:00Z'}];assert.equal(await service.checkPlayerSuspension('p','t'),true);}finally{repo.listSuspensions=saved;projection.assertDisciplineSynchronized=sync;}
});
test('a target fixture before the effective date cannot consume or activate a future ban',async()=>{
 const saved=repo.listSuspensions,sync=projection.assertDisciplineSynchronized;
 repo.listSuspensions=async()=>[{isActive:true,matchesSuspended:2,startDate:'2099-01-01T00:00:00Z',teamId:'team'}];projection.assertDisciplineSynchronized=async()=>{};
 const query={query:async sql=>({rows:[sql.includes('home_team_id')?{tournament_id:'t',home_team_id:'team',away_team_id:'other',match_date:'2026-12-02T00:00:00Z'}:sql.includes('match_date')?{match_date:'2026-12-02T00:00:00Z'}:{tournament_id:'t'}]})};
 try{assert.equal(await service.checkPlayerSuspension('p','t','m',query),false);}finally{repo.listSuspensions=saved;projection.assertDisciplineSynchronized=sync;}
});
test('a date ban is scoped to the sanctioned team and declared stage, including historical reads',async()=>{
 const saved=repo.listSuspensions,sync=projection.assertDisciplineSynchronized;
 repo.listSuspensions=async()=>[{isActive:true,matchesSuspended:null,startDate:'2000-01-01',endDate:'2099-01-01',teamId:'sanctioned',scopeStage:'GROUP'}];projection.assertDisciplineSynchronized=async()=>{};
 const query={query:async sql=>({rows:[sql.includes('tournament_id')?{tournament_id:'t',home_team_id:'other',away_team_id:'also-other',stage:'GROUP'}:{match_date:'2026-12-02'}]})};
 try{assert.equal(await service.checkPlayerSuspension('p','t','m',query),false);}finally{repo.listSuspensions=saved;projection.assertDisciplineSynchronized=sync;}
});
test('an additional sanction cannot silently overlap an existing active sanction',async()=>{
 const db=require('../dist/discipline/lib/db'),original=db.getPool,queries=[];
 const client={release(){},async query(sql){queries.push(sql);if(sql.startsWith('SELECT * FROM complaints'))return{rows:[{id:'case',status:'APPROVED',tournament_id:'t'}]};if(sql.startsWith('SELECT id FROM suspensions'))return{rows:[{id:'active-ban'}]};return{rows:[]};}};
 db.getPool=()=>({connect:async()=>client});
 try{await reject(repo.createDisciplinaryDecision({complaintId:'case',playerId:'p',action:'Additional suspension',notes:'Basis and reason'},'actor',{tournamentId:'t',playerId:'p'}),'CONCURRENT_DISCIPLINE_REVIEW_REQUIRED');assert(queries.includes('ROLLBACK'));assert(!queries.some(sql=>sql.startsWith('INSERT')));}finally{db.getPool=original;}
});
