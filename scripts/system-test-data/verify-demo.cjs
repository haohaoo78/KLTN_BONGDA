"use strict";

// Inert on import. The official runner calls this only after a confirmed reset,
// a verified seed and restored SMTP. No seed, reset, login retry or time jump is
// performed between the three content fingerprints.
const crypto = require("node:crypto"), path = require("node:path");
const { applyDemo } = require("../demo-control.cjs");
const DATABASES = Object.freeze(["sfl_auth", "sfl_user", "sfl_team", "sfl_tournament", "sfl_match", "sfl_scheduling", "sfl_discipline", "sfl_notification"]);
const sha = text => crypto.createHash("sha256").update(text).digest("hex");
const canonical = value => JSON.stringify(order(value));
function order(value) {
  if (Array.isArray(value)) return value.map(order);
  if (value && typeof value === "object") return Object.fromEntries(Object.keys(value).sort().map(key => [key, order(value[key])]));
  return value;
}
function check(value, message) { if (!value) throw Error(`[official-demo/verify] ${message}`); }
function identifier(value) { return `"${String(value).replace(/"/g, '""')}"`; }
function envMap(container) {
  return Object.fromEntries((container.Config.Env || []).map(entry => { const split = entry.indexOf("="); return [entry.slice(0, split), entry.slice(split + 1)]; }));
}
function dockerText(value) {
  if (typeof value === "string") return value;
  if (typeof value?.stdout === "string") return value.stdout;
  if (typeof value?.output === "string") return value.output;
  throw Error("Docker adapter returned no text");
}
const pause = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds));

