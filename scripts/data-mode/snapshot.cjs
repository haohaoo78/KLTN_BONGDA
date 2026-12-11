"use strict";

const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { DATABASES, RESET, MIGRATOR, invariant, physicalDatabase, privatePaths } = require("./targets.cjs");
const { identifier, literal } = require("./backup.cjs");
const { loginProbe, MARKER } = require("./provision.cjs");
const { buildManifest } = require("../system-test-data/manifest.cjs");
const { verifyInitialData } = require("../system-test-data/verify.cjs");
const { privateWrite } = require("./compose.cjs");

const directory = root => path.join(privatePaths(root).directory, "demo-snapshot");
const digest = value => crypto.createHash("sha256").update(value).digest("hex");
const qualified = name => "public." + identifier(name);
const isoDay = value => /^\d{4}-\d{2}-\d{2}$/.test(value ?? "") && Number.isFinite(Date.parse(value+"T00:00:00Z")) &&
  new Date(value+"T00:00:00Z").toISOString().slice(0,10)===value;
const dayOffset = (from,to) => (Date.parse(to + "T00:00:00Z") - Date.parse(from + "T00:00:00Z")) / 86400000;
const shifts = new Set(["date", "timestamp without time zone", "timestamp with time zone", "jsonb", "json"]);
const excludedTables = ["sfl_schema_migrations", "refresh_tokens", "password_resets", "email_verifications",
  "email_change_requests", "staff_account_invites"];
const keyPath = root => path.join(privatePaths(root).directory, "snapshot-signing.key");
const proofPath = root => path.join(privatePaths(root).directory, "seed-fixture-proof.json");

function privatePath(file, isDirectory = false) {
  const stat = fs.lstatSync(file);
  invariant(isDirectory ? stat.isDirectory() : stat.isFile() && stat.nlink === 1, "Snapshot private path must not be a link");
  if (typeof process.getuid === "function") {
    invariant(stat.uid === process.getuid() && (stat.mode & 0o077) === 0, "Snapshot path must be private and owned by the host runner");
  }
}

function signingKey(root) {
  privatePath(privatePaths(root).directory, true);
  invariant(fs.existsSync(keyPath(root)), "Snapshot signing key is missing; an unsigned legacy snapshot is not trusted");
  privatePath(keyPath(root));
  const key = fs.readFileSync(keyPath(root));
  invariant(key.length === 32, "Snapshot signing key is invalid");
  return key;
}

const sign = (key, domain, data) => crypto.createHmac("sha256", key).update(domain+"\0").update(data).digest("hex");

function authenticate(key, domain, data, signature) {
  invariant(/^[0-9a-f]{64}$/.test(signature ?? "") &&
    crypto.timingSafeEqual(Buffer.from(signature,"hex"), Buffer.from(sign(key,domain,data),"hex")),
  "Snapshot signature is invalid");
}

function assertBoundary(docker, pg, secrets) {
  const home = physicalDatabase(DATABASES[0], "demo");
  const real = DATABASES.map(literal).join(",");
  const actual = loginProbe(docker,pg,home,RESET,secrets[RESET],`
    SELECT current_user=${literal(RESET)} AND NOT (rolsuper OR rolcreatedb OR rolcreaterole OR rolreplication OR rolbypassrls)
      AND NOT EXISTS(SELECT 1 FROM pg_database d CROSS JOIN pg_roles r WHERE d.datname IN (${real})
        AND left(r.rolname,9)='sfl_demo_' AND has_database_privilege(r.rolname,d.oid,'CONNECT'))
      FROM pg_roles WHERE rolname=current_user;
  `);
  invariant(actual === "t", "Snapshot isolation check failed");
}

