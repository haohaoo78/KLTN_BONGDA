const {test}=require('node:test'),assert=require('node:assert/strict');
process.env.DATABASE_URL='postgresql://unused@127.0.0.1:1/admin_unit';
const db=require('../dist/lib/db'),{teamDisciplinaryDecisions}=require('../dist/discipline/services/teamDisciplineRead');
test('captain reads use actual source-match participation, never another team or a legacy complainant label',async()=>{
 const saved=db.getPool;let params;
 db.getPool=()=>({query:async(sql,p)=>{params=p;return{rows:[{match_id:'m',player_id:'p',team_id:'actual'}]};}});
 const decisions=[{id:'player',matchId:'m',playerId:'p',teamId:'complainant'},{id:'team',playerId:null,teamId:'actual'},{id:'other',playerId:null,teamId:'other'},{id:'unknown',playerId:'missing',teamId:'actual'}];
 try{assert.deepEqual((await teamDisciplinaryDecisions(decisions,'actual')).map(d=>d.id),['player','team']);assert.deepEqual((await teamDisciplinaryDecisions(decisions,'complainant')).map(d=>d.id),[]);assert.deepEqual(params,[['m'],['p']]);}finally{db.getPool=saved;}
});
