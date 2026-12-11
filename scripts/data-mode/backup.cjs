"use strict";

const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { DATABASES, RESET, invariant, physicalDatabase, privatePaths } = require("./targets.cjs");
const { connectDocker } = require("./docker.cjs");

const identifier = value => '"' + value.replace(/"/g, '""') + '"';
const literal = value => "'" + value.replace(/'/g, "''") + "'";
const sha256 = bytes => crypto.createHash("sha256").update(bytes).digest("hex");

function postgres(docker) {
  const container = docker.container("postgres");
  invariant(container.State.Running && container.Mounts.some(mount => mount.Type === "volume" && mount.Destination === "/var/lib/postgresql/data"), "Local PostgreSQL or its named volume is unavailable");
  function sql(database, input) {
    return docker.call(["exec", "-i", container.Id, "sh", "-ec",
      'exec psql -X -qAt -v ON_ERROR_STOP=1 -v VERBOSITY=verbose -U "$POSTGRES_USER" -d "$1"', "sh", database], { input }).trim();
  }
  return { container, sql };
}

function databaseFingerprints(docker, pg, mode) {
  const fingerprints = {};
  for (const logical of DATABASES) {
    const database = physicalDatabase(logical, mode);
    const tables = JSON.parse(pg.sql(database, `
      SELECT coalesce(json_agg(tablename ORDER BY tablename),'[]')
      FROM pg_tables WHERE schemaname='public';
    `));
    const queries = tables.map(table => `SELECT json_build_array(${literal(table)}, count(*), coalesce(sum(hashtextextended(to_jsonb(r)::text,0)::numeric),0)::text) FROM public.${identifier(table)} r;`);
    fingerprints[database] = sha256(pg.sql(database, ["BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;", ...queries, "COMMIT;"].join("\n")));
  }
  return fingerprints;
}

function backup(root, docker, mode = "real", secrets) {
  const pg = postgres(docker);
  const stamp = new Date().toISOString().replace(/[^0-9]/g, "");
  const destination = path.join(root, "backups", "data-mode", `${mode}-${stamp}`);
  fs.mkdirSync(destination, { recursive: true, mode: 0o700 });
  const artifacts = [];
  for (const logical of DATABASES) {
    const database = physicalDatabase(logical, mode);
    const dump = mode === "demo"
      ? docker.call(["exec", "-i", pg.container.Id, "sh", "-ec",
        'IFS= read -r PGPASSWORD; export PGPASSWORD; exec pg_dump --format=custom -h 127.0.0.1 -U "$1" -d "$2"',
        "sh", RESET, database], { input: secrets[RESET] + "\n", binaryOutput: true })
      : docker.call(["exec", pg.container.Id, "sh", "-ec",
        'exec pg_dump --format=custom -U "$POSTGRES_USER" -d "$1"', "sh", database], { binaryOutput: true });
    invariant(dump.subarray(0,5).toString() === "PGDMP", `Missing PostgreSQL archive for ${database}`);
    docker.call(["exec", "-i", pg.container.Id, "pg_restore", "--exit-on-error", "--file=/dev/null"], { input: dump });
    fs.writeFileSync(path.join(destination, `${database}.dump`), dump, { flag: "wx", mode: 0o600 });
    artifacts.push({ database, bytes: dump.length, sha256: sha256(dump) });
  }
  if (mode === "real") {
    const redis = docker.container("redis");
    const existingAcl = path.join(privatePaths(root).directory, "redis.acl");
    invariant(redis.State.Running && !fs.existsSync(existingAcl), "Initial Redis backup requires the unmanaged Redis container");
    invariant(docker.call(["exec", redis.Id, "redis-cli", "SAVE"]).trim() === "OK", "Redis snapshot did not complete");
    const target = path.join(destination, "redis.rdb");
    docker.call(["cp", redis.Id + ":/data/dump.rdb", target]);
    const snapshot = fs.readFileSync(target);
    invariant(snapshot.subarray(0,5).toString() === "REDIS", "Invalid Redis archive");
    docker.call(["exec", redis.Id, "redis-check-rdb", "/data/dump.rdb"]);
    artifacts.push({ database: "redis", bytes: snapshot.length, sha256: sha256(snapshot) });
    const roles = docker.call(["exec", pg.container.Id, "sh", "-ec",
      'exec pg_dumpall -U "$POSTGRES_USER" --roles-only --no-role-passwords']);
    fs.writeFileSync(path.join(destination, "cluster-roles.sql"), roles, { flag: "wx", mode: 0o600 });
  }
  const proof = { directory: destination, postgresId: pg.container.Id, mode, capturedAt: new Date().toISOString(),
    artifacts, fingerprints: mode === "real" ? databaseFingerprints(docker, pg, mode) : undefined };
  fs.writeFileSync(path.join(destination, "manifest.json"), JSON.stringify(proof, null, 2), { flag: "wx", mode: 0o600 });
  return proof;
}

module.exports = { postgres, backup, databaseFingerprints, identifier, literal };

if (require.main === module) {
  try {
    const root = path.resolve(__dirname, "../..");
    const proof = backup(root, connectDocker(root));
    console.log(JSON.stringify({ directory: proof.directory, archives: proof.artifacts.length, fingerprints: proof.fingerprints }, null, 2));
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
