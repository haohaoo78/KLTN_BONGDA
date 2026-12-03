const {createContext}=require('../scripts/system-test-data/runtime.cjs');
(async()=>{const c=await createContext(process.cwd(),{runId:'20261203035233710',resume:true});try{
const ids=c.manifest.accounts.map(a=>a.id);
const q=await c.sql('sfl_user',`SELECT u.id,u.email,u.full_name,u.created_at,u.email_verified,u.account_status,
ARRAY(SELECT role FROM user_roles WHERE user_id=u.id ORDER BY role) AS roles,
r.seed_key FROM users u LEFT JOIN demo_account_registry r ON r.user_id=u.id WHERE NOT(u.id=ANY($1::uuid[]))`,[ids]);
console.log(JSON.stringify(q.rows));
}finally{await c.closePools();}})().catch(e=>{console.error(e.code||e.message);process.exitCode=1});
