"use strict";

const fs = require("node:fs");
const crypto = require("node:crypto");
const { TARGETS, DATABASES, MIGRATOR, RESET, invariant, physicalDatabase, runtimeRole, privatePaths } = require("./targets.cjs");
const { identifier: ident, literal } = require("./backup.cjs");

const MARKER = "sanco-data-mode:demo:v1";
const rolePairs = Object.keys(TARGETS).flatMap(service => ["real", "demo"].map(mode => runtimeRole(service, mode)));
const pgRoles = [...rolePairs, MIGRATOR, RESET];
const runtimeSecrets = ["sfl_real", "sfl_demo", "sfl_health", "sfl_demo_internal", "sfl_demo_session"];
const demoRoles = pgRoles.filter(role => role.startsWith("sfl_demo_"));

function credentials(root) {
  const locations = privatePaths(root);
  if (!fs.existsSync(locations.credentials)) {
    fs.mkdirSync(locations.directory, { recursive: true, mode: 0o700 });
    const values = Object.fromEntries([...pgRoles, ...runtimeSecrets].map(role => [role, crypto.randomBytes(24).toString("hex")]));
    fs.writeFileSync(locations.credentials, JSON.stringify(values), { flag: "wx", mode: 0o600 });
  }
  const saved = JSON.parse(fs.readFileSync(locations.credentials, "utf8"));
  invariant([...pgRoles, ...runtimeSecrets].every(role => /^[a-f0-9]{48}$/.test(saved[role] ?? "")), "Invalid private mode credentials");
  return saved;
}

function loginProbe(docker, pg, database, role, password, query = "SELECT current_database(), current_user;") {
  return docker.call(["exec", "-i", pg.container.Id, "sh", "-ec",
    'IFS= read -r PGPASSWORD; export PGPASSWORD; exec psql -X -qAt -v ON_ERROR_STOP=1 -v VERBOSITY=verbose -h 127.0.0.1 -U "$1" -d "$2"',
    "sh", role, database], { input: `${password}\n${query}\n` }).trim();
}

function assertIsolation(docker, pg, secrets) {
  for (const role of demoRoles) {
    for (const logical of DATABASES) {
      let denied = false;
      try { loginProbe(docker, pg, logical, role, secrets[role]); }
      catch (error) { if (error.pgCode !== "42501") throw error; denied = true; }
      invariant(denied, `Refusing operation: ${role} can connect to ${logical}`);
    }
  }
}

