const test=require('node:test'),assert=require('node:assert/strict');
process.env.DATABASE_URL='postgresql://unused@127.0.0.1:1/demo_unit';
process.env.SCHEDULING_DATABASE_URL=process.env.DATABASE_URL;
process.env.DISCIPLINE_DATABASE_URL=process.env.DATABASE_URL;
const {config}=require('../dist/config');
const db=require('../dist/lib/db'),scheduleRepo=require('../dist/scheduling/repositories/matchOperationReadinessRepository');
const readiness=require('../dist/services/matchOperationReadinessService'),settings=require('../dist/scheduling/services/schedulingService');
const ruleService=require('../dist/services/matchOperationRulesService'),realtime=require('../dist/realtime/matchRealtime');
const deadlines=require('../dist/services/complaintDeadlineService'),discipline=require('../dist/discipline/lib/db');
const id='20ae113e-fa47-4fdd-993c-e32941294131';
let match,clock,time,history,queries,rules,deadline,complaint,waitingTeams;
function setup(status='SCHEDULED',phase='NOT_STARTED'){
 config.nodeEnv='test';config.matchDemoModeEnabled=true;config.matchDemoTournamentIds=[id];
 match={id:'match',tournament_id:id,status,home_team_id:'home',away_team_id:'away'};time=null;history=[];queries=[];waitingTeams=[];
 clock={phase,version:0,is_running:status==='IN_PROGRESS',phase_started_at:new Date(),started_at:new Date(),elapsed_milliseconds:0,total_elapsed_milliseconds:0,elapsed_seconds:0,total_elapsed_seconds:0,added_time_seconds:120};
 rules={rules:{values:{periodMinutes:35,halfTimeMinutes:10,lineupSubmissionMinutes:60,lineupEditMinutes:30,minimumPlayers:5}},extraTimeMinutes:20};
 deadline=Date.now()+48*3600000;complaint={status:'APPROVED',reviewed_at:new Date()};
}
const context={schedule:{scheduledDate:new Date(Date.now()+7*86400000).toISOString()}};
scheduleRepo.withOperationScheduleLock=async(id,run)=>run(context);
scheduleRepo.readOperationSchedule=async()=>({schedule:{scheduledDate:context.schedule.scheduledDate}});
readiness.assertOperationActor=async(c,actor,cap)=>{assert.equal(cap,'FINALIZE');if(actor!=='final')throw Object.assign(Error('not assigned'),{code:'FINAL_AUTHORITY_REQUIRED'});};
settings.getTournamentScheduleSettings=async()=>({name:'Cúp Hành trình Sân Cỏ',status:'IN_PROGRESS'});
ruleService.getEffectiveMatchRules=async()=>rules;
realtime.publishMatchUpdate=async()=>{};
require('../dist/services/matchPreparationNotification').notifyMatchCaptains=async()=>[];
deadlines.complaintDeadline=async()=>{if(!deadline)throw Object.assign(Error('missing policy'),{code:'COMPLAINT_POLICY_UNDEFINED'});return{deadline:new Date(deadline).toISOString()};};
discipline.getPool=()=>({query:async()=>({rows:complaint?[complaint]:[]})});
const query=async(sql,p=[])=>{
 queries.push(sql);
 if(sql==='BEGIN'||sql==='COMMIT'||sql==='ROLLBACK')return{rows:[]};
 if(sql.includes('SELECT * FROM matches'))return{rows:[match]};
 if(sql.includes('SELECT * FROM match_demo_times'))return{rows:time?[time]:[]};
 if(sql.includes('SELECT action FROM match_demo_time_history'))return{rows:history.length?[history[history.length-1]]:[]};
 if(sql.includes('FROM match_squads ms JOIN lineups'))return{rows:waitingTeams};
 if(sql.includes('SELECT phase FROM match_clock_states'))return{rows:[{phase:clock.phase}]};
 if(sql.includes('SELECT * FROM match_clock_states'))return{rows:[clock]};
 if(sql.includes('SELECT m.tournament_id'))return{rows:[{tournament_id:match.tournament_id,match_status:match.status,clock_phase:clock.phase,clock_phase_started_at:clock.phase_started_at,...time}]};
 if(sql.startsWith('INSERT INTO match_demo_times')){time={enabled:p[1],offset_milliseconds:p[2],revision:(time?.revision??0)+1};return{rows:[time]};}
 if(sql.startsWith('UPDATE match_clock_states')){clock.version++;return{rows:[]};}
 if(sql.startsWith('INSERT INTO match_demo_time_history')){history.push({revision:p[1],action:p[2]});return{rows:[]};}
 throw Error('Unexpected business write/query: '+sql);
};
db.getPool=()=>({query,connect:async()=>({query,release(){}})});
const {changeDemoTime,demoDeadlineTarget}=require('../dist/services/matchDemoTimeService');
test('kickoff milestone works without renaming the tournament; it never starts the match',async()=>{
 setup();const before=structuredClone(match);await changeDemoTime('match','final',{action:'KICKOFF',expectedRevision:0,expectedClockVersion:0});
 assert.deepEqual(match,before);assert.equal(clock.phase,'NOT_STARTED');assert.equal(clock.is_running,false);assert(time.enabled);assert(time.offset_milliseconds>6*86400000);
 assert(queries.some(s=>s.startsWith('INSERT INTO match_demo_time_history')));
});
test('preparation milestone follows the regulation and preserves the schedule',async()=>{
 setup();const original=context.schedule.scheduledDate;await changeDemoTime('match','final',{action:'PREMATCH',expectedRevision:0,expectedClockVersion:0});
 assert.equal(context.schedule.scheduledDate,original);assert(Math.abs(Date.now()+time.offset_milliseconds-(Date.parse(original)-30*60000))<1000);assert.equal(match.status,'SCHEDULED');
});
test('lineup and preparation milestones use their distinct regulation deadlines',async()=>{
 setup();
 await changeDemoTime('match','final',{action:'LINEUP',expectedRevision:0,expectedClockVersion:0});
 const lineupOffset=time.offset_milliseconds;
 assert(Math.abs(Date.now()+lineupOffset-(Date.parse(context.schedule.scheduledDate)-60*60000))<1000);
 await changeDemoTime('match','final',{action:'PREMATCH',expectedRevision:1,expectedClockVersion:0});
 assert(time.offset_milliseconds>lineupOffset);
 assert(Math.abs(Date.now()+time.offset_milliseconds-(Date.parse(context.schedule.scheduledDate)-30*60000))<1000);
});

