"use strict";
const assert = require("node:assert/strict");
const test = require("node:test");
const fs = require("node:fs");
const path = require("node:path");
const childProcess = require("node:child_process");
const resetPath = require.resolve("./reset.cjs");
const reset = require(resetPath);

function container(name, id) {
  return {
    Id: id, Name: `/fixture-${name}`,
    Config: { Env: ["NODE_ENV=development", "FIXTURE_CONNECTION=local-fixture"], Labels: { "com.docker.compose.project": "student-football-league" } },
    Mounts: [{ Type: "volume", Name: `fixture-${name}-data`, Source: `/fixture/${name}`, Destination: name === "postgres" ? "/var/lib/postgresql/data" : "/data", RW: true }],
  };
}
function context(change) {
  const expected = { postgres: container("postgres", "postgres-original"), redis: container("redis", "redis-original") };
  const actual = structuredClone(expected);
  const calls = { docker: [], sql: 0, save: 0, closePools: 0, forbiddenDocker: 0 };
  const ctx = {
    runId: "safety-unit-run",
    state: {
      runtimeSnapshot: { project: "student-football-league", services: expected },
      postgres: { containerId: expected.postgres.Id },
      resetSafety: { preflightComplete: true, backupComplete: true, resetStarted: false, backups: [] },
    },
    sql: async () => { calls.sql++; throw Error("SQL must not run during this safety check"); },
    save: async () => { calls.save++; throw Error("State must not change during this safety check"); },
    closePools: async () => { calls.closePools++; throw Error("Connection mutation must not run during this safety check"); },
    docker: async args => {
      calls.docker.push([...args]);
      if (args.length === 4 && args[0] === "compose" && args[1] === "ps" && args[2] === "-q" && actual[args[3]]) return actual[args[3]].Id;
      if (args.length === 2 && args[0] === "inspect") {
        const match = Object.values(actual).find(item => item.Id === args[1]);
        if (match) return JSON.stringify([match]);
      }
      calls.forbiddenDocker++;
      throw Error("Only read-only Compose lookup and container inspection are allowed");
    },
  };
  change?.(actual, ctx);
  return { ctx, calls };
}
function noMutations(calls) {
  assert.equal(calls.sql, 0, "must reject before any SQL");
  assert.equal(calls.save, 0, "must not mutate the saved run state");
  assert.equal(calls.closePools, 0, "must reject before changing connection state");
  assert.equal(calls.forbiddenDocker, 0, "must reject before stopping or changing containers");
}

test("importing the reset module performs no filesystem writes or process launches", () => {
  const originals = [];
  try {
    for (const [object, names] of [[fs, ["writeFileSync", "mkdirSync", "rmSync", "unlinkSync"]], [childProcess, ["execFile", "execFileSync", "spawn", "spawnSync", "exec", "execSync"]]]) {
      for (const name of names) {
        originals.push([object, name, object[name]]);
        object[name] = () => { throw Error(`Import unexpectedly invoked ${name}`); };
      }
    }
    delete require.cache[resetPath];
    const imported = require(resetPath);
    assert.equal(typeof imported.backupCurrentData, "function");
    assert.equal(typeof imported.resetData, "function");
  } finally {
    for (const [object, name, original] of originals) object[name] = original;
  }
});

test("matching backed-up PostgreSQL and Redis targets pass using read-only inspection", async () => {
  const { ctx, calls } = context();
  await reset.assertResetTarget(ctx);
  assert.deepEqual(calls.docker.map(args => args[0]), ["compose", "inspect", "compose", "inspect"]);
  noMutations(calls);
});

