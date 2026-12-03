const {test}=require('node:test'),assert=require('node:assert/strict');
process.env.DATABASE_URL='postgresql://unused@127.0.0.1:1/unit';
const db=require('../dist/lib/db'),{playerCareerSource}=require('../dist/repositories/publicCareerRepository');
test('career resolution joins historical player IDs by account while public profile excludes private identity data',async()=>{
 const original=db.getPool;const calls=[];let i=0;db.getPool=()=>({query:async(sql,params)=>{calls.push({sql,params});return{rows:[[{id:'old',full_name:'Cầu thủ',user_id:'same-user',team_id:'old-team',team_name:'Đội cũ',contact_email:'private',student_id:'private',birth_date:'private'}],[{id:'old',team_id:'old-team'},{id:'new',team_id:'new-team'}],[{tournament_id:'t',team_id:'old-team'}]][i++]}}});
 try{const source=await playerCareerSource('old');assert.deepEqual(source.playerIds,['old','new']);assert.deepEqual(source.teamIds,['old-team','new-team']);assert(calls[1].sql.includes('user_id=$2'));assert.equal(source.profile.teamId,'old-team');const text=JSON.stringify(source.profile);for(const secret of ['user_id','student_id','contact_email','birth_date','same-user','private'])assert(!text.includes(secret));}
 finally{db.getPool=original}
});
