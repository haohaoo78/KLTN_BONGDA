const {test}=require('node:test'),assert=require('node:assert/strict');
process.env.DATABASE_URL='postgresql://unused@127.0.0.1:1/unit';
const db=require('../dist/lib/db'),{playerCareerSource}=require('../dist/repositories/publicCareerRepository');
test('career resolution joins historical player IDs by account while public profile excludes private identity data',async()=>{
 const original=db.getPool;const calls=[];let i=0;
 const identity={id:'old',full_name:'Cầu thủ',user_id:'same-user',team_id:'new-team',team_name:'Đội mới',is_captain:true,contact_email:'private',student_id:'private',birth_date:'private'};
 db.getPool=()=>({query:async(sql,params)=>{calls.push({sql,params});return{rows:[[identity],[{id:'old',team_id:'old-team'},{id:'new',team_id:'new-team'}],[{tournament_id:'t',team_id:'old-team'}]][i++%3]}}});
 try{
  const source=await playerCareerSource('old');
  assert.deepEqual(source.playerIds,['old','new']);
  assert.deepEqual(source.teamIds,['old-team','new-team']);
  assert(calls[0].sql.includes('candidate.left_at IS NULL'));
  assert(calls[1].sql.includes('user_id=$2'));
  assert.equal(source.profile.teamId,'new-team');
  assert.equal(source.profile.teamRole,'CAPTAIN');
  const text=JSON.stringify(source.profile);
  for(const secret of ['user_id','student_id','contact_email','birth_date','same-user','private'])assert(!text.includes(secret));
  identity.team_id=null;
  const formerPlayer=await playerCareerSource('old');
  assert.equal(formerPlayer.profile.teamRole,null);
 }
 finally{db.getPool=original}
});
