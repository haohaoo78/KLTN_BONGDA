const assert = require('node:assert/strict');
const test = require('node:test');
const { assertInstitutionEligibleForTournament: check } = require('../dist/services/tournamentService.js');

const internal = { scope: 'SINGLE_INSTITUTION', organizingInstitutionId: 'IUH', allowedInstitutionIds: ['IUH'] };
test('IUH internal cup accepts IUH clubs and rejects clubs from another school', () => {
  assert.doesNotThrow(() => check(internal, 'IUH', 'UNIVERSITY'));
  assert.throws(() => check(internal, 'UEF', 'UNIVERSITY'), { code: 'INSTITUTION_NOT_ALLOWED' });
});
test('a club without a linked school cannot register', () => {
  assert.throws(() => check(internal, null), { code: 'INSTITUTION_REQUIRED' });
});
test('inter-school cup requires both an invited school and an allowed education level', () => {
  const cup = { scope: 'INTER_SCHOOL', allInstitutionsAllowed: false, allowedInstitutionIds: ['IUH', 'UEF', 'TDC'], allowedInstitutionLevels: ['UNIVERSITY'] };
  assert.doesNotThrow(() => check(cup, 'IUH', 'UNIVERSITY'));
  assert.doesNotThrow(() => check(cup, 'UEF', 'UNIVERSITY'));
  assert.throws(() => check(cup, 'HUTECH', 'UNIVERSITY'), { code: 'INSTITUTION_NOT_ALLOWED' });
  assert.throws(() => check(cup, 'TDC', 'COLLEGE'), { code: 'INSTITUTION_NOT_ALLOWED' });
});
test('all schools still respects education level and an empty restricted list admits nobody', () => {
  const cup = { scope: 'INTER_SCHOOL', allInstitutionsAllowed: true, allowedInstitutionIds: [], allowedInstitutionLevels: ['COLLEGE'] };
  assert.doesNotThrow(() => check(cup, 'TDC', 'COLLEGE'));
  assert.throws(() => check(cup, 'IUH', 'UNIVERSITY'), { code: 'INSTITUTION_NOT_ALLOWED' });
  assert.throws(() => check({ ...cup, allInstitutionsAllowed: false }, 'TDC', 'COLLEGE'), { code: 'INSTITUTION_NOT_ALLOWED' });
});
