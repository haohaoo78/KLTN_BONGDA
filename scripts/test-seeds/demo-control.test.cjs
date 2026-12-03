"use strict";
const test = require("node:test"), assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
const { applyDemo, patchDemoEnvironment } = require("../demo-control.cjs");

test("environment patch changes only the existing three Demo flags and retains CRLF and literal secrets", () => {
  const source = "# example\r\nSMTP_PASS='literal$()#value'\r\nDEMO_TIME_ENABLED=false\r\nOTHER=kept\r\nDEMO_TIME_TOURNAMENT_IDS=first,second\r\nSCHEDULING_TEST_API_ENABLED=false\r\n";
  const on = patchDemoEnvironment(source, true);
  assert.equal(on, source.replace("DEMO_TIME_ENABLED=false", "DEMO_TIME_ENABLED=true").replace("DEMO_TIME_TOURNAMENT_IDS=first,second", "DEMO_TIME_TOURNAMENT_IDS=*").replace("SCHEDULING_TEST_API_ENABLED=false", "SCHEDULING_TEST_API_ENABLED=true"));
  assert.equal(patchDemoEnvironment(on, true), on);
  assert.match(patchDemoEnvironment(on, false), /DEMO_TIME_TOURNAMENT_IDS=\r\n/);
  assert.throws(() => patchDemoEnvironment("DEMO_TIME_ENABLED=true\nDEMO_TIME_ENABLED=false\n", false), /Duplicate/);
});

function fixture() {
  const parent = path.resolve(__dirname, "../../output");
  fs.mkdirSync(parent, { recursive: true });
  const root = fs.mkdtempSync(path.join(parent, "demo-control-unit-"));
  fs.writeFileSync(path.join(root, "docker-compose.yml"), "name: unit-official\nservices: {}\n");
  const original = Buffer.from("# retained\r\nSMTP_PASS='private-test-placeholder'\r\nDEMO_TIME_ENABLED=false\r\nDEMO_TIME_TOURNAMENT_IDS=\r\nSCHEDULING_TEST_API_ENABLED=false\r\n");
  fs.writeFileSync(path.join(root, ".env"), original);
  const project = "unit-official", calls = [], containers = {};
  for (const name of ["postgres", "redis", "auth-service", "organization-service", "tournament-service", "match-service", "notification-service", "api-gateway", "web-client", "auth-migrate"]) {
    const env = [`NODE_ENV=${["auth-migrate", "web-client"].includes(name) ? "production" : "development"}`, "UNCHANGED=literal$()#value"];
    if (["tournament-service", "match-service"].includes(name)) env.push("DEMO_TIME_ENABLED=false", "DEMO_TIME_TOURNAMENT_IDS=");
    if (name === "match-service") env.push("SCHEDULING_TEST_API_ENABLED=false");
    if (name === "notification-service") env.push("SMTP_PASS=private-test-placeholder");
    containers[name] = {
      Id: `original-${name}`, Name: `/${project}-${name}-1`, Image: `sha256:original-${name}`,
      Config: { Env: env, Entrypoint: ["entry"], Cmd: ["serve"], WorkingDir: "/app", Labels: {
        "com.docker.compose.project": project, "com.docker.compose.service": name,
        "com.docker.compose.project.working_dir": root,
        "com.docker.compose.project.config_files": path.join(root, "docker-compose.yml"),
      } },
      HostConfig: { PortBindings: name === "web-client" ? { "80/tcp": [{ HostPort: "5173" }] } : {}, RestartPolicy: { Name: "no" } },
      Mounts: [], NetworkSettings: { Networks: { official: {} } }, State: { Running: name !== "auth-migrate" },
    };
  }
  const before = structuredClone(containers);
  let failApply = false, count = 0;
  const imageReferences = new Map();
  const docker = async args => {
    calls.push(args);
    if (args[0] === "ps") {
      return args.some(arg => arg === "label=com.docker.compose.service=postgres") ? containers.postgres.Id : Object.values(containers).map(item => item.Id).join("\n");
    }
    if (args[0] === "inspect") {
      const item = Object.values(containers).find(value => value.Id === args[1] || value.Name.slice(1) === args[1]);
      assert(item, `unknown inspection: ${args[1]}`); return JSON.stringify([item]);
    }
    if (args[0] === "image") {
      if (args[1] === "tag") imageReferences.set(args[3], args[2]);
      return "[]";
    }
    if (args[0] === "start") {
      const item = Object.values(containers).find(value => value.Name.slice(1) === args[1]); item.State.Running = true; return "";
    }
    assert.equal(args[0], "compose");
    const operation = ["config", "build", "up"].find(value => args.includes(value));
    assert(operation, "unexpected Compose operation");
    if (operation !== "up") return "";
    const lastFile = args[args.lastIndexOf("-f") + 1], text = fs.readFileSync(lastFile, "utf8");
    for (const name of ["tournament-service", "match-service", "web-client"]) {
      const section = text.split(`  ${name}:\n`)[1].split(/\n  [a-z]/)[0];
      const env = JSON.parse(section.match(/environment: !override (.+)/)[1]);
      const image = JSON.parse(section.match(/image: (.+)/)[1]);
      Object.assign(containers[name], { Id: `recreated-${++count}`, Image: imageReferences.get(image) ?? image });
      containers[name].Config.Env = Object.entries(env).map(([key, value]) => `${key}=${value}`);
      containers[name].State.Running = !args.includes("--no-start");
      if (failApply && !args.includes("--no-start")) { failApply = false; throw Error("Simulated partial recreation"); }
    }
    return "";
  };
  return { root, original, calls, containers, before, docker, failNextApply() { failApply = true; }, cleanup() {
    assert.equal(path.dirname(root), parent); assert(path.basename(root).startsWith("demo-control-unit-"));
    fs.rmSync(root, { recursive: true, force: true });
  } };
}

