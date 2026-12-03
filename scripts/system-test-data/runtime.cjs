"use strict";
const fs=require("node:fs/promises"),path=require("node:path"),{execFile}=require("node:child_process"),{promisify}=require("node:util"),{createRequire}=require("node:module");
const {buildManifest,id}=require("./manifest.cjs");
const runFile=promisify(execFile);
const DATABASES=["sfl_auth","sfl_user","sfl_team","sfl_tournament","sfl_match","sfl_scheduling","sfl_discipline","sfl_notification"];
async function createContext(root,{runId,resume=false}={}){
 const requireAuth=createRequire(path.join(root,"services/auth-service/package.json"));const {Pool}=requireAuth("pg"),bcrypt=requireAuth("bcryptjs");
 runId=runId||new Date().toISOString().replace(/[-:.TZ]/g,"");
 const privateDir=path.join(root,".local-legacy-config/system-test-data",runId),backupDir=path.join(root,"backups/official-system-test",runId);
 await fs.mkdir(privateDir,{recursive:true});await fs.mkdir(backupDir,{recursive:true});
 const manifest=buildManifest(root);const dockerBin=process.env.DOCKER_BINARY||"C:/Users/win/AppData/Local/Programs/DockerDesktop/resources/bin/docker.exe";
 const secrets=new Set();let dbConfig,pools=new Map(),sessions=new Map();
 const redact=s=>{s=String(s);for(const secret of secrets)if(secret&&secret.length>3)s=s.split(secret).join("[REDACTED]");return s.replace(/postgres(?:ql)?:\/\/\S+/g,"[DATABASE_URL]");};
 const ctx={root,runId,privateDir,backupDir,manifest,id,state:{runId,startedAt:new Date().toISOString(),accounts:{},institutions:{},teams:{},tournaments:{},completedStages:[],http:{requests:0,failures:0}},databaseNames:DATABASES,registrationWindowMinutes:8};
 ctx.log=(message)=>process.stdout.write(`[${new Date().toISOString()}] ${redact(message)}\n`);
 ctx.save=async()=>fs.writeFile(path.join(privateDir,"state.json"),JSON.stringify(ctx.state,null,2),{mode:0o600});
 ctx.docker=async(args,{timeout=300000,maxBuffer=32*1024*1024}={})=>{try{return(await runFile(dockerBin,args,{cwd:root,encoding:"utf8",timeout,maxBuffer,windowsHide:true})).stdout;}catch(e){const error=new Error(`Docker command failed (${args[0]} ${args[1]||""}): ${redact(e.stderr||e.message)}`);error.causeCode=e.code;throw error;}};
 ctx.initDatabase=async()=>{const ids=(await ctx.docker(["compose","ps","-q","postgres"])).trim();if(!ids)throw Error("Official PostgreSQL is not running");const item=JSON.parse(await ctx.docker(["inspect",ids]))[0];const env=Object.fromEntries(item.Config.Env.map(x=>{let n=x.indexOf("=");return[x.slice(0,n),x.slice(n+1)];}));const port=item.NetworkSettings.Ports["5432/tcp"]?.[0]?.HostPort;if(!port)throw Error("PostgreSQL host port unavailable");dbConfig={host:"127.0.0.1",port:Number(port),user:env.POSTGRES_USER||"sfl",password:env.POSTGRES_PASSWORD};secrets.add(dbConfig.password);ctx.state.postgres={containerId:item.Id,project:item.Config.Labels["com.docker.compose.project"],port:Number(port),user:dbConfig.user};};
 ctx.sql=async(db,text,params=[])=>{if(!DATABASES.includes(db)&&db!=="postgres")throw Error("Database outside fixed allowlist");if(!dbConfig)await ctx.initDatabase();let pool=pools.get(db);if(!pool){pool=new Pool({...dbConfig,database:db,max:6,connectionTimeoutMillis:10000});pools.set(db,pool);}return pool.query(text,params);};
 ctx.closePools=async()=>{await Promise.all([...pools.values()].map(x=>x.end()));pools.clear();};
 ctx.poll=async(fn,{timeoutMs=180000,intervalMs=1000,label="condition"}={})=>{const until=Date.now()+timeoutMs;let lastLog=0;while(Date.now()<until){const v=await fn();if(v)return v;if(Date.now()-lastLog>30000){ctx.log(`Đang chờ ${label}`);lastLog=Date.now();}await new Promise(r=>setTimeout(r,intervalMs));}throw Error(`Timed out: ${label}`);};
 const credPath=path.join(privateDir,"credentials.json");
 if(resume){const data=JSON.parse(await fs.readFile(credPath,"utf8"));ctx.password=data.password;ctx.state=JSON.parse(await fs.readFile(path.join(privateDir,"state.json"),"utf8"));}else{ctx.password=process.env.SYSTEM_TEST_PASSWORD||`SanCo!${require("node:crypto").randomBytes(9).toString("base64url")}26`;await fs.writeFile(credPath,JSON.stringify({namespace:manifest.namespace,password:ctx.password,accounts:manifest.accounts.map(a=>({email:a.email,key:a.key,roles:a.roles}))},null,2),{mode:0o600});}
 secrets.add(ctx.password);ctx.passwordHash=await bcrypt.hash(ctx.password,10);
 ctx.api=async(userKey,method,endpoint,body,options={})=>{if(userKey&&!sessions.has(userKey)){const account=manifest.accounts.find(a=>a.key===userKey);if(!account)throw Error(`Unknown account ${userKey}`);const response=await fetch("http://localhost:8080/api/auth/login",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({email:account.email,password:ctx.password}),signal:AbortSignal.timeout(30000)});if(!response.ok){const data=await response.text();throw Object.assign(new Error(`Login ${userKey}: HTTP${response.status} ${redact(data)}`),{status:response.status});}const cookies=response.headers.getSetCookie().map(x=>x.split(";")[0]).join("; ");if(!cookies)throw Error("Login did not return a session cookie");sessions.set(userKey,cookies);await response.body?.cancel();}
  ctx.state.http.requests++;let response;try{response=await fetch(`http://localhost:8080/api${endpoint}`,{method,headers:{...(body===undefined?{}:{"content-type":"application/json"}),...(userKey?{cookie:sessions.get(userKey)}:{})},...(body===undefined?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(options.timeoutMs||150000)});}catch(e){ctx.state.http.failures++;throw new Error(`Network ${method} ${endpoint}: ${e.message}`);}
  const text=await response.text();let data;try{data=JSON.parse(text);}catch{data={text:text.slice(0,500)};}if(!response.ok){ctx.state.http.failures++;throw Object.assign(new Error(`${method} ${endpoint}: HTTP${response.status} ${redact(JSON.stringify(data))}`),{status:response.status,body:data});}return data;
 };
 ctx.clearSessions=()=>sessions.clear();ctx.resetSession=key=>sessions.delete(key);
 return ctx;
}
module.exports={createContext,DATABASES};
