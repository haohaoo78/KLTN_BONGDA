"use strict";
const assert = require("node:assert/strict");
const test = require("node:test");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { createRequire } = require("node:module");
const root = path.resolve(__dirname, "../..");
const serviceRequire = createRequire(path.join(root, "services/auth-service/package.json"));
const ts = serviceRequire("typescript");
const files = [
  "services/auth-service/src/db/seedDemo.ts",
  "services/auth-service/src/db/seedHcmSchoolDemo.ts",
  "services/auth-service/src/db/seedSeed1ManualAccounts.ts",
  "services/auth-service/src/db/seedTournamentDemoAccounts.ts",
  "services/organization-service/src/db/seedApprovalWorkflowDemo.ts",
  "services/organization-service/src/db/seedPlayerInvitationOverlap.ts",
  "services/organization-service/src/db/seedPlayerWithdrawalStageFixtures.ts",
  "services/organization-service/src/db/seedTournamentDemoClubs.ts",
  "services/organization-service/src/db/seedWithdrawalTestScenarios.ts",
  "services/tournament-service/src/db/seedApprovalWorkflowDemo.ts",
];
function evaluate(file, cli) {
  const effects = [], messages = [], module = { exports: {} };
  const rejectEffect = name => { effects.push(name); throw Error(`Unexpected business effect: ${name}`); };
  const processFixture = { env: { NODE_ENV: "development", ACCOUNT_DATABASE_URL: "fixture", DATABASE_URL: "fixture", DEMO_ACCOUNT_PASSWORD: "fixture-password" }, exitCode: undefined,
    stdout: { write: message => messages.push(String(message)) }, stderr: { write: message => messages.push(String(message)) } };
  const requireFixture = name => {
    if (name === "node:crypto") return require(name);
    if (name === "pg") return { Pool: class { constructor() { rejectEffect("database pool"); } } };
    if (name === "bcryptjs") return { hash: async () => rejectEffect("password hashing") };
    throw Error(`Unexpected legacy seed dependency: ${name}`);
  };
  requireFixture.main = cli ? module : {};
  const source = ts.transpileModule(fs.readFileSync(path.join(root, file), "utf8"), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, esModuleInterop: true } }).outputText;
  const sandbox = { module, exports: module.exports, require: requireFixture, process: processFixture, Buffer, URL,
    console: { log: (...values) => messages.push(values.map(String).join(" ")), error: (...values) => messages.push(values.map(String).join(" ")) },
    fetch: async () => rejectEffect("HTTP mutation"), setTimeout: () => rejectEffect("background work") };
  vm.runInNewContext(source, sandbox, { filename: file, timeout: 1000 });
  return { effects, messages, processFixture, exports: module.exports };
}

for (const file of files) {
  test(`${file} remains inert when imported`, () => {
    const result = evaluate(file, false);
    assert.deepEqual(result.effects, []);
    assert.deepEqual(result.messages, []);
    assert.equal(result.processFixture.exitCode, undefined);
  });
  test(`${file} CLI refuses before database, HTTP, or hashing work`, async () => {
    const result = evaluate(file, true);
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(result.processFixture.exitCode, 1);
    assert.match(result.messages.join("\n"), /Legacy seed retired.*scripts\/demo-setup\.ps1/);
    assert.deepEqual(result.effects, []);
  });
}

test("the exported legacy bootstrap also refuses direct programmatic execution", async () => {
  const result = evaluate(files[0], false);
  await assert.rejects(result.exports.seedDemo(), /Legacy seed retired.*scripts\/demo-setup\.ps1/);
  assert.deepEqual(result.effects, []);
});

for (const [file, command] of [["services/auth-service/package.json", "seed:demo"], ["services/organization-service/package.json", "seed:test:withdrawal-stages"]]) {
  test(`${command} reports retirement without loading any fixture`, () => {
    const commandText = JSON.parse(fs.readFileSync(path.join(root, file), "utf8")).scripts[command];
    const match = /^node -e "([^"]+)"$/.exec(commandText);
    assert.ok(match, "retired workspace commands must only print their retirement message");
    const fixture = { process: { exitCode: undefined }, console: { error: message => { fixture.message = message; } } };
    vm.runInNewContext(match[1], fixture, { timeout: 1000 });
    assert.equal(fixture.process.exitCode, 1);
    assert.match(fixture.message, /Legacy seed retired.*scripts\/demo-setup\.ps1/);
  });
}
