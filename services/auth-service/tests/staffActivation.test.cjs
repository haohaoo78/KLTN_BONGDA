'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
process.env.ACCOUNT_DATABASE_URL = 'postgresql://unit:unit@127.0.0.1:1/sfl_staff_activation_unit';
process.env.INTERNAL_API_KEY = 'local-test-not-a-deployment-secret';
process.env.NOTIFICATION_SERVICE_URL = 'http://127.0.0.1:1';

const users = require('../dist/account/repositories/userRepository');
const accountDb = require('../dist/account/lib/db');
const profiles = require('../dist/account/repositories/accountProfileRepository');
const mail = require('../dist/services/verificationEmailService');
const { userController } = require('../dist/account/controllers/userController');
const { StaffInvitationRepository } = require('../dist/account/repositories/staffInvitationRepository');
const { AuthService } = require('../dist/services/authService');

const userId = '33333333-3333-4333-8333-333333333333';
const user = { id: userId, email: 'recipient@example.invalid', roles: ['REFEREE'], accountStatus: 'ACTIVE', isActive: false, emailVerified: false };
const input = {
  email: user.email,
  fullName: 'Referee QA',
  role: 'REFEREE',
  institutionId: null,
  requestedBy: { userId: '11111111-1111-4111-8111-111111111111', email: 'admin@example.invalid' },
};

test('a failed activation email preserves the pending account and resend can send an invitation', async t => {
  const created = t.mock.method(users, 'createUser', async data => {
    assert.equal(data.isActive, false);
    assert.equal(data.emailVerified, false);
    return user;
  });
  t.mock.method(users, 'findUserById', async id => id === userId ? user : null);
  const issue = t.mock.method(StaffInvitationRepository.prototype, 'create', async () => {});
  const expire = t.mock.method(StaffInvitationRepository.prototype, 'expire', async () => {});
  const delivery = t.mock.method(globalThis, 'fetch', async (_url, options) => {
    const payload = JSON.parse(options.body);
    assert.equal(payload.type, 'account_activation');
    assert.equal(payload.staffRole, 'REFEREE');
    assert.equal(payload.email, user.email);
    assert.match(payload.token, /^[a-f0-9]{64}$/);
    assert.equal(Object.hasOwn(payload, 'password'), false);
    return new Response(JSON.stringify({ error: { code: 'EMAIL_DELIVERY_DISABLED' } }), { status: 503 });
  });

  const service = new AuthService({});
  const result = await service.provisionStaffAccount(input);
  assert.equal(result.user.userId, userId);
  assert.equal(result.activationEmailSent, false);
  assert.match(result.message, /chưa kích hoạt.*đang tạm tắt/);
  assert.equal(issue.mock.callCount(), 1);
  assert.equal(expire.mock.calls[0].arguments[0], issue.mock.calls[0].arguments[1]);

  await assert.rejects(service.resendStaffInvitation(userId), { code: 'EMAIL_DELIVERY_DISABLED' });
  delivery.mock.mockImplementation(async () => new Response(null, { status: 204 }));
  await service.resendStaffInvitation(userId);
  assert.equal(created.mock.callCount(), 1);
  assert.equal(issue.mock.callCount(), 3);
  assert.equal(expire.mock.callCount(), 2);
  assert.notEqual(issue.mock.calls[2].arguments[1], issue.mock.calls[0].arguments[1]);
});

test('creating a staff account reports that activation mail was sent only after delivery succeeds', async t => {
  t.mock.method(users, 'createUser', async () => user);
  t.mock.method(StaffInvitationRepository.prototype, 'create', async () => {});
  t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 204 }));
  const result = await new AuthService({}).provisionStaffAccount(input);
  assert.equal(result.activationEmailSent, true);
  assert.match(result.message, /đặt mật khẩu/);
});

test('an inactive disabled staff account cannot be sent an activation email', async t => {
  t.mock.method(users, 'findUserById', async () => ({ ...user, accountStatus: 'DISABLED' }));
  const issue = t.mock.method(StaffInvitationRepository.prototype, 'create', async () => {});
  await assert.rejects(new AuthService({}).resendStaffInvitation(userId), { code: 'NOT_FOUND' });
  assert.equal(issue.mock.callCount(), 0);
});