function readTarget(docker, pg, secrets, logical) {
  const database = physicalDatabase(logical, "demo");
  const raw = loginProbe(docker,pg,database,RESET,secrets[RESET],`
    SELECT json_build_object('database', current_database(), 'role',current_user,
      'owner',pg_get_userbyid(datdba),'marker',shobj_description(oid,'pg_database'),
      'major',current_setting('server_version_num')::int/10000,
      'connections',(SELECT count(*) FROM pg_stat_activity WHERE datid=d.oid AND pid<>pg_backend_pid()),
      'tables',(SELECT jsonb_agg(tablename ORDER BY tablename) FROM pg_tables WHERE schemaname='public' AND tablename<>'sfl_schema_migrations'),
      'ledger',(SELECT jsonb_agg(to_jsonb(m) ORDER BY to_jsonb(m)::text) FROM public.sfl_schema_migrations m),
      'columns',(SELECT jsonb_agg(jsonb_build_array(table_name,column_name,data_type,udt_name,is_nullable,column_default,is_generated,identity_generation) ORDER BY table_name,ordinal_position)
        FROM information_schema.columns WHERE table_schema='public'),
      'constraints',(SELECT jsonb_agg(jsonb_build_array(c.relname,k.conname,k.contype,pg_get_constraintdef(k.oid)) ORDER BY c.relname,k.conname)
        FROM pg_constraint k JOIN pg_class c ON c.oid=k.conrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public'),
      'triggers',(SELECT jsonb_agg(jsonb_build_array(c.relname,t.tgname,t.tgenabled,pg_get_triggerdef(t.oid)) ORDER BY c.relname,t.tgname)
        FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND NOT t.tgisinternal),
      'indexes',(SELECT jsonb_agg(indexdef ORDER BY indexname) FROM pg_indexes WHERE schemaname='public'),
      'sequences',(SELECT jsonb_agg(jsonb_build_array(c.relname,format_type(s.seqtypid,NULL),s.seqstart,s.seqincrement,
        s.seqmin,s.seqmax,s.seqcache,s.seqcycle,owned.relname,a.attname,x.deptype) ORDER BY c.relname)
        FROM pg_sequence s JOIN pg_class c ON c.oid=s.seqrelid JOIN pg_namespace n ON n.oid=c.relnamespace
        LEFT JOIN pg_depend x ON x.classid='pg_class'::regclass AND x.objid=c.oid AND x.deptype IN ('a','i')
        LEFT JOIN pg_class owned ON owned.oid=x.refobjid
        LEFT JOIN pg_attribute a ON a.attrelid=x.refobjid AND a.attnum=x.refobjsubid WHERE n.nspname='public'),
      'functions',(SELECT jsonb_agg(pg_get_functiondef(p.oid) ORDER BY p.proname,pg_get_function_identity_arguments(p.oid))
        FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.prokind IN ('f','p'))
    ) FROM pg_database d WHERE datname=current_database();
  `);
  const { connections, ...target } = JSON.parse(raw);
  invariant(target.database === database && target.marker === MARKER && target.role === RESET && target.owner === MIGRATOR &&
    target.tables?.length && target.ledger?.length, "Wrong Demo database, role, marker or schema: " + database);
  return { ...target, schemaHash:digest(JSON.stringify(target)), connections };
}

function offlineContext(root, docker, pg, secrets, checkpoint) {
  return {
    root, state: structuredClone(checkpoint), manifest: buildManifest(root,{baseDate:checkpoint.baseDate}),
    save:async()=>{}, log:()=>{},
    sql:async(logical,query,params=[])=>{
      invariant(params.every(value => typeof value === "string" && /^[0-9a-f-]{36}$/i.test(value)), "Unexpected snapshot verifier parameter");
      const sql = query.replace(/\$(\d+)\b/g,(match,n)=>params[Number(n)-1]===undefined ? match : literal(params[Number(n)-1]));
      const value = loginProbe(docker,pg,physicalDatabase(logical,"demo"),RESET,secrets[RESET],
        `BEGIN READ ONLY; SELECT coalesce(json_agg(row),'[]') FROM (${sql}) row; COMMIT;`);
      return {rows:JSON.parse(value)};
    },
  };
}

function checkpoint(root, runId) {
  invariant(/^\d{17}$/.test(runId ?? ""), "Missing completed fixture run");
  return JSON.parse(fs.readFileSync(path.join(root,".local-legacy-config","system-test-data",runId,"state.json"),"utf8"));
}

