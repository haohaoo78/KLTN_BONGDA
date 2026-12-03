const fs=require('node:fs');
async function main(){
 const credentials=JSON.parse(fs.readFileSync('.local-legacy-config/system-test-data/20261129022327350/credentials.json','utf8'));
 const email=process.argv[2]||'captain28@sanco.test';
 const response=await fetch('http://localhost:5173/api/auth/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email,password:credentials.password})});
 if(!response.ok)throw new Error(`Test login failed: ${response.status}`);
 const cookie=response.headers.getSetCookie().map(value=>value.split(';')[0]).join('; ');
 const teams=await fetch('http://localhost:5173/api/teams/my/managed',{headers:{cookie}}).then(response=>response.json());
 if(process.argv.includes('--session'))console.log(JSON.stringify({cookie}));
 else console.log(JSON.stringify({email,teams:teams.teams?.map(team=>({id:team.id,name:team.name}))}));
}
main().catch(error=>{console.error(error.message);process.exitCode=1;});
