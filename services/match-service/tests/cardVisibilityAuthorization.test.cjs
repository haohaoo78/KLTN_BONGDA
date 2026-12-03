const {test}=require('node:test'),assert=require('node:assert/strict');
process.env.DATABASE_URL='postgresql://unused@127.0.0.1:1/admin_unit';process.env.INTERNAL_API_KEY='qa-test-key-not-a-secret';
const {disciplineController}=require('../dist/discipline/controllers/disciplineController');
test('public cards verify tournament visibility using the trusted service header and still hide missing tournaments',async()=>{
 const original=global.fetch;let failure,called=false;
 global.fetch=async(_url,init)=>{called=true;assert.equal(init.headers['x-gateway-internal-key'],'qa-test-key-not-a-secret');return new Response('{}',{status:404});};
 try{await disciplineController.listCards({params:{tournamentId:'missing'},query:{}},{json(){throw Error('A missing tournament must not expose cards');}},e=>{failure=e;});assert(called);assert.equal(failure.status,404);assert.equal(failure.code,'TOURNAMENT_NOT_FOUND');}finally{global.fetch=original;}
});