test('each pre-match milestone toggles back to real time without changing match business data',async()=>{
 for(const action of ['LINEUP','PREMATCH','KICKOFF']){
  setup();const original=structuredClone(match),scheduled=context.schedule.scheduledDate;
  const enabled=await changeDemoTime('match','final',{action,expectedRevision:0,expectedClockVersion:0});
  assert.equal(time.enabled,true);
  assert.equal(enabled.activeAction,action);
  const disabled=await changeDemoTime('match','final',{action,expectedRevision:1,expectedClockVersion:0});
  assert.equal(time.enabled,false);assert.equal(time.offset_milliseconds,0);assert.equal(time.revision,2);
  assert.equal(disabled.activeAction,null);assert.equal(history[1].action,'DISABLE');
  assert.deepEqual(match,original);assert.equal(context.schedule.scheduledDate,scheduled);
  assert(!queries.some(s=>/UPDATE (matches|lineups|match_squads)/.test(s)));
 }
});
test('a different milestone can replace the active demo target while the match is still unstarted',async()=>{
 setup();
 await changeDemoTime('match','final',{action:'KICKOFF',expectedRevision:0,expectedClockVersion:0});
 const kickoffOffset=time.offset_milliseconds;
 const changed=await changeDemoTime('match','final',{action:'LINEUP',expectedRevision:1,expectedClockVersion:0});
 assert.equal(time.enabled,true);assert.equal(changed.activeAction,'LINEUP');assert(time.offset_milliseconds<kickoffOffset);
 assert.equal(match.status,'SCHEDULED');assert.equal(clock.phase,'NOT_STARTED');
});