test("Ubuntu private target allows the local stack but rejects public URLs, ports and a foreign database", async () => {
  const root = path.resolve(__dirname, "../..");
  const names = ["postgres", "redis", "auth-service", "organization-service", "tournament-service",
    "match-service", "notification-service", "api-gateway", "web-client"];
  const database = name => `postgresql://fixture:local@postgres:5432/${name}`;
  const containers = Object.fromEntries(names.map(name => {
    const item = container(name, name);
    Object.assign(item.Config.Labels, {
      "com.docker.compose.service": name,
      "com.docker.compose.project.working_dir": root,
      "com.docker.compose.project.config_files": path.join(root, "docker-compose.yml"),
    });
    item.State = { Running: true };
    item.HostConfig = { PortBindings: {}, NetworkMode: "fixture" };
    item.NetworkSettings = { Networks: { fixture: { Aliases: [name] } }, Ports: {} };
    return [name, item];
  }));
  containers.postgres.Config.Env.push("POSTGRES_USER=fixture", "POSTGRES_PASSWORD=local");
  containers["auth-service"].Config.Env.push("CLIENT_URL=http://localhost:5173", "REDIS_URL=redis://redis:6379/0",
    "DATABASE_URL=" + database("sfl_auth"), "ACCOUNT_DATABASE_URL=" + database("sfl_user"));
  for (const [service, key] of [["organization-service", "team"], ["tournament-service", "tournament"],
    ["notification-service", "notification"], ["match-service", "match"]]) {
    containers[service].Config.Env.push("DATABASE_URL=" + database("sfl_" + key));
  }
  containers["match-service"].Config.Env.push("SCHEDULING_DATABASE_URL=" + database("sfl_scheduling"),
    "DISCIPLINE_DATABASE_URL=" + database("sfl_discipline"));
  containers.postgres.NetworkSettings.Ports["5432/tcp"] = [{ HostIp: "127.0.0.1", HostPort: "5432" }];
  containers["api-gateway"].NetworkSettings.Ports["8080/tcp"] = [{ HostIp: "127.0.0.1", HostPort: "8080" }];
  containers["web-client"].HostConfig.PortBindings["80/tcp"] = [{ HostIp: "127.0.0.1", HostPort: "5173" }];

  const inspect = change => {
    const actual = structuredClone(containers);
    change?.(actual);
    return reset.inspectTarget({
      root, ubuntu: true,
      docker: async args => {
        if (args[0] === "compose" && args[1] === "ps") return args[3];
        if (args[0] === "inspect") return JSON.stringify([actual[args[1]]]);
        if (args[0] === "ps") return names.join("\n");
        throw Error("Unexpected Docker mutation");
      },
    });
  };
  assert.equal((await inspect()).project, "student-football-league");
  await assert.rejects(inspect(a => a["api-gateway"].Config.Env.push("APP_PUBLIC_URL=https://demo.example")), /public URL/);
  await assert.rejects(inspect(a => { a["api-gateway"].NetworkSettings.Ports["8080/tcp"][0].HostIp = "0.0.0.0"; }), /non-loopback/);
  await assert.rejects(inspect(a => {
    a["match-service"].Config.Env = a["match-service"].Config.Env.map(v => v.replace("@postgres:", "@outside:"));
  }), /does not use the backed-up official/);
});

for (const [label, change, expected] of [
  ["replaced PostgreSQL container", a => { a.postgres.Id = "postgres-replacement"; }, /postgres container changed/],
  ["replaced Redis container", a => { a.redis.Id = "redis-replacement"; }, /redis container changed/],
  ["PostgreSQL volume source changed", a => { a.postgres.Mounts[0].Source = "/fixture/unbacked-data"; }, /data mount changed/],
  ["Redis volume name changed", a => { a.redis.Mounts[0].Name = "unbacked-redis-volume"; }, /data mount changed/],
  ["mount destination changed", a => { a.postgres.Mounts[0].Destination = "/unbacked-postgres"; }, /data mount changed/],
  ["mount access changed", a => { a.redis.Mounts[0].RW = false; }, /data mount changed/],
  ["PostgreSQL environment changed", a => { a.postgres.Config.Env[1] = "FIXTURE_CONNECTION=another-fixture"; }, /connection settings changed/],
  ["Redis environment changed", a => { a.redis.Config.Env.push("FIXTURE_DATABASE=1"); }, /connection settings changed/],
  ["Compose project changed", a => { a.postgres.Config.Labels["com.docker.compose.project"] = "another-project"; }, /Compose project changed/],
  ["database connection provenance differs", (_a, ctx) => { ctx.state.postgres.containerId = "unbacked-database"; }, /connection provenance differs/],
  ["database connection provenance is absent", (_a, ctx) => { delete ctx.state.postgres; }, /connection provenance differs/],
]) {
  test(`reset target guard rejects ${label} before SQL or container mutation`, async () => {
    const { ctx, calls } = context(change);
    await assert.rejects(reset.assertResetTarget(ctx), expected);
    noMutations(calls);
  });
}