function ledgerData(target) {
  // The live ledger must match the manifest, but is never replaced by the snapshot.
  return { database:target.database, schemaHash:target.schemaHash, major:target.major };
}

function fixtureEvidence(root,lastSeed) {
  const fixture=checkpoint(root,lastSeed?.runId);
  invariant(fixture.runtimeSnapshot?.mode === "demo" && fixture.verification?.initial?.passed &&
    fixture.verification?.access?.successful === 524 && fixture.verification?.permissions?.passed &&
    fixture.resetSafety?.mailDrained && fixture.runId===lastSeed.runId, "A fully verified Demo seed is required");
  return fixture;
}

function dumpTarget(docker,pg,secrets,target) {
  const data=docker.call(["exec","-i",pg.container.Id,"sh","-ec",
    'IFS= read -r PGPASSWORD; export PGPASSWORD; role=$1; db=$2; shift 2; exec pg_dump -Fp --data-only --schema=public --no-owner --no-privileges -h 127.0.0.1 -U "$role" -d "$db" "$@"',
    "sh",RESET,target.database,...excludedTables.flatMap(table=>["-T","public."+table])],
    {input:secrets[RESET]+"\n",binaryOutput:true});
  invariant(data.includes(Buffer.from("PostgreSQL database dump complete")), "Incomplete Demo snapshot: "+target.database);
  return data;
}

// A pg_dump COPY record occupies one physical line. Normalize only row order
// and pg_dump's random restriction key; keep sequence values and other SQL.
function fixtureDigest(data) {
  const lines=[];
  let rows=null;
  for (const line of data.toString("utf8").split("\n")) {
    if (rows) {
      if (line === "\\.") { lines.push(rows.sort().join("\n"),line); rows=null; }
      else rows.push(line);
    } else if (!/^\\(?:un)?restrict /.test(line)) {
      lines.push(line);
      if (/^COPY .* FROM stdin;$/.test(line)) rows=[];
    }
  }
  invariant(rows===null,"Incomplete COPY in fixture evidence");
  return digest(lines.join("\n"));
}

function assertPristine(expected, actual) {
  invariant(JSON.stringify(expected)===JSON.stringify(actual),
    "Snapshot fixture differs from independently recorded seed evidence");
}

async function pristineTargets(root,docker,pg,secrets,fixture) {
  assertBoundary(docker,pg,secrets);
  const targets = DATABASES.map(key=>readTarget(docker,pg,secrets,key));
  invariant(targets.every(target=>target.connections===0), "Stop all Demo writers before capturing a snapshot");
  await verifyInitialData(offlineContext(root,docker,pg,secrets,fixture),{includeApi:false});
  // A pristine checkpoint also has no operational overrides or administrative data from a QA session.
  for (const [db,table] of [["sfl_tournament","tournament_demo_times"],["sfl_match","match_demo_times"]]) {
    invariant(loginProbe(docker,pg,physicalDatabase(db,"demo"),RESET,secrets[RESET],`SELECT count(*) FROM public.${table};`) === "0",
      "Demo time overrides exist; restore a verified initial dataset before capturing");
  }
  return targets;
}

async function recordVerifiedSeed(root,docker,pg,secrets,lastSeed) {
  const fixture=fixtureEvidence(root,lastSeed);
  privatePath(privatePaths(root).directory,true);
  if (!fs.existsSync(keyPath(root))) {
    fs.writeFileSync(keyPath(root),crypto.randomBytes(32),{flag:"wx",mode:0o600});
  }
  const key=signingKey(root);
  const targets=await pristineTargets(root,docker,pg,secrets,fixture);
  const payload=JSON.stringify({ version:1, runId:lastSeed.runId, baseDate:fixture.baseDate,
    entries:targets.map(target=>({...ledgerData(target),fixtureHash:fixtureDigest(dumpTarget(docker,pg,secrets,target))})) });
  privateWrite(proofPath(root),JSON.stringify({payload,signature:sign(key,"seed-fixture",payload)}));
}

