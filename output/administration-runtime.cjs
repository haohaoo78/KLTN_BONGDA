const fs=require('node:fs'),cp=require('node:child_process'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const {dbRead}=require('./preparation-audit.cjs'),docker='C:/Users/win/AppData/Local/Programs/DockerDesktop/resources/bin/docker.exe';
const command=args=>cp.execFileSync(docker,args,{encoding:'utf8',windowsHide:true});
const hash=value=>crypto.createHash('sha256').update(value).digest('hex');
(async()=>{const result={at:new Date().toISOString(),health:[],compiled:[],frontend:[]};
for(const port of [3003,3005,8080]){const r=await fetch(`http://127.0.0.1:${port}/health`);assert(r.ok);result.health.push({port,status:r.status});}
const container=command(['compose','ps','-q','match-service']).trim();
for(const path of ['discipline/services/disciplineService.js','discipline/repositories/disciplineRepository.js','discipline/services/disciplineWorkflowDelivery.js','services/tournamentDossierWorkspace.js','db/disciplineWorkflowMigration.js']){
 const file='services/match-service/dist/'+path,code=`process.stdout.write(require('node:crypto').createHash('sha256').update(require('node:fs').readFileSync(${JSON.stringify(file)})).digest('hex'))`;
 const remote=command(['exec',container,'node','-e',code]).trim(),local=hash(fs.readFileSync(file));assert.equal(remote,local,file);result.compiled.push({file,sha256:remote});
}
const web=command(['compose','ps','-q','web-client']).trim(),html=await fetch('http://localhost:5173/').then(r=>r.text());
for(const asset of html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)){const bytes=Buffer.from(await fetch('http://localhost:5173'+asset[1]).then(r=>r.arrayBuffer()));const remote=command(['exec',web,'sha256sum','/usr/share/nginx/html'+asset[1]]).split(/\s/)[0];assert.equal(hash(bytes),remote);result.frontend.push({asset:asset[1],sha256:remote});}
result.migrations=await dbRead('sfl_discipline','SELECT version,name FROM sfl_schema_migrations WHERE version IN (2001,2002) ORDER BY version');assert.equal(result.migrations.length,2);
fs.writeFileSync('output/administration-audit/runtime-proof.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result));})().catch(e=>{console.error(e.message);process.exitCode=1});
