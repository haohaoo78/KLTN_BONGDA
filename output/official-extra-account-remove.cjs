const fs=require('node:fs/promises'),path=require('node:path'),crypto=require('node:crypto');
const {createContext}=require('../scripts/system-test-data/runtime.cjs');
const canonical=value=>JSON.stringify(value);
(async()=>{const c=await createContext(process.cwd(),{runId:'20261203035233710',resume:true});try{
const userId='2e15f56b-a247-4405-8def-e4cab2ee32f3',backupFile=path.join(c.privateDir,'extra-registration.private.json');
const saved=await fs.readFile(backupFile,'utf8'),backup=JSON.parse(saved);
if(crypto.createHash('sha256').update(saved).digest('hex')!=='cfaca90a9b0c5d5bf886d666e1492113c132177ca302e880be2dcafd97f8a344'||backup.userId!==userId||c.manifest.accounts.some(a=>a.id===userId))throw Error('Account backup/provenance differs');
const allowed=['auth-service','organization-service','tournament-service','match-service','notification-service','api-gateway','web-client'];
const running=(await c.docker(['ps','--filter','label=com.docker.compose.project=student-football-league','--format','{{.Label "com.docker.compose.service"}}'])).trim().split(/\r?\n/);
if(running.some(name=>allowed.includes(name)))throw Error('Application writers must remain stopped during the approved account cleanup');
let total=0;
for(const db of c.databaseNames)for(const table of c.state.resetSafety.tables[db]){
 if(table==='sfl_schema_migrations')continue;if(!/^[a-z_][a-z0-9_]*$/.test(table))throw Error('Unsafe table');
 const rows=(await c.sql(db,`SELECT to_jsonb(t) AS row FROM public."${table}" t WHERE to_jsonb(t)::text LIKE $1`,['%'+userId+'%'])).rows.map(r=>r.row);
 if(rows.length&& !['sfl_user.users','sfl_user.user_roles'].includes(db+'.'+table))throw Error('Account has additional business links; no deletion performed');
 if(canonical(rows)!==canonical(backup.records[db]?.[table]||[]))throw Error('Account records changed since their private backup');total+=rows.length;
}
if(total!==2)throw Error('Expected exactly the backed-up account and VIEWER role');
const redisId=(await c.docker(['compose','ps','-q','redis'])).trim();
const scan="local result={}; for _,k in ipairs(redis.call('KEYS','session:*')) do local v=redis.call('GET',k);local ok,s=pcall(cjson.decode,v or '');if ok and s.userId==ARGV[1] then table.insert(result,{key=k,value=v,ttl=redis.call('TTL',k)}) end end;return cjson.encode(result)";
const sessions=JSON.parse((await c.docker(['exec',redisId,'redis-cli','-n','0','--raw','EVAL_RO',scan,'0',userId])).trim());
await fs.writeFile(path.join(c.privateDir,'extra-registration-sessions.private.json'),JSON.stringify(sessions),{mode:0o600});
await c.sql('sfl_user',`DO $cleanup$ DECLARE n integer; BEGIN
 IF NOT EXISTS(SELECT 1 FROM users WHERE id='${userId}' AND full_name='Hao Hao') THEN RAISE EXCEPTION 'Account identity changed'; END IF;
 IF (SELECT count(*) FROM user_roles WHERE user_id='${userId}')<>1 OR NOT EXISTS(SELECT 1 FROM user_roles WHERE user_id='${userId}' AND role='VIEWER') THEN RAISE EXCEPTION 'Account roles changed'; END IF;
 DELETE FROM user_roles WHERE user_id='${userId}';
 DELETE FROM users WHERE id='${userId}'; GET DIAGNOSTICS n=ROW_COUNT;
 IF n<>1 THEN RAISE EXCEPTION 'Expected one approved account deletion'; END IF;
END $cleanup$;`);
const remove="local n=0;for _,k in ipairs(redis.call('KEYS','session:*')) do local v=redis.call('GET',k);local ok,s=pcall(cjson.decode,v or '');if ok and s.userId==ARGV[1] then n=n+redis.call('DEL',k) end end;return n";
const removedSessions=Number((await c.docker(['exec',redisId,'redis-cli','-n','0','--raw','EVAL',remove,'0',userId])).trim());
const count=Number((await c.sql('sfl_user','SELECT count(*)::int AS count FROM users')).rows[0].count);if(count!==524)throw Error('Post-cleanup account count is not 524');
c.state.extraRegistrationCleanup={authorizedBy:'Explicit user instruction: xóa luôn cho tôi',completedAt:new Date().toISOString(),removedAccounts:1,removedRoleRows:1,removedSessions,remainingAccounts:count,privateBackupVerified:true};await c.save();
console.log(JSON.stringify({deletedAccount:true,removedRoleRows:1,removedSessions,remainingAccounts:count,privateBackupPreserved:true}));
}finally{await c.closePools();}})().catch(e=>{console.error(e.code||e.message);process.exitCode=1});
