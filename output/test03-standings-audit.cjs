const {createContext}=require('../scripts/system-test-data/runtime.cjs');
const fs=require('node:fs/promises');
(async()=>{const c=await createContext(process.cwd(),{runId:'20261203035233710',resume:true});try{
 const id='4c7ce669-959b-469e-884f-7cc395cf2f90',out={};
 for(const suffix of ['', '/draw-management','/fixtures/group-standings']){const p='/tournaments/'+id+suffix;try{out[p]=await c.api('btc','GET',p)}catch(e){out[p]={error:e.message}}}
 await fs.writeFile('output/test03-standings-audit.json',JSON.stringify(out,null,2));
 for(const [p,data]of Object.entries(out))console.log(JSON.stringify({path:p,version:data.tournament?.rules?.publishedVersion,drawSnapshot:data.latestVersion?.config?.fixtureRegulationSnapshot,error:data.error}));
 if(process.argv.includes('--db'))for(const [key,sql]of Object.entries({rules:'SELECT to_jsonb(r) AS rules FROM tournament_rules r WHERE tournament_id=$1',versions:'SELECT version,title,content,created_at FROM regulation_versions WHERE tournament_id=$1',supplements:'SELECT base_regulation_version,base_snapshot FROM regulation_operation_rules WHERE tournament_id=$1',draws:"SELECT id,published_at,config->'fixtureRegulationSnapshot' AS snapshot FROM tournament_draw_versions WHERE tournament_id=$1"})){console.log(JSON.stringify({key,rows:(await c.sql('sfl_tournament',sql,[id])).rows}))}
}finally{await c.closePools()}})().catch(e=>{console.error(e.message);process.exitCode=1});
