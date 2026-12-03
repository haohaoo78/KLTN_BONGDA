"use strict";
const path = require("node:path"), crypto = require("node:crypto");
// Runs a finite worker in the existing Notification container. It loads the
// deployed classes with an in-memory pool and a transport trap: no DB or SMTP.
async function deployedProbe() {
  const { createRequire } = require("node:module"), r = createRequire("/app/services/notification-service/package.json");
  const { EmailDeliveryService } = require("/app/services/notification-service/dist/services/emailDeliveryService");
  const { isOfficialFixtureRecipient } = require("/app/services/notification-service/dist/services/officialFixtureRecipient");
  const { config } = require("/app/services/notification-service/dist/config");
  const assert = require("node:assert/strict"), mailer = r("nodemailer");
  assert.equal(config.mailDeliveryMode, "smtp", "Probe must observe restored SMTP mode");
  const emails = ["admin", "btc", ...["hutech", "uef", "huit", "hcmute"].map(s => `btc.${s}`), "viewer01", "viewer02"];
  for (let i = 1; i <= 12; i++) emails.push(`referee${String(i).padStart(2, "0")}`);
  for (let i = 1; i <= 24; i++) {
    const team = `t${String(i).padStart(2, "0")}`; emails.push(`${team}.captain`);
    for (let j = 1; j <= 20; j++) emails.push(`${team}.player${String(j).padStart(2, "0")}`);
  }
  assert.equal(emails.length, 524);
  for (const email of emails) assert.equal(isOfficialFixtureRecipient(`sancodemo.${email}@gmail.com`), true);
  assert.equal(isOfficialFixtureRecipient("owned-mailbox@gmail.com"), false);
  let transports = 0; mailer.createTransport = () => { transports++; throw Error("SMTP is forbidden in this probe"); };
  const ledger = new Map(), pool = { async query(sql, args) {
    if (sql.startsWith("INSERT")) { ledger.set(args[0], { payload_hash: args[2], status: "PENDING" }); return { rowCount: 1, rows: [{}] }; }
    if (sql.startsWith("SELECT")) return { rows: [ledger.get(args[0])] };
    if (sql.includes("status='FAILED'")) { Object.assign(ledger.get(args[0]), { status: "FAILED", error_code: args[1] }); return { rowCount: 1, rows: [] }; }
    throw Error("Unexpected in-memory delivery persistence");
  } }, service = new EmailDeliveryService(pool), email = "sancodemo.referee08@gmail.com";
  await assert.rejects(service.sendAccountEmail("verification", email, "probe-only"), e => e.code === "EMAIL_FIXTURE_RECIPIENT");
  await assert.rejects(service.sendTournamentInvitationEmail({ email }), e => e.code === "EMAIL_FIXTURE_RECIPIENT");
  const assignment = await service.sendRefereeAssignmentEmail({ eventKey: "probe-assignment", email, fullName: "Fixture" });
  const access = await service.sendRefereeTeamAccessEmail({ eventKey: "probe-access", email, fullName: "Fixture", tournamentName: "Cup", accessType: "login" });
  for (const result of [assignment, access]) { assert.equal(result.status, "FAILED"); assert.equal(result.errorCode, "EMAIL_FIXTURE_RECIPIENT"); }
  assert.equal(transports, 0);
  console.log("FIXTURE_MAIL_PROOF " + JSON.stringify({ fixtureRecipients: 524, deliveryPaths: 4, createdTransports: 0, databaseWrites: 0, sent: 0, passed: true }));
}
async function verifyFixtureMail(ctx) {
  const original = ctx.state.runtimeSnapshot.services["notification-service"];
  const id = (await ctx.docker(["compose", "ps", "-q", "notification-service"])).trim();
  const actual = JSON.parse(await ctx.docker(["inspect", id], { sensitive: true }))[0];
  const hashEnv = item => crypto.createHash("sha256").update(JSON.stringify([...item.Config.Env].sort())).digest("hex");
  if (!actual.State.Running || hashEnv(actual) !== hashEnv(original)) throw Error("Notification must retain its complete original SMTP/runtime environment");
  const result = await ctx.docker(["exec", id, "node", "-e", `(${deployedProbe.toString()})().catch(e=>{console.error(e.code||e.message);process.exitCode=1;})`], { sensitive: true });
  const line = result.split(/\r?\n/).find(s => s.startsWith("FIXTURE_MAIL_PROOF "));
  if (!line) throw Error("Missing deployed fixture-recipient proof");
  const proof = JSON.parse(line.slice(19));
  if (proof.passed !== true || proof.createdTransports !== 0) throw Error("Fixture transport protection failed");
  ctx.state.verification.fixtureMail = { ...proof, verifiedAt: new Date().toISOString(), imageId: actual.Image,
    smtpEnvironmentUnchanged: true, scope: "Deployed compiled Notification service, isolated finite worker with in-memory persistence and a transport trap; no actual inbox delivery" };
  await ctx.save(); return ctx.state.verification.fixtureMail;
}
module.exports = { verifyFixtureMail };
if (require.main === module) {
  const id = process.argv[2];
  if (!id || !/^[A-Za-z0-9._-]+$/.test(id)) { console.error("Usage: node scripts/system-test-data/verify-fixture-mail.cjs <completed-run>"); process.exitCode = 1; }
  else (async () => { const ctx = await require("./runtime.cjs").createContext(path.resolve(__dirname, "../.."), { runId: id, resume: true });
    try { console.log(JSON.stringify(await verifyFixtureMail(ctx))); await require("./documents.cjs").writeDocuments(ctx.root, ctx.manifest, ctx.state); }
    finally { await ctx.closePools(); }
  })().catch(error => { console.error(error.message); process.exitCode = 1; });
}
