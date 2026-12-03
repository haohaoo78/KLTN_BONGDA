const test=require('node:test'),assert=require('node:assert/strict');
process.env.DATABASE_URL='postgresql://unused@127.0.0.1:1/squad_unit';process.env.SCHEDULING_DATABASE_URL=process.env.DATABASE_URL;process.env.DISCIPLINE_DATABASE_URL=process.env.DATABASE_URL;
const {validateSquad}=require('../dist/services/matchSquadValidation');
const {parseSquadEntries,assertSquadTimeWindow}=require('../dist/services/matchSquadService');
const {changedFieldCheckPlayers}=require('../dist/repositories/matchSquadRepository');
test('submitted positions reject unknown or missing values; legacy aliases remain valid',()=>{
 for(const position of ['ALIEN',null]){const d=data(7);d.entries[1].position=position;assert(validateSquad(d.entries,d.roster,d.rules).some(i=>i.code==='SQUAD_POSITION_INVALID'||i.code==='SQUAD_POSITION_REQUIRED'));}
 for(const position of ['DEF','MID','FWD','DF','MF','FW']){const d=data(7);d.entries[1].position=position;assert.deepEqual(validateSquad(d.entries,d.roster,d.rules),[]);}
});
test('field checks are invalidated for changed or removed players only',()=>{
 const {entries}=data(7),next=entries.map(e=>({...e}));next[1].jerseyNumber=88;next[2].position='DEF';next[3].isStarting=false;next.splice(4,1);
 assert.deepEqual(changedFieldCheckPlayers(entries,next),['p1','p2','p3','p4']);assert.deepEqual(changedFieldCheckPlayers(entries,entries.map(e=>({...e}))),[]);
});
function data(n){const entries=Array.from({length:n},(_,i)=>({playerId:'p'+i,jerseyNumber:i+1,position:i?'MF':'GK',isStarting:true}));const roster={players:entries.map(p=>({id:p.playerId,eligible:true,reasons:[]}))};const rules={missing:{LINEUP:[]},rules:{values:{startingPlayers:n,minimumPlayers:n===11?7:n===7?4:3,maxSubstitutes:n,goalkeepers:1,shirtNumbers:'UNIQUE_1_99'}}};return {entries,roster,rules};}
for(const n of [5,7,11])test(`valid squad uses the actual ${n}-player rule profile`,()=>{const d=data(n);assert.deepEqual(validateSquad(d.entries,d.roster,d.rules),[]);});
test('club membership does not substitute for tournament roster membership',()=>{const d=data(7);d.entries[1].playerId='outside';assert(validateSquad(d.entries,d.roster,d.rules).some(i=>i.code==='SQUAD_PLAYER_INELIGIBLE'&&i.playerId==='outside'));});
test('withdrawn or suspended roster player retains a precise reason',()=>{for(const reason of ['Withdrawn','Suspended']){const d=data(7);Object.assign(d.roster.players[1],{eligible:false,reasons:[reason]});assert(validateSquad(d.entries,d.roster,d.rules).some(i=>i.message===reason));}});
test('duplicate player and shirt are rejected separately',()=>{const d=data(7);d.entries[1]={...d.entries[0]};const codes=validateSquad(d.entries,d.roster,d.rules).map(i=>i.code);assert(codes.includes('SQUAD_DUPLICATE_PLAYER'));assert(codes.includes('SQUAD_DUPLICATE_SHIRT'));});
test('minimum and goalkeeper constraints cannot be bypassed at submit',()=>{const d=data(11);d.entries=d.entries.slice(1,5);const codes=validateSquad(d.entries,d.roster,d.rules).map(i=>i.code);assert(codes.includes('SQUAD_TOO_FEW_PLAYERS'));assert(codes.includes('SQUAD_GOALKEEPER_REQUIRED'));});
test('incomplete draft is allowed without creating a submitted squad',()=>{const d=data(11);assert.deepEqual(validateSquad([],d.roster,d.rules,false),[]);assert(validateSquad([],d.roster,d.rules,true).length>0);});
test('starter and bench upper limits apply to drafts too',()=>{const d=data(5);d.rules.rules.values.startingPlayers=4;assert(validateSquad(d.entries,d.roster,d.rules,false).some(i=>i.code==='SQUAD_STARTER_LIMIT'));d.entries.forEach(p=>p.isStarting=false);d.rules.rules.values.maxSubstitutes=2;assert(validateSquad(d.entries,d.roster,d.rules,false).some(i=>i.code==='SQUAD_BENCH_LIMIT'));});
test('unknown lineup rules block submission, without invented fallback limits',()=>{const d=data(5);d.rules.missing.LINEUP=['Rulebook'];assert(validateSquad(d.entries,d.roster,d.rules).some(i=>i.code==='MATCH_RULES_UNDEFINED'));assert.deepEqual(validateSquad([],d.roster,d.rules,false),[]);});
test('shirt range follows the configured rule',()=>{const d=data(5);d.entries[1].jerseyNumber=105;assert(validateSquad(d.entries,d.roster,d.rules).some(i=>i.code==='SQUAD_SHIRT_INVALID'));d.rules.rules.values.shirtNumbers='UNIQUE';assert.deepEqual(validateSquad(d.entries,d.roster,d.rules),[]);});
test('malformed payload is rejected before any database write',()=>{assert.throws(()=>parseSquadEntries([{playerId:'bad',isStarting:true}]),{code:'SQUAD_INVALID'});assert.throws(()=>parseSquadEntries({}),{code:'SQUAD_INVALID'});});
test('three-minute preparation locks routine lineup edits and first submissions',()=>{
 const kickoff=Date.now()+60*60000,values={lineupEditMinutes:3,lineupSubmissionMinutes:0};
 assert.doesNotThrow(()=>assertSquadTimeWindow(kickoff-3*60000-1,kickoff,{status:'SUBMITTED',submittedAt:new Date().toISOString()},values,true,false));
 for(const status of ['DRAFT','SUBMITTED'])assert.throws(()=>assertSquadTimeWindow(kickoff-3*60000,kickoff,{status,submittedAt:status==='SUBMITTED'?new Date().toISOString():null},values,true,false),{code:'SQUAD_PREPARATION_LOCKED'});
});
test('only a previously submitted squad requested for changes can be corrected during preparation',()=>{
 const kickoff=Date.now()+60*60000,values={lineupEditMinutes:30,lineupSubmissionMinutes:60};
 assert.doesNotThrow(()=>assertSquadTimeWindow(kickoff-2*60000,kickoff,{status:'CHANGES_REQUESTED',submittedAt:new Date().toISOString(),responseChoice:null},values,true,false));
 assert.doesNotThrow(()=>assertSquadTimeWindow(kickoff-2*60000,kickoff,{status:'CHANGES_REQUESTED',submittedAt:new Date().toISOString(),responseChoice:'ADJUSTING'},values,true,false));
 assert.throws(()=>assertSquadTimeWindow(kickoff-2*60000,kickoff,{status:'CHANGES_REQUESTED',submittedAt:new Date().toISOString()},values,false,false),{code:'SQUAD_PREPARATION_SUBMIT_REQUIRED'});
 assert.throws(()=>assertSquadTimeWindow(kickoff-2*60000,kickoff,{status:'CHANGES_REQUESTED',submittedAt:null},values,true,false),{code:'SQUAD_PREPARATION_LOCKED'});
 assert.throws(()=>assertSquadTimeWindow(kickoff-2*60000,kickoff,{status:'CHANGES_REQUESTED',submittedAt:new Date().toISOString(),responseChoice:'KEEP_WAIT'},values,true,false),{code:'SQUAD_PREPARATION_LOCKED'});
 assert.throws(()=>assertSquadTimeWindow(kickoff,kickoff,{status:'CHANGES_REQUESTED',submittedAt:new Date().toISOString()},values,true,false),{code:'SQUAD_MATCH_LOCKED'});
 assert.throws(()=>assertSquadTimeWindow(kickoff-31*60000,kickoff,{status:'DRAFT',submittedAt:null},values,true,false),{code:'SQUAD_DEADLINE_PASSED'});
});
test('submitted squads may be updated after the first-submission deadline until preparation starts',()=>{
 const kickoff=Date.now()+60*60000,values={lineupEditMinutes:15,lineupSubmissionMinutes:60};
 assert.doesNotThrow(()=>assertSquadTimeWindow(kickoff-30*60000,kickoff,{status:'SUBMITTED',submittedAt:new Date(kickoff-70*60000).toISOString()},values,true,false));
 assert.throws(()=>assertSquadTimeWindow(kickoff-30*60000,kickoff,{status:'DRAFT',submittedAt:null},values,true,false),{code:'SQUAD_DEADLINE_PASSED'});
 assert.throws(()=>assertSquadTimeWindow(kickoff-15*60000,kickoff,{status:'SUBMITTED',submittedAt:new Date(kickoff-70*60000).toISOString()},values,true,false),{code:'SQUAD_PREPARATION_LOCKED'});
});
test('late submission permission is one successful submit only and cannot cross kickoff',()=>{
 const kickoff=Date.now()+60*60000,values={lineupEditMinutes:15,lineupSubmissionMinutes:60},draft={status:'DRAFT',submittedAt:null};
 assert.doesNotThrow(()=>assertSquadTimeWindow(kickoff-5*60000,kickoff,draft,values,true,false,true));
 assert.throws(()=>assertSquadTimeWindow(kickoff-5*60000,kickoff,draft,values,false,false,true),{code:'SQUAD_SUPPLEMENTAL_SUBMIT_REQUIRED'});
 assert.throws(()=>assertSquadTimeWindow(kickoff,kickoff,draft,values,true,false,true),{code:'SQUAD_MATCH_LOCKED'});
 assert.throws(()=>assertSquadTimeWindow(kickoff-5*60000,kickoff,draft,values,true,false,false),{code:'SQUAD_PREPARATION_LOCKED'});
});