test("resetData rejects missing exact confirmation before backup reads, Docker, or SQL", async () => {
  const { ctx, calls } = context();
  await assert.rejects(reset.resetData(ctx), /Explicit confirmation for this exact project/);
  assert.equal(calls.docker.length, 0);
  noMutations(calls);
});

for (const [label, change, expected] of [
  ['reset not completed', s => { s.resetComplete=false; }, /fully reset/],
  ['writers running', s => { s.applicationsStopped=false; }, /writers stopped/],
  ['seed mode active', s => { s.seedModeActive=true; }, /writers stopped/],
]) {
  test(`Match source rebuild rejects ${label} before Docker or SQL`, async () => {
    const {ctx,calls}=context();
    Object.assign(ctx.state.resetSafety,{resetComplete:true,applicationsStopped:true,seedModeActive:false});
    ctx.state.completedStages=[];ctx.state.activeStage='test04-history';
    change(ctx.state.resetSafety);
    await assert.rejects(reset.rebuildMatchForResume(ctx),expected);
    assert.equal(calls.docker.length,0);noMutations(calls);
  });
}
test('Match rebuild refuses another stage and completed history without starting Docker',async()=>{
  for(const completed of [false,true]){
    const {ctx,calls}=context();
    Object.assign(ctx.state.resetSafety,{resetComplete:true,applicationsStopped:true,seedModeActive:false});
    ctx.state.activeStage=completed?'test04-history':'invariants';
    ctx.state.completedStages=completed?['test04-history']:[];
    await assert.rejects(reset.rebuildMatchForResume(ctx),/failed TEST04 history/);
    assert.equal(calls.docker.length,0);noMutations(calls);
  }
});

test("resetData rejects another run's confirmation without touching infrastructure", async () => {
  const { ctx, calls } = context();
  ctx.resetConfirmation = "RESET student-football-league another-run";
  await assert.rejects(reset.resetData(ctx), /Explicit confirmation for this exact project/);
  assert.equal(calls.docker.length, 0);
  noMutations(calls);
});

test("resetData rejects an unverified backup before any Docker or SQL even with confirmation", async () => {
  const { ctx, calls } = context();
  ctx.state.resetSafety.backupComplete = false;
  ctx.resetConfirmation = reset.resetConfirmationPhrase(ctx);
  await assert.rejects(reset.resetData(ctx), /verified backup must exist/);
  assert.equal(calls.docker.length, 0);
  noMutations(calls);
});

test("resetData rejects an incomplete backup set after exact confirmation without touching infrastructure", async () => {
  const { ctx, calls } = context();
  ctx.resetConfirmation = reset.resetConfirmationPhrase(ctx);
  await assert.rejects(reset.resetData(ctx), /backup set is incomplete/);
  assert.equal(calls.docker.length, 0);
  noMutations(calls);
});

test("resetData refuses to start an already-started reset again", async () => {
  const { ctx, calls } = context();
  ctx.state.resetSafety.resetStarted = true;
  ctx.resetConfirmation = reset.resetConfirmationPhrase(ctx);
  await assert.rejects(reset.resetData(ctx), /Reset already started/);
  assert.equal(calls.docker.length, 0);
  noMutations(calls);
});

