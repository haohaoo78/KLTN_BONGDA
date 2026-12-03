const {test}=require('node:test'),assert=require('node:assert/strict');
process.env.DATABASE_URL='postgresql://unused@127.0.0.1:1/admin_unit';
const db=require('../dist/lib/db'),repo=require('../dist/repositories/matchRepository');
test('referee correction reads constrain both fixture and sender using bound parameters',async()=>{
 const original=db.getPool;let query;
 db.getPool=()=>({query:async(sql,params)=>{query={sql,params};return{rows:[]};}});
 try{assert.deepEqual(await repo.listResultCorrectionRequests('t',undefined,'m','ref'),[]);assert.deepEqual(query.params,['t',null,'m','ref']);assert.match(query.sql,/match_id=\$3/);assert.match(query.sql,/requested_by=\$4/);assert(!query.sql.includes("'ref'"));
 await repo.listResultCorrectionRequests('t','PENDING');assert.deepEqual(query.params,['t','PENDING',null,null]);
 }finally{db.getPool=original;}
});
