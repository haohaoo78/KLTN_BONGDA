"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const { DATABASES, APPLICATIONS, TARGETS, physicalDatabase, runtimeRole, verifyDsn, privatePaths } = require("../data-mode/targets.cjs");
const { render, redisFiles } = require("../data-mode/compose.cjs");
const { assertHostBindings, assertManagedReal } = require("../data-mode/vps-release.cjs");
const ui = require("../data-mode/ui.cjs");
const { demoRuntimeConfiguration, isDemoDataMode } = require("../../packages/shared/dist/demoRuntime.js");

test("simulation and its runtime switch require an explicit, allowed Demo data mode", () => {
  const local = "http://localhost:5173";
  const external = "https://sanco.example";
  const flags = { NODE_ENV: "development", DEMO_RUNTIME_MANAGEMENT_ENABLED: "true", DEMO_TIME_ENABLED: "true",
    SCHEDULING_TEST_API_ENABLED: "true", DEMO_TIME_TOURNAMENT_IDS: "12345678-1234-4234-8234-123456789abc" };
  for (const env of [flags, { ...flags, SFL_DATA_MODE: "real", SFL_VPS_DEMO_MANAGED: "1" }]) {
    for (const origin of [local, external]) {
      assert.equal(isDemoDataMode(env, origin), false);
      assert.equal(demoRuntimeConfiguration(env, origin).enabled, false);
    }
  }
  const demo = { ...flags, SFL_DATA_MODE: "demo" };
  assert.equal(isDemoDataMode(demo, local), true);
  assert.equal(demoRuntimeConfiguration(demo, local).enabled, true);
  assert.equal(isDemoDataMode(demo, external), false);
  const managed = { ...demo, SFL_VPS_DEMO_MANAGED: "1", DEMO_RUNTIME_MANAGEMENT_ENABLED: "false" };
  assert.equal(isDemoDataMode(managed, external), true);
  assert.equal(demoRuntimeConfiguration(managed, external).enabled, false);
});

function withConfig(run) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "sanco-mode-test-"));
  const previous = process.env.SFL_PRIVATE_DEMO_INGRESS;
  process.env.SFL_PRIVATE_DEMO_INGRESS = "confirmed";
  fs.mkdirSync(privatePaths(root).directory, { recursive: true });
  try {
    const services = Object.fromEntries(APPLICATIONS.map(service => [service, {
      image: "test/" + service,
      environment: { APP_PUBLIC_URL: "http://localhost:5173", SMTP_PASS: "production-secret", INTERNAL_API_KEY: "private-shared" },
    }]));
    const secrets = { sfl_real: "a".repeat(48), sfl_demo: "b".repeat(48), sfl_health: "c".repeat(48), sfl_demo_migrator: "d".repeat(48),
      sfl_demo_internal:"f".repeat(48),sfl_demo_session:"9".repeat(48) };
    for (const service of Object.keys(TARGETS)) for (const mode of ["real", "demo"]) secrets[runtimeRole(service,mode)] = "e".repeat(48);
    run(root, { services }, secrets);
  } finally {
    if (previous === undefined) delete process.env.SFL_PRIVATE_DEMO_INGRESS;
    else process.env.SFL_PRIVATE_DEMO_INGRESS = previous;
    assert.equal(path.dirname(path.resolve(root)), path.resolve(os.tmpdir()));
    fs.rmSync(root, { recursive: true });
  }
}

test("mode target manifest maps exactly eight names; wrong realm, host and role fail closed", () => {
  const mapped = DATABASES.map(db => physicalDatabase(db, "demo"));
  assert.equal(new Set(mapped).size, 8);
  assert(!mapped.some(db => DATABASES.includes(db)));
  const key = "a".repeat(48);
  assert.throws(() => verifyDsn(undefined,"sfl_auth","demo","sfl_demo_auth"));
  assert.throws(() => verifyDsn(`postgresql://sfl_demo_auth:${key}@postgres:5432/sfl_auth`,"sfl_auth","demo","sfl_demo_auth"));
  assert.throws(() => verifyDsn(`postgresql://sfl_demo_auth:${key}@outside:5432/sfl_demo_auth`,"sfl_auth","demo","sfl_demo_auth"));
  assert.throws(() => verifyDsn(`postgresql://admin:${key}@postgres:5432/sfl_demo_auth`,"sfl_auth","demo","sfl_demo_auth"));
});

