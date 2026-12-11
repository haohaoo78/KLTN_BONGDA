const test = require('node:test'), assert = require('node:assert/strict');
const { buildManifest } = require('../../../scripts/system-test-data/manifest.cjs');
const { isOfficialFixtureRecipient } = require('../dist/services/officialFixtureRecipient');
const { EmailDeliveryService } = require('../dist/services/emailDeliveryService');
const { config } = require('../dist/config');
const mailer = require('nodemailer');

test('exactly the 524 official fixture identifiers are blocked, retaining ordinary Gmail delivery', () => {
  const manifest = buildManifest(require('node:path').resolve(__dirname, '../../..'));
  assert.equal(manifest.accounts.length, 524);
  for (const account of manifest.accounts) {
    assert.equal(isOfficialFixtureRecipient(account.email), true, account.key);
    assert.equal(isOfficialFixtureRecipient(` ${account.email.toUpperCase()} `), true);
  }
  for (const email of ['person@gmail.com', 'sancodemo.other@gmail.com', 'sancodemo.t25.player01@gmail.com',
    'sancodemo.t01.player21@gmail.com', 'sancodemo.referee13@gmail.com', 'sancodemo.viewer03@gmail.com',
    'sancodemo.t01.player01@gmail.com.example.org', 'sancodemo.t01.player01+owned@gmail.com']) {
    assert.equal(isOfficialFixtureRecipient(email), false, email);
  }
});

test('all four delivery paths refuse fixtures before SMTP, with terminal FAILED referee ledgers', async () => {
  const original = mailer.createTransport, saved = { ...config }, ledger = new Map();
  let transports = 0;
  const pool = { async query(sql, args) {
    if (sql.startsWith('INSERT')) { ledger.set(args[0], { payload_hash: args[2], status: 'PENDING' }); return { rowCount: 1, rows: [{}] }; }
    if (sql.startsWith('SELECT')) return { rows: [ledger.get(args[0])] };
    if (sql.includes("status='FAILED'")) { Object.assign(ledger.get(args[0]), { status: 'FAILED', error_code: args[1] }); return { rowCount: 1, rows: [] }; }
    throw Error('Unexpected delivery persistence');
  } };
  try {
    Object.assign(config, { mailDeliveryMode: 'smtp', smtpHost: 'configured.unit.invalid', smtpPort: 587,
      smtpUser: '', smtpPassword: '', mailFrom: 'sender@unit.invalid' });
    mailer.createTransport = () => { transports++; throw Error('Fixture must never create SMTP transport'); };
    const service = new EmailDeliveryService(pool), email = 'sancodemo.referee08@gmail.com';
    for (const type of ['verification', 'password_reset', 'account_activation', 'email_change']) {
      await assert.rejects(service.sendAccountEmail(type, email, 'unit-token'), error => error.code === 'EMAIL_FIXTURE_RECIPIENT');
    }
    await assert.rejects(service.sendTournamentInvitationEmail({ email }), error => error.code === 'EMAIL_FIXTURE_RECIPIENT');
    for (const [method, input] of [
      ['sendRefereeAssignmentEmail', { eventKey: 'assignment', email, fullName: 'Fixture' }],
      ['sendRefereeTeamAccessEmail', { eventKey: 'access', email, fullName: 'Fixture', tournamentName: 'Cup', accessType: 'login' }],
    ]) {
      const result = await service[method](input);
      assert.equal(result.status, 'FAILED'); assert.equal(result.errorCode, 'EMAIL_FIXTURE_RECIPIENT');
      assert.equal(ledger.get(input.eventKey).status, 'FAILED');
    }
    assert.equal(transports, 0);
  } finally { mailer.createTransport = original; Object.assign(config, saved); }
});

test('Demo sends activation to a real recipient only when its maintenance fence is open', async t => {
  const fs = require('node:fs');
  const previousFence = process.env.SFL_DEMO_MAIL_FENCE;
  const originalConfig = { ...config };
  t.after(() => {
    Object.assign(config, originalConfig);
    if (previousFence === undefined) delete process.env.SFL_DEMO_MAIL_FENCE;
    else process.env.SFL_DEMO_MAIL_FENCE = previousFence;
  });
  process.env.SFL_DEMO_MAIL_FENCE = 'true';
  Object.assign(config, { mailDeliveryMode: 'smtp', smtpHost: 'configured.unit.invalid', smtpPort: 587,
    smtpUser: '', smtpPassword: '', mailFrom: 'sender@unit.invalid', clientUrl: 'https://sanco.id.vn' });
  let mounted = false;
  let maintenance = false;
  const originalExists = fs.existsSync;
  t.mock.method(fs, 'existsSync', path => {
    if (path === '/run/sanco-demo-public') return mounted;
    if (path === '/run/sanco-demo-public/maintenance') return maintenance;
    return originalExists(path);
  });
  const recipient = 'recipient@example.invalid';
  const expectedActions = ['activate', 'verify', 'reset', 'email-change'];
  const smtp = t.mock.method(mailer, 'createTransport', () => ({
    async sendMail(input) {
      assert.equal(input.to, recipient);
      const link = new URL(input.text.match(/https:\/\/\S+/)[0]);
      assert.equal(link.origin, 'https://sanco.id.vn');
      assert.equal(link.pathname, '/');
      assert.equal(link.searchParams.get(expectedActions.shift()), 'unit-token');
      return { messageId: 'demo-smtp-probe', accepted: [recipient] };
    },
    close() {},
  }));
  const queries = [];
  const service = new EmailDeliveryService({ async query(sql) {
    queries.push(sql);
    return { rows: [{ id: 'mail-log' }] };
  } });

  await assert.rejects(service.sendAccountEmail('account_activation', recipient, 'unit-token'), { code: 'EMAIL_DELIVERY_DISABLED' });
  mounted = true;
  maintenance = true;
  await assert.rejects(service.sendAccountEmail('account_activation', recipient, 'unit-token'), { code: 'EMAIL_DELIVERY_DISABLED' });
  assert.equal(smtp.mock.callCount(), 0);
  assert.equal(queries.length, 0);

  maintenance = false;
  await service.sendAccountEmail('account_activation', recipient, 'unit-token');
  assert.equal(smtp.mock.callCount(), 1);
  assert.match(queries[1], /status = 'SENT'/);
  for (const type of ['verification', 'password_reset', 'email_change']) {
    await service.sendAccountEmail(type, recipient, 'unit-token');
  }
  assert.equal(expectedActions.length, 0);
});