test("on and off recreate only the three targets, retain other environment/SMTP, and never issue data operations", async () => {
  const f = fixture();
  try {
    const log = [];
    for (const enabled of [true, false]) {
      const result = await applyDemo(f.root, enabled, { docker: f.docker, verifyHttp: false, log: value => log.push(value) });
      assert.equal(result.enabled, enabled);
      const flags = Object.fromEntries(f.containers["match-service"].Config.Env.map(value => { const n = value.indexOf("="); return [value.slice(0, n), value.slice(n + 1)]; }));
      assert.equal(flags.DEMO_TIME_ENABLED, String(enabled)); assert.equal(flags.SCHEDULING_TEST_API_ENABLED, String(enabled));
      assert.equal(flags.DEMO_TIME_TOURNAMENT_IDS, enabled ? "*" : "");
    }
    assert.deepEqual(f.containers["notification-service"], f.before["notification-service"]);
    assert.deepEqual(f.containers["auth-migrate"], f.before["auth-migrate"], "completed migration runner production env must remain untouched");
    assert(f.calls.some(args => args.includes("build")));
    const firstBuild = f.calls.findIndex(args => args.includes("build"));
    assert.equal(f.calls.slice(0, firstBuild).filter(args => args[0] === "image" && args[1] === "tag").length, 3, "all original target images must be pinned before moving build tags");
    for (const args of f.calls.filter(args => args.includes("up"))) {
      assert(args.includes("--no-deps") && args.includes("--force-recreate"));
      assert.deepEqual(args.slice(-3), ["tournament-service", "match-service", "web-client"]);
    }
    assert(!f.calls.some(args => ["exec", "volume", "down", "rm", "restart"].includes(args[0])));
    assert(!log.join("\n").includes("private-test-placeholder"));
  } finally { f.cleanup(); }
});

test("a production backend or gateway runtime still blocks before environment or Docker changes", async () => {
  for (const name of ["auth-service", "organization-service", "tournament-service", "match-service", "notification-service", "api-gateway"]) {
    const f = fixture();
    try {
      f.containers[name].Config.Env[0] = "NODE_ENV=production";
      await assert.rejects(() => applyDemo(f.root, true, { docker: f.docker, verifyHttp: false, log() {} }), /runtime is production/);
      assert.deepEqual(fs.readFileSync(path.join(f.root, ".env")), f.original);
      assert(!f.calls.some(args => args.includes("build") || args.includes("up")));
    } finally { f.cleanup(); }
  }
});

test("no-build mode keeps exact deployed images, including a resumed Match repair",async()=>{
 const f=fixture();
 try{
  f.containers['match-service'].Image='sha256:repaired-match-image';
  const images=Object.fromEntries(['tournament-service','match-service','web-client'].map(name=>[name,f.containers[name].Image]));
  await applyDemo(f.root,true,{docker:f.docker,rebuild:false,verifyHttp:false,log(){}});
  assert(!f.calls.some(args=>args.includes('build')),'must not compile twice');
  for(const [name,image]of Object.entries(images))assert.equal(f.containers[name].Image,image,`${name} must retain its deployed image`);
  assert.deepEqual(f.containers['notification-service'],f.before['notification-service']);
  assert(!f.calls.some(args=>['exec','volume','down','rm'].includes(args[0])));
 }finally{f.cleanup();}
});

test("partial Docker failure restores exact environment bytes and original target configurations", async () => {
  const f = fixture();
  try {
    f.failNextApply();
    await assert.rejects(() => applyDemo(f.root, true, { docker: f.docker, verifyHttp: false, log() {} }), /Docker/);
    assert.deepEqual(fs.readFileSync(path.join(f.root, ".env")), f.original);
    for (const name of ["tournament-service", "match-service", "web-client"]) {
      assert.deepEqual(f.containers[name].Config.Env, f.before[name].Config.Env);
      assert.equal(f.containers[name].Image, f.before[name].Image);
      assert.equal(f.containers[name].State.Running, true);
    }
    assert.deepEqual(f.containers["notification-service"], f.before["notification-service"]);
  } finally { f.cleanup(); }
});