test("managed deploy only accepts the current active Real release, never an unfinished Demo operation", () => {
  const release = "a".repeat(40);
  const active = { phase: "active", activeMode: "real", requestedMode: "real", modeEpoch: 3, release, demoReady: true };
  assert.doesNotThrow(() => assertManagedReal(active, release));
  for (const blocked of [
    { activeMode: "demo", requestedMode: "demo" }, { phase: "switching" }, { modeEpoch: 0 },
    { phase: "maintenance" }, { release: "b".repeat(40) }, { requestedMode: "demo" },
    { snapshotResetPending: true }, { pendingSeedRun: "123" }, { privateVerifier: true }, { recoveryFailure: "failed" },
  ]) {
    assert.throws(() => assertManagedReal({ ...active, ...blocked }, release), /requires active Real/);
  }
});

test("a switch renders only one realm; seed removes SMTP and an epoch changes both cookie names", () => withConfig((root, snapshot, secrets) => {
  const real=render(root,snapshot,secrets,"real",1);
  const demo=render(root,snapshot,secrets,"demo",2,true);
  for (const [service,variables] of Object.entries(TARGETS)) for (const [key,logical] of Object.entries(variables)) {
    assert.equal(new URL(real.expected[service][key]).pathname,"/"+logical);
    assert.equal(new URL(demo.expected[service][key]).pathname,"/"+physicalDatabase(logical,"demo"));
  }
  assert.equal(real.expected["notification-service"].SMTP_PASS,"production-secret");
  assert.equal(demo.expected["notification-service"].SMTP_PASS,undefined);
  assert.equal(demo.expected["notification-service"].MAIL_DELIVERY_MODE,"disabled");
  assert.equal(real.expected["auth-service"].DEMO_TIME_ENABLED,"false");
  assert.notEqual(real.expected["auth-service"].SESSION_COOKIE_NAME,demo.expected["auth-service"].SESSION_COOKIE_NAME);
  assert.equal(demo.expected["auth-service"].SESSION_COOKIE_NAME,demo.expected["api-gateway"].SESSION_COOKIE_NAME);
  assert.match(fs.readFileSync(demo.overlay,"utf8"),/auth-migrate:/);
  assert(!fs.readFileSync(demo.overlay,"utf8").includes("production-secret"));
  snapshot.services["auth-service"].environment.APP_PUBLIC_URL="https://example.test";
  assert.throws(()=>render(root,snapshot,secrets,"demo",3), /loopback/);
}));

test("Redis isolation denies default access and runtime users cannot scan or flush", () => withConfig((root, _snapshot, secrets) => {
  redisFiles(root,secrets);
  const acl=fs.readFileSync(privatePaths(root).redisAcl,"utf8");
  assert.match(acl,/^user default off/m);
  assert.match(acl,/~sfl:demo:\*/);
  assert.match(acl,/~sfl:real:\*/);
  assert.doesNotMatch(acl,/\+(scan|keys|flush\w*|@all)\b/);
}));

test("snapshot reset removes all six backend host bindings without removing Web ingress", () => withConfig((root, snapshot, secrets) => {
  const config=render(root,snapshot,secrets,"demo",4,false,true);
  assert.equal(config.expected["api-gateway"].SFL_VERIFIER_PRIVATE,"true");
  assert.equal(fs.readFileSync(config.overlay,"utf8").match(/ports: !override \[\]/g)?.length,6);
  assert.doesNotMatch(fs.readFileSync(config.overlay,"utf8"),/127\.0\.0\.1::8080/);
}));