const draftSchool = '55555555-5555-4555-8555-555555555555';

test('provisioning BTC for a draft school sends an invitation without activating the account', async t => {
  const pendingBtc = { ...user, roles: ['BTC'] };
  t.mock.method(users, 'createUser', async data => {
    assert.equal(data.institutionId, draftSchool);
    assert.equal(data.isActive, false);
    assert.equal(data.emailVerified, false);
    return pendingBtc;
  });
  t.mock.method(StaffInvitationRepository.prototype, 'create', async () => {});
  const requests = t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (String(url).endsWith(`/internal/institutions/${draftSchool}/verify-assignment`)) {
      return Response.json({ institution: { id: draftSchool, institutionType: 'COLLEGE', status: 'DRAFT' } });
    }
    assert.equal(JSON.parse(options.body).staffRole, 'BTC');
    return new Response(null, { status: 204 });
  });

  const result = await new AuthService({}).provisionStaffAccount({ ...input, role: 'BTC', institutionId: draftSchool });
  assert.equal(result.activationEmailSent, true);
  assert.equal(requests.mock.callCount(), 2);
});

test('editing a pending BTC does not require verification, but explicitly enabling login does', async t => {
  const statements = [];
  const client = {
    async query(sql, values) {
      statements.push({ sql, values });
      return { rows: sql.includes('FOR UPDATE') ? [{ emailVerified: false, isAdmin: false, institutionId: draftSchool, roles: ['BTC'], accountStatus: 'ACTIVE' }] : [] };
    },
    release() {},
  };
  t.mock.method(accountDb, 'getPool', () => ({
    async connect() { return client; },
    async query() { return { rowCount: 1, rows: [{ id: userId, full_name: 'Pending BTC', is_active: false, email_verified: false, roles: ['BTC'] }] }; },
  }));
  const updated = await users.updateUserAdmin(userId, { fullName: 'Pending BTC' });
  assert.equal(updated.isActive, false);
  assert.equal(updated.emailVerified, false);
  const update = statements.find(({ sql }) => sql.startsWith('UPDATE users'));
  assert.match(update.sql, /full_name/);
  assert.doesNotMatch(update.sql, /is_active|account_status/);
  await assert.rejects(users.updateUserAdmin(userId, { accountStatus: 'ACTIVE' }), { code: 'EMAIL_VERIFICATION_REQUIRED' });
});

test('revocation preserves coverage for active schools without trapping draft or pending assignments', async t => {
  let current = { ...user, fullName: 'BTC QA', roles: ['BTC'], institutionId: draftSchool, isActive: true, emailVerified: true };
  let schoolStatus = 'ACTIVE';
  let replacement = false;
  t.mock.method(users, 'findUserById', async () => current);
  t.mock.method(users, 'hasOtherBtcAssignment', async () => replacement);
  const saved = t.mock.method(users, 'updateUserAdmin', async (_id, changes) => ({ ...current, roles: changes.roles }));
  t.mock.method(profiles, 'getAccountProfileData', async () => ({}));
  t.mock.method(mail, 'sendAdminAccountChangeNotification', async () => {});
  const controller = { ...userController, authService: { async validateAssignableInstitution() { return { status: schoolStatus }; } } };
  const request = { params: { id: userId }, body: { roles: ['VIEWER'] }, userContext: input.requestedBy };
  const revoke = () => controller.updateUserById(request, { json() {} }, error => { throw error; });

  await assert.rejects(revoke(), { code: 'LAST_BTC_ASSIGNMENT' });
  assert.equal(saved.mock.callCount(), 0);
  replacement = true;
  await revoke();
  replacement = false;
  schoolStatus = 'DRAFT';
  await revoke();
  schoolStatus = 'SUSPENDED';
  await revoke();
  schoolStatus = 'ACTIVE';
  current = { ...current, isActive: false, emailVerified: false };
  await revoke();
  assert.equal(saved.mock.callCount(), 4);
});
