const fs=require('node:fs/promises'),path=require('node:path'),crypto=require('node:crypto');
const {createContext}=require('../scripts/system-test-data/runtime.cjs');
(async()=>{const c=await createContext(process.cwd(),{runId:'20261203035233710',resume:true});try{
const userId='2e15f56b-a247-4405-8def-e4cab2ee32f3';
if(c.manifest.accounts.some(a=>a.id===userId))throw Error('Not an extra account');
const records={},counts={};let total=0;
for(const db of c.databaseNames){records[db]={};for(const table of c.state.resetSafety.tables[db]){
 if(table==='sfl_schema_migrations')continue;
 if(!/^[a-z_][a-z0-9_]*$/.test(table))throw Error('Unsafe table');
 const found=(await c.sql(db,`SELECT to_jsonb(t) AS row FROM public."${table}" t WHERE to_jsonb(t)::text LIKE $1`,['%'+userId+'%'])).rows.map(r=>r.row);
 if(found.length){records[db][table]=found;counts[db+'.'+table]=found.length;total+=found.length;}
}}
const user=records.sfl_user.users?.find(u=>u.id===userId);if(!user||user.full_name!=='Hao Hao')throw Error('Account identity changed');
const value={createdAt:new Date().toISOString(),userId,scope:'Backup only; no deletion authorized by this command',records};
const file=path.join(c.privateDir,'extra-registration.private.json'),data=JSON.stringify(value,null,2);await fs.writeFile(file,data,{mode:0o600});
console.log(JSON.stringify({backupSaved:true,totalRows:total,counts,sha256:crypto.createHash('sha256').update(data).digest('hex'),dataChanged:false}));
}finally{await c.closePools();}})().catch(e=>{console.error(e.code||e.message);process.exitCode=1});