const OFFICIAL_DATABASES = ["sfl_auth", "sfl_user", "sfl_team", "sfl_tournament", "sfl_match", "sfl_scheduling", "sfl_discipline", "sfl_notification"];
function noBackupPolicy(ctx){return {mode:'NO_BACKUP',runId:ctx.runId,project:'student-football-league',acknowledgedDataLoss:true};}
test('new no-backup policy does not fake a completed backup and still requires exact confirmation',async()=>{
 const {ctx,calls}=context();ctx.state.resetSafety.backupComplete=false;ctx.state.resetPolicy=noBackupPolicy(ctx);
 assert.equal(reset.isNoBackupReset(ctx),true);
 await assert.rejects(reset.resetData(ctx),/Explicit confirmation/);assert.equal(calls.docker.length,0);noMutations(calls);assert.equal(ctx.state.resetSafety.backupComplete,false);
});
test('no-backup reset still verifies the infrastructure identity before any destructive SQL',async()=>{
 const {ctx,calls}=context(a=>{a.postgres.Id='replaced';});ctx.state.resetSafety.backupComplete=false;ctx.state.resetPolicy=noBackupPolicy(ctx);ctx.resetConfirmation=reset.resetConfirmationPhrase(ctx);
 await assert.rejects(reset.resetData(ctx),/postgres container changed/);noMutations(calls);
});
test('backup function is disabled for a fresh no-backup run before file or Docker work',async()=>{
 const {ctx,calls}=context();ctx.state.resetPolicy=noBackupPolicy(ctx);
 await assert.rejects(reset.backupCurrentData(ctx),/Backup is disabled/);assert.equal(calls.docker.length,0);noMutations(calls);
});
test('Demo verification accepts an authorized no-backup reset but still requires SMTP restoration',async()=>{
 const {ctx,calls}=context();ctx.state.resetPolicy=noBackupPolicy(ctx);Object.assign(ctx.state.resetSafety,{backupComplete:false,backupSkipped:true,resetComplete:true});
 await assert.rejects(require('./verify-demo.cjs').verifyDemo(ctx),/Restore the original SMTP runtime/);assert.equal(calls.docker.length,0);noMutations(calls);
});
for(const [label,change]of[['wrong run',p=>{p.runId='other';}],['wrong project',p=>{p.project='other';}],['missing acknowledgement',p=>{delete p.acknowledgedDataLoss;}]])test('reject invalid no-backup policy: '+label,async()=>{
 const {ctx,calls}=context();ctx.state.resetPolicy=noBackupPolicy(ctx);change(ctx.state.resetPolicy);
 await assert.rejects(reset.resetData(ctx),/Invalid no-backup reset policy/);assert.equal(calls.docker.length,0);noMutations(calls);
});
function emptyDataContext({ nonEmptyDatabase, redisKeys = 0, incompleteCountDatabase } = {}) {
  const calls = { sql: [], docker: [], saves: 0 };
  const ctx = {
    state: {
      runtimeSnapshot: { services: { redis: { Id: "retained-redis" } } },
      resetSafety: { preflightComplete: true, resetStarted: true, resetComplete: false,
        resetDatabases: [...OFFICIAL_DATABASES],
        tables: Object.fromEntries(OFFICIAL_DATABASES.map(db => [db, ["business_a", "business_b", "sfl_schema_migrations"]])) },
    },
    save: async () => { calls.saves++; },
    sql: async (database, query, parameters) => {
      calls.sql.push({ database, query, parameters });
      assert.ok(OFFICIAL_DATABASES.includes(database), "count queries must use only the eight official databases");
      assert.doesNotMatch(query, /\b(?:TRUNCATE|DELETE|INSERT|UPDATE|DROP|ALTER)\b/i);
      assert.doesNotMatch(query, /sfl_schema_migrations/);
      assert.deepEqual(parameters, ["business_a", "business_b"]);
      const rows = parameters.map((table_name, index) => ({ table_name, row_count: database === nonEmptyDatabase && index === 1 ? "3" : "0" }));
      return { rows: database === incompleteCountDatabase ? rows.slice(0, 1) : rows };
    },
    docker: async args => {
      calls.docker.push(args);
      assert.deepEqual(args, ["exec", "retained-redis", "redis-cli", "-n", "0", "DBSIZE"]);
      return `${redisKeys}\n`;
    },
  };
  return { ctx, calls };
}

