"use strict";

const assert=require("node:assert/strict");
const test=require("node:test");
const fs=require("node:fs");
const os=require("node:os");
const path=require("node:path");
const crypto=require("node:crypto");
const {DATABASES,physicalDatabase,privatePaths}=require("../data-mode/targets.cjs");
const {directory,loadSnapshot,dayOffset,restoreSQL,prepareRestore,loadSeedProof,fixtureDigest,assertPristine}=require("../data-mode/snapshot.cjs");

test("snapshot loader rejects missing, swapped, incompatible format and corrupt data before restoring",t=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),"sanco-snapshot-test-"));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  assert.throws(()=>loadSnapshot(root),/missing/);
  const folder=directory(root), data="DEMO COPY FIXTURE";
  fs.mkdirSync(folder,{recursive:true,mode:0o700});
  const key=crypto.randomBytes(32);
  fs.writeFileSync(path.join(privatePaths(root).directory,"snapshot-signing.key"),key,{mode:0o600});
  const entries=DATABASES.map(logical=>{
    const database=physicalDatabase(logical,"demo");
    fs.writeFileSync(path.join(folder,database+".sql"),data,{mode:0o600});
    return {database,bytes:Buffer.byteLength(data),major:16,schemaHash:"a".repeat(64),sha256:crypto.createHash("sha256").update(data).digest("hex")};
  });
  const manifest={version:2,baseDate:"2026-12-11",seedRun:"20261210192522785",entries};
  const manifestFile=path.join(folder,"manifest.json"), signatureFile=path.join(folder,"manifest.hmac");
  const write=(signed=true)=>{
    const raw=JSON.stringify(manifest);
    fs.writeFileSync(manifestFile,raw,{mode:0o600});
    if(signed) fs.writeFileSync(signatureFile,crypto.createHmac("sha256",key)
      .update("snapshot-manifest\0").update(raw).digest("hex"),{mode:0o600});
  };
  write(false); assert.throws(()=>loadSnapshot(root),/signature is missing/);
  write(); assert.equal(loadSnapshot(root).entries.length,8);
  manifest.baseDate="2026-12-10"; write(false); assert.throws(()=>loadSnapshot(root),/signature is invalid/);
  manifest.baseDate="2026-12-11";
  manifest.version=1; write(); assert.throws(()=>loadSnapshot(root),/invalid/);
  manifest.version=2; entries[0].database="sfl_auth"; write(); assert.throws(()=>loadSnapshot(root),/invalid/);
  entries[0].database="sfl_demo_auth"; write();
  fs.writeFileSync(path.join(folder,"sfl_demo_auth.sql"),"corrupted");
  assert.throws(()=>loadSnapshot(root),/checksum mismatch/);
  entries[0].sha256=crypto.createHash("sha256").update("corrupted").digest("hex");
  entries[0].bytes=9;
  write(false); assert.throws(()=>loadSnapshot(root),/signature is invalid/);
  assert.throws(()=>loadSeedProof(root,manifest),/provenance not proven/);
});

test("seed evidence detects data and sequence drift but not pg_dump row order or random keys",()=>{
  const dump=(key,rows,value)=>`\\restrict ${key}\nCOPY public.fixture (id) FROM stdin;\n${rows}\n\\.\nSELECT pg_catalog.setval('public.fixture_seq', ${value}, true);\n\\unrestrict ${key}\n`;
  const before=fixtureDigest(dump("one","1\n2",2));
  assertPristine(before,fixtureDigest(dump("two","2\n1",2)));
  assert.throws(()=>assertPristine(before,fixtureDigest(dump("one","1\n3",2))),/differs/);
  assert.throws(()=>assertPristine(before,fixtureDigest(dump("one","1\n2",3))),/differs/);
});

test("restore is transactional, retains migrations and re-enables only the original trigger state",()=>{
  const target={database:"sfl_demo_match",tables:["matches"],
    columns:[["matches","match_date","timestamp with time zone"],["matches","starts","date"],["matches","meta","jsonb"]],
    triggers:[["matches","disabled","D"],["matches","on_replica","R"]],
    constraints:[["matches","matches_fk","f","FOREIGN KEY (a) REFERENCES matches(id)"]]};
  const sql=restoreSQL(target,"COPY fixture payload;","2026-12-11",3);
  assert.match(sql,/^BEGIN;/);
  assert.match(sql,/current_database\(\)<>'sfl_demo_match'/);
  assert.match(sql,/TRUNCATE TABLE public."matches"/);
  assert.match(sql,/ADD CONSTRAINT "matches_fk"/);
  assert.match(sql,/ENABLE REPLICA TRIGGER "on_replica"/);
  assert.doesNotMatch(sql,/TRIGGER "disabled"|sfl_schema_migrations|session_replication_role|SUPERUSER/);
  assert.match(sql,/interval '3 days'/);
  assert.match(sql,/pg_temp.sanco_shift_json/);
  assert.match(sql,/COMMIT;$/);
  assert.equal(dayOffset("2026-12-31","2027-01-01"),1);
});

test("existing signed snapshot schema remains compatible only with the exact additive club withdrawal migration", () => {
  const constraint = "CHECK (((status)::text = ANY ((ARRAY['PENDING'::character varying, 'APPROVED'::character varying, 'REJECTED'::character varying])::text[])))";
  const prior = {
    database: "sfl_demo_team", role: "sfl_demo_reset", owner: "sfl_demo_migrator", marker: "sanco-data-mode:demo:v1",
    major: 16, tables: ["club_requests"], ledger: [{ version: 35, name: "existing" }],
    constraints: [["club_requests", "club_requests_status_check", "c", constraint]],
    indexes: ["original index"],
  };
  const upgraded = structuredClone(prior);
  upgraded.ledger.push({ version: 36, name: "club-request-withdrawal" });
  upgraded.constraints[0][3] = "CHECK (((status)::text = ANY ((ARRAY['PENDING'::character varying, 'APPROVED'::character varying, 'REJECTED'::character varying, 'WITHDRAWN'::character varying])::text[])))";
  const entry = { logical: "sfl_team", major: 16, schemaHash: crypto.createHash("sha256").update(JSON.stringify(prior)).digest("hex") };
  const prepare = (target, saved = entry) => prepareRestore({
    call: (_args, {input}) => input.includes("json_build_object") ? JSON.stringify({ ...target, connections: 0 }) : "t",
  }, { container: { Id: "isolated" } }, { sfl_demo_reset: "unused" }, { entries: [saved] });
  assert.equal(prepare(prior)[0].target.constraints[0][3], constraint);
  assert.equal(prepare(upgraded)[0].target.constraints[0][3], upgraded.constraints[0][3]);
  assert.throws(() => prepare({ ...upgraded, indexes: ["different index"] }), /schema incompatible/);
  assert.throws(() => prepare({ ...upgraded, ledger: [...upgraded.ledger, { version: 37, name: "other migration" }] }), /schema incompatible/);
  assert.throws(() => prepare({ ...upgraded, constraints: [["club_requests", "club_requests_status_check", "c", "CHECK (true)"]] }), /schema incompatible/);
  assert.throws(() => prepare(upgraded, { ...entry, major: 15 }), /schema incompatible/);
});