async function contentSnapshot(ctx) {
  const databases = {};
  for (const database of DATABASES) {
    const catalog = (await ctx.sql(database, `SELECT c.relname AS name FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
      WHERE n.nspname='public' AND c.relkind IN ('r','p') ORDER BY c.relname`)).rows;
    check(catalog.some(row => row.name === "sfl_schema_migrations"), `${database} is missing its migration ledger`);
    const tables = {};
    for (const { name } of catalog) {
      // jsonb text provides canonical column ordering; ordering complete rows
      // handles tables without a primary key and retains duplicate rows too.
      const row = (await ctx.sql(database, `SELECT count(*)::text AS count,
        COALESCE(jsonb_agg(to_jsonb(item) ORDER BY to_jsonb(item)::text)::text,'[]') AS contents
        FROM public.${identifier(name)} item`)).rows[0];
      check(row && typeof row.contents === "string", `Could not fingerprint ${database}.${name}`);
      tables[name] = { rows: String(row.count), sha256: sha(row.contents) };
    }
    databases[database] = { tables, sha256: sha(canonical(tables)) };
  }
  return { algorithm: "SHA-256/canonical-PostgreSQL-jsonb", databases, sha256: sha(canonical(databases)) };
}
function changedTables(before, after) {
  const changed = [];
  for (const database of new Set([...Object.keys(before.databases), ...Object.keys(after.databases)])) {
    const a = before.databases[database]?.tables || {}, b = after.databases[database]?.tables || {};
    for (const table of new Set([...Object.keys(a), ...Object.keys(b)])) if (canonical(a[table]) !== canonical(b[table])) changed.push(`${database}.${table}`);
  }
  return changed;
}
async function queueCounts(ctx) {
  const queries = [
    ["sfl_team", `SELECT (SELECT count(*) FROM organization_notification_outbox WHERE state IN ('PENDING','PROCESSING'))+
      (SELECT count(*) FROM team_registration_decision_outbox WHERE state IN ('PENDING','PROCESSING')) AS pending`],
    ["sfl_match", `SELECT (SELECT count(*) FROM match_event_discipline_outbox WHERE processed_at IS NULL)+
      (SELECT count(*) FROM match_administrative_outbox WHERE completed_at IS NULL)+
      (SELECT count(*) FROM match_case_workflow_outbox WHERE completed_at IS NULL)+
      (SELECT count(*) FROM match_correction_workflow_outbox WHERE completed_at IS NULL) AS pending`],
    ["sfl_discipline", "SELECT count(*) AS pending FROM discipline_workflow_outbox WHERE completed_at IS NULL"],
    ["sfl_scheduling", `SELECT (SELECT count(*) FROM scheduling_realtime_outbox WHERE dispatched_at IS NULL)+
      (SELECT count(*) FROM referee_assignment_messages WHERE notification_status='PENDING')+
      (SELECT count(*) FROM referee_assignment_email_attempts WHERE status='PENDING')+
      (SELECT count(*) FROM referee_team_access_emails WHERE status IN ('PENDING','SENDING')) AS pending`],
    ["sfl_user", "SELECT count(*) AS pending FROM referee_account_access_deliveries WHERE status='PENDING'"],
    ["sfl_notification", `SELECT (SELECT count(*) FROM email_delivery_logs WHERE status='PENDING')+
      (SELECT count(*) FROM referee_access_email_deliveries WHERE status='PENDING')+
      (SELECT count(*) FROM referee_assignment_email_deliveries WHERE status='PENDING') AS pending`],
  ];
  const result = {};
  for (const [database, sql] of queries) result[database] = Number((await ctx.sql(database, sql)).rows[0].pending);
  check(Object.values(result).every(Number.isFinite), "Invalid pending-work count");
  return result;
}
async function inventory(ctx, docker) {
  const project = ctx.state.runtimeSnapshot?.project;
  check(project, "The verified official Compose project snapshot is required");
  const ids = (await docker(["ps", "-a", "--filter", `label=com.docker.compose.project=${project}`, "--format", "{{.ID}}"])).trim().split(/\s+/).filter(Boolean);
  const result = {};
  for (const id of ids) {
    const rows = JSON.parse(await docker(["inspect", id]));
    check(rows.length === 1, "Unexpected container inventory response");
    const item = rows[0], name = item.Config.Labels?.["com.docker.compose.service"];
    if (!name || /^true$/i.test(item.Config.Labels?.["com.docker.compose.oneoff"] || "")) continue;
    check(!result[name], `Duplicate official service ${name}`);
    result[name] = item;
  }
  for (const name of ["api-gateway", "web-client", "tournament-service", "match-service", "notification-service", "auth-service", "redis"]) {
    check(result[name]?.State.Running, `Official ${name} is not running`);
  }
  for (const name of ["api-gateway", "auth-service", "organization-service", "tournament-service", "match-service", "notification-service"]) {
    if (result[name]) check(envMap(result[name]).NODE_ENV !== "production", `Demo verification is restricted to development/test (${name} runtime is production)`);
  }
  const authRedis = new URL(envMap(result["auth-service"]).REDIS_URL);
  check(authRedis.pathname === "/0", "Only the official Auth Redis database 0 is in scope");
  return result;
}
function origin(container, port) {
  const binding = container.HostConfig.PortBindings?.[`${port}/tcp`]?.[0];
  check(binding?.HostPort && /^\d+$/.test(binding.HostPort), `No published host binding for port ${port}`);
  return `http://127.0.0.1:${binding.HostPort}`;
}
function flags(items, enabled) {
  const tournament = envMap(items["tournament-service"]), match = envMap(items["match-service"]);
  check(tournament.DEMO_TIME_ENABLED === String(enabled) && match.DEMO_TIME_ENABLED === String(enabled) && match.SCHEDULING_TEST_API_ENABLED === String(enabled), "The three existing runtime Demo flags do not match the requested mode");
  check(tournament.DEMO_TIME_TOURNAMENT_IDS === (enabled ? "*" : "") && match.DEMO_TIME_TOURNAMENT_IDS === (enabled ? "*" : ""), "The actual Demo tournament scope does not match the shared command");
  return { DEMO_TIME_ENABLED: String(enabled), DEMO_TIME_TOURNAMENT_IDS: enabled ? "*" : "", SCHEDULING_TEST_API_ENABLED: String(enabled) };
}
async function redisSnapshot(docker, container) {
  // EVAL_RO enforces read-only execution. Only hashes leave Redis, never key
  // names (which contain session IDs), cookies, raw values or TTL changes.
  const script = "local keys=redis.call('KEYS','*');table.sort(keys);local result={};for _,key in ipairs(keys) do local value=redis.call('DUMP',key);table.insert(result,redis.sha1hex(key)..':'..redis.sha1hex(value or ''));end;return cjson.encode(result)";
  const value = JSON.parse((await docker(["exec", container.Id, "redis-cli", "-n", "0", "--raw", "EVAL_RO", script, "0"])).trim());
  const hashes = Array.isArray(value) ? value : [];
  check(hashes.every(value => /^[a-f0-9]{40}:[a-f0-9]{40}$/.test(value)), "Unexpected Redis fingerprint payload");
  return { database: 0, keys: hashes.length, sha256: sha(canonical(hashes)), algorithm: "SHA-256(sorted SHA-1(key):SHA-1(DUMP(value))); TTL excluded" };
}
async function frontendProof(fetcher, base) {
  const response = await fetcher(`${base}/`, { signal: AbortSignal.timeout(10000), cache: "no-store" });
  check(response.ok, "The actual Docker frontend did not return HTTP success");
  const html = await response.text(), queue = [], files = [], visited = new Set();
  for (const match of html.matchAll(/(?:src|href)=["']([^"']+\.js(?:\?[^"']*)?)["']/g)) queue.push(new URL(match[1], base));
  check(queue.length > 0, "No production frontend JavaScript entry was served");
  let capability = false;
  while (queue.length && files.length < 32) {
    const url = queue.shift();
    if (visited.has(url.href) || url.origin !== base) continue;
    visited.add(url.href);
    const asset = await fetcher(url.href, { signal: AbortSignal.timeout(10000), cache: "no-store" });
    check(asset.ok, "A served frontend asset could not be fetched");
    const source = await asset.text();
    capability ||= source.includes("DEMO_TIME_DISABLED");
    files.push({ path: url.pathname, sha256: sha(source) });
    for (const match of source.matchAll(/["']((?:\.\.\/|\.\/)[^"']+\.js)["']/g)) queue.push(new URL(match[1], url));
  }
  check(capability, "The served production frontend does not contain the backend Demo capability gate");
  return { httpStatus: response.status, htmlSha256: sha(html), assets: files, capabilityGatePresent: true,
    renderedButtonsVerified: false, uiStatus: "NOT_RUN: backend capability and served assets checked; authenticated visual browser verification is separate" };
}
async function domainClockProbe(docker, items, tournamentId, matchId) {
  const result = {};
  for (const [service, moduleName, functionName, target] of [
    ["tournament-service", "tournamentTime", "tournamentNow", tournamentId],
    ["match-service", "matchOperationTime", "matchOperationNow", matchId],
  ]) {
    const modulePath = `/app/services/${service}/dist/services/${moduleName}`;
    const source = `(async()=>{const before=Date.now();const value=await require(${JSON.stringify(modulePath)})[${JSON.stringify(functionName)}](${JSON.stringify(target)});const after=Date.now();console.log('DEMO_CLOCK_PROBE='+JSON.stringify({wallBefore:before,wallAfter:after,effective:value.getTime()}));await require(${JSON.stringify(`/app/services/${service}/dist/lib/db`)}).closePool();})().catch(()=>{process.stderr.write('Read-only clock probe failed');process.exitCode=1;});`;
    const output = await docker(["exec", items[service].Id, "node", "-e", source]);
    const line = output.split(/\r?\n/).find(line => line.startsWith("DEMO_CLOCK_PROBE="));
    check(line, `No ${service} domain clock evidence returned`);
    const evidence = JSON.parse(line.slice("DEMO_CLOCK_PROBE=".length));
    check(Number.isFinite(evidence.effective) && evidence.effective >= evidence.wallBefore - 100 && evidence.effective <= evidence.wallAfter + 100, `${service} did not use its actual wall clock while Demo was off`);
    result[service] = evidence;
  }
  return result;
}
function minimal(result) {
  return { enabled: result.enabled, project: result.project, targets: result.targets, runtimeEnvironmentVerified: result.runtimeEnvironmentVerified,
    unrelatedServicesUnchanged: result.unrelatedServicesUnchanged, smtpConfigurationUnchanged: result.smtpConfigurationUnchanged };
}
async function verifyDemo(ctx, options = {}) {
  check(ctx?.state?.resetSafety?.resetComplete && (ctx.state.resetSafety.backupComplete || require('./reset.cjs').isNoBackupReset(ctx) && ctx.state.resetSafety.backupSkipped), "A confirmed official reset with its recorded backup policy is required");
  check(ctx.state.resetSafety.mailDrained && ctx.state.resetSafety.originalRuntimeEnvironmentVerified && !ctx.state.resetSafety.seedModeActive, "Restore the original SMTP runtime and drain seed email before Demo verification");
  check(ctx.state.verification?.initial?.passed, "Verify the complete seed before Demo verification");
  const toggle = options.applyDemo || applyDemo, fetcher = options.fetch || fetch, sleep = options.sleep || pause;
  const snapshot = options.contentSnapshot || contentSnapshot, clockProbe = options.domainClockProbe || domainClockProbe;
  const docker = async args => dockerText(await ctx.docker(args, { sensitive: true, timeout: 180000 }));
  const summary = ctx.state.verification.demo = { passed: false, dataUnchanged: false, startedAt: new Date().toISOString(), checks: [],
    ui: { passed: null, status: "NOT_RUN", scope: "Authenticated rendered buttons require a separate actual browser check" } };
  const record = async (label, passed, details = {}) => { summary.checks.push({ label, passed, ...details }); await ctx.save(); check(passed, label); };
  let offRequested = false, failure, verifyOnReads;
  const cookies = new Map();
  try {
    const beforeItems = await inventory(ctx, docker);
    summary.initialFlags = flags(beforeItems, true);
    const apiBase = `${origin(beforeItems["api-gateway"], 8080)}/api`, webBase = origin(beforeItems["web-client"], 80);
    const tid = ctx.state.tournaments.TEST01?.id, test04 = ctx.state.tournaments.TEST04?.id,
      finalId = ctx.state.finalMatchId || ctx.state.finalMatch?.matchId;
    check([tid, test04, finalId].every(id => /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id || "")), "Existing official tournament and final IDs are required");
    const request = async (user, method, endpoint, body) => {
      if (user) check(cookies.has(user), "The verifier will not log in again after its warm-up");
      const startedAt = Date.now(), response = await fetcher(`${apiBase}${endpoint}`, { method,
        headers: { ...(user ? { cookie: cookies.get(user) } : {}), ...(body === undefined ? {} : { "content-type": "application/json" }) },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }), signal: AbortSignal.timeout(30000) });
      let data; try { data = JSON.parse(await response.text()); } catch { data = null; }
      return { status: response.status, code: data?.error?.code, data, startedAt, completedAt: Date.now() };
    };
    // Ordinary login/session writes and every potentially initializing read occur
    // before the baseline; the cookie cache never refreshes a failed session.
    for (const key of ["btc", "referee01"]) {
      const account = ctx.manifest.accounts.find(account => account.key === key);
      check(account, `Missing manifest actor ${key}`);
      const response = await fetcher(`${apiBase}/auth/login`, { method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: account.email, password: ctx.password }), signal: AbortSignal.timeout(30000) });
      check(response.ok, `Could not warm the real ${key} session`);
      const cookie = response.headers.getSetCookie().map(value => value.split(";")[0]).join("; ");
      await response.body?.cancel(); check(cookie, `No ${key} session cookie returned`); cookies.set(key, cookie);
      check((await request(key, "GET", "/auth/me")).status === 200, `The real ${key} session did not persist`);
    }
    const tournamentWorkspace = await request("btc", "GET", `/tournaments/${tid}/demo-time`);
    const matchWorkspace = await request("btc", "GET", `/matches/${finalId}/demo-time`);
    const finalClock = await request("btc", "GET", `/matches/${finalId}/clock`);
    check(tournamentWorkspace.status === 200 && tournamentWorkspace.data?.available && matchWorkspace.status === 200 && matchWorkspace.data?.available && finalClock.status === 200, "Existing Demo/clock read routes must work in the initial on mode");
    const readRoutes = [
      { label: "Draw test snapshot", path: `/tournaments/${test04}/draw-management/test-state` },
      { label: "Scheduling test snapshot", path: `/schedules/test-workflow/${test04}` },
      { label: "Scheduling test resources", path: "/schedules/test-resource-presets" },
    ];
    for (const route of readRoutes) check((await request("btc", "GET", route.path)).status === 200, `${route.label} route was not available before the negative test`);
    const registration = await request("btc", "GET", `/tournaments/${tid}/registration-control`);
    const tournamentRead = await request("btc", "GET", `/tournaments/${tid}`), tournamentStatus = tournamentRead.data?.tournament?.status;
    check(registration.status === 200 && registration.data.enabled && tournamentRead.status === 200 && ["OPEN_REGISTRATION", "REGISTRATION_CLOSED"].includes(tournamentStatus), "The existing TEST01 registration controls must be enabled for its open/closed state");
    // A deliberate positive TEST_CLOSE proof may already have closed TEST01.
    // Select an invalid transition for that actual state. Even a broken global
    // switch must not accidentally reopen registration during the negative test.
    const negativeRegistrationAction = tournamentStatus === "OPEN_REGISTRATION" ? "TEST_REOPEN" : "TEST_CLOSE";
    const storedClock = (await ctx.sql("sfl_tournament", "SELECT offset_milliseconds,revision FROM tournament_demo_times WHERE tournament_id=$1", [tid])).rows[0];
    const storedOffset = Number(storedClock?.offset_milliseconds || 0);
    check(Number.isFinite(storedOffset) && storedOffset >= 0, "Invalid persisted tournament clock offset");
    summary.persistedTournamentClock = { tournamentId: tid, rowPresent: Boolean(storedClock), offsetMilliseconds: storedOffset,
      revision: storedClock?.revision ?? 0, effectiveNowBefore: tournamentWorkspace.data.effectiveNow, negativeRegistrationAction };
    const officialSchedule = await request("btc", "GET", `/tournaments/${test04}/schedules/context`);
    check(officialSchedule.status === 200 && officialSchedule.data?.resources, "The existing official TEST04 schedule context is required for a well-formed calculation probe");
    const schedulingBody = { tournamentId: test04, diagramVersion: officialSchedule.data.diagramVersion,
      fixtures: officialSchedule.data.fixtures, entries: officialSchedule.data.entries, resources: officialSchedule.data.resources, pitchType: officialSchedule.data.pitchType || 7 };
    const calculation = await request("btc", "POST", "/schedules/engine/test/validate", schedulingBody);
    check(calculation.status === 200 || calculation.status === 409 && calculation.code === "TEST_DRAW_NOT_PUBLISHED", "The existing scheduling calculation route did not accept a well-formed input before its off test");
    summary.calculationRouteBefore = { status: calculation.status, code: calculation.code || null };
    verifyOnReads = async () => {
      const tournament = await request("btc", "GET", `/tournaments/${tid}/demo-time`), match = await request("btc", "GET", `/matches/${finalId}/demo-time`);
      check(tournament.status === 200 && tournament.data?.available === true && match.status === 200 && match.data?.available === true, "Restoring on did not restore the actual Demo read capabilities");
      const effective = Date.parse(tournament.data.effectiveNow);
      check(Number.isFinite(effective) && effective >= tournament.startedAt + storedOffset - 5000 && effective <= tournament.completedAt + storedOffset + 5000, "Restoring on did not resume the unchanged persisted tournament offset");
      for (const route of readRoutes) check((await request("btc", "GET", route.path)).status === 200, `${route.label} was not restored on its existing route`);
      return { tournamentAvailable: true, matchAvailable: true, testStorageRoutesAvailable: true, tournamentEffectiveNow: tournament.data.effectiveNow,
        storedOffsetResumed: true, frontend: await frontendProof(fetcher, webBase) };
    };
    summary.frontendBefore = await frontendProof(fetcher, webBase);
    await ctx.poll(async () => { summary.pendingBefore = await queueCounts(ctx); return Object.values(summary.pendingBefore).every(value => value === 0); }, { timeoutMs: 180000, intervalMs: 2000, label: "settled Demo verification outboxes" });
    const first = await snapshot(ctx); await sleep(options.stableWaitMs ?? 12000); summary.before = await snapshot(ctx);
    await record("All public table contents, including migration ledgers, were stable before on/off", first.sha256 === summary.before.sha256);
    summary.redisBefore = await redisSnapshot(docker, beforeItems.redis);
    summary.offsetRowsBefore = { tournament: summary.before.databases.sfl_tournament.tables.tournament_demo_times?.rows,
      match: summary.before.databases.sfl_match.tables.match_demo_times?.rows };
    summary.smtpEnvironmentBeforeSha256 = sha(canonical(envMap(beforeItems["notification-service"])));
    await ctx.save();
    ctx.log("Demo verification: applying off; only cached sessions and negative/read-only API checks follow.");
    offRequested = true;
    summary.off = minimal(await toggle(ctx.root, false, { docker: ctx.docker, log: ctx.log }));
    const offItems = await inventory(ctx, docker); summary.off.flags = flags(offItems, false);
    const reject = async (label, user, method, endpoint, body, expectedStatus, expectedCode) => {
      const result = await request(user, method, endpoint, body);
      await record(label, result.status === expectedStatus && result.code === expectedCode, { method, endpoint, status: result.status, code: result.code || null, expectedStatus, expectedCode });
    };
    await reject("Tournament Demo GET rejected by its global switch", "btc", "GET", `/tournaments/${tid}/demo-time`, undefined, 403, "DEMO_TIME_DISABLED");
    await reject("Tournament Demo POST rejected before any clock change", "btc", "POST", `/tournaments/${tid}/demo-time`,
      { action: "REGISTRATION_OPEN", expectedRevision: (tournamentWorkspace.data.revision || 0) + 1 }, 403, "DEMO_TIME_DISABLED");
    await reject("Match Demo GET rejected by its global switch", "btc", "GET", `/matches/${finalId}/demo-time`, undefined, 403, "DEMO_TIME_DISABLED");
    await reject("Referee Demo POST rejected before authorization or clock changes", "referee01", "POST", `/matches/${finalId}/demo-time`,
      { action: "KICKOFF", expectedRevision: (matchWorkspace.data.revision || 0) + 1, expectedClockVersion: (finalClock.data.clock.version || 0) + 1 }, 403, "DEMO_TIME_DISABLED");
    await reject("Manual registration simulation rejected by its global switch", "btc", "POST", `/tournaments/${tid}/registration-control`, { action: negativeRegistrationAction }, 404, "TEST_REGISTRATION_CONTROL_DISABLED");
    for (const route of readRoutes) await reject(`${route.label} rejected on a previously verified existing route`, "btc", "GET", route.path, undefined, 404, "NOT_FOUND");
    await reject("Scheduling calculation rejected by its global switch on a previously verified route", "btc", "POST", "/schedules/engine/test/validate", schedulingBody, 404, "NOT_FOUND");
    const availability = await request("btc", "GET", `/tournaments/${tid}/registration-control`);
    await record("Registration UI capability is disabled", availability.status === 200 && availability.data?.enabled === false && availability.data.canClose === false && availability.data.canReopen === false);
    const clock = await request("btc", "GET", `/matches/${finalId}/clock`), real = Date.parse(clock.data?.clock?.serverNow);
    await record("The existing clock API reports actual wall time while off", clock.status === 200 && Number.isFinite(real) && real >= clock.startedAt - 5000 && real <= clock.completedAt + 5000);
    summary.off.domainClocks = await clockProbe(docker, offItems, tid, finalId);
    summary.off.positivePersistedOffsetIgnored = storedOffset > 0 ? true : null;
    summary.frontendOff = await frontendProof(fetcher, webBase);
    summary.offDigest = await snapshot(ctx); summary.redisOff = await redisSnapshot(docker, offItems.redis);
    summary.offChangedTables = changedTables(summary.before, summary.offDigest);
    await record("Off did not change any public table content or persisted Demo offset", summary.before.sha256 === summary.offDigest.sha256, { changedTables: summary.offChangedTables });
    await record("Off preserved Redis DB0 keys and values", summary.redisBefore.sha256 === summary.redisOff.sha256);
    await record("Off preserved the complete SMTP runtime environment", summary.smtpEnvironmentBeforeSha256 === sha(canonical(envMap(offItems["notification-service"]))));
  } catch (error) {
    failure = error; summary.error = error.message; summary.passed = false;
  } finally {
    if (offRequested) {
      try {
        ctx.log("Demo verification: restoring on with the same shared command.");
        summary.on = minimal(await toggle(ctx.root, true, { docker: ctx.docker, log: ctx.log }));
        const afterItems = await inventory(ctx, docker); summary.on.flags = flags(afterItems, true);
        if (verifyOnReads) summary.on.capabilities = await verifyOnReads();
        summary.after = await snapshot(ctx); summary.redisAfter = await redisSnapshot(docker, afterItems.redis);
        summary.afterChangedTables = summary.before ? changedTables(summary.before, summary.after) : [];
        const unchanged = Boolean(summary.before && summary.offDigest && summary.before.sha256 === summary.offDigest.sha256 && summary.before.sha256 === summary.after.sha256 &&
          summary.redisBefore.sha256 === summary.redisOff.sha256 && summary.redisBefore.sha256 === summary.redisAfter.sha256);
        summary.dataUnchanged = unchanged;
        summary.onRestored = true;
        summary.smtpEnvironmentUnchanged = summary.smtpEnvironmentBeforeSha256 === sha(canonical(envMap(afterItems["notification-service"])));
        if (!unchanged && !failure) failure = Error("[official-demo/verify] Restoring on changed public table contents or Redis values");
        if (!summary.smtpEnvironmentUnchanged && !failure) failure = Error("[official-demo/verify] SMTP runtime environment differed after restoration");
      } catch (error) {
        summary.onRestored = false; summary.restoreError = error.message; failure ||= error;
      }
    }
    summary.passed = Boolean(offRequested && summary.onRestored && summary.dataUnchanged && summary.smtpEnvironmentUnchanged && !failure);
    if (failure) summary.error = failure.message;
    summary.completedAt = new Date().toISOString(); await ctx.save();
  }
  if (failure) throw failure;
  check(summary.passed, "Demo verification did not complete");
  ctx.log("Demo API/runtime checks passed; all eight public-table fingerprints and Redis values were unchanged." +
    (ctx.state.verification.demoBrowser?.passed === true ? " Rendered controls also passed in both modes for seven actor pages." : " Rendered-button UI verification remains separate."));
  return summary;
}

module.exports = { verifyDemo, contentSnapshot, changedTables };
if (require.main === module) {
  const args = process.argv.slice(2), index = args.indexOf("--resume"), runId = index < 0 ? undefined : args[index + 1];
  if (!runId || !/^[A-Za-z0-9._-]+$/.test(runId)) { process.stderr.write("Usage: node scripts/system-test-data/verify-demo.cjs --resume <completed-official-run>\n"); process.exitCode = 1; }
  else (async () => { const { createContext } = require("./runtime.cjs"); const ctx = await createContext(path.resolve(__dirname, "../.."), { runId, resume: true }); try { await verifyDemo(ctx); } finally { await ctx.closePools(); } })()
    .catch(error => { process.stderr.write(`${error.message}\n`); process.exitCode = 1; });
}
