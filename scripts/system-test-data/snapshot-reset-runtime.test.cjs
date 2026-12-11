"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { randomUUID } = require("node:crypto");
const { spawn, spawnSync } = require("node:child_process");
const test = require("node:test");
const { setTimeout: sleep } = require("node:timers/promises");
const { restoreSQL } = require("../data-mode/snapshot.cjs");
const { DATABASES, physicalDatabase } = require("../data-mode/targets.cjs");
const { runSnapshotReset } = require("../data-mode/reset-cycle.cjs");

const docker = process.env.SFL_SNAPSHOT_TEST_DOCKER;
const root = path.resolve(__dirname, "../..");
const scratchRoot = path.join(root, ".local-legacy-config");
const user = "8ea8194a-c22c-481e-9b23-1f367934e0d5";
const email = "snapshot-runtime@example.invalid";
const password = "Isolated-test-password-7";
const key = "snapshot-integration-only-private-key";
const dbRole = "sfl_demo_migrator";
const team = "sfl_demo_team";
const notification = "sfl_demo_notification";
const demoDatabases = DATABASES.map(db=>physicalDatabase(db,"demo"));
const uri = db => `postgresql://${dbRole}:fixture@127.0.0.1:5432/${db}`;
const quote = text => "'" + text.replace(/'/g, "''") + "'";
const mount = (source,target) => ["--mount",`type=bind,source=${source},target=${target},readonly`];
const envArgs = values => Object.entries(values).flatMap(([name,value]) => ["-e",`${name}=${value}`]);

function command(args, input, allowFailure=false) {
  const result=spawnSync(docker,args,{input,encoding:"utf8",timeout:45000,maxBuffer:4*1024*1024});
  if (!allowFailure) assert.equal(result.status,0,result.error?.message ?? result.stderr ?? result.stdout);
  return allowFailure ? result : result.stdout.trim();
}

async function until(check, label) {
  const limit=Date.now()+12000;
  while (Date.now()<limit) {
    const result=await check();
    if(result) return result;
    await sleep(100);
  }
  throw Error("Timed out: "+label);
}

function openStream(gateway,cookie) {
  const program=`
    const http=require("node:http");
    const request=http.get({host:"127.0.0.1",port:8080,path:"/api/notifications/events",
      localAddress:"127.0.0.2",headers:{cookie:process.argv[1]}},response=>{
      console.log("STATUS "+response.statusCode);
      response.on("data",data=>process.stdout.write(data));
      response.on("end",()=>console.log("CLOSED"));
      response.on("close",()=>console.log("CLOSED"));
    });
    request.on("error",()=>console.log("CLOSED"));
  `;
  const child=spawn(docker,["exec",gateway,"node","-e",program,cookie],{stdio:["ignore","pipe","inherit"]});
  const stream={child,text:"",closed:false};
  child.stdout.on("data",data=>{stream.text+=data;});
  child.once("close",()=>{stream.closed=true;});
  return stream;
}

const requestProgram=`
  const http=require("node:http");
  const [method,path,cookie,body,source]=process.argv.slice(1);
  const headers={cookie,"content-type":"application/json"};
  if(body) headers["content-length"]=Buffer.byteLength(body);
  const r=http.request({host:"127.0.0.1",port:8080,localAddress:source,method,path,headers},res=>{
    let raw="";res.on("data",s=>raw+=s);res.on("end",()=>{
      console.log(JSON.stringify({status:res.statusCode,cookies:res.headers["set-cookie"]??[],body:raw}));
    });
  });
  r.setTimeout(3500,()=>r.destroy());r.on("error",()=>process.exit(1));r.end(body);
`;

test("isolated Auth + Gateway + Notification SSE and Organization outbox across the actual reset cycle",
  {skip:!docker,timeout:180000}, async t => {
    const folder=fs.mkdtempSync(path.join(scratchRoot,"snapshot-runtime-qa-"));
    const gate=path.join(folder,"gate");
    fs.mkdirSync(gate);
    const mark=path.join(gate,"maintenance");
    fs.writeFileSync(path.join(folder,".env"),"# isolated scratch fixture only\n");
    const guardMounts=[
      "--mount",`type=bind,source=${folder},target=/audit-fixture`,
      ...mount(path.join(root,"scripts"),"/audit-fixture/scripts"),
    ];
    const containers=new Set();
    const prefix="sanco-snapshot-qa-"+randomUUID().slice(0,12);
    t.after(()=>{
      for(const id of [...containers].reverse()) command(["stop","-t","2",id],undefined,true);
      assert.equal(path.dirname(path.resolve(folder)),path.resolve(scratchRoot));
      fs.rmSync(folder,{recursive:true,force:true});
    });
    function start(name,network,image,options=[],args=[]) {
      const id=command(["run","--rm","--pull","never","-d","--name",prefix+"-"+name,"--network",network,...options,image,...args]);
      assert.match(id,/^[0-9a-f]{64}$/);
      containers.add(id);
      return id;
    }
    function stop(id) { command(["stop","-t","3",id]); containers.delete(id); }
    const pg=start("pg","none","postgres:16-alpine",
      ["--tmpfs","/var/lib/postgresql/data",...guardMounts,...envArgs({POSTGRES_HOST_AUTH_METHOD:"trust"})]);
    const net="container:"+pg;
    const ps=(db,sql,role="postgres")=>command(["exec","-i",pg,"psql","-X","-qAt","-v","ON_ERROR_STOP=1","-U",role,"-d",db],sql);
    await until(()=>command(["exec",pg,"pg_isready","-h","127.0.0.1"],undefined,true).status===0,"scratch PostgreSQL");
    ps("postgres",`
      CREATE ROLE ${dbRole} LOGIN NOSUPERUSER;
      CREATE ROLE sfl_demo_reset LOGIN NOSUPERUSER IN ROLE ${dbRole};
      ${demoDatabases.map(db=>`CREATE DATABASE ${db} OWNER ${dbRole}; COMMENT ON DATABASE ${db} IS 'sanco-data-mode:demo:v1';`).join("\n")}
    `);
    const redis=start("redis",net,"redis:7-alpine",["--tmpfs","/data"],["redis-server","--bind","127.0.0.1","--save",""]);
    await until(()=>command(["exec",redis,"redis-cli","ping"],undefined,true).stdout?.trim()==="PONG","scratch Redis");
    command(["exec",redis,"redis-cli","SET","sfl:real:session:control","untouched"]);
    const authEnv={DATABASE_URL:uri("sfl_demo_auth"),ACCOUNT_DATABASE_URL:uri("sfl_demo_user"),
      REDIS_URL:"redis://127.0.0.1:6379/1",NODE_ENV:"test",INTERNAL_API_KEY:key};
    const noteEnv={DATABASE_URL:uri(notification),NODE_ENV:"test",MAIL_DELIVERY_MODE:"disabled",INTERNAL_API_KEY:key};
    const orgEnv={DATABASE_URL:uri(team),NODE_ENV:"test",INTERNAL_API_KEY:key,NOTIFICATION_SERVICE_URL:"http://127.0.0.1:3006"};
    const job=(image,env,args,options=[])=>command(["run","--rm","--pull","never","--network",net,...envArgs(env),...options,image,...args]);
    job("sfl/auth-service:local",authEnv,["node","services/auth-service/dist/db/migrate.js"]);
    job("sfl/notification-service:local",noteEnv,["node","services/notification-service/dist/db/migrate.js"]);
    const migrateSource=fs.readFileSync(path.join(root,"services/organization-service/src/db/migrate.ts"),"utf8");
    const outboxSchema=migrateSource.match(/name: "durable-organization-notification-outbox",\s*sql: `([\s\S]+?)`/)[1];
    ps(team,outboxSchema+`
      ALTER TABLE organization_notification_outbox ADD COLUMN idempotency_key text;
      CREATE UNIQUE INDEX qa_outbox_key ON organization_notification_outbox(idempotency_key) WHERE idempotency_key IS NOT NULL;
      CREATE FUNCTION qa_retry_after_deliver() RETURNS trigger LANGUAGE plpgsql AS $f$
      BEGIN IF new.title='retry' AND new.state='SENT' AND old.attempts=1 THEN
        RAISE EXCEPTION 'QA: acknowledgement failed after HTTP delivery';
      END IF; RETURN NEW; END;
      $f$;
      CREATE TRIGGER qa_retry AFTER UPDATE ON organization_notification_outbox FOR EACH ROW EXECUTE FUNCTION qa_retry_after_deliver();
    `,dbRole);
    const hash=job("sfl/auth-service:local",authEnv,["node","-e",
      "console.log(require('/app/services/auth-service/node_modules/bcryptjs').hashSync(process.argv[1],10))",password]);
    ps("sfl_demo_user",`INSERT INTO users(id,email,password_hash,full_name) VALUES('${user}',${quote(email)},${quote(hash)},'Isolated Demo Viewer');
      INSERT INTO user_roles(user_id,role) VALUES('${user}','VIEWER');`,dbRole);
    for(const db of demoDatabases) ps(db,"CREATE TABLE qa_reset_witness(version int PRIMARY KEY); INSERT INTO qa_reset_witness VALUES (20);",dbRole);

    function rows(title,state="PENDING",age="0 seconds") {
      ps(team,`INSERT INTO organization_notification_outbox(user_id,type,title,body,state,locked_at)
        VALUES('${user}','SYSTEM',${quote(title)},'isolated test',${quote(state)},now()-${quote(age)}::interval);`,dbRole);
    }
    function table(db,sql) { return JSON.parse(ps(db,`SELECT coalesce(json_agg(x),'[]') FROM (${sql}) x;`,dbRole)); }
    function capture(db) {
      const shape = {
        database:db,
        tables:table(db,"SELECT tablename FROM pg_tables WHERE schemaname='public' AND tablename<>'sfl_schema_migrations' ORDER BY tablename").map(r=>r.tablename),
        constraints:table(db,"SELECT r.relname,c.conname,c.contype,pg_get_constraintdef(c.oid) AS def FROM pg_constraint c JOIN pg_class r ON r.oid=c.conrelid WHERE c.contype='f' AND c.connamespace='public'::regnamespace").map(Object.values),
        triggers:table(db,"SELECT r.relname,t.tgname,t.tgenabled FROM pg_trigger t JOIN pg_class r ON r.oid=t.tgrelid WHERE NOT tgisinternal AND r.relnamespace='public'::regnamespace").map(Object.values),
      };
      const dump=command(["exec",pg,"pg_dump","-U",dbRole,"-Fp","--data-only","-n","public","-T","public.sfl_schema_migrations",db]);
      return restoreSQL(shape,dump,"2026-12-11",0);
    }
    rows("baseline-completed","SENT");
    const baseline=Object.fromEntries(demoDatabases.map(db=>[db,capture(db)]));
    const gatewayCode=process.env.SFL_SNAPSHOT_GATEWAY_JS;
    const orgCode=process.env.SFL_SNAPSHOT_ORG_OUTBOX_JS;
    assert.ok(gatewayCode&&orgCode,"Provide compiled Gateway and Outbox JavaScript from this checkout");
    const worker=()=>job("sfl/organization-service:local",orgEnv,["node","-e",`
      const app="/app/services/organization-service/dist";
      require(app+"/services/organizationNotificationOutboxService").processOrganizationNotifications()
        .finally(()=>require(app+"/lib/db").closePool()).catch(()=>process.exit(1));
    `],mount(orgCode,"/app/services/organization-service/dist/services/organizationNotificationOutboxService.js"));
    let runtime;
    const request=(method,route,cookie="",body=null,source="127.0.0.2")=>{
      const result=command(["exec",runtime.gateway,"node","-e",requestProgram,method,route,cookie,body?JSON.stringify(body):"",source],undefined,true);
      return result.status===0 ? JSON.parse(result.stdout) : null;
    };
    async function boot(epoch) {
      runtime={
        auth:start("auth"+epoch,net,"sfl/auth-service:local",envArgs({...authEnv,
          SFL_DATA_MODE:"demo",SFL_MODE_EPOCH:epoch,SFL_SESSION_PREFIX:`sfl:demo:session:${epoch}:`,
          SESSION_COOKIE_NAME:`sfl_demo_${epoch}_sid`,REFRESH_COOKIE_NAME:`sfl_demo_${epoch}_refresh`})),
        note:start("note"+epoch,net,"sfl/notification-service:local",envArgs(noteEnv)),
        gateway:start("gateway"+epoch,net,"student-football-league-api-gateway",[
          ...guardMounts,...mount(gate,"/run/sanco-demo-public"),...mount(gatewayCode,"/app/apps/api-gateway/dist/index.js"),
          ...envArgs({SFL_VERIFIER_PRIVATE:"true",INTERNAL_API_KEY:key,SESSION_COOKIE_NAME:`sfl_demo_${epoch}_sid`,
            AUTH_SERVICE_URL:"http://127.0.0.1:3001",NOTIFICATION_SERVICE_URL:"http://127.0.0.1:3006"}),
        ]),
      };
      await until(()=>request("GET","/health","",null,"127.0.0.1")?.status===200,"Gateway readiness");
      for(const [id,port] of [[runtime.auth,3001],[runtime.note,3006]]) {
        await until(()=>command(["exec",id,"node","-e",
          `fetch("http://127.0.0.1:${port}/health").then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))`],undefined,true).status===0,
        "service readiness");
      }
      return runtime;
    }
    function login(epoch) {
      const response=request("POST","/api/auth/login","",{email,password});
      assert.equal(response?.status,200,response?.body);
      const cookie=response.cookies.find(s=>s.startsWith(`sfl_demo_${epoch}_sid=`));
      assert.ok(cookie,"epoch-specific session cookie missing");
      return cookie.split(";")[0];
    }
    const notifications=()=>table(notification,"SELECT id,title,idempotency_key FROM notifications ORDER BY title");
    const states=()=>table(team,"SELECT title,state,attempts,(next_attempt_at>now()) AS delayed FROM organization_notification_outbox ORDER BY title");
    await boot(20);
    // The release script needs a Unix socket to pass its host guard. This
    // points to the scratch PostgreSQL socket, never to any Docker daemon.
    command(["exec",pg,"sh","-ec","test ! -e /var/run/docker.sock; ln -s /var/run/postgresql/.s.PGSQL.5432 /var/run/docker.sock"]);
    // Alpine lacks GNU realpath -e. Match that directory-only behavior for
    // the scratch root; the actual release script still runs its own guards.
    const deploy = action => command(["exec",pg,"bash","-ec",
      'realpath() { [[ "$1" == -e && "$2" == -- ]] && (cd -P -- "$3" && pwd -P); }; export -f realpath; exec bash "$@"',
      "qa-release","/audit-fixture/scripts/deploy-vps.sh",action,"/audit-fixture"],undefined,true);
    const linuxLockCode=`
      const {lock}=require("/audit-fixture/scripts/data-mode/operation-lock.cjs");
      lock("/audit-fixture","snapshot-reset");
      console.log(process.pid);setInterval(()=>{},1000);
    `;
    const holder=spawn(docker,["exec",runtime.gateway,"node","-e",linuxLockCode],{stdio:["ignore","pipe","inherit"]});
    let pidText="";
    holder.stdout.on("data",chunk=>{pidText+=chunk;});
    const pid=await until(()=>/^\d+\s+$/.test(pidText)?pidText.trim():null,"Linux Reset lock held");
    try {
      for(const action of ["snapshot-reset","snapshot-recover","setup","provision","refresh-ui","on","off","recover-real"]) {
        const result=command(["exec",runtime.gateway,"node","/audit-fixture/scripts/data-mode.cjs",action],undefined,true);
        assert.equal(result.status,1);
        assert.match(result.stderr,/holds the lock/,action);
      }
      for(const action of ["deploy","rollback"]) {
        const result=deploy(action);
        assert.equal(result.status,1);
        assert.match(result.stderr,/deployment or seed is already in progress/,action);
      }
      const privateMode=path.join(folder,".local-legacy-config","data-mode");
      const maintenance=path.join(privateMode,"ui","public","maintenance");
      fs.mkdirSync(path.dirname(maintenance),{recursive:true});
      fs.writeFileSync(maintenance,"");
      fs.writeFileSync(path.join(privateMode,"state.json"),JSON.stringify({
        phase:"maintenance",requestedMode:"demo",snapshotResetPending:true,
      }));
    } finally {
      command(["exec",runtime.gateway,"kill","-KILL",pid]);
    }
    for(const action of ["deploy","rollback"]) {
      const result=deploy(action);
      assert.equal(result.status,1);
      assert.match(result.stderr,/data-mode maintenance.*journal first/,action);
    }
    const releasePending=path.join(folder,".deploy","operation.pending");
    fs.writeFileSync(releasePending,"0".repeat(40));
    const blockedRecovery=command(["exec",runtime.gateway,"node","/audit-fixture/scripts/data-mode.cjs","snapshot-recover"],undefined,true);
    assert.equal(blockedRecovery.status,1);
    assert.match(blockedRecovery.stderr,/release needs recovery/);
    fs.unlinkSync(releasePending);
    t.diagnostic("Linux entry points: Reset/Recover/Seed/Provision/Refresh/Mode and Deploy/Rollback contend; killed holder leaves journal/fence blocking releases");
    const oldCookie=login(20);
    const oldStream=openStream(runtime.gateway,oldCookie);
    t.after(()=>oldStream.child.kill());
    await until(()=>oldStream.text.includes("event: ready"),"old SSE authenticated");
    rows("old-live");
    worker();
    await until(()=>oldStream.text.includes("event: notification"),"old epoch actually emitted");
    rows("old-pending");
    rows("old-processing","PROCESSING","3 minutes");
    assert.deepEqual(states().map(r=>r.state),["SENT","SENT","PENDING","PROCESSING"]);
    for(const db of demoDatabases) ps(db,"UPDATE qa_reset_witness SET version=99;",dbRole);
    t.diagnostic("epoch 20: login/SSE delivered; pre-reset SENT, PENDING and PROCESSING rows verified");

    let verified=false, opened=false;
    const cycle={
      fence() { fs.writeFileSync(mark,""); assert.equal(request("GET","/api/notifications",oldCookie)?.status,503); },
      async quiesce() {
        stop(runtime.gateway); stop(runtime.note); stop(runtime.auth);
        await until(()=>oldStream.closed,"old SSE connection closed");
      },
      markPending() { assert.equal(fs.existsSync(mark),true); },
      restore() { for(const [db,sql] of Object.entries(baseline)) ps(db,sql,"sfl_demo_reset"); },
      start:()=>boot(21),
      verify() {
        assert.equal(request("GET","/api/notifications",oldCookie)?.status,503);
        assert.deepEqual(demoDatabases.map(db=>ps(db,"SELECT version FROM qa_reset_witness;",dbRole)),Array(8).fill("20"));
        assert.equal(request("GET","/api/notifications",oldCookie,null,"127.0.0.1")?.status,401);
        const wrongEpochCookie=oldCookie.replace("sfl_demo_20_sid=","sfl_demo_21_sid=");
        assert.equal(request("GET","/api/notifications",wrongEpochCookie,null,"127.0.0.1")?.status,401);
        worker();
        assert.deepEqual(states().map(({title,state})=>[title,state]),[["baseline-completed","SENT"]]);
        assert.deepEqual(notifications(),[]);
        verified=true;
        return {dataVerified:true,permissions:2};
      },
      publish() { assert.ok(verified); assert.equal(request("GET","/api/notifications")?.status,503); },
      complete() { assert.ok(verified&&fs.existsSync(mark)); },
      open() { assert.ok(verified); fs.unlinkSync(mark); opened=true; },
    };
    await runSnapshotReset(cycle);
    assert.ok(opened);
    const newCookie=login(21);
    assert.equal(request("GET","/api/notifications",oldCookie)?.status,401);
    const stream=openStream(runtime.gateway,newCookie);
    t.after(()=>stream.child.kill());
    await until(()=>stream.text.includes("event: ready"),"new SSE authenticated");
    assert.doesNotMatch(stream.text,/event: notification/);
    rows("retry");
    worker();
    const pending=states().find(r=>r.title==="retry");
    assert.equal(pending.state,"PENDING"); assert.equal(pending.attempts,1); assert.ok(pending.delayed);
    assert.equal(notifications().length,1);
    await until(()=>stream.text.includes("event: notification"),"new SSE delivered");
    ps(team,"UPDATE organization_notification_outbox SET next_attempt_at=now() WHERE title='retry';",dbRole);
    worker();
    const sent=states().find(r=>r.title==="retry");
    assert.equal(sent.state,"SENT"); assert.equal(sent.attempts,2);
    assert.deepEqual(notifications().map(n=>n.title),["retry"]);
    const retryId=notifications()[0].id;
    rows("reclaimed","PROCESSING","3 minutes");
    worker();
    assert.equal(states().find(row=>row.title==="reclaimed").state,"SENT");
    const reclaimedId=notifications().find(row=>row.title==="reclaimed").id;
    const eventIds=()=>Array.from(stream.text.matchAll(/event: notification\ndata: (\{[^\n]+\})/g),m=>JSON.parse(m[1]).notificationId);
    await until(()=>eventIds().includes(reclaimedId),"stale claim delivered after retry");
    assert.deepEqual(eventIds(),[retryId,reclaimedId]);
    assert.equal(command(["exec",redis,"redis-cli","GET","sfl:real:session:control"]),"untouched");
    await assert.rejects(runSnapshotReset({...cycle,
      fence:()=>fs.writeFileSync(mark,""),quiesce:()=>{},restore:()=>{},start:()=>runtime,
      verify(){throw Error("QA verifier rejected");},open(){assert.fail("failed verifier opened ingress");},
    }),/QA verifier rejected/);
    assert.equal(request("GET","/api/notifications",newCookie)?.status,503);
    await assert.rejects(runSnapshotReset({...cycle,
      fence:()=>fs.writeFileSync(mark,""),quiesce:()=>{},restore:()=>{},start:()=>runtime,
      verify:()=>({dataVerified:true,permissions:0}),
      publish(){assert.fail("incomplete verification was published");},
    }),/did not confirm data and permissions/);
    t.diagnostic("epoch 21: old cookie/raw session rejected; old stream closed; no stale work; retry delivered exactly once; rejected verifier kept 503");
  });
