"use strict";
const fs=require("node:fs/promises"),path=require("node:path"),{createRequire}=require("node:module");
const {existsSync:fsSyncExists}=require("node:fs");
const {buildManifest,id}=require("./manifest.cjs");
const {DATABASES,TARGETS,privatePaths,readState,physicalDatabase,runtimeRole,verifyDsn,RESET,invariant,isLoopback}=require("../data-mode/targets.cjs");
const {credentials,MARKER}=require("../data-mode/provision.cjs");
const {connectDocker,containerEnv}=require("../data-mode/docker.cjs");
const {privateWrite}=require("../data-mode/compose.cjs");
const gatewayRequest = `
  const { path, timeout, ...options } = JSON.parse(require("node:fs").readFileSync(0, "utf8"));
  fetch("http://127.0.0.1:8080" + path, { ...options, signal: AbortSignal.timeout(timeout) })
    .then(async response => process.stdout.write(JSON.stringify({
      status: response.status, cookies: response.headers.getSetCookie(), body: await response.text()
    }))).catch(() => { process.exitCode = 1; });
`;
async function createContext(root,{runId,resume=false,ubuntu=false,inspectOnly=false}={}){
 const codeRoot=path.resolve(__dirname,"../..");
 const deps=fsSyncExists(path.join(codeRoot,"release-commit")) ? "demo-runtime/package.json" : "services/auth-service/package.json";
 const requireAuth=createRequire(path.join(codeRoot,deps));const {Pool}=requireAuth("pg"),bcrypt=requireAuth("bcryptjs");
 const mode=readState(root);
 invariant(fsSyncExists(privatePaths(root).credentials)&&mode.requestedMode==="demo"&&
   (mode.phase==="seeding"||mode.phase==="active"&&mode.activeMode==="demo"),"Official seed and QA are restricted to the managed Demo realm");
 const localDocker=connectDocker(root);
 const resetSecrets=credentials(root);
 runId=runId||new Date().toISOString().replace(/[-:.TZ]/g,"");
 const privateDir=path.join(root,".local-legacy-config/system-test-data",runId),backupDir=path.join(root,"backups/official-system-test",runId);
 const manifest=buildManifest(root);
 const secrets=new Set();let dbConfig,pools=new Map(),sessions=new Map();
 const redact=s=>{s=String(s);for(const secret of secrets)if(secret&&secret.length>3)s=s.split(secret).join("[REDACTED]");return s.replace(/postgres(?:ql)?:\/\/\S+/g,"[DATABASE_URL]");};
 const ctx={root,runId,privateDir,backupDir,manifest,id,ubuntu,state:{runId,startedAt:new Date().toISOString(),accounts:{},institutions:{},teams:{},tournaments:{},completedStages:[],http:{requests:0,failures:0}},databaseNames:DATABASES,registrationWindowMinutes:8};
 const gateway=localDocker.container("api-gateway");
 const gatewayEnv=containerEnv(gateway);
 const privateVerifier=gatewayEnv.SFL_VERIFIER_PRIVATE==="true";
 const gatewayBinding=gateway.NetworkSettings.Ports["8080/tcp"]?.find(binding=>isLoopback(binding.HostIp));
 const noPorts=!gateway.HostConfig.PublishAllPorts &&
   !Object.values(gateway.HostConfig.PortBindings??{}).some(bindings=>bindings?.length);
 invariant(gateway.State.Running && gatewayEnv.SFL_DATA_MODE==="demo" &&
   gatewayEnv.SFL_MODE_EPOCH===String(mode.modeEpoch) &&
   (mode.privateVerifier ? privateVerifier && noPorts : gatewayBinding),
 "Seed API must point at the current protected Demo gateway");
 const request = async (endpoint, { timeout=30000, ...options }) => {
  if (!mode.privateVerifier) {
   return fetch(`http://127.0.0.1:${gatewayBinding.HostPort}/api${endpoint}`,
     { ...options, signal: AbortSignal.timeout(timeout) });
  }
  const raw = localDocker.call(["exec", "-i", gateway.Id, "node", "-e", gatewayRequest], {
    input: JSON.stringify({ path: "/api"+endpoint, timeout, ...options }),
  });
  const result=JSON.parse(raw);
  return { ok:result.status>=200&&result.status<300, status:result.status,
    headers:{ getSetCookie:()=>result.cookies }, text:async()=>result.body };
 };
 function assertEpoch(){
  const current=readState(root);
  invariant(current.modeEpoch===mode.modeEpoch&&current.requestedMode==="demo"&&
    (current.phase==="seeding"||current.phase==="active"),"The Demo activation changed during this run");
 }
 ctx.log=(message)=>process.stdout.write(`[${new Date().toISOString()}] ${redact(message)}\n`);
 ctx.save=async()=>privateWrite(path.join(privateDir,"state.json"),JSON.stringify(ctx.state,null,2));
 ctx.docker=async(args,options)=>localDocker.call(args,options);
 ctx.initDatabase=async()=>{const item=localDocker.container("postgres");const binding=item.NetworkSettings.Ports["5432/tcp"]?.find(b=>b.HostIp==="127.0.0.1");invariant(binding,"PostgreSQL must be bound to loopback");dbConfig={host:"127.0.0.1",port:Number(binding.HostPort),user:RESET,password:resetSecrets[RESET]};secrets.add(dbConfig.password);ctx.state.postgres={containerId:item.Id,project:item.Config.Labels["com.docker.compose.project"],port:Number(binding.HostPort),user:dbConfig.user};};
 ctx.sql=async(db,text,params=[])=>{
  assertEpoch();
  const database=physicalDatabase(db,"demo");
  if(!dbConfig)await ctx.initDatabase();
  let pool=pools.get(db);
  if(!pool){
   pool=new Pool({...dbConfig,database,max:2,connectionTimeoutMillis:10000});
   try {
    const {rows:[identity]}=await pool.query("SELECT current_database() AS db,current_user AS role,shobj_description(oid,'pg_database') AS marker FROM pg_database WHERE datname=current_database()");
    invariant(identity.db===database&&identity.role===RESET&&identity.marker===MARKER,"Seed database identity mismatch");
   } catch(error){await pool.end();throw error;}
   pools.set(db,pool);
  }
  return pool.query(text,params);
 };
 ctx.closePools=async()=>{await Promise.all([...pools.values()].map(x=>x.end()));pools.clear();};
 ctx.poll=async(fn,{timeoutMs=180000,intervalMs=1000,label="condition"}={})=>{const until=Date.now()+timeoutMs;let lastLog=0;while(Date.now()<until){const v=await fn();if(v)return v;if(Date.now()-lastLog>30000){ctx.log(`Đang chờ ${label}`);lastLog=Date.now();}await new Promise(r=>setTimeout(r,intervalMs));}throw Error(`Timed out: ${label}`);};
 if(inspectOnly)return ctx;
 await fs.mkdir(privateDir,{recursive:true});
 const credPath=path.join(privateDir,"credentials.json");
 if(resume){const data=JSON.parse(await fs.readFile(credPath,"utf8"));if(data.namespace!==manifest.namespace||data.dataMode!=="demo")throw Error('This run belongs to an unmanaged dataset.');ctx.password=data.password;ctx.state=JSON.parse(await fs.readFile(path.join(privateDir,"state.json"),"utf8"));}else{ctx.password="123456789";await fs.writeFile(credPath,JSON.stringify({namespace:manifest.namespace,dataMode:"demo",password:ctx.password,accounts:manifest.accounts.map(a=>({email:a.email,key:a.key,roles:a.roles}))},null,2),{mode:0o600});}
 secrets.add(ctx.password);ctx.passwordHash=await bcrypt.hash(ctx.password,10);
 ctx.api=async(userKey,method,endpoint,body,options={})=>{assertEpoch();if(userKey&&!sessions.has(userKey)){const account=manifest.accounts.find(a=>a.key===userKey);if(!account)throw Error(`Unknown account ${userKey}`);const response=await request("/auth/login",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({email:account.email,password:ctx.password})});if(!response.ok){const data=await response.text();throw Object.assign(new Error(`Login ${userKey}: HTTP${response.status} ${redact(data)}`),{status:response.status});}const cookies=response.headers.getSetCookie().map(x=>x.split(";")[0]).join("; ");if(!cookies)throw Error("Login did not return a session cookie");sessions.set(userKey,cookies);await response.body?.cancel();}
  ctx.state.http.requests++;let response;try{response=await request(endpoint,{method,headers:{...(body===undefined?{}:{"content-type":"application/json"}),...(userKey?{cookie:sessions.get(userKey)}:{})},...(body===undefined?{}:{body:JSON.stringify(body)}),timeout:options.timeoutMs||150000});}catch(e){ctx.state.http.failures++;throw new Error(`Network ${method} ${endpoint}: ${e.message}`);}
  const text=await response.text();let data;try{data=JSON.parse(text);}catch{data={text:text.slice(0,500)};}if(!response.ok){ctx.state.http.failures++;throw Object.assign(new Error(`${method} ${endpoint}: HTTP${response.status} ${redact(JSON.stringify(data))}`),{status:response.status,body:data});}return data;
 };
 ctx.clearSessions=()=>sessions.clear();ctx.resetSession=key=>sessions.delete(key);
 ctx.runInService=async(service,localScript,args=[],{resultPrefix='SEED_RESULT ',payload}={})=>{
  assertEpoch();
  if(!['auth-service','organization-service','tournament-service','match-service','notification-service'].includes(service))throw Error('Seed helper service outside the official five');
  if(!ctx.state.resetSafety?.resetComplete||!ctx.state.resetSafety?.seedModeActive)throw Error('Historical replay requires the authorized reset and active mail boundary');
  const script=path.resolve(codeRoot,localScript),relative=path.relative(codeRoot,script);if(relative.startsWith('..')||path.isAbsolute(relative))throw Error('Seed helper must be repository-owned');
  const selected=localDocker.container(service);
  const helperEnv=containerEnv(selected);
  invariant(selected.State.Running&&helperEnv.SFL_DATA_MODE==="demo"&&helperEnv.SFL_MODE_EPOCH===String(mode.modeEpoch),"Seed helper target is not in this Demo activation");
  for(const [key,database] of Object.entries(TARGETS[service]))verifyDsn(helperEnv[key],database,"demo",runtimeRole(service,"demo"));
  const target=selected.Id;
  const location='/tmp/sanco-official-seed-'+ctx.runId+'-'+path.basename(script);
  await ctx.docker(['cp',script,target+':'+location]);
  const seedTargets=JSON.stringify(Object.fromEntries(DATABASES.map(database=>[database,physicalDatabase(database,"demo")])));
  const execArgs=['exec',...(payload===undefined?[]:['-i']),'-e','SFL_OFFICIAL_SEED_NAMESPACE='+manifest.namespace,'-e','SFL_OFFICIAL_SEED_RUN_ID='+ctx.runId,'-e','SFL_OFFICIAL_SEED_TARGETS='+seedTargets,target,'node',location,...args];
  const output=await ctx.docker(execArgs,{input:payload===undefined?undefined:JSON.stringify(payload)});
  const line=output.split(/\r?\n/).filter(l=>l.startsWith(resultPrefix)).at(-1);if(!line)throw Error('Seed helper did not return a verified result');return JSON.parse(line.slice(resultPrefix.length));
 };
 return ctx;
}
module.exports={createContext,DATABASES};
