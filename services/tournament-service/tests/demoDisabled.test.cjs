const test = require('node:test'), assert = require('node:assert/strict');
const { config } = require('../dist/config');
const { getDrawTestConfiguration, resetDrawTestConfiguration, saveDrawTestConfiguration } = require('../dist/services/drawTestConfigurationService');
const { loadDrawTestSnapshot, storeDrawTestSnapshot, removeDrawTestSnapshot, loadPublicDrawTestSnapshot, loadInternalPublishedDrawTestSnapshot } = require('../dist/services/drawTestSnapshotService');
const { advanceTournamentDemoTime, tournamentDemoWorkspace } = require('../dist/services/tournamentDemoTimeService');
const { withTournamentDemoTime, persistedDemoTimeReadable } = require('../dist/services/tournamentTime');

test('Demo off rejects every draw snapshot/configuration API before touching storage', async () => {
  config.nodeEnv = 'test'; config.demoTimeEnabled = false;
  for (const call of [
    () => resetDrawTestConfiguration('unused'),
    () => saveDrawTestConfiguration('unused', {}, 'actor'), () => loadDrawTestSnapshot('unused'),
    () => storeDrawTestSnapshot('unused', {}, 'actor', 0), () => removeDrawTestSnapshot('unused'),
    () => loadPublicDrawTestSnapshot('unused'), () => loadInternalPublishedDrawTestSnapshot('unused'),
  ]) await assert.rejects(call, { code: 'NOT_FOUND' });
  assert.deepEqual(await getDrawTestConfiguration('unused'), { enabled: false, config: null, defaults: null });
  await assert.rejects(() => advanceTournamentDemoTime('unused', 'actor', 'REGISTRATION_OPEN', 0), { code: 'DEMO_TIME_DISABLED' });
  assert.deepEqual(await tournamentDemoWorkspace('unused'), { available: false });
});
test('Demo off removes stale client offset metadata while preserving the input and database', async () => {
  config.nodeEnv = 'development'; config.demoTimeEnabled = false;
  const input = [{ id: 'unused', name: 'Kept', demoTimeOffsetMilliseconds: 90000 }], before = structuredClone(input);
  assert.equal(persistedDemoTimeReadable(), false);
  assert.deepEqual(await withTournamentDemoTime(input), [{ id: 'unused', name: 'Kept' }]);
  assert.deepEqual(input, before);
});