function provision(docker, pg, secrets, backupProof) {
  invariant(backupProof?.mode === "real" && backupProof.postgresId === pg.container.Id &&
    DATABASES.every(db => backupProof.artifacts.some(archive => archive.database === db)), "Verified real backup on this PostgreSQL is required");
  const existing = JSON.parse(pg.sql("postgres", `
    SELECT coalesce(json_agg(json_build_object('db', d.datname, 'owner', pg_get_userbyid(d.datdba), 'connectable', d.datallowconn,
      'marker', shobj_description(d.oid, 'pg_database'),
      'users', ARRAY(SELECT r.rolname FROM pg_roles r WHERE r.rolcanlogin AND has_database_privilege(r.oid,d.oid,'CONNECT')))), '[]')
    FROM pg_database d WHERE d.datname IN (${[...DATABASES, ...DATABASES.map(db => physicalDatabase(db, "demo"))].map(literal).join(",")});`));
  for (const logical of DATABASES) {
    invariant(existing.some(database => database.db === logical), `Missing real database: ${logical}`);
    const demo = existing.find(database => database.db === physicalDatabase(logical, "demo"));
    invariant(!demo || demo.owner === MIGRATOR && (demo.marker === MARKER || !demo.connectable && demo.marker === null),
      "Found an existing Demo name without the expected owner and marker; no database was reset");
  }
  const existingRoles = JSON.parse(pg.sql("postgres", `
    SELECT coalesce(json_agg(json_build_object('name', r.rolname, 'super', r.rolsuper, 'login', r.rolcanlogin,
      'creation', r.rolcreatedb OR r.rolcreaterole OR r.rolreplication OR r.rolbypassrls,
      'memberships', ARRAY(SELECT p.rolname FROM pg_auth_members m JOIN pg_roles p ON p.oid=m.roleid WHERE m.member=r.oid))), '[]')
    FROM pg_roles r WHERE r.rolname IN (${pgRoles.map(literal).join(",")});`));
  for (const current of existingRoles) {
    invariant(!current.super && current.login && !current.creation &&
      current.memberships.every(parent => current.name === RESET && parent === MIGRATOR), `Unsafe existing role: ${current.name}`);
  }
  const roleCommands = pgRoles.map(role => {
    const command = existingRoles.some(current => current.name === role) ? "ALTER" : "CREATE";
    return `${command} ROLE ${ident(role)} LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS INHERIT PASSWORD ${literal(secrets[role])};`;
  });
  pg.sql("postgres", `BEGIN; SET LOCAL lock_timeout='4s'; ${roleCommands.join("\n")} GRANT ${ident(MIGRATOR)} TO ${ident(RESET)}; COMMIT;`);
  for (const [service, variables] of Object.entries(TARGETS)) {
    const realRole = runtimeRole(service, "real");
    const demoRole = runtimeRole(service, "demo");
    for (const logical of Object.values(variables)) {
      const demo = physicalDatabase(logical, "demo");
      const real = existing.find(database => database.db === logical);
      const preserved = real.users.filter(role => !pgRoles.includes(role));
      const grants = [...preserved, realRole].map(ident).join(",");
      pg.sql("postgres", `BEGIN; SET LOCAL lock_timeout='4s';
        REVOKE CONNECT ON DATABASE ${ident(logical)} FROM PUBLIC;
        REVOKE ALL ON DATABASE ${ident(logical)} FROM ${demoRoles.map(ident).join(",")};
        GRANT CONNECT ON DATABASE ${ident(logical)} TO ${grants}; COMMIT;`);
      pg.sql(logical, `BEGIN; SET LOCAL lock_timeout='4s';
        GRANT USAGE ON SCHEMA public TO ${ident(realRole)};
        GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO ${ident(realRole)};
        GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO ${ident(realRole)}; COMMIT;`);
      const demoRecord = existing.find(database => database.db === demo);
      if (!demoRecord) {
        pg.sql("postgres", `CREATE DATABASE ${ident(demo)} OWNER ${ident(MIGRATOR)} TEMPLATE template0 ALLOW_CONNECTIONS false;`);
      }
      if (!demoRecord?.connectable) {
        pg.sql("postgres", `BEGIN; COMMENT ON DATABASE ${ident(demo)} IS ${literal(MARKER)};
          REVOKE ALL ON DATABASE ${ident(demo)} FROM PUBLIC;
          GRANT CONNECT ON DATABASE ${ident(demo)} TO ${ident(demoRole)};
          ALTER DATABASE ${ident(demo)} ALLOW_CONNECTIONS true; COMMIT;`);
      }
      pg.sql(demo, `BEGIN; SET LOCAL lock_timeout='4s';
        GRANT USAGE ON SCHEMA public TO ${ident(demoRole)};
        ALTER DEFAULT PRIVILEGES FOR ROLE ${ident(MIGRATOR)} IN SCHEMA public
          GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO ${ident(demoRole)};
        ALTER DEFAULT PRIVILEGES FOR ROLE ${ident(MIGRATOR)} IN SCHEMA public
          GRANT USAGE, SELECT ON SEQUENCES TO ${ident(demoRole)};
        GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO ${ident(demoRole)};
        GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO ${ident(demoRole)}; COMMIT;`);
    }
  }
  assertIsolation(docker, pg, secrets);
}

function verifyModeTargets(docker, pg, secrets, mode) {
  for (const [name, variables] of Object.entries(TARGETS)) {
    const role = runtimeRole(name, mode);
    for (const logical of Object.values(variables)) {
      const db = physicalDatabase(logical, mode);
      const identity = loginProbe(docker, pg, db, role, secrets[role],
        "SELECT current_database(),current_user,coalesce(shobj_description(oid,'pg_database'),'') FROM pg_database WHERE datname=current_database();");
      invariant(mode === "demo" ? identity === `${db}|${role}|${MARKER}` : identity.startsWith(`${db}|${role}|`), `Database identity could not be established for ${name}/${db}`);
    }
  }
}

module.exports = { credentials, provision, verifyModeTargets, assertIsolation, loginProbe, MARKER };
