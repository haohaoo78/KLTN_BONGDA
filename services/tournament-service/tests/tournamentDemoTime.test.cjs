const test=require('node:test'),assert=require('node:assert/strict');
const {config}=require('../dist/config');
const {tournamentDemoTarget}=require('../dist/services/tournamentDemoTimeService');
const {tournamentDemoTimeAllowed,tournamentNow}=require('../dist/services/tournamentTime');
const {isWithinAnyRegistrationPeriod}=require('../dist/services/registrationPeriod');
const {closeExpiredTournamentRegistrations}=require('../dist/repositories/tournamentRepository');
const id='20ae113e-fa47-4fdd-993c-e32941294131';
const start='2026-12-01T00:00:00+07:00',end='2026-12-06T23:59:59.999+07:00',now=Date.parse('2026-11-29T12:00:00+07:00');
const input=()=>({status:'OPEN_REGISTRATION',periods:[{startDate:start,endDate:end}]});
test('one common opt-in is scoped by tournament and never active in production',()=>{
 config.demoTimeTournamentIds=[id];config.demoTimeEnabled=true;
 for(const env of ['production','staging','unknown']){config.nodeEnv=env;assert.equal(tournamentDemoTimeAllowed(id),false);}
 for(const env of ['development','test']){config.nodeEnv=env;assert.equal(tournamentDemoTimeAllowed(id),true);assert.equal(tournamentDemoTimeAllowed('other'),false);}
 config.demoTimeEnabled=false;assert.equal(tournamentDemoTimeAllowed(id),false);
});
test('opening advances to the next start without changing status, dates or periods',()=>{
 const before=input(),copy=structuredClone(before);assert.equal(tournamentDemoTarget('REGISTRATION_OPEN',before,now),Date.parse(start));assert.deepEqual(before,copy);
 assert.equal(before.status,'OPEN_REGISTRATION');
 assert.equal(isWithinAnyRegistrationPeriod(before.periods,now),false);
 assert.equal(isWithinAnyRegistrationPeriod(before.periods,Date.parse(start)),true);
});
test('opening an already active, expired or locked window never rewinds/reopens it',()=>{
 assert.throws(()=>tournamentDemoTarget('REGISTRATION_OPEN',input(),Date.parse(start)),{code:'DEMO_TIME_ALREADY_REACHED'});
 assert.throws(()=>tournamentDemoTarget('REGISTRATION_OPEN',input(),Date.parse(end)+1),{code:'DEMO_TIME_TARGET_UNAVAILABLE'});
 assert.throws(()=>tournamentDemoTarget('REGISTRATION_OPEN',{...input(),status:'ROSTER_LOCKED'},now),{code:'DEMO_TIME_STAGE_INVALID'});
});
test('expiry includes the final millisecond and respects every configured period',()=>{
 const before=input(),copy=structuredClone(before),target=tournamentDemoTarget('REGISTRATION_CLOSE',before,now);
 assert.equal(target,Date.parse(end)+1);assert.deepEqual(before,copy);
 assert.equal(isWithinAnyRegistrationPeriod(before.periods,target),false);
 before.periods.push({startDate:'2026-12-08',endDate:'2026-12-10'});
 assert.equal(tournamentDemoTarget('REGISTRATION_CLOSE',before,now),Date.parse('2026-12-11T00:00:00+07:00'));
 assert.throws(()=>tournamentDemoTarget('REGISTRATION_CLOSE',{status:'DRAFT',periods:[]},now),{code:'DEMO_TIME_STAGE_INVALID'});
});
test('draw milestone requires roster lock and the scheduled session; it never starts a draw',()=>{
 const draw={...input(),status:'ROSTER_LOCKED',scheduledDraw:{status:'SCHEDULED',scheduledAt:'2026-12-12T10:00:00+07:00'}},copy=structuredClone(draw);
 assert.equal(tournamentDemoTarget('DRAW_START',draw,now),Date.parse(draw.scheduledDraw.scheduledAt));assert.deepEqual(draw,copy);
 for(const status of ['POSTPONED','CANCELLED','LIVE'])assert.throws(()=>tournamentDemoTarget('DRAW_START',{...draw,scheduledDraw:{...draw.scheduledDraw,status}},now),{code:'DEMO_TIME_STAGE_INVALID'});
 assert.throws(()=>tournamentDemoTarget('DRAW_START',{...draw,status:'REGISTRATION_CLOSED'},now),{code:'DEMO_TIME_STAGE_INVALID'});
 assert.throws(()=>tournamentDemoTarget('DRAW_START',draw,Date.parse(draw.scheduledDraw.scheduledAt)),{code:'DEMO_TIME_ALREADY_REACHED'});
});
test('global off uses real time without reading or changing a stored jump; on resumes it',async()=>{
 config.nodeEnv='test';config.demoTimeEnabled=true;config.demoTimeTournamentIds=[id];const offset=86400000,wall=Date.now();
 const q={query:async(sql,params)=>{assert.deepEqual(params,[id]);return{rows:[{offset_milliseconds:offset}]};}};
 assert(Math.abs((await tournamentNow(id,q)).getTime()-wall-offset)<1000);
 const empty={query:async()=>({rows:[]})};
 assert(Math.abs((await tournamentNow('other',empty)).getTime()-Date.now())<1000);
 config.demoTimeEnabled=false;
 const mustNotQuery={query:async()=>{throw Error('Off must not read or mutate Demo time');}};
 assert(Math.abs((await tournamentNow(id,mustNotQuery)).getTime()-Date.now())<1000);
 config.demoTimeEnabled=true;
 assert(Math.abs((await tournamentNow(id,q)).getTime()-Date.now()-offset)<1000);
 config.demoTimeTournamentIds=['other'];assert(Math.abs((await tournamentNow(id,mustNotQuery)).getTime()-Date.now())<1000);
});
test('Demo expiry reuses the ordinary sweep with an exact ID and never globally releases claims',async()=>{
 config.nodeEnv='test';config.demoTimeEnabled=true;config.demoTimeTournamentIds=[id];const calls=[];
 const q={query:async(sql,params)=>{calls.push({sql,params});return{rowCount:1,rows:[]};}};
 assert.equal(await closeExpiredTournamentRegistrations(id,q),1);assert.equal(calls.length,1);
 assert.match(calls[0].sql,/SET status='REGISTRATION_CLOSED'/);assert.match(calls[0].sql,/t.id=\$1/);assert.deepEqual(calls[0].params,[id,true,[id]]);
 assert.doesNotMatch(calls[0].sql,/APPROVED|ROSTER_LOCKED|UPDATE registration_periods/);
});
