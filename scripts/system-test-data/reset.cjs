"use strict";

// This module is inert on import. The reviewed main orchestrator owns authorization
// and calls each phase explicitly; no function here runs from require().
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const DATABASES = Object.freeze([
  "sfl_auth", "sfl_user", "sfl_team", "sfl_tournament",
  "sfl_match", "sfl_scheduling", "sfl_discipline", "sfl_notification",
]);
const APPLICATIONS = Object.freeze([
  "auth-service", "organization-service", "tournament-service", "match-service",
  "notification-service", "api-gateway", "web-client",
]);
const START_ORDER = Object.freeze([
  "notification-service", "auth-service", "organization-service", "match-service",
  "tournament-service", "api-gateway", "web-client",
]);
const MAIL_SERVICES = Object.freeze(["auth-service", "notification-service"]);

const CATALOG_SQL = `SELECT jsonb_build_object(
  'tables', COALESCE((SELECT jsonb_agg(jsonb_build_object('name', c.relname, 'kind', c.relkind)
    ORDER BY c.relname) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname='public' AND c.relkind IN ('r','p')), '[]'::jsonb),
  'columns', COALESCE((SELECT jsonb_agg(jsonb_build_object('table', table_name,
    'name', column_name, 'ordinal', ordinal_position, 'type', udt_name,
    'nullable', is_nullable, 'default', column_default, 'identity', is_identity,
    'generation', identity_generation, 'length', character_maximum_length)
    ORDER BY table_name, ordinal_position) FROM information_schema.columns
    WHERE table_schema='public'), '[]'::jsonb),
  'constraints', COALESCE((SELECT jsonb_agg(jsonb_build_object('table', c.relname,
    'name', k.conname, 'type', k.contype, 'definition', pg_get_constraintdef(k.oid))
    ORDER BY c.relname, k.conname) FROM pg_constraint k JOIN pg_class c ON c.oid=k.conrelid
    JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public'), '[]'::jsonb),
  'indexes', COALESCE((SELECT jsonb_agg(jsonb_build_object('table', tablename,
    'name', indexname, 'definition', indexdef) ORDER BY tablename,indexname)
    FROM pg_indexes WHERE schemaname='public'), '[]'::jsonb),
  'triggers', COALESCE((SELECT jsonb_agg(jsonb_build_object('table', c.relname,
    'name', t.tgname, 'definition', pg_get_triggerdef(t.oid), 'enabled', t.tgenabled)
    ORDER BY c.relname,t.tgname) FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid
    JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public'
    AND NOT t.tgisinternal), '[]'::jsonb),
  'functions', COALESCE((SELECT jsonb_agg(jsonb_build_object('name', p.proname,
    'arguments', pg_get_function_identity_arguments(p.oid), 'definition', pg_get_functiondef(p.oid))
    ORDER BY p.proname,pg_get_function_identity_arguments(p.oid)) FROM pg_proc p
    JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public'
    AND p.prokind IN ('f','p')), '[]'::jsonb),
  'sequences', COALESCE((SELECT jsonb_agg(jsonb_build_object('name', sequencename,
    'type', data_type, 'start', start_value, 'increment', increment_by,
    'min', min_value, 'max', max_value, 'cache', cache_size, 'cycle', cycle)
    ORDER BY sequencename) FROM pg_sequences WHERE schemaname='public'), '[]'::jsonb),
  'extensions', COALESCE((SELECT jsonb_agg(jsonb_build_object('name', extname,
    'version', extversion) ORDER BY extname) FROM pg_extension), '[]'::jsonb),
  'migrations', (SELECT jsonb_agg(to_jsonb(m) ORDER BY version) FROM sfl_schema_migrations m)
) AS catalog`;