test("empty-data proof counts every allowed business table in all eight retained schemas", async () => {
  const { ctx, calls } = emptyDataContext();
  const proof = await reset.verifyEmptyBusinessData(ctx);
  assert.equal(ctx.state.resetSafety.emptyBusinessDataVerified, true);
  assert.equal(proof.verified, true);
  assert.equal(proof.databases.length, 8);
  assert.deepEqual(calls.sql.map(call => call.database), OFFICIAL_DATABASES);
  for (const entry of proof.databases) {
    assert.equal(entry.businessTableCount, 2);
    assert.equal(entry.businessRows, 0);
    assert.deepEqual({ ...entry.tableCounts }, { business_a: 0, business_b: 0 });
    assert.deepEqual(entry.nonEmptyBusinessTables, []);
  }
  assert.deepEqual(proof.redis, { database: 0, keys: 0 });
  assert.equal(calls.docker.length, 1);
  assert.equal(ctx.state.resetSafety.resetComplete, false, "the proof must not itself start or complete the bootstrap");
});

test("nonempty business tables record a failed proof and prevent bootstrap", async () => {
  const { ctx, calls } = emptyDataContext({ nonEmptyDatabase: "sfl_user" });
  await assert.rejects(reset.verifyEmptyBusinessData(ctx), /not empty; refusing to start the bootstrap/);
  assert.equal(calls.sql.length, 8);
  assert.equal(ctx.state.resetSafety.emptyBusinessDataVerified, false);
  const entry = ctx.state.resetSafety.emptyDataProof.databases.find(item => item.database === "sfl_user");
  assert.equal(entry.businessRows, 3);
  assert.deepEqual(entry.nonEmptyBusinessTables, ["business_b"]);
  assert.equal(ctx.state.resetSafety.emptyDataProof.verified, false);
  assert.equal(ctx.state.resetSafety.resetComplete, false);
});

test("a nonempty Redis DB 0 prevents empty-baseline verification", async () => {
  const { ctx } = emptyDataContext({ redisKeys: 1 });
  await assert.rejects(reset.verifyEmptyBusinessData(ctx), /not empty; refusing to start the bootstrap/);
  assert.equal(ctx.state.resetSafety.emptyBusinessDataVerified, false);
  assert.deepEqual(ctx.state.resetSafety.emptyDataProof.redis, { database: 0, keys: 1 });
});

test("missing business-table count results never produce a verified empty baseline", async () => {
  const { ctx } = emptyDataContext({ incompleteCountDatabase: "sfl_team" });
  await assert.rejects(reset.verifyEmptyBusinessData(ctx), /count results are incomplete/);
  assert.equal(ctx.state.resetSafety.emptyBusinessDataVerified, false);
  assert.equal(ctx.state.resetSafety.emptyDataProof.verified, false);
});

test("empty-baseline proof cannot run before all eight truncations have completed", async () => {
  const { ctx, calls } = emptyDataContext();
  ctx.state.resetSafety.resetDatabases.pop();
  await assert.rejects(reset.verifyEmptyBusinessData(ctx), /All eight business databases must be reset/);
  assert.equal(calls.sql.length, 0);
  assert.equal(calls.docker.length, 0);
});