function loadSeedProof(root,lastSeed) {
  invariant(fs.existsSync(proofPath(root)), "Snapshot fixture provenance not proven: no evidence recorded at seed completion");
  privatePath(proofPath(root));
  const key=signingKey(root);
  const {payload,signature}=JSON.parse(fs.readFileSync(proofPath(root),"utf8"));
  invariant(typeof payload==="string","Snapshot fixture provenance is invalid");
  authenticate(key,"seed-fixture",payload,signature);
  const proof=JSON.parse(payload);
  invariant(proof.version===1 && proof.runId===lastSeed?.runId && isoDay(proof.baseDate),
    "Snapshot fixture provenance does not match the completed seed");
  return {proof,key};
}

async function createSnapshot(root,docker,pg,secrets,lastSeed) {
  const destination = directory(root);
  invariant(!fs.existsSync(destination), "Demo snapshot already exists; validate and explicitly archive it before creating another");
  const {proof,key}=loadSeedProof(root,lastSeed);
  const fixture=fixtureEvidence(root,lastSeed);
  invariant(proof.baseDate===fixture.baseDate,"Snapshot fixture base date does not match seed evidence");
  const targets=await pristineTargets(root,docker,pg,secrets,fixture);
  const staged = fs.mkdtempSync(destination + ".tmp-");
  try {
    const entries = [];
    for (const target of targets) {
      const data=dumpTarget(docker,pg,secrets,target);
      assertPristine(proof.entries?.[entries.length], {...ledgerData(target),fixtureHash:fixtureDigest(data)});
      fs.writeFileSync(path.join(staged,target.database+".sql"),data,{flag:"wx",mode:0o600});
      entries.push({...ledgerData(target),sha256:digest(data),bytes:data.length});
    }
    const manifest=JSON.stringify({version:2,createdAt:new Date().toISOString(),baseDate:fixture.baseDate,seedRun:lastSeed.runId,entries},null,2);
    fs.writeFileSync(path.join(staged,"manifest.json"),manifest,{flag:"wx",mode:0o600});
    fs.writeFileSync(path.join(staged,"manifest.hmac"),sign(key,"snapshot-manifest",manifest),{flag:"wx",mode:0o600});
    fs.renameSync(staged,destination);
  } finally { if(fs.existsSync(staged)) fs.rmSync(staged,{recursive:true,force:true}); }
}

function loadSnapshot(root) {
  const home=directory(root);
  invariant(fs.existsSync(path.join(home,"manifest.json")), "Demo snapshot is missing; create a verified snapshot with snapshot-create");
  invariant(fs.existsSync(path.join(home,"manifest.hmac")), "Snapshot signature is missing; legacy snapshot provenance is not proven");
  privatePath(home,true);
  privatePath(path.join(home,"manifest.json"));
  privatePath(path.join(home,"manifest.hmac"));
  const raw=fs.readFileSync(path.join(home,"manifest.json"));
  authenticate(signingKey(root),"snapshot-manifest",raw,fs.readFileSync(path.join(home,"manifest.hmac"),"utf8"));
  let manifest;
  try { manifest=JSON.parse(raw); }
  catch { throw Error("Demo snapshot manifest is invalid"); }
  invariant(manifest.version===2 && isoDay(manifest.baseDate) && /^\d{17}$/.test(manifest.seedRun??"") &&
    manifest.entries?.length===DATABASES.length, "Demo snapshot manifest is invalid");
  const entries=DATABASES.map((logical,index)=>{
    const database=physicalDatabase(logical,"demo"), entry=manifest.entries[index];
    invariant(entry?.database===database && /^[0-9a-f]{64}$/.test(entry.schemaHash??""),"Demo snapshot manifest is invalid for "+database);
    const file=path.join(home,database+".sql");
    invariant(fs.existsSync(file)&&fs.lstatSync(file).isFile(),"Missing Demo snapshot payload: "+database);
    privatePath(file);
    const data=fs.readFileSync(file);
    invariant(data.length===entry.bytes && digest(data)===entry.sha256,"Demo snapshot checksum mismatch: "+database);
    return {...entry,logical,data:data.toString("utf8")};
  });
  return {...manifest,entries};
}

