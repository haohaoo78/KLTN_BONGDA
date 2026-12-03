const test=require('node:test'),assert=require('node:assert/strict');
process.env.DATABASE_URL='postgresql://unused@127.0.0.1:1/test';process.env.SCHEDULING_DATABASE_URL=process.env.DATABASE_URL;process.env.DISCIPLINE_DATABASE_URL=process.env.DATABASE_URL;
const db=require('../dist/lib/db'),discipline=require('../dist/discipline/services/disciplineService'),repo=require('../dist/repositories/matchSquadRepository'),realtime=require('../dist/realtime/matchRealtime'),notifications=require('../dist/services/matchPreparationNotification'),squads=require('../dist/services/matchSquadService');
const {revalidateDisciplineSquads}=require('../dist/services/squadDisciplineRevalidation');
test('new ban removes approval and publishes updates without changing submitted entries or revision',async t=>{
 const writes=[],notices=[],history=[];
 t.mock.method(db,'getPool',()=>({query:async sql=>sql.includes('match_event_discipline_outbox')?{rowCount:0,rows:[]}:{rows:[{match_id:'next',team_id:'team',player_id:'player'}]}}));
 t.mock.method(discipline,'checkPlayerSuspension',async()=>true);
 t.mock.method(repo,'squadTransaction',async(id,work)=>work({query:async(sql,params)=>{if(sql.startsWith('SELECT *'))return{rows:[{revision:4,submitted_at:new Date(),submitted_by:'captain'}]};if(sql.startsWith('SELECT 1'))return{rowCount:sql.includes('FROM lineups')?1:0};writes.push({sql,params});return{rowCount:1}}},{id,status:'LINEUP_CONFIRMED'}));
 t.mock.method(repo,'squadHistory',async(...args)=>history.push(args));t.mock.method(realtime,'publishMatchUpdate',async()=>{});
 t.mock.method(squads,'matchRoster',async()=>({players:[{id:'player',fullName:'Cầu thủ X',reasons:['Thẻ đỏ trực tiếp']}]}));
 for(const method of ['notifyMatchCaptains','notifyMatchReferees'])t.mock.method(notifications,method,async(...args)=>{notices.push(args);return[]});
 await revalidateDisciplineSquads('tournament');
 assert(writes.some(w=>w.sql.includes('reviewed_at=NULL')));assert(writes.some(w=>w.sql.includes("status='SCHEDULED'")));
 assert(!writes.some(w=>/lineups|revision=|status='CHANGES_REQUESTED'/.test(w.sql)));
 assert.equal(history[0][3],4);assert.equal(history[0][4],'ELIGIBILITY_CHANGED');assert.equal(notices.length,2);assert(notices.every(args=>args.some(value=>typeof value==='string'&&value.includes('Cầu thủ X'))));
});
test('pending discipline synchronization defers notification and invalidation until canonical state is ready',async t=>{
 t.mock.method(db,'getPool',()=>({query:async()=>({rowCount:1})}));let called=false;t.mock.method(discipline,'checkPlayerSuspension',async()=>{called=true;return true});
 await revalidateDisciplineSquads('tournament');assert.equal(called,false);
});
test('a concurrently removed selection never invalidates the newer submitted lineup',async t=>{
 t.mock.method(db,'getPool',()=>({query:async sql=>sql.includes('match_event_discipline_outbox')?{rowCount:0,rows:[]}:{rows:[{match_id:'next',team_id:'team',player_id:'removed'}]}}));
 t.mock.method(discipline,'checkPlayerSuspension',async()=>true);
 t.mock.method(repo,'squadTransaction',async(id,work)=>work({query:async sql=>{assert(sql.includes('FROM lineups'));return{rowCount:0}}},{id,status:'SCHEDULED'}));
 t.mock.method(repo,'squadHistory',async()=>assert.fail('Historical submission must remain unchanged'));
 t.mock.method(notifications,'notifyMatchCaptains',async()=>assert.fail('No stale notification'));
 await revalidateDisciplineSquads('tournament');
});