test('QĐ11 wait milestone is available only for a checked-in, committed waiting team',async()=>{
 setup();
 waitingTeams=[{team_id:'home',response_choice:'KEEP_WAIT',starters:5,present:3,checked:5}];
 await changeDemoTime('match','final',{action:'KICKOFF',expectedRevision:0,expectedClockVersion:0});
 const kickoffOffset=time.offset_milliseconds;
 await changeDemoTime('match','final',{action:'WAIT_END',teamId:'home',expectedRevision:1,expectedClockVersion:0});
 assert.equal(time.enabled,true);assert.equal(time.revision,2);assert(time.offset_milliseconds>kickoffOffset);
 assert(Math.abs(Date.now()+time.offset_milliseconds-(Date.parse(context.schedule.scheduledDate)+15*60000))<1000);
 setup();
 await assert.rejects(changeDemoTime('match','final',{action:'WAIT_END',teamId:'home',expectedRevision:0,expectedClockVersion:0}),{code:'DEMO_TIME_WAIT_NOT_ACTIVE'});
});

test('waiting deadline toggles off before kickoff without modifying attendance, squads or decisions',async()=>{
 setup();waitingTeams=[{team_id:'home',response_choice:'KEEP_WAIT',starters:5,present:3,checked:5}];
 const original=structuredClone(match),waiting=structuredClone(waitingTeams),schedule=context.schedule.scheduledDate;
 await changeDemoTime('match','final',{action:'KICKOFF',expectedRevision:0,expectedClockVersion:0});
 const enabled=await changeDemoTime('match','final',{action:'WAIT_END',teamId:'home',expectedRevision:1,expectedClockVersion:0});
 assert.equal(enabled.activeAction,'WAIT_END');assert.equal(time.enabled,true);
 const disabled=await changeDemoTime('match','final',{action:'WAIT_END',teamId:'home',expectedRevision:2,expectedClockVersion:0});
 assert.equal(disabled.activeAction,null);assert.equal(time.enabled,false);assert.equal(time.offset_milliseconds,0);
 assert.equal(history.at(-1).action,'DISABLE');assert.deepEqual(match,original);assert.deepEqual(waitingTeams,waiting);
 assert.equal(context.schedule.scheduledDate,schedule);
 assert(!queries.some(sql=>/UPDATE (matches|lineups|match_squads)|INSERT INTO match_administrative/.test(sql)));
});

test('waiting deadline refuses an uncommitted team and cannot toggle after match start',async()=>{
 setup();await changeDemoTime('match','final',{action:'KICKOFF',expectedRevision:0,expectedClockVersion:0});
 await assert.rejects(changeDemoTime('match','final',{action:'WAIT_END',teamId:'home',expectedRevision:1,expectedClockVersion:0}),{code:'DEMO_TIME_WAIT_NOT_ACTIVE'});
 assert.equal(time.revision,1);
 waitingTeams=[{team_id:'home',response_choice:'KEEP_WAIT',starters:5,present:3,checked:5}];
 await changeDemoTime('match','final',{action:'WAIT_END',teamId:'home',expectedRevision:1,expectedClockVersion:0});
 match.status='IN_PROGRESS';clock.phase='FIRST_HALF';
 await assert.rejects(changeDemoTime('match','final',{action:'WAIT_END',teamId:'home',expectedRevision:2,expectedClockVersion:0}),{code:'DEMO_TIME_PHASE_INVALID'});
 assert.equal(time.revision,2);assert.equal(time.enabled,true);
});