function rebaseSQL(target,baseDate,delta) {
  if (!delta) return "";
  invariant(Number.isSafeInteger(delta) && Math.abs(delta)<36525,"Invalid snapshot calendar shift");
  // DATEs for people (birth dates) and other master data are older than this bounded competition window.
  const lower=`(${literal(baseDate)}::date-45)`, upper=`(${literal(baseDate)}::date+70)`;
  const columnsByTable = new Map();
  for (const [table,column,type,,,,generated] of target.columns) {
    if (!target.tables.includes(table) || !shifts.has(type) || generated === "ALWAYS") continue;
    const field = identifier(column);
    const isJson = type === "json" || type === "jsonb";
    const condition = isJson ? `${field} IS NOT NULL AND ${field}::text ~ '[0-9]{4}-[0-9]{2}-[0-9]{2}'`
      : `${field}>=${lower} AND ${field}<${upper}`;
    const increment = type === "date" ? String(delta) : `interval '${delta} days'`;
    const shifted = isJson ? `pg_temp.sanco_shift_json(${field}::jsonb)::${type}` : `${field}+${increment}`;
    const columns = columnsByTable.get(table) ?? [];
    columns.push({ assignment: `${field}=CASE WHEN ${condition} THEN ${shifted} ELSE ${field} END`, condition });
    columnsByTable.set(table, columns);
  }
  // PostgreSQL checks a time range after each UPDATE, so move both endpoints together.
  const statements = [...columnsByTable].map(([table,columns]) => `UPDATE ${qualified(table)}
    SET ${columns.map(({assignment}) => assignment).join(",\n        ")}
    WHERE ${columns.map(({condition}) => `(${condition})`).join(" OR ")};`);
  const signature = target.database !== "sfl_demo_scheduling" ? "" : `
    UPDATE public.schedule_referee_publications p SET schedule_signature=encode(sha256(convert_to(
      replace(jsonb_build_array(s.id,s.match_id,s.venue_id,to_char(s.scheduled_date AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
        s.duration_minutes,s.status)::text,', ',','),'UTF8')),'hex')
      FROM public.schedules s WHERE p.schedule_id=s.id AND p.schedule_signature IS NOT NULL;
  `;
  return `
    CREATE FUNCTION pg_temp.sanco_shift_json(value jsonb) RETURNS jsonb LANGUAGE plpgsql AS $shift$
    DECLARE text_value text; source_day date;
    BEGIN
      CASE jsonb_typeof(value)
        WHEN 'object' THEN RETURN coalesce((SELECT jsonb_object_agg(key,pg_temp.sanco_shift_json(v)) FROM jsonb_each(value) AS entry(key,v)),'{}');
        WHEN 'array' THEN RETURN coalesce((SELECT jsonb_agg(pg_temp.sanco_shift_json(v) ORDER BY n) FROM jsonb_array_elements(value) WITH ORDINALITY AS entry(v,n)),'[]');
        WHEN 'string' THEN
          text_value:=value#>>'{}';
          IF text_value ~ '^\\d{4}-\\d{2}-\\d{2}($|[T ]\\d{2}:\\d{2})' THEN
            BEGIN source_day:=left(text_value,10)::date;
              IF source_day>=${lower} AND source_day<${upper} THEN
                RETURN to_jsonb(to_char(source_day+${delta},'YYYY-MM-DD')||substr(text_value,11));
              END IF;
            EXCEPTION WHEN datetime_field_overflow OR invalid_datetime_format THEN NULL; END;
          END IF;
        ELSE NULL;
      END CASE;
      RETURN value;
    END $shift$;
    ${statements.join("\n")}
    ${signature}
  `;
}

