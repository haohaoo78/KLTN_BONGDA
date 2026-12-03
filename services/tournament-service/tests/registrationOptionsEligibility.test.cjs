const assert = require('node:assert/strict');
const test = require('node:test');

test('registration options use effective tournament time and retain school restrictions', async (t) => {
  const service = require('../dist/services/tournamentService.js');
  const time = require('../dist/services/tournamentTime.js');
  const { tournamentController } = require('../dist/controllers/tournamentController.js');
  const { config } = require('../dist/config.js');
  const schoolId = '10000000-0000-4000-8000-000000000001';
  const otherSchool = '10000000-0000-4000-8000-000000000002';
  const cups = [schoolId, otherSchool].map((school, index) => ({
    id: `cup-${index}`, scope: 'SINGLE_INSTITUTION', allowedInstitutionIds: [school],
    status: 'OPEN_REGISTRATION', registrationPeriods: [{ startDate: '2099-01-01', endDate: '2101-01-01' }],
  }));
  t.mock.method(service, 'getTournaments', async () => ({ items: cups }));
  t.mock.method(service, 'getTournament', async (id) => cups.find(cup => cup.id === id));
  t.mock.method(time, 'tournamentNow', async () => new Date('2100-01-01'));
  t.mock.method(globalThis, 'fetch', async (url) => ({ ok: true, json: async () => String(url).includes('/participation')
    ? { institution: { institutionType: 'UNIVERSITY' } } : { counts: [] } }));
  const savedKey = config.internalApiKey;
  config.internalApiKey = 'test-only-key';
  try {
    let payload;
    let failure;
    await tournamentController.listRegistrationOptions({ userRoles: ['TEAM_CAPTAIN'], query: { institutionId: schoolId } },
      { json: body => { payload = body; } }, error => { failure = error; });
    assert.equal(failure, undefined);
    assert.equal(payload.options[0].eligible, true);
    assert.equal(payload.options[1].eligible, false);
    assert.match(payload.options[1].ineligibilityReason, /phạm vi giải/);
    let denied;
    await tournamentController.listRegistrationOptions({ userRoles: ['PLAYER'], query: { institutionId: schoolId } }, {}, error => { denied = error; });
    assert.equal(denied?.status, 403);
  } finally { config.internalApiKey = savedKey; }
});