test("VPS keeps one HTTPS origin and Web port, with no published backend ports in either realm", () => withConfig((root, snapshot, secrets) => {
  snapshot.vps=true;
  for (const service of Object.values(snapshot.services)) service.environment.APP_PUBLIC_URL="https://sanco.example";
  for (const mode of ["real", "demo"]) {
    const policy = ui.paths(root).policy(mode);
    fs.mkdirSync(policy, { recursive: true });
    fs.writeFileSync(path.join(policy,"operator.json"),"{}");
  }
  const real=render(root,snapshot,secrets,"real",5);
  const demo=render(root,snapshot,secrets,"demo",6,false,true);
  assert.equal(real.expected["api-gateway"].SFL_DEMO_UI_BRIDGE,"1");
  assert.equal(demo.expected["api-gateway"].SFL_VPS_DEMO_MANAGED,"1");
  assert.equal(demo.expected["api-gateway"].SFL_VERIFIER_PRIVATE,"true");
  assert.equal(real.expected["auth-service"].APP_PUBLIC_URL,"https://sanco.example");
  assert.equal(demo.expected["auth-service"].APP_PUBLIC_URL,"https://sanco.example");
  assert.equal(demo.expected["auth-service"].COOKIE_SECURE,"true");
  assert.equal(demo.expected["notification-service"].SMTP_PASS,undefined);
  for (const config of [real,demo]) {
    assert.equal(config.webPort,5173);
    const overlay=fs.readFileSync(config.overlay,"utf8");
    assert.match(overlay,/ports: !override \["127\.0\.0\.1:5173:80"\]/);
    assert.equal(overlay.match(/ports: !override \[\]/g)?.length,6);
  }
  assert.doesNotMatch(fs.readFileSync(demo.overlay,"utf8"),/production-secret/);
  const web={HostConfig:{PortBindings:{"80/tcp":[{HostIp:"127.0.0.1",HostPort:"5173"}]}}};
  assert.doesNotThrow(()=>assertHostBindings(web,demo.webPort));
  assert.throws(()=>assertHostBindings(web,null),/Unexpected VPS ingress/);
  web.HostConfig.PortBindings["80/tcp"][0].HostIp="0.0.0.0";
  assert.throws(()=>assertHostBindings(web,demo.webPort),/Unexpected VPS ingress/);
}));

test("VPS Demo gate cannot be enabled without configured credentials; Real recovery may clear it", () => withConfig(root => {
  const files = ui.paths(root);
  assert.throws(() => ui.restrictVpsDemo(root,true), /Configure the HTTPS Demo access gate/);
  fs.mkdirSync(files.public, { recursive: true });
  fs.writeFileSync(files.vpsStatus, "");
  fs.writeFileSync(files.demoPasswordFile,"synthetic probe");
  ui.restrictVpsDemo(root,true);
  assert(fs.existsSync(files.demoAccess));
  fs.unlinkSync(files.demoPasswordFile);
  ui.restrictVpsDemo(root,false);
  assert(!fs.existsSync(files.demoAccess));
  assert(fs.existsSync(files.vpsStatus));
}));

test("normal Demo on LOCAL and VPS gives SMTP only to the guarded Notification service", () => withConfig((root, snapshot, secrets) => {
  for (const mode of ["real", "demo"]) {
    const policy = ui.paths(root).policy(mode);
    fs.mkdirSync(policy, { recursive: true });
    fs.writeFileSync(path.join(policy, "operator.json"), "{}");
  }
  for (const vps of [false, true]) {
    snapshot.vps = vps;
    if (vps) for (const service of Object.values(snapshot.services)) service.environment.APP_PUBLIC_URL = "https://sanco.example";
    const regular = render(root, snapshot, secrets, "demo", 2, false, true, true);
    assert.equal(regular.expected["notification-service"].SMTP_PASS, "production-secret");
    assert.equal(regular.expected["notification-service"].SFL_DEMO_MAIL_FENCE, "true");
    assert.equal(regular.expected["auth-service"].SMTP_PASS, undefined);
    assert.equal(new URL(regular.expected["notification-service"].DATABASE_URL).pathname, "/sfl_demo_notification");
    const overlay = fs.readFileSync(regular.overlay, "utf8");
    assert.match(overlay.split("  notification-service:")[1].split("\n  api-gateway:")[0], /"target":"\/run\/sanco-demo-public","read_only":true/);

    const seed = render(root, snapshot, secrets, "demo", 3, true, true, true);
    assert.equal(seed.expected["notification-service"].MAIL_DELIVERY_MODE, "disabled");
    assert.equal(seed.expected["notification-service"].SMTP_PASS, undefined);
    const oldImage = render(root, snapshot, secrets, "demo", 4, false, true, false);
    assert.equal(oldImage.expected["notification-service"].SMTP_PASS, undefined);
  }
}));
