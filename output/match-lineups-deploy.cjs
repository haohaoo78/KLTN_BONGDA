const fs=require('node:fs/promises'),path=require('node:path'),{execFileSync}=require('node:child_process'),crypto=require('node:crypto');
const {createContext}=require('../scripts/system-test-data/runtime.cjs');
const {contentSnapshot,changedTables}=require('../scripts/system-test-data/verify-demo.cjs');
const hash=v=>crypto.createHash('sha256').update(JSON.stringify(v)).digest('hex');
const env=item=>[...item.Config.Env].sort();
(async()=>{const c=await createContext(process.cwd(),{runId:'20261203035233710',resume:true});try{
const inspect=async id=>JSON.parse(await c.docker(['inspect',id],{sensitive:true}))[0];
const names=['auth-service','organization-service','tournament-service','match-service','notification-service','api-gateway','postgres','redis','web-client'],before={};
for(const name of names)before[name]=await inspect((await c.docker(['compose','ps','-q',name])).trim());
const dbBefore=await contentSnapshot(c),pin='sfl/match-lineups-web-recovery:'+Date.now();
await c.docker(['image','tag',before['web-client'].Image,pin],{sensitive:true});
const bootstrap=execFileSync(process.execPath,['scripts/system-test-data/bootstrap.cjs'],{cwd:c.root,encoding:'utf8',windowsHide:true}).split(/\r?\n/).find(x=>x.startsWith('BOOTSTRAP_CONFIG '))?.slice(17);
if(!bootstrap||bootstrap==='NONE')throw Error('Existing runtime environment snapshot is required');
const args=['compose','-f','docker-compose.yml','-f',bootstrap,'--profile','apps'];
c.log('Building only web-client with the read-only match lineup presentation.');
await c.docker([...args,'build','web-client'],{sensitive:true,timeout:1800000});
await c.docker([...args,'up','-d','--no-build','--no-deps','--pull','never','--force-recreate','--wait','web-client'],{sensitive:true,timeout:180000});
for(const name of names){const after=await inspect(before[name].Name.slice(1));if(hash(env(after))!==hash(env(before[name])))throw Error('Unexpected runtime environment change: '+name);if(name!=='web-client'&&(after.Id!==before[name].Id||after.Image!==before[name].Image))throw Error('Unexpected backend recreation: '+name);}
const dbAfter=await contentSnapshot(c),changed=changedTables(dbBefore,dbAfter);
const evidence={deployed:true,verifiedAt:new Date().toISOString(),onlyWebRecreated:true,backendEnvironmentsUnchanged:true,publicTableContentsUnchanged:changed.length===0,businessTableContentsUnchanged:changed.every(table=>table==="sfl_auth.refresh_tokens"),changedTables:changed};
await fs.mkdir(path.join(c.root,'output/match-lineups'),{recursive:true});await fs.writeFile(path.join(c.root,'output/match-lineups/deploy.json'),JSON.stringify(evidence,null,2));
console.log(JSON.stringify(evidence));
}finally{await c.closePools();}})().catch(e=>{console.error(e.message);process.exitCode=1});