function invariant(value, message) {
  if (!value) throw new Error(message);
}
// Fresh demo runs deliberately discard old business data, at the user's request.
// Legacy resumed runs retain their original backup guards; never forge a backup.
function isNoBackupReset(ctx) {
  const policy=ctx.state.resetPolicy;
  if(!policy)return false;
  invariant(policy.mode==='NO_BACKUP'&&policy.acknowledgedDataLoss===true&&
    policy.runId===ctx.runId&&policy.project==='student-football-league'&&
    (!ctx.state.runtimeSnapshot||ctx.state.runtimeSnapshot.project===policy.project),
    'Invalid no-backup reset policy for this run/project');
  return true;
}
function stdout(value) {
  if (typeof value === "string") return value;
  if (value && typeof value.stdout === "string") return value.stdout;
  if (value && typeof value.output === "string") return value.output;
  throw new Error("Docker adapter must return stdout as a string");
}
async function docker(ctx, args, options = {}) {
  return stdout(await ctx.docker(args, { ...options, sensitive: true }));
}
function stable(value) {
  if (Array.isArray(value)) return value.map(stable);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.keys(value).sort().map((key) => [key, stable(value[key])]));
  }
  return value;
}
function digest(value) {
  return crypto.createHash("sha256").update(JSON.stringify(stable(value))).digest("hex");
}
function quoteIdentifier(value) {
  return `"${String(value).replace(/"/g, '""')}"`;
}
function envMap(container) {
  const entries = container.Config?.Env;
  invariant(Array.isArray(entries), "Runtime environment snapshot is missing");
  const result = Object.create(null);
  for (const entry of entries) {
    const separator = entry.indexOf("=");
    invariant(separator > 0, "Malformed runtime environment entry");
    const key = entry.slice(0, separator);
    invariant(!Object.hasOwn(result, key), `Duplicate runtime environment key: ${key}`);
    result[key] = entry.slice(separator + 1);
  }
  return result;
}
function projectArgs(ctx, override) {
  const snapshot = ctx.state.runtimeSnapshot;
  for (const file of snapshot.configFiles) {
    invariant(fs.existsSync(file) && crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex") === snapshot.configFileDigests[file],
      "An actual Compose source file changed after preflight");
  }
  const result = ["compose", "--project-directory", snapshot.workingDirectory,
    "--project-name", snapshot.project];
  for (const file of snapshot.configFiles) result.push("-f", file);
  if (override) result.push("-f", override);
  return result;
}
function insideRoot(ctx, location) {
  const root = path.resolve(ctx.root);
  const resolved = path.resolve(location);
  const relative = path.relative(root, resolved);
  invariant(relative && !relative.startsWith(`..${path.sep}`) && relative !== ".." && !path.isAbsolute(relative),
    "Backup/private directory must stay inside the repository");
  return resolved;
}
function prepareDirectory(ctx, location) {
  const resolved = insideRoot(ctx, location);
  fs.mkdirSync(resolved, { recursive: true, mode: 0o700 });
  const real = fs.realpathSync(resolved);
  insideRoot(ctx, real);
  return real;
}
function privateJson(ctx, filename, value) {
  const file = path.join(ctx.privateDir, filename);
  fs.writeFileSync(file, JSON.stringify(value, null, 2), { mode: 0o600 });
  return file;
}
function snapshotService(ctx, name) {
  const service = ctx.state.runtimeSnapshot.services[name];
  invariant(service, `Missing original container for ${name}`);
  return service;
}
function effectiveImageId(ctx, name) {
  const original = snapshotService(ctx, name);
  const update = ctx.state.runtimeCodeUpdates?.[name];
  if (update) {
    invariant(name === 'match-service' && update.originalImageId === original.Image &&
      /^sha256:[a-f0-9]{64}$/.test(update.imageId ?? '') && update.runId === ctx.runId,
    'Invalid recorded Match source rebuild');
    return update.imageId;
  }
  const recovery = ctx.state.runtimeImageRecovery?.[name];
  if (!recovery) return original.Image;
  invariant(recovery.originalImageId === original.Image && recovery.sourceContainerId === original.Id,
    `Image recovery provenance does not match the original ${name} container`);
  invariant(/^sha256:[a-f0-9]{64}$/.test(recovery.preservedImageId ?? "") && typeof recovery.reason === "string" && recovery.reason.trim(),
    `Image recovery metadata is incomplete for ${name}`);
  if (recovery.sourceFilesystemDigest || recovery.preservedFilesystemDigest) {
    invariant(recovery.sourceFilesystemDigest && recovery.preservedFilesystemDigest &&
      recovery.sourceFilesystemDigest === recovery.preservedFilesystemDigest,
    `Preserved application filesystem differs for ${name}`);
  }
  return recovery.preservedImageId;
}
function effectiveImageReference(ctx, name) {
  if (ctx.state.runtimeCodeUpdates?.[name]) { effectiveImageId(ctx, name); return ctx.state.runtimeCodeUpdates[name].reference; }
  const recovery = ctx.state.runtimeImageRecovery?.[name];
  const imageId = effectiveImageId(ctx, name);
  if (recovery) return recovery.preservedImageReference || imageId;
  const pin = ctx.state.runtimeImagePins?.[name];
  invariant(!pin || pin.imageId === imageId, `Pinned image metadata differs for ${name}`);
  return pin?.reference || imageId;
}
function recreatedServices(ctx) {
  const recovered = [...new Set([...Object.keys(ctx.state.runtimeImageRecovery || {}), ...Object.keys(ctx.state.runtimeCodeUpdates || {})])];
  invariant(recovered.every((name) => APPLICATIONS.includes(name)),
    "Runtime image recovery may only recreate an explicitly recorded application service");
  return [...new Set([...MAIL_SERVICES, ...recovered])];
}
async function assertEffectiveImagesAvailable(ctx, names) {
  for (const name of names) {
    let images;
    try { images = JSON.parse(await docker(ctx, ["image", "inspect", effectiveImageReference(ctx, name)])); }
    catch { throw new Error(`The preserved local image for ${name} is unavailable; do not remove or recreate its existing container`); }
    invariant(images.length === 1 && images[0].Id === effectiveImageId(ctx, name),
      `Local image reference resolves to unexpected content for ${name}`);
  }
}
async function checkSeedWorkerRuntime(ctx) {
  invariant(/^[A-Za-z0-9._-]+$/.test(ctx.runId), 'Invalid seed worker check run');
  const service=await currentService(ctx,'organization-service');
  invariant(service.State.Running,'Organization must be running for the read-only worker check');
  const target=`/tmp/sanco-official-outbox-check-${ctx.runId}.cjs`;
  await docker(ctx,['cp',path.join(__dirname,'organization-outbox-drain.cjs'),`${service.Id}:${target}`]);
  const output=await docker(ctx,['exec',service.Id,'node',target,'--check-only']);
  const line=output.split(/\r?\n/).find(value=>value.startsWith('SEED_RESULT '));
  invariant(line,'Organization worker probe returned no result');
  const result=JSON.parse(line.slice(12));
  invariant(result.readOnly===true&&result.workerAvailable===true&&result.database==='sfl_team','Organization worker runtime check failed');
  return result;
}
async function inspect(ctx, target) {
  const result = JSON.parse(await docker(ctx, ["inspect", target]));
  invariant(Array.isArray(result) && result.length === 1, "Unexpected Docker inspect response");
  return result[0];
}
async function currentService(ctx, name) {
  const original = snapshotService(ctx, name);
  return inspect(ctx, original.Name.replace(/^\//, ""));
}
function operationalShape(container) {
  return {
    entrypoint: container.Config.Entrypoint ?? null,
    command: container.Config.Cmd ?? null,
    workingDirectory: container.Config.WorkingDir ?? "",
    user: container.Config.User ?? "",
    ports: container.HostConfig.PortBindings ?? {},
    restart: container.HostConfig.RestartPolicy,
    mounts: container.Mounts.map((item) => ({ type: item.Type, name: item.Name ?? "",
      source: item.Source, destination: item.Destination, rw: item.RW })).sort((a, b) => a.destination.localeCompare(b.destination)),
    networks: Object.keys(container.NetworkSettings.Networks ?? {}).sort(),
    health: container.Config.Healthcheck ?? null,
  };
}
async function assertContainerConfiguration(ctx, name, seeded) {
  const before = snapshotService(ctx, name);
  const after = await currentService(ctx, name);
  const expected = envMap(before);
  if (seeded && name === "auth-service") {
    expected.NODE_ENV = "test";
    expected.EMAIL_VERIFICATION_REQUIRED = "false";
  }
  if (seeded && name === "notification-service") {
    expected.NODE_ENV = "test";
    expected.MAIL_DELIVERY_MODE = "disabled";
  }
  invariant(after.Image === effectiveImageId(ctx, name), `Image content changed unexpectedly for ${name}`);
  invariant(digest(envMap(after)) === digest(expected), `Environment restoration check failed for ${name}`);
  invariant(digest(operationalShape(after)) === digest(operationalShape(before)),
    `Ports, mounts, command, network or restart configuration changed for ${name}`);
  return after;
}
async function healthy(ctx, name) {
  await ctx.poll(async () => {
    const value = await currentService(ctx, name);
    return value.State.Running && (!value.Config.Healthcheck || value.State.Health?.Status === "healthy");
  }, { timeoutMs: 180000, intervalMs: 2000, label: `healthy ${name}` });
}
async function closePools(ctx) {
  invariant(typeof ctx.closePools === "function", "ctx.closePools is required before a PostgreSQL restart");
  await ctx.closePools();
}
async function schemaSnapshot(ctx) {
  const result = {};
  for (const db of DATABASES) {
    const response = await ctx.sql(db, CATALOG_SQL);
    invariant(response.rows.length === 1 && response.rows[0].catalog?.migrations?.length,
      `Missing migrated schema in ${db}`);
    result[db] = response.rows[0].catalog;
  }
  return result;
}
async function databaseInventory(ctx) {
  return (await ctx.sql("sfl_auth", `SELECT datname, pg_database_size(oid)::text AS bytes,
    pg_get_userbyid(datdba) AS owner, encoding, datcollate, datctype
    FROM pg_database WHERE NOT datistemplate ORDER BY datname`)).rows;
}
function inventoryIdentity(rows) {
  return rows.map(({ bytes, ...identity }) => identity);
}
async function assertSchemaPreserved(ctx) {
  const current = await schemaSnapshot(ctx);
  invariant(digest(current) === ctx.state.resetSafety.schemaDigest,
    "Schema, constraints, triggers, sequence definitions or migration ledger changed");
  const inventory = await databaseInventory(ctx);
  invariant(digest(inventoryIdentity(inventory)) === ctx.state.resetSafety.databaseInventoryDigest,
    "Database inventory/ownership changed outside the allowed reset");
}
function requireSafety(ctx) {
  invariant(ctx.state.runtimeSnapshot && ctx.state.resetSafety?.preflightComplete,
    "A successful preflight is required before this phase");
}
function overrideFile(ctx, seeded) {
  const snapshot = ctx.state.runtimeSnapshot;
  const services = recreatedServices(ctx).map((name) => {
    const container = snapshot.services[name];
    const environment = envMap(container);
    if (seeded && MAIL_SERVICES.includes(name)) {
      environment.NODE_ENV = "test";
      if (name === "auth-service") environment.EMAIL_VERIFICATION_REQUIRED = "false";
      else environment.MAIL_DELIVERY_MODE = "disabled";
    }
    return `  ${name}:\n    image: ${JSON.stringify(effectiveImageReference(ctx, name))}\n    pull_policy: never\n    environment: !override ${JSON.stringify(environment)}\n`;
  }).join("");
  const file = path.join(ctx.privateDir, seeded ? "compose.seed-private.yml" : "compose.restore-private.yml");
  fs.writeFileSync(file, `# PRIVATE: actual runtime environment, never commit or print.\nservices:\n${services}`, { mode: 0o600 });
  return file;
}
async function stopApplications(ctx) {
  ctx.state.resetSafety ||= {};
  ctx.state.resetSafety.applicationsStopRequested = true;
  await ctx.save();
  const ids = APPLICATIONS.map((name) => snapshotService(ctx, name).Name.replace(/^\//, ""));
  await docker(ctx, ["stop", "--time", "45", ...ids]);
  for (const name of APPLICATIONS) {
    invariant(!(await currentService(ctx, name)).State.Running, `Writer ${name} is still running`);
  }
}
async function startApplications(ctx) {
  for (const name of START_ORDER) {
    const value = await currentService(ctx, name);
    if (!value.State.Running) await docker(ctx, ["start", value.Id]);
    await healthy(ctx, name);
  }
}
async function assertNoOtherWriters(ctx) {
  const response = await ctx.sql("sfl_auth", `SELECT count(*)::int AS count
    FROM pg_stat_activity WHERE pid<>pg_backend_pid() AND backend_type='client backend'
      AND datname=ANY($1::text[])`, [DATABASES]);
  invariant(response.rows[0].count === 0,
    "Another client is still connected to an official database; stop it before reset");
}
async function hashFile(filename) {
  const hash = crypto.createHash("sha256");
  for await (const chunk of fs.createReadStream(filename)) hash.update(chunk);
  return hash.digest("hex");
}
async function recordBackupFile(ctx, filename, kind) {
  const full = path.join(ctx.backupDir, filename);
  const stats = fs.statSync(full);
  invariant(stats.isFile() && stats.size > 0, `Backup is missing or empty: ${filename}`);
  const record = { file: filename, bytes: stats.size, sha256: await hashFile(full), kind };
  ctx.state.resetSafety.backups.push(record);
  await ctx.save();
  return record;
}
async function volumeHelper(ctx, source, command) {
  const pg = snapshotService(ctx, "postgres");
  return docker(ctx, ["run", "--rm", "--pull", "never", "--network", "none", "--read-only",
    "--volumes-from", `${source}:ro`, "--mount", `type=bind,source=${ctx.backupDir},target=/backup`,
    "--entrypoint", "sh", effectiveImageReference(ctx, "postgres"), "-ec", command], { timeout: 1800000 });
}

async function inspectTarget(ctx) {
  const pgId=(await docker(ctx,['compose','ps','-q','postgres'])).trim();
  const redisId=(await docker(ctx,['compose','ps','-q','redis'])).trim();
  invariant(pgId&&redisId,'The current Compose PostgreSQL/Redis must be running');
  const pg = await inspect(ctx, pgId);
  const redis = await inspect(ctx, redisId);
  const project = pg.Config.Labels?.["com.docker.compose.project"];
  invariant(project==='student-football-league','Only the named local SÂN CỎ Compose project may be reset');
  invariant(project && redis.Config.Labels?.["com.docker.compose.project"] === project,
    "PostgreSQL and Redis are not from the same official Compose project");
  const ids = (await docker(ctx, ["ps", "-a", "--filter", `label=com.docker.compose.project=${project}`, "--format", "{{.ID}}"])).trim().split(/\s+/).filter(Boolean);
  const services = { postgres: pg, redis };
  for (const id of ids) {
    const value = await inspect(ctx, id);
    const name = value.Config.Labels?.["com.docker.compose.service"];
    if (!APPLICATIONS.includes(name)) continue;
    invariant(!services[name], `Multiple Compose containers found for ${name}`);
    services[name] = value;
  }
  for (const name of [...APPLICATIONS, "postgres", "redis"]) {
    invariant(services[name]?.State.Running, `Official container ${name} is not running`);
    envMap(services[name]);
  }
  if (ctx.ubuntu) {
    for (const [name, service] of Object.entries(services)) {
      const settings = envMap(service);
      for (const key of ['APP_PUBLIC_URL', 'CLIENT_URL']) {
        if (settings[key]) invariant(
          ['localhost', '127.0.0.1', '[::1]'].includes(new URL(settings[key]).hostname),
          `${name} has a public URL; official shared-password data is private only`);
      }
      invariant(service.HostConfig.NetworkMode !== "host", `${name} uses host networking`);
      invariant(Object.values(service.NetworkSettings.Ports ?? {}).flat().filter(Boolean)
        .every(binding => ['127.0.0.1', '::1'].includes(binding.HostIp)), `${name} exposes a non-loopback port`);
    }
    invariant(services['api-gateway'].NetworkSettings.Ports['8080/tcp']?.some(
      binding => binding.HostIp === '127.0.0.1' && binding.HostPort === '8080'),
    'Expected API gateway on this host at 127.0.0.1:8080');
    invariant(pg.NetworkSettings.Ports['5432/tcp']?.some(binding => binding.HostIp === '127.0.0.1'),
      'Expected PostgreSQL IPv4 loopback binding on this host');
  }
  const webBindings = services["web-client"].HostConfig.PortBindings ?? {};
  invariant(Object.values(webBindings).flat().some((binding) => binding.HostPort === "5173"),
    "This is not the official web instance on port 5173");
  invariant(pg.Mounts.some((mount) => mount.Type === "volume" && mount.Destination === "/var/lib/postgresql/data"),
    "Expected PostgreSQL data volume was not found");
  invariant(redis.Mounts.some((mount) => mount.Type === "volume" && mount.Destination === "/data"),
    "Expected Redis data volume was not found");
  invariant(/^redis:\/\/[^/]+\/0$/.test(envMap(services["auth-service"]).REDIS_URL ?? ""),
    "Auth does not use Redis DB 0; refusing an implicit reset of another database");
  for (const name of APPLICATIONS) {
    invariant(envMap(services[name]).NODE_ENV !== "production", "This reset tool is restricted to the official development stack");
  }
  const clientUrl=new URL(envMap(services['auth-service']).CLIENT_URL);
  invariant(['localhost','127.0.0.1','[::1]'].includes(clientUrl.hostname),'The shared-password fixture cannot reset a publicly addressed deployment');
  const aliases=container=>new Set([container.Name.replace(/^\//,''),...Object.values(container.NetworkSettings.Networks??{}).flatMap(n=>n.Aliases??[])]);
  const postgresAliases=aliases(pg),redisAliases=aliases(redis),postgresEnvironment=envMap(pg);
  for(const [service,key,database]of [['auth-service','DATABASE_URL','sfl_auth'],['auth-service','ACCOUNT_DATABASE_URL','sfl_user'],['organization-service','DATABASE_URL','sfl_team'],['tournament-service','DATABASE_URL','sfl_tournament'],['match-service','DATABASE_URL','sfl_match'],['match-service','SCHEDULING_DATABASE_URL','sfl_scheduling'],['match-service','DISCIPLINE_DATABASE_URL','sfl_discipline'],['notification-service','DATABASE_URL','sfl_notification']]){
    const connection=new URL(envMap(services[service])[key]);
    invariant(postgresAliases.has(connection.hostname)&&(!connection.port||connection.port==='5432')&&connection.pathname==='/'+database,`${service} does not use the backed-up official ${database} database`);
    invariant(decodeURIComponent(connection.username)===(postgresEnvironment.POSTGRES_USER||'postgres')&&decodeURIComponent(connection.password)===postgresEnvironment.POSTGRES_PASSWORD,'A service database credential differs from the backed-up local PostgreSQL');
  }
  const redisConnection=new URL(envMap(services['auth-service']).REDIS_URL);
  invariant(redisAliases.has(redisConnection.hostname)&&redisConnection.pathname==='/0','Auth sessions are not in the backed-up local Redis DB 0');
  const labels = services["auth-service"].Config.Labels;
  const workingDirectory = labels["com.docker.compose.project.working_dir"];
  // Infrastructure may have been created before later opt-in overlays. Keep
  // the ordered union from actual application labels rather than assuming the
  // older PostgreSQL labels describe the current backend configuration.
  const configFiles = [...new Set(APPLICATIONS.flatMap((name) => {
    const actualLabels = services[name].Config.Labels;
    invariant(actualLabels["com.docker.compose.project.working_dir"] === workingDirectory,
      "Application containers have inconsistent Compose working directories");
    return (actualLabels["com.docker.compose.project.config_files"] ?? "").split(",").filter(Boolean);
  }))];
  invariant(workingDirectory && configFiles.length, "Actual Compose file labels are missing");
  for (const file of configFiles) {
    invariant(fs.existsSync(file), "An actual Compose source file is no longer available");
    insideRoot(ctx, file);
  }
  const comparePath = directory => process.platform === 'win32' ? path.resolve(directory).toLowerCase() : path.resolve(directory);
  invariant(comparePath(workingDirectory) === comparePath(ctx.root),
    "Actual Compose project directory differs from this repository");
  return { project, workingDirectory, configFiles, services };
}

async function preflight(ctx) {
  invariant(ctx && ctx.root && ctx.runId && typeof ctx.sql === "function" && typeof ctx.save === "function",
    "Incomplete orchestrator context");
  invariant(/^[A-Za-z0-9._-]+$/.test(ctx.runId), "Unsafe run identifier");
  invariant(!ctx.state.resetSafety?.resetStarted, "This run has already begun resetting; do not silently reset again");
  ctx.privateDir = prepareDirectory(ctx, ctx.privateDir);
  const noBackup=isNoBackupReset(ctx);
  if(!noBackup)ctx.backupDir = prepareDirectory(ctx, ctx.backupDir);
  invariant(path.relative(ctx.root, ctx.privateDir).replace(/\\/g, "/").startsWith(".local-legacy-config/system-test-data/"),
    "Runtime secrets must be stored in the ignored private configuration directory");
  const { project, workingDirectory, configFiles, services } = await inspectTarget(ctx);
  const { postgres: pg, redis } = services;
  ctx.state.runtimeSnapshot = { project, workingDirectory, configFiles, services,
    capturedAt: new Date().toISOString(), configFileDigests: Object.fromEntries(configFiles.map((file) =>
      [file, crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex")])) };
  privateJson(ctx, "runtime-snapshot.private.json", ctx.state.runtimeSnapshot);
  // A stopped/running container can survive `docker image rm -f`; its .Image
  // value alone does not prove that Docker can recreate it. Fail before any
  // writer is stopped unless every original image is registered locally.
  await assertEffectiveImagesAvailable(ctx, [...APPLICATIONS, "postgres", "redis"]);
  // Check real compiled module paths/exports before stopping writers or reset.
  // Unit tests cannot prove that the worker is packaged in the Docker image.
  ctx.state.verification??={};
  ctx.state.verification.seedWorkerRuntime={...await checkSeedWorkerRuntime(ctx),verifiedAt:new Date().toISOString()};
  ctx.state.runtimeImagePins ||= {};
  for (const name of [...APPLICATIONS, "postgres", "redis"]) {
    const reference = `sfl/system-test-data-${name}:${ctx.runId.toLowerCase()}`;
    await docker(ctx, ["image", "tag", effectiveImageId(ctx, name), reference]);
    ctx.state.runtimeImagePins[name] = { imageId: effectiveImageId(ctx, name), reference };
  }
  await assertEffectiveImagesAvailable(ctx, [...APPLICATIONS, "postgres", "redis"]);
  privateJson(ctx, "runtime-image-pins.private.json", ctx.state.runtimeImagePins);
  await ctx.save();
  const schema = await schemaSnapshot(ctx);
  const inventory = await databaseInventory(ctx);
  invariant(DATABASES.every((db) => inventory.some((row) => row.datname === db)),
    "One or more official databases are missing");
  privateJson(ctx, "schema-before.private.json", schema);
  privateJson(ctx, "database-inventory.private.json", inventory);
  const pgBytes = noBackup?0:Number((await docker(ctx, ["exec", pg.Id, "sh", "-ec", "du -sk /var/lib/postgresql/data | cut -f1"])).trim()) * 1024;
  const redisBytes = noBackup?0:Number((await docker(ctx, ["exec", redis.Id, "sh", "-ec", "du -sk /data | cut -f1"])).trim()) * 1024;
  const officialBytes = inventory.filter((row) => DATABASES.includes(row.datname)).reduce((sum, row) => sum + Number(row.bytes), 0);
  invariant(noBackup || Number.isFinite(pgBytes) && pgBytes > 0 && Number.isFinite(redisBytes), "Could not estimate backup size");
  const disk = fs.statfsSync(noBackup?ctx.privateDir:ctx.backupDir);
  const freeBytes = Number(disk.bavail) * Number(disk.bsize);
  const requiredBytes = noBackup?0:Math.ceil((pgBytes + redisBytes + officialBytes) * 1.2 + 256 * 1024 * 1024);
  invariant(freeBytes >= requiredBytes, "Insufficient free disk space for full-cluster and official-database backups");
  ctx.state.resetSafety = {
    preflightComplete: true, schemaDigest: digest(schema), databaseInventoryDigest: digest(inventoryIdentity(inventory)),
    databases: [...DATABASES], databaseCount: inventory.length,
    outsideOfficialDatabaseCount: inventory.filter((row) => !DATABASES.includes(row.datname)).length,
    tables: Object.fromEntries(DATABASES.map((db) => [db, schema[db].tables.map((table) => table.name)])),
    schemaVersions: Object.fromEntries(DATABASES.map((db) => [db, schema[db].migrations.map((migration) => migration.version)])),
    backups: [], backupSkipped:noBackup, backupEstimate: { planned:!noBackup, pgBytes, redisBytes, officialBytes, requiredBytes, freeBytes },
  };
  const seed = overrideFile(ctx, true);
  const restore = overrideFile(ctx, false);
  // quiet validation: never print rendered Compose configuration containing secrets.
  await docker(ctx, [...projectArgs(ctx, seed), "config", "--quiet"]);
  await docker(ctx, [...projectArgs(ctx, restore), "config", "--quiet"]);
  await ctx.save();
  ctx.log(`Preflight passed: ${DATABASES.length} official databases; ${ctx.state.resetSafety.outsideOfficialDatabaseCount} other databases will be preserved.`);
  return { databaseCount: inventory.length, officialDatabaseCount: DATABASES.length, requiredBackupBytes: requiredBytes };
}

async function backupCurrentData(ctx) {
  requireSafety(ctx);
  invariant(!isNoBackupReset(ctx),'Backup is disabled for this fresh demo run');
  invariant(!ctx.state.resetSafety.resetStarted, "Reset phase has already started for this run");
  const pg = snapshotService(ctx, "postgres");
  const redis = snapshotService(ctx, "redis");
  const pgUser = envMap(pg).POSTGRES_USER || "postgres";
  await stopApplications(ctx);
  ctx.state.resetSafety.applicationsStopped = true;
  await closePools(ctx);
  await assertNoOtherWriters(ctx);
  await closePools(ctx);
  await docker(ctx, ["exec", redis.Id, "redis-cli", "SAVE"]);
  ctx.state.resetSafety.infrastructureStopRequested = true;
  await ctx.save();
  try {
    await docker(ctx, ["stop", "--time", "60", pg.Id, redis.Id]);
    ctx.state.resetSafety.infrastructureStopped = true;
    await ctx.save();
    ctx.log("Backing up the entire stopped PostgreSQL and Redis volumes, including databases outside the official eight.");
    await volumeHelper(ctx, pg.Id, "tar -C /var/lib/postgresql/data -czf /backup/postgres-cluster.tar.gz .");
    await volumeHelper(ctx, pg.Id, "tar -tzf /backup/postgres-cluster.tar.gz >/dev/null; test \"$(tar -xOzf /backup/postgres-cluster.tar.gz ./PG_VERSION)\" = 16");
    await recordBackupFile(ctx, "postgres-cluster.tar.gz", "cold-postgresql-cluster");
    await volumeHelper(ctx, redis.Id, "tar -C /data -czf /backup/redis-data.tar.gz .");
    await volumeHelper(ctx, redis.Id, "tar -tzf /backup/redis-data.tar.gz >/dev/null; tar -tzf /backup/redis-data.tar.gz | grep -q 'dump.rdb'");
    await recordBackupFile(ctx, "redis-data.tar.gz", "cold-all-redis-databases");
  } finally {
    await docker(ctx, ["start", pg.Id, redis.Id]);
    ctx.state.resetSafety.infrastructureStopped = false;
    await ctx.save();
  }
  await healthy(ctx, "postgres");
  await healthy(ctx, "redis");
  ctx.log("Creating eight custom-format database dumps and a globals backup.");
  for (const db of DATABASES) {
    const temporary = `/tmp/${ctx.runId}-${db}.dump`;
    await docker(ctx, ["exec", pg.Id, "pg_dump", "-U", pgUser, "-d", db, "--format=custom", "--file", temporary]);
    const listing = await docker(ctx, ["exec", pg.Id, "pg_restore", "--list", temporary]);
    invariant(listing.includes("sfl_schema_migrations") && listing.includes("TABLE DATA"), `Dump catalog validation failed for ${db}`);
    await docker(ctx, ["cp", `${pg.Id}:${temporary}`, path.join(ctx.backupDir, `${db}.dump`)]);
    await recordBackupFile(ctx, `${db}.dump`, "official-custom-dump");
  }
  const globalsTemporary = `/tmp/${ctx.runId}-globals.sql`;
  await docker(ctx, ["exec", pg.Id, "pg_dumpall", "-U", pgUser, "--globals-only", "--file", globalsTemporary]);
  await docker(ctx, ["cp", `${pg.Id}:${globalsTemporary}`, path.join(ctx.backupDir, "globals.private.sql")]);
  await recordBackupFile(ctx, "globals.private.sql", "postgresql-globals-private");
  fs.chmodSync(path.join(ctx.backupDir, "globals.private.sql"), 0o600);
  await assertSchemaPreserved(ctx);
  invariant(ctx.state.resetSafety.backups.length === DATABASES.length + 3,
    "The complete backup set has not been verified");
  ctx.state.resetSafety.backupComplete = true;
  privateJson(ctx, "backup-manifest.private.json", {
    runId: ctx.runId, capturedAt: new Date().toISOString(),
    files: ctx.state.resetSafety.backups, restoreExecuted: false,
    databaseInventoryDigest: ctx.state.resetSafety.databaseInventoryDigest,
    schemaDigest: ctx.state.resetSafety.schemaDigest,
  });
  await ctx.save();
  // The confirmed Ubuntu run proceeds directly into reset. Do not reopen the
  // application between taking the backup and removing the old data.
  if (!ctx.ubuntu) {
    await startApplications(ctx);
    ctx.state.resetSafety.applicationsStopped=false;
  }
  ctx.state.resetSafety.backupOnlyCompleted=true;
  await ctx.save();
  return {backupDir:ctx.backupDir,files:ctx.state.resetSafety.backups.length,project:ctx.state.runtimeSnapshot.project,databases:[...DATABASES]};
}

function resetConfirmationPhrase(ctx){return `RESET ${ctx.state.runtimeSnapshot.project} ${ctx.runId}`;}

async function assertResetTarget(ctx){
  for(const name of ['postgres','redis']){
    const expected=snapshotService(ctx,name),id=(await docker(ctx,['compose','ps','-q',name])).trim();
    invariant(id,'The backed-up infrastructure must be running');
    const actual=await inspect(ctx,id);
    invariant(actual.Id===expected.Id,`The ${name} container changed after backup; prepare a fresh backup before reset`);
    invariant(actual.Config.Labels?.['com.docker.compose.project']===ctx.state.runtimeSnapshot.project,'Compose project changed after backup');
    const mounts=value=>value.Mounts.map(m=>({type:m.Type,name:m.Name,source:m.Source,destination:m.Destination,rw:m.RW}));
    invariant(digest(mounts(actual))===digest(mounts(expected)),'A data mount changed after backup');
    invariant(digest(envMap(actual))===digest(envMap(expected)),'Infrastructure connection settings changed after backup');
    if(name==='postgres')invariant(ctx.state.postgres?.containerId===expected.Id,'Database connection provenance differs from the backup');
  }
}

/** Proves empty business data on the retained, already-migrated schemas. */
async function verifyEmptyBusinessData(ctx) {
  requireSafety(ctx);
  const safety = ctx.state.resetSafety;
  invariant(safety.resetStarted && DATABASES.every(db => safety.resetDatabases?.includes(db)),
    "All eight business databases must be reset before checking the empty-data baseline");
  safety.emptyBusinessDataVerified = false;
  const proof = safety.emptyDataProof = {
    verified: false, at: new Date().toISOString(), databases: [], redis: { database: 0, keys: null },
    preserved: { schemas: true, migrations: true, volumes: true },
  };
  await ctx.save();
  for (const db of DATABASES) {
    const tables = safety.tables[db].filter(name => name !== "sfl_schema_migrations");
    invariant(tables.length > 0 && new Set(tables).size === tables.length, `Invalid empty-data table allowlist for ${db}`);
    const sql = tables.map((name, index) =>
      `SELECT $${index + 1}::text AS table_name, COUNT(*)::text AS row_count FROM public.${quoteIdentifier(name)}`
    ).join(" UNION ALL ");
    const rows = (await ctx.sql(db, sql, tables)).rows;
    invariant(rows.length === tables.length && new Set(rows.map(row => row.table_name)).size === tables.length,
      `Empty-data count results are incomplete for ${db}`);
    const tableCounts = Object.create(null);
    for (const row of rows) {
      const count = Number(row.row_count);
      invariant(tables.includes(row.table_name) && Number.isSafeInteger(count) && count >= 0,
        `Invalid business-table row count for ${db}`);
      tableCounts[row.table_name] = count;
    }
    const nonEmptyBusinessTables = tables.filter(name => tableCounts[name] !== 0);
    proof.databases.push({ database: db, businessTableCount: tables.length,
      businessRows: Object.values(tableCounts).reduce((sum, count) => sum + count, 0), tableCounts, nonEmptyBusinessTables });
  }
  const redis = snapshotService(ctx, "redis");
  const keys = Number((await docker(ctx, ["exec", redis.Id, "redis-cli", "-n", "0", "DBSIZE"])).trim());
  invariant(Number.isSafeInteger(keys) && keys >= 0, "Redis DB 0 empty-data count is invalid");
  proof.redis.keys = keys;
  proof.verified = proof.databases.every(item => item.businessRows === 0 && item.nonEmptyBusinessTables.length === 0) && keys === 0;
  safety.emptyBusinessDataVerified = proof.verified;
  await ctx.save();
  invariant(proof.verified, "Business tables or Redis DB 0 are not empty; refusing to start the bootstrap");
  return proof;
}

async function resetData(ctx) {
  requireSafety(ctx);
  const noBackup=isNoBackupReset(ctx);
  if(!noBackup)invariant(ctx.state.resetSafety.backupComplete,'A verified backup must exist before reset');
  invariant(!ctx.state.resetSafety.resetStarted,'Reset already started for this run; never reset silently');
  invariant(ctx.resetConfirmation===resetConfirmationPhrase(ctx),'Explicit confirmation for this exact project and run is required');
  if(!noBackup)invariant(ctx.state.resetSafety.backups.length===DATABASES.length+3,'The backup set is incomplete');
  for(const backup of noBackup?[]:ctx.state.resetSafety.backups){
    invariant(backup.file===path.basename(backup.file),'Unsafe backup filename');
    const file=path.join(ctx.backupDir,backup.file);
    invariant(fs.existsSync(file)&&fs.statSync(file).size===backup.bytes,'A backup file is missing or changed');
    invariant(await hashFile(file)===backup.sha256,'A backup digest no longer matches');
  }
  await assertResetTarget(ctx);
  await stopApplications(ctx);ctx.state.resetSafety.applicationsStopped=true;
  await closePools(ctx);await assertNoOtherWriters(ctx);await assertSchemaPreserved(ctx);
  ctx.state.resetSafety.confirmedAt=new Date().toISOString();
  const redis=snapshotService(ctx,'redis');
  // No app may run until seeding is verified. In NO_BACKUP mode the previous
  // business data is intentionally unrecoverable; schemas/other DBs stay intact.
  ctx.state.resetSafety.backupSkipped=noBackup;
  ctx.state.resetSafety.resetStarted = true;
  await ctx.save();
  for (const db of DATABASES) {
    const tables = ctx.state.resetSafety.tables[db].filter((name) => name !== "sfl_schema_migrations");
    invariant(tables.length > 0 && !tables.includes("sfl_schema_migrations"), `Unsafe table allowlist for ${db}`);
    await ctx.sql(db, `BEGIN; TRUNCATE TABLE ${tables.map((name) => `public.${quoteIdentifier(name)}`).join(", ")} RESTART IDENTITY; COMMIT;`);
    ctx.state.resetSafety.resetDatabases = [...(ctx.state.resetSafety.resetDatabases || []), db];
    await ctx.save();
  }
  await docker(ctx, ["exec", redis.Id, "redis-cli", "-n", "0", "FLUSHDB"]);
  invariant((await docker(ctx, ["exec", redis.Id, "redis-cli", "-n", "0", "DBSIZE"])).trim() === "0",
    "Redis DB 0 was not cleared");
  await assertSchemaPreserved(ctx);
  await verifyEmptyBusinessData(ctx);
  ctx.state.resetSafety.resetComplete = true;
  await ctx.save();
  ctx.log("Reset completed for the eight official databases and Redis DB 0; schema, migration ledgers and other databases were preserved.");
}

async function backupAndReset(ctx){if(!isNoBackupReset(ctx)&&!ctx.state.resetSafety?.backupComplete)await backupCurrentData(ctx);return resetData(ctx);}

async function enterSeedMode(ctx) {
  requireSafety(ctx);
  invariant(ctx.state.resetSafety.resetComplete, "Seed mode requires a completed reset");
  invariant(!ctx.state.resetSafety.seedModeActive, "Seed mode is already active");
  const recreate = recreatedServices(ctx);
  await assertEffectiveImagesAvailable(ctx, recreate);
  const file = overrideFile(ctx, true);
  ctx.state.resetSafety.seedModeRequested = true;
  await ctx.save();
  await docker(ctx, [...projectArgs(ctx, file), "up", "--detach", "--no-deps", "--no-build", "--pull", "never", "--force-recreate", ...recreate]);
  for (const name of recreate) await assertContainerConfiguration(ctx, name, MAIL_SERVICES.includes(name));
  await startApplications(ctx);
  for (const name of APPLICATIONS) await assertContainerConfiguration(ctx, name, MAIL_SERVICES.includes(name));
  // Seed calls the existing gateway API directly. Keep the existing frontend
  // stopped until restoreRuntime so browser registrations cannot contaminate
  // the exact fixture while verification/email suppression is in progress.
  const frontend = await currentService(ctx, "web-client");
  await docker(ctx, ["stop", "--time", "10", frontend.Id]);
  invariant(!(await currentService(ctx, "web-client")).State.Running, "Frontend must remain paused during the exact seed");
  ctx.state.resetSafety.frontendPausedDuringSeed = true;
  ctx.state.resetSafety.seedModeActive = true;
  await ctx.save();
  ctx.log("Seed APIs are active on the existing gateway; the frontend is paused and SMTP delivery is disabled. Bulk accounts must still be explicitly verified.");
}

// Explicit recovery for a failed, already-reset seed. No migrations, reset,
// infrastructure recreation, environment changes or API calls happen here.
async function rebuildMatchForResume(ctx) {
  requireSafety(ctx);
  const safety = ctx.state.resetSafety;
  invariant((safety.backupComplete||isNoBackupReset(ctx)) && safety.resetComplete && safety.applicationsStopped && !safety.seedModeActive,
    'Match rebuild requires a backed-up, fully reset run with application writers stopped');
  invariant(!ctx.state.completedStages.includes('test04-history') && ctx.state.activeStage === 'test04-history',
    'Match rebuild is only supported for the failed TEST04 history stage');
  invariant(/^[A-Za-z0-9._-]+$/.test(ctx.runId), 'Invalid recovery run ID');
  await assertResetTarget(ctx);
  await assertSchemaPreserved(ctx);
  for (const name of APPLICATIONS) invariant(!(await currentService(ctx, name)).State.Running,
    `Stop ${name} before rebuilding a failed seed`);
  const reference = `sfl/match-service:resume-${ctx.runId.toLowerCase()}`;
  const file = path.join(ctx.privateDir, 'compose.match-rebuild.private.yml');
  fs.writeFileSync(file, `services:\n  match-service:\n    image: ${JSON.stringify(reference)}\n`, {mode:0o600});
  ctx.log('Building the current Match source for this resumed run; existing data and runtime environments are preserved.');
  await docker(ctx, [...projectArgs(ctx, file), 'build', 'match-service'], {timeout:900000});
  const images = JSON.parse(await docker(ctx, ['image', 'inspect', reference]));
  invariant(images.length === 1 && /^sha256:[a-f0-9]{64}$/.test(images[0].Id), 'Match rebuild produced no verified local image');
  const update = {runId:ctx.runId, originalImageId:snapshotService(ctx, 'match-service').Image,
    imageId:images[0].Id, reference, builtAt:new Date().toISOString(), reason:'Explicit --rebuild-match recovery from current repository source'};
  ctx.state.runtimeCodeUpdateHistory ??= [];
  ctx.state.runtimeCodeUpdateHistory.push(update);
  ctx.state.runtimeCodeUpdates ??= {};
  ctx.state.runtimeCodeUpdates['match-service'] = update;
  await ctx.save();
}

async function mailCounts(ctx) {
  const org = (await ctx.sql("sfl_team", `SELECT
    count(*) FILTER (WHERE state IN ('PENDING','PROCESSING'))::int AS pending,
    count(*) FILTER (WHERE state='PENDING' AND next_attempt_at<=NOW())::int AS ready,
    count(*) FILTER (WHERE state='PENDING' AND next_attempt_at>NOW())::int AS delayed,
    count(*) FILTER (WHERE state='PROCESSING')::int AS processing,
    max(attempts)::int AS max_attempts,
    count(*)::int AS total FROM organization_notification_outbox`)).rows[0];
  const assignment = (await ctx.sql("sfl_scheduling", `SELECT
    count(*) FILTER (WHERE status='PENDING')::int AS pending,
    count(*) FILTER (WHERE status='PENDING' AND dispatched_at IS NULL)::int AS undispatched,
    count(*) FILTER (WHERE error_code='EMAIL_STATUS_UNCERTAIN')::int AS uncertain,
    count(*) FILTER (WHERE status='SENT')::int AS sent,
    count(*) FILTER (WHERE status='FAILED' AND error_code IS DISTINCT FROM 'EMAIL_DELIVERY_DISABLED')::int AS other_failures,
    count(*)::int AS total FROM referee_assignment_email_attempts`)).rows[0];
  const messages = (await ctx.sql("sfl_scheduling", `SELECT
    count(*) FILTER (WHERE notification_status='PENDING')::int AS pending,
    count(*)::int AS total FROM referee_assignment_messages`)).rows[0];
  const notification = (await ctx.sql("sfl_notification", `SELECT
    (SELECT count(*)::int FROM email_delivery_logs) AS account_invitation_logs,
    (SELECT count(*)::int FROM referee_assignment_email_deliveries WHERE status='PENDING') AS assignment_pending,
    (SELECT count(*)::int FROM referee_access_email_deliveries WHERE status='PENDING') AS access_pending,
    (SELECT count(*)::int FROM referee_assignment_email_deliveries WHERE status='SENT') AS assignment_sent,
    (SELECT count(*)::int FROM referee_access_email_deliveries WHERE status='SENT') AS access_sent,
    (SELECT count(*)::int FROM referee_assignment_email_deliveries WHERE error_code='EMAIL_STATUS_UNCERTAIN') AS uncertain`)).rows[0];
  const access = (await ctx.sql("sfl_scheduling", `SELECT
    count(*) FILTER (WHERE status IN ('PENDING','SENDING'))::int AS pending,
    count(*) FILTER (WHERE error_code='EMAIL_STATUS_UNCERTAIN')::int AS uncertain,
    count(*) FILTER (WHERE status='SENT')::int AS sent
    FROM referee_team_access_emails`)).rows[0];
  const authAccess = (await ctx.sql("sfl_user", `SELECT
    count(*) FILTER (WHERE status='PENDING')::int AS pending,
    count(*) FILTER (WHERE error_code='EMAIL_STATUS_UNCERTAIN')::int AS uncertain,
    count(*) FILTER (WHERE status='SENT')::int AS sent
    FROM referee_account_access_deliveries`)).rows[0];
  const tokens = {};
  tokens.emailVerifications = Number((await ctx.sql("sfl_auth", "SELECT count(*)::int AS count FROM email_verifications")).rows[0].count);
  for (const table of ["staff_account_invites", "password_resets", "email_change_requests"]) {
    tokens[table] = Number((await ctx.sql("sfl_user", `SELECT count(*)::int AS count FROM ${quoteIdentifier(table)}`)).rows[0].count);
  }
  return { org, assignment, messages, notification, access, authAccess, tokens };
}
function mailDrained(counts) {
  return counts.org.pending === 0 && counts.assignment.pending === 0 && counts.assignment.undispatched === 0 &&
    counts.assignment.uncertain === 0 && counts.assignment.other_failures === 0 && counts.messages.pending === 0 &&
    counts.notification.assignment_pending === 0 && counts.notification.access_pending === 0 && counts.notification.uncertain === 0 &&
    counts.access.pending === 0 && counts.access.uncertain === 0 && counts.authAccess.pending === 0 && counts.authAccess.uncertain === 0;
}
function assertNoSeedSmtp(counts) {
  invariant(counts.notification.account_invitation_logs === 0 && counts.notification.assignment_sent === 0 &&
    counts.notification.access_sent === 0 && counts.assignment.sent === 0 && counts.access.sent === 0 && counts.authAccess.sent === 0,
  "Unexpected seed SMTP delivery/log records; investigate before starting applications with SMTP enabled");
  invariant(Object.values(counts.tokens).every((value) => value === 0),
    "Seed unexpectedly created account verification/activation/reset/email-change tokens");
}
async function drainSeedMail(ctx) {
  requireSafety(ctx);
  invariant(ctx.state.resetSafety.seedModeActive, "Mail draining requires seed mode to remain active");
  await assertContainerConfiguration(ctx, "notification-service", true);
  await assertContainerConfiguration(ctx, "auth-service", true);
  let counts;
  // A fixed three-minute passive wait can expire just before the next 30-item
  // worker tick in a 1,628-event seed. Drain with the real Organization worker;
  // never delete outstanding notifications or pretend email was delivered.
  const drainCommand={namespace:ctx.manifest.namespace,runId:ctx.runId,
    seedAuthorized:'OFFICIAL_RESET_COMPLETED_EMAIL_DISABLED',userIds:ctx.manifest.accounts.map(a=>a.id)};
  await ctx.poll(async () => {
    counts = await mailCounts(ctx);
    assertNoSeedSmtp(counts);
    ctx.state.resetSafety.seedMailProgress={at:new Date().toISOString(),counts};
    await ctx.save();
    if(counts.org.pending>0){
      ctx.log(`Seed outbox: ${counts.org.pending} còn lại (${counts.org.ready} sẵn sàng, ${counts.org.delayed} chờ retry, ${counts.org.processing} đang xử lý).`);
      await ctx.runInService('organization-service','scripts/system-test-data/organization-outbox-drain.cjs',[JSON.stringify(drainCommand)]);
      counts=await mailCounts(ctx);assertNoSeedSmtp(counts);
      ctx.state.resetSafety.seedMailProgress={at:new Date().toISOString(),counts};await ctx.save();
    }
    return mailDrained(counts);
  }, { timeoutMs: 600000, intervalMs: 2500, label: "seed mail/outbox drain (progress in private checkpoint)" });
  // Check again after a complete organization worker interval. poll delegates
  // waiting to the main runner and does not require a blocking native sleep.
  const settledAfter = Date.now() + 12000;
  await ctx.poll(async () => {
    counts = await mailCounts(ctx);
    assertNoSeedSmtp(counts);
    invariant(mailDrained(counts), "New pending seed delivery appeared while preparing SMTP restoration");
    return Date.now() >= settledAfter;
  }, { timeoutMs: 25000, intervalMs: 2000, label: "stable seed mail drain" });
  ctx.state.resetSafety.mailDrained = true;
  ctx.state.resetSafety.seedMailCounts = counts;
  await ctx.save();
  ctx.log("Seed mail checks passed: no pending/uncertain mail work and no SMTP delivery was recorded.");
  return counts;
}

async function restoreRuntime(ctx, { success = false } = {}) {
  if (!ctx.state.runtimeSnapshot) return { restored: false, reason: "No runtime snapshot exists" };
  const safety = ctx.state.resetSafety || (ctx.state.resetSafety = {});
  if (!safety.applicationsStopRequested && !safety.applicationsStopped && !safety.seedModeRequested && !safety.infrastructureStopRequested) {
    return { restored: true, running: true, unchanged: true };
  }
  // Stop workers before putting the SMTP configuration back, including on a
  // failed seed. A failed run restores configuration but leaves app writers off.
  await stopApplications(ctx);
  if (safety.infrastructureStopped || safety.infrastructureStopRequested) {
    await docker(ctx, ["start", snapshotService(ctx, "postgres").Id, snapshotService(ctx, "redis").Id]);
    safety.infrastructureStopped = false;
  }
  let canStart = Boolean(success && safety.resetComplete && safety.mailDrained);
  if (canStart) {
    try {
      const counts = await mailCounts(ctx);
      assertNoSeedSmtp(counts);
      invariant(mailDrained(counts), "Pending seed mail was found after stopping workers");
      await assertSchemaPreserved(ctx);
    } catch (error) {
      // Configuration restoration must still happen in the caller's finally
      // branch. Unsafe data only prevents starting the restored containers.
      canStart = false;
      safety.runtimeStartBlocked = error instanceof Error ? error.message : "Final safety check failed";
    }
  }
  const file = overrideFile(ctx, false);
  const recreate = recreatedServices(ctx);
  await assertEffectiveImagesAvailable(ctx, recreate);
  await docker(ctx, [...projectArgs(ctx, file), "up", "--no-start", "--no-deps", "--no-build", "--pull", "never", "--force-recreate", ...recreate]);
  for (const name of recreate) await assertContainerConfiguration(ctx, name, false);
  for (const name of APPLICATIONS.filter((name) => !recreate.includes(name))) {
    await assertContainerConfiguration(ctx, name, false);
  }
  safety.runtimeConfigurationRestored = true;
  safety.seedModeActive = false;
  safety.originalRuntimeEnvironmentVerified = true;
  const recoveredServices = Object.keys(ctx.state.runtimeImageRecovery || {});
  const updatedServices = Object.keys(ctx.state.runtimeCodeUpdates || {});
  safety.originalRuntimeImagesVerified = recoveredServices.length === 0 && updatedServices.length === 0;
  safety.rebuiltRuntimeServices = updatedServices;
  safety.runtimeImageSourcesVerified = true;
  safety.repackagedRuntimeServices = recoveredServices;
  await ctx.save();
  if (canStart || !safety.resetStarted && !safety.seedModeRequested) {
    await startApplications(ctx);
    safety.applicationsStopped = false;
    safety.runtimeRunning = true;
  } else {
    safety.applicationsStopped = true;
    safety.runtimeRunning = false;
  }
  await ctx.save();
  const imageDescription = updatedServices.length
    ? 'Explicitly rebuilt Match image and preserved other runtime images with complete original environments'
    : recoveredServices.length
    ? "Preserved container application files with recorded image repackaging and complete original environments"
    : "Original runtime images and complete environments";
  ctx.log(safety.runtimeRunning
    ? `${imageDescription} were restored and verified; official applications are running.`
    : `${imageDescription} were restored; application writers remain stopped because this run did not complete safely.`);
  return { restored: true, running: safety.runtimeRunning, repackagedRuntimeServices: recoveredServices };
}

/** Failure-only cleanup: every row here was created AFTER the authorized full reset. */
async function abortSeedMail(ctx){
  requireSafety(ctx);
  invariant(ctx.state.resetSafety.resetComplete&&ctx.state.resetSafety.seedModeActive,'Abort cleanup requires the isolated post-reset seed boundary');
  await stopApplications(ctx);
  await assertContainerConfiguration(ctx,'notification-service',true);
  await assertContainerConfiguration(ctx,'auth-service',true);
  const cancelled={};
  // Preserve in-app work on failure so resume can deliver it with the normal
  // worker. SMTP remains disabled and all writers are stopped here. Deleting
  // these rows used to lose the final notifications when a drain timed out.
  const preservedOrganization=Number((await ctx.sql('sfl_team',"SELECT count(*)::int AS count FROM organization_notification_outbox WHERE state IN ('PENDING','PROCESSING')")).rows[0].count);
  cancelled.organization=0;
  cancelled.assignments=(await ctx.sql('sfl_scheduling',"UPDATE referee_assignment_email_attempts SET status='FAILED',error_code='EMAIL_DELIVERY_DISABLED' WHERE status='PENDING' RETURNING id")).rowCount;
  cancelled.messages=(await ctx.sql('sfl_scheduling',"UPDATE referee_assignment_messages SET notification_status='FAILED' WHERE notification_status='PENDING' RETURNING id")).rowCount;
  cancelled.teamAccess=(await ctx.sql('sfl_scheduling',"UPDATE referee_team_access_emails SET status='FAILED',error_code='EMAIL_DELIVERY_DISABLED' WHERE status IN ('PENDING','SENDING') RETURNING id")).rowCount;
  for(const table of ['referee_assignment_email_deliveries','referee_access_email_deliveries'])cancelled[table]=(await ctx.sql('sfl_notification',`UPDATE ${quoteIdentifier(table)} SET status='FAILED',error_code='EMAIL_DELIVERY_DISABLED' WHERE status='PENDING' RETURNING event_key`)).rowCount;
  cancelled.accountAccess=(await ctx.sql('sfl_user',"UPDATE referee_account_access_deliveries SET status='FAILED',error_code='EMAIL_DELIVERY_DISABLED' WHERE status='PENDING' RETURNING event_key")).rowCount;
  cancelled.tokens={};
  for(const [database,table]of [['sfl_auth','email_verifications'],['sfl_user','staff_account_invites'],['sfl_user','password_resets'],['sfl_user','email_change_requests']])cancelled.tokens[table]=(await ctx.sql(database,`DELETE FROM ${quoteIdentifier(table)}`)).rowCount;
  const counts=await mailCounts(ctx);assertNoSeedSmtp(counts);
  invariant(mailDrained({...counts,org:{...counts.org,pending:0}}),'Aborted seed still contains deliverable mail');
  ctx.state.resetSafety.mailAbortCleanup={at:new Date().toISOString(),cancelled,preservedOrganization,counts};
  ctx.state.resetSafety.mailDrained=mailDrained(counts);
  await ctx.save();return cancelled;
}

module.exports = { inspectTarget, preflight, backupCurrentData, resetData, resetConfirmationPhrase, assertResetTarget, verifyEmptyBusinessData, backupAndReset, rebuildMatchForResume, enterSeedMode, drainSeedMail, abortSeedMail, restoreRuntime, checkSeedWorkerRuntime, isNoBackupReset };
