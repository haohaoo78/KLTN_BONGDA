const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {dbRead,login,api}=require('./preparation-audit.cjs');
const dir='output/administration-audit';fs.mkdirSync(dir,{recursive:true});
async function main(){
 const result={at:new Date().toISOString(),schema:{},counts:{}};
 for(const domain of ['match','scheduling','discipline','tournament','notification']){
  const name='sfl_'+domain;
  result.schema[domain]=await dbRead(name,"SELECT table_name,array_agg(column_name ORDER BY ordinal_position) columns FROM information_schema.columns WHERE table_schema='public' GROUP BY table_name ORDER BY table_name");
  result.counts[domain]={};
  for(const row of result.schema[domain]){
   if(!/^[a-z_]+$/.test(row.table_name))continue;
   result.counts[domain][row.table_name]=(await dbRead(name,`SELECT count(*)::int n FROM ${row.table_name}`))[0].n;
  }
 }
 const users=await dbRead('sfl_user',"SELECT u.id,u.email,array_agg(r.role) roles FROM users u JOIN user_roles r ON r.user_id=u.id WHERE r.role='BTC' GROUP BY u.id ORDER BY u.email");
 result.managers=users;
 result.tournaments=await dbRead('sfl_tournament','SELECT id,name,status,created_by FROM tournaments ORDER BY name');
 result.cases=await dbRead('sfl_match','SELECT a.*,m.tournament_id FROM match_administrative_cases a JOIN matches m ON m.id=a.match_id ORDER BY a.created_at');
 result.complaints=await dbRead('sfl_discipline','SELECT * FROM complaints ORDER BY submitted_at');
 result.appeals=await dbRead('sfl_discipline','SELECT * FROM complaint_appeals ORDER BY submitted_at');
 result.decisions=await dbRead('sfl_discipline','SELECT * FROM disciplinary_decisions ORDER BY issued_at');
 result.suspensions=await dbRead('sfl_discipline','SELECT * FROM suspensions ORDER BY issued_at');
 fs.writeFileSync(dir+'/inventory.json',JSON.stringify(result,null,2));
 console.log(JSON.stringify({counts:result.counts,managers:users.map(u=>u.email),tournaments:result.tournaments,cases:result.cases.length,complaints:result.complaints.length,decisions:result.decisions.length}));
}
main().catch(e=>{console.error(e.message);process.exitCode=1});
