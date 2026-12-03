const fs=require('node:fs/promises'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto'),{execFileSync}=require('node:child_process');
const {createContext}=require('../scripts/system-test-data/runtime.cjs');
const {liveDrawRegulationSnapshotSql}=require('../services/tournament-service/dist/db/liveDrawRegulationSnapshotMigration');
const hash=x=>crypto.createHash('sha256').update(JSON.stringify(x)).digest('hex');
(async()=>{const c=await createContext(process.cwd(),{runId:'20261203035233710',resume:true});try{
 const id='4c7ce669-959b-469e-884f-7cc395cf2f90';
 const draws=async()=> (await c.sql('sfl_tournament','SELECT id,tournament_id,version,status,method,config,published_at FROM tournament_draw_versions ORDER BY id')).rows;
 const structure=async()=>({groups:(await c.sql('sfl_tournament','SELECT * FROM tournament_draw_groups ORDER BY id')).rows,assignments:(await c.sql('sfl_tournament','SELECT * FROM tournament_draw_assignments ORDER BY draw_version_id,team_id')).rows,matches:(await c.sql('sfl_match','SELECT id,tournament_id,draw_version_id,home_team_id,away_team_id,stage,group_id,status FROM matches ORDER BY id')).rows});
 const beforeDraws=await draws(),beforeStructure=hash(await structure());
 const dry=await c.sql('sfl_tournament','BEGIN;'+liveDrawRegulationSnapshotSql+';'+liveDrawRegulationSnapshotSql+";SELECT id FROM tournament_draw_versions WHERE config->'fixtureRegulationRecovery'->>'migration'='29';ROLLBACK;");
 const recovered=dry.flatMap(r=>r.rows??[]).map(r=>r.id);assert(recovered.includes('c5c4c2cc-b491-4490-976c-43018507707e'));
 assert.deepEqual(await draws(),beforeDraws);assert.equal(hash(await structure()),beforeStructure);
 const names=['auth-service','organization-service','tournament-service','match-service','notification-service','api-gateway','postgres','redis','web-client'],containers={};
 const inspect=async n=>JSON.parse(await c.docker(['inspect',n],{sensitive:true}))[0];
 for(const n of names)containers[n]=await inspect((await c.docker(['compose','ps','-q',n])).trim());
 const bootstrap=execFileSync(process.execPath,['scripts/system-test-data/bootstrap.cjs'],{cwd:c.root,encoding:'utf8',windowsHide:true}).split(/\r?\n/).find(x=>x.startsWith('BOOTSTRAP_CONFIG '))?.slice(17);assert(bootstrap&&bootstrap!=='NONE');
 const args=['compose','-f','docker-compose.yml','-f',bootstrap,'--profile','apps'];
 await c.docker([...args,'build','tournament-service'],{sensitive:true,timeout:1800000});
 await c.docker([...args,'run','--rm','--no-deps','tournament-migrate'],{sensitive:true,timeout:180000});
 await c.docker([...args,'up','-d','--no-build','--no-deps','--pull','never','--force-recreate','--wait','tournament-service'],{sensitive:true,timeout:180000});
 for(const n of names){const after=await inspect(containers[n].Name.slice(1));assert.equal(hash([...after.Config.Env].sort()),hash([...containers[n].Config.Env].sort()),'Environment changed: '+n);if(n!=='tournament-service')assert.equal(after.Id,containers[n].Id,'Container changed: '+n)}
 const afterDraws=await draws();assert.equal(hash(await structure()),beforeStructure);
 for(const prev of beforeDraws){const next=afterDraws.find(d=>d.id===prev.id);if(!recovered.includes(prev.id))assert.deepEqual(next,prev);else{const {fixtureRegulationSnapshot,fixtureRegulationRecovery,...rest}=next.config;assert.deepEqual({...next,config:rest},prev);assert(fixtureRegulationSnapshot.regulationVersion>0)}}
 const table=await c.api('btc','GET','/tournaments/'+id+'/fixtures/group-standings');assert.equal(table.groups.length,4);assert.equal(table.groups.reduce((s,g)=>s+g.standings.length,0),14);
 const evidence={deployed:true,verifiedAt:new Date().toISOString(),recoveredDrawIds:recovered,rollbackAndIdempotencyVerified:true,onlyTournamentServiceRecreated:true,environmentsUnchanged:true,allGroupsAssignmentsMatchesUnchanged:true,groups:table.groups.map(g=>({name:g.name,teams:g.standings.length,complete:g.complete})),regulationVersion:table.regulationVersion};
 await fs.writeFile('output/test03-standings-deploy.json',JSON.stringify(evidence,null,2));console.log(JSON.stringify(evidence));
}finally{await c.closePools()}})().catch(e=>{console.error(e.message);process.exitCode=1});
