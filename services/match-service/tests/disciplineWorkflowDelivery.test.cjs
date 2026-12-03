const {test}=require('node:test'),assert=require('node:assert/strict');
process.env.DATABASE_URL='postgresql://unused@127.0.0.1:1/admin_unit';process.env.SCHEDULING_DATABASE_URL=process.env.DATABASE_URL;process.env.DISCIPLINE_DATABASE_URL=process.env.DATABASE_URL;
const db=require('../dist/discipline/lib/db'),match=require('../dist/lib/db'),realtime=require('../dist/realtime/matchRealtime'),squads=require('../dist/services/squadDisciplineRevalidation');
const {processDisciplineWorkflowDelivery}=require('../dist/discipline/services/disciplineWorkflowDelivery');
test('delivery retries keep recipient keys, avoid duplicate revalidation and publish even when notifications fail',async()=>{
 const originals={db:db.getPool,match:match.getPool,publish:realtime.publishMatchUpdate,revalidate:squads.revalidateDisciplineSquads,fetch:global.fetch};
 const job={id:1,payload:{tournamentId:'t',matchId:'m',teamId:'team',playerId:'p',submittedBy:'captain',recordId:'record',category:'DISCIPLINARY_DECISION',title:'Decision',revalidate:true},completed_at:null};
 let checks=0,publications=0,failing=true;const messages=[];
 const client={release(){},async query(sql,args){if(sql.includes('SELECT * FROM discipline_workflow_outbox'))return{rows:job.completed_at?[]:[job]};if(sql.includes("'{revalidated}'"))job.payload={...job.payload,revalidated:true};if(sql.includes("'{realtimePublished}'"))job.payload={...job.payload,realtimePublished:true};if(sql.includes('completed_at=NOW()'))job.completed_at=new Date();return{rows:[]};}};
 db.getPool=()=>({connect:async()=>client});match.getPool=()=>({connect:async()=>({query:async()=>({rows:[]}),release(){}})});
 squads.revalidateDisciplineSquads=async(_id,strict)=>{assert.equal(strict,true);checks++};realtime.publishMatchUpdate=async()=>{publications++};
 global.fetch=async(url,options)=>{const path=new URL(url).pathname;if(path.includes('captain-notification'))return{ok:true,json:async()=>({userId:'captain'})};if(path.includes('operation-governance'))return{ok:true,json:async()=>({governance:{organizerUserIds:['btc','captain']}})};if(path.includes('ownership'))return{ok:true,json:async()=>({userId:'player'})};const message=JSON.parse(options.body);messages.push(message);return{ok:!failing||message.userId!=='btc'};};
 try{
  assert.equal(await processDisciplineWorkflowDelivery(1),0);assert.equal(job.completed_at,null);assert.equal(publications,1);assert.equal(checks,1);
  failing=false;assert.equal(await processDisciplineWorkflowDelivery(1),1);assert.equal(publications,1);assert.equal(checks,1);
  assert.deepEqual([...new Set(messages.map(m=>m.userId))].sort(),['btc','captain','player']);
  assert.equal(messages.filter(m=>m.userId==='captain').length,2);assert.equal(messages[0].idempotencyKey,messages.findLast(m=>m.userId==='captain').idempotencyKey);
  assert(messages.every(m=>m.data.recordId==='record'&&m.data.matchId==='m'&&!('evidence' in m.data)&&!m.body.includes('private')));
 }finally{db.getPool=originals.db;match.getPool=originals.match;realtime.publishMatchUpdate=originals.publish;squads.revalidateDisciplineSquads=originals.revalidate;global.fetch=originals.fetch;}
});