function restoreSQL(target,data,baseDate,delta) {
  const fks=(target.constraints??[]).filter(([, ,type])=>type==="f");
  const enabled=(target.triggers??[]).filter(([, ,state])=>state!=="D");
  const trigger=(table,name,command)=>`ALTER TABLE ${qualified(table)} ${command} TRIGGER ${identifier(name)};`;
  return `BEGIN;
    SET LOCAL lock_timeout='4s';
    DO $guard$ BEGIN
      IF current_database()<>${literal(target.database)} OR current_user<>${literal(RESET)}
        OR (SELECT shobj_description(oid,'pg_database') FROM pg_database WHERE datname=current_database()) IS DISTINCT FROM ${literal(MARKER)}
        OR (SELECT pg_get_userbyid(datdba) FROM pg_database WHERE datname=current_database()) IS DISTINCT FROM ${literal(MIGRATOR)}
        OR EXISTS(SELECT 1 FROM pg_stat_activity WHERE datname=current_database() AND pid<>pg_backend_pid())
      THEN RAISE EXCEPTION 'Unsafe Demo restore target'; END IF;
    END $guard$;
    ${enabled.map(([t,n])=>trigger(t,n,"DISABLE")).join("\n")}
    ${fks.map(([t,n])=>`ALTER TABLE ${qualified(t)} DROP CONSTRAINT ${identifier(n)};`).join("\n")}
    TRUNCATE TABLE ${target.tables.map(qualified).join(", ")} RESTART IDENTITY;
    ${data}
    SET LOCAL search_path=public,pg_catalog;
    SET LOCAL TIME ZONE 'UTC';
    ${rebaseSQL(target,baseDate,delta)}
    ${fks.map(([t,n,,def])=>`ALTER TABLE ${qualified(t)} ADD CONSTRAINT ${identifier(n)} ${def};`).join("\n")}
    ${enabled.map(([t,n,state])=>trigger(t,n,state==="R"?"ENABLE REPLICA":state==="A"?"ENABLE ALWAYS":"ENABLE")).join("\n")}
    COMMIT;`;
}

function compatibleSchema(entry, target) {
  if (entry.major !== target.major) return false;
  if (entry.schemaHash === target.schemaHash) return true;
  if (entry.logical !== "sfl_team") return false;

  // Organization migration 36 changes only an allowed status value. A pre-36
  // payload can be loaded unchanged, but every other schema detail must match.
  const {schemaHash, connections, ...prior} = structuredClone(target);
  const migration = prior.ledger.findIndex(row => row.version === 36 && row.name === "club-request-withdrawal");
  const constraint = prior.constraints?.find(row => row[0] === "club_requests" && row[1] === "club_requests_status_check" && row[2] === "c");
  const oldCheck = "CHECK (((status)::text = ANY ((ARRAY['PENDING'::character varying, 'APPROVED'::character varying, 'REJECTED'::character varying])::text[])))";
  const newCheck = oldCheck.replace("])::text[]", ", 'WITHDRAWN'::character varying])::text[]");
  if (migration < 0 || constraint?.[3] !== newCheck) return false;
  prior.ledger.splice(migration, 1);
  constraint[3] = oldCheck;
  return digest(JSON.stringify(prior)) === entry.schemaHash;
}

function prepareRestore(docker,pg,secrets,snapshot) {
  assertBoundary(docker,pg,secrets);
  return snapshot.entries.map(entry=>{
    const target=readTarget(docker,pg,secrets,entry.logical);
    invariant(compatibleSchema(entry,target),"Demo snapshot schema incompatible: "+target.database);
    return {...entry,target};
  });
}

function restoreSnapshot(root,docker,pg,secrets,snapshot,entries) {
  const baseDate=buildManifest(root).baseDate, delta=dayOffset(snapshot.baseDate,baseDate);
  for(const entry of entries) {
    const restored=restoreSQL(entry.target,entry.data,snapshot.baseDate,delta);
    try { loginProbe(docker,pg,entry.database,RESET,secrets[RESET],restored); }
    catch(error) { throw Error("Demo snapshot restore failed for "+entry.database+(error.pgCode?" ("+error.pgCode+")":"")); }
  }
  return { baseDate, daysShifted:delta };
}

module.exports = { directory, loadSnapshot, createSnapshot, prepareRestore, restoreSnapshot, checkpoint, dayOffset, restoreSQL,
  recordVerifiedSeed, loadSeedProof, fixtureDigest, assertPristine };