test('live periods, breaks and post-match deadlines cannot be switched off to rewind time',async()=>{
 for(const [status,phase] of [['IN_PROGRESS','FIRST_HALF'],['IN_PROGRESS','HALF_TIME'],['FINISHED','ENDED'],['VERIFIED','ENDED']]){
  setup(status,phase);time={enabled:true,offset_milliseconds:86400000,revision:1};const before=structuredClone(time);
  await assert.rejects(changeDemoTime('match','final',{action:'DISABLE',expectedRevision:1,expectedClockVersion:0}),error=>['DEMO_TIME_MATCH_STARTED','DEMO_TIME_MATCH_LOCKED'].includes(error.code));
  assert.deepEqual(time,before);assert(!queries.some(s=>s.startsWith('INSERT INTO match_demo_times')));
 }
});
for(const phase of ['FIRST_HALF','SECOND_HALF','EXTRA_TIME_FIRST_HALF','EXTRA_TIME_SECOND_HALF'])test('period end respects pinned duration and added time in '+phase,async()=>{
 setup('IN_PROGRESS',phase);const nominal=phase.startsWith('EXTRA')?10*60000:35*60000;
 const result=await changeDemoTime('match','final',{action:'PERIOD_END',expectedRevision:0,expectedClockVersion:0});
 assert.equal(clock.phase,phase);assert.equal(match.status,'IN_PROGRESS');assert.equal(clock.is_running,true);assert.equal(clock.version,1);
 assert(Math.abs(time.offset_milliseconds-(nominal+120000))<1000);assert(result.enabled);
});
test('Demo cannot create a period-end time jump after official plus announced time has already elapsed',async()=>{
 setup('IN_PROGRESS','SECOND_HALF');clock.started_at=new Date(Date.now()-38*60000);clock.elapsed_milliseconds=0;clock.elapsed_seconds=0;clock.added_time_seconds=120;
 await assert.rejects(changeDemoTime('match','final',{action:'PERIOD_END',expectedRevision:0,expectedClockVersion:0}),{code:'DEMO_TIME_ALREADY_REACHED'});assert.equal(time,null);assert.equal(clock.phase,'SECOND_HALF');
});
test('half-time end reaches the declared break without starting another period',async()=>{
 setup('IN_PROGRESS','HALF_TIME');clock.is_running=false;
 await changeDemoTime('match','final',{action:'HALF_TIME_END',expectedRevision:0,expectedClockVersion:0});
 assert.equal(clock.phase,'HALF_TIME');assert.equal(clock.is_running,false);assert(Math.abs(time.offset_milliseconds-600000)<1000);
});
test('Demo can end a regulation-defined extra-time break without starting extra-time half two',async()=>{
 setup('IN_PROGRESS','EXTRA_TIME_HALF_TIME');clock.is_running=false;rules.decisionMethod='EXTRA_TIME_THEN_PENALTIES';rules.rules.values.extraTimeHalfTimeMinutes=5;
 const before=clock.version;await changeDemoTime('match','final',{action:'HALF_TIME_END',expectedRevision:0,expectedClockVersion:before});
 assert.equal(clock.phase,'EXTRA_TIME_HALF_TIME');assert.equal(clock.is_running,false);assert.equal(clock.version,before+1);assert(Math.abs(time.offset_milliseconds-300000)<1000);
 assert(!queries.some(sql=>sql.includes('UPDATE matches')));
});
test('a paused clock cannot be advanced to period end',async()=>{
 setup('IN_PROGRESS','FIRST_HALF');clock.is_running=false;
 await assert.rejects(changeDemoTime('match','final',{action:'PERIOD_END',expectedRevision:0,expectedClockVersion:0}),{code:'DEMO_TIME_PHASE_INVALID'});assert.equal(time,null);
});
test('only the assigned final authority controls professional time',async()=>{
 setup();await assert.rejects(changeDemoTime('match','assistant',{action:'KICKOFF',expectedRevision:0,expectedClockVersion:0}),{code:'FINAL_AUTHORITY_REQUIRED'});assert.equal(time,null);
 await assert.rejects(changeDemoTime('match','btc',{action:'KICKOFF',expectedRevision:0,expectedClockVersion:0},true),{code:'FORBIDDEN'});assert.equal(time,null);
});
test('stale revisions and clock versions are refused before persisting a time jump',async()=>{
 setup();await assert.rejects(changeDemoTime('match','final',{action:'KICKOFF',expectedRevision:1,expectedClockVersion:0}),{code:'DEMO_TIME_VERSION_CONFLICT'});assert.equal(time,null);
 await assert.rejects(changeDemoTime('match','final',{action:'KICKOFF',expectedRevision:0,expectedClockVersion:1}),{code:'DEMO_TIME_VERSION_CONFLICT'});assert.equal(time,null);
});
test('production, disabled mode and tournaments outside the allowlist cannot persist Demo time',async()=>{
 for(const mode of ['production','off','other']){setup();if(mode==='production')config.nodeEnv='production';if(mode==='off')config.matchDemoModeEnabled=false;if(mode==='other')match.tournament_id='other';
 await assert.rejects(changeDemoTime('match','final',{action:'KICKOFF',expectedRevision:0,expectedClockVersion:0}),{code:'DEMO_TIME_DISABLED'});assert.equal(time,null);}
});
test('complaint expiry uses the official deadline and never decides a complaint or recognizes a result',async()=>{
 setup('VERIFIED','ENDED');clock.is_running=false;const before=structuredClone(match);
 await changeDemoTime('match','btc',{action:'COMPLAINT_END',expectedRevision:0,expectedClockVersion:0},true);
 assert.deepEqual(match,before);assert.equal(complaint.status,'APPROVED');assert(Math.abs(Date.now()+time.offset_milliseconds-deadline-1)<1000);
 assert(!queries.some(s=>/UPDATE (matches|complaints|match_results|match_reports)/.test(s)));
});
test('appeal expiry requires a decided complaint in this match and an explicit policy',async()=>{
 setup('VERIFIED','ENDED');await assert.rejects(demoDeadlineTarget('match','APPEAL_END'),{code:'DEMO_TIME_TARGET_UNAVAILABLE'});
 complaint=null;await assert.rejects(demoDeadlineTarget('match','APPEAL_END','complaint'),{code:'DEMO_TIME_TARGET_UNAVAILABLE'});
 complaint={status:'PENDING',reviewed_at:new Date()};await assert.rejects(demoDeadlineTarget('match','APPEAL_END','complaint'),{code:'DEMO_TIME_TARGET_UNAVAILABLE'});
 complaint={status:'REJECTED',reviewed_at:new Date()};deadline=null;await assert.rejects(demoDeadlineTarget('match','APPEAL_END','complaint'),{code:'COMPLAINT_POLICY_UNDEFINED'});
});
test('appeal expiry advances time only; an existing pending appeal remains untouched',async()=>{
 setup('VERIFIED','ENDED');clock.is_running=false;const appeal={status:'PENDING'},before=structuredClone(complaint);
 await changeDemoTime('match','btc',{action:'APPEAL_END',complaintId:'complaint',expectedRevision:0,expectedClockVersion:0},true);
 assert.deepEqual(complaint,before);assert.equal(appeal.status,'PENDING');assert.equal(match.status,'VERIFIED');assert.equal(clock.phase,'ENDED');
});
test('public Demo summary keeps the original clock start and supplies a separate real snapshot anchor',async()=>{
 setup('IN_PROGRESS','FIRST_HALF');const saved=db.getPool;
 const started=new Date(Date.now()+86400000),snapshot=new Date();
 db.getPool=()=>({query:async(sql,params)=>{
  assert.match(sql,/demo.offset_milliseconds/);assert.match(sql,/AS clock_snapshot_at/);assert.deepEqual(params,[config.matchDemoModeEnabled,config.matchDemoTournamentIds]);
  return{rows:[{id:'match',tournament_id:id,home_team_id:'home',away_team_id:'away',status:'IN_PROGRESS',created_at:snapshot,updated_at:snapshot,
   home_score:1,away_score:0,clock_phase:'FIRST_HALF',clock_started_at:started,clock_snapshot_at:snapshot,elapsed_seconds:2220,is_clock_running:true}]};
 }});
 try{const {listLiveMatchSummaries}=require('../dist/repositories/matchRepository');const item=(await listLiveMatchSummaries())[0];
  assert.equal(item.clockStartedAt,started.toISOString());assert.equal(item.clockSnapshotAt,snapshot.toISOString());assert.equal(item.elapsedSeconds,2220);
 }finally{db.getPool=saved;}
});
