"use strict";

const path = require("node:path");
const fs = require("node:fs");

const PROJECT = "student-football-league";
const TARGETS = Object.freeze({
  "auth-service": { DATABASE_URL: "sfl_auth", ACCOUNT_DATABASE_URL: "sfl_user" },
  "organization-service": { DATABASE_URL: "sfl_team" },
  "tournament-service": { DATABASE_URL: "sfl_tournament" },
  "match-service": { DATABASE_URL: "sfl_match", SCHEDULING_DATABASE_URL: "sfl_scheduling", DISCIPLINE_DATABASE_URL: "sfl_discipline" },
  "notification-service": { DATABASE_URL: "sfl_notification" },
});
const DATABASES = Object.freeze(Object.values(TARGETS).flatMap(Object.values));
const APPLICATIONS = Object.freeze([...Object.keys(TARGETS), "api-gateway", "web-client"]);
const ROLE_NAMES = ["auth", "organization", "tournament", "match", "notification"];
const MIGRATOR = "sfl_demo_migrator";
const RESET = "sfl_demo_reset";

function invariant(condition, message) {
  if (!condition) throw new Error(message);
}

function physicalDatabase(logical, mode) {
  invariant(DATABASES.includes(logical), "Database is outside the fixed Sân Cỏ manifest");
  invariant(mode === "real" || mode === "demo", "Invalid data mode");
  return mode === "demo" ? logical.replace(/^sfl_/, "sfl_demo_") : logical;
}

function runtimeRole(service, mode) {
  const index = Object.keys(TARGETS).indexOf(service);
  invariant(index !== -1 && ["real", "demo"].includes(mode), "No runtime role for target");
  return `sfl_${mode}_${ROLE_NAMES[index]}`;
}

function verifyDsn(value, logical, mode, role, host = "postgres") {
  let url;
  try { url = new URL(value); } catch { throw new Error(`Missing or invalid database URL for ${logical}`); }
  invariant(url.protocol === "postgresql:" && url.hostname === host && url.port === "5432" &&
    url.pathname === "/" + physicalDatabase(logical, mode) && url.username === role &&
    /^[a-f0-9]{48}$/.test(url.password) && !url.search && !url.hash,
  `Wrong database, user or host for ${logical} (${mode})`);
  return url;
}

function privatePaths(root) {
  const directory = path.join(root, ".local-legacy-config", "data-mode");
  return { directory, state: path.join(directory, "state.json"), credentials: path.join(directory, "credentials.json"), lock: path.join(directory, "operation.lock"), redisAcl: path.join(directory, "redis.acl") };
}

function readState(root) {
  const file = privatePaths(root).state;
  return fs.existsSync(file)
    ? JSON.parse(fs.readFileSync(file, "utf8"))
    : { activeMode: null, requestedMode: null, phase: "unmanaged", modeEpoch: 0, release: null };
}

function isLoopback(hostname) {
  return ["localhost", "127.0.0.1", "[::1]"].includes(hostname);
}

function assertPrivateDemo(env) {
  for (const key of ["APP_PUBLIC_URL", "CLIENT_URL"]) {
    if (env[key]) invariant(isLoopback(new URL(env[key]).hostname), "The official Demo fixture requires a loopback origin and no public forwarding");
  }
}

module.exports = { PROJECT, TARGETS, DATABASES, APPLICATIONS, MIGRATOR, RESET, invariant, physicalDatabase, runtimeRole, verifyDsn, privatePaths, readState, isLoopback, assertPrivateDemo };
