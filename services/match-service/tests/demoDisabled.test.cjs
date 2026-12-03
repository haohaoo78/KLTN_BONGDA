const test = require('node:test'), assert = require('node:assert/strict');
process.env.DATABASE_URL = 'postgresql://unused@127.0.0.1:1/demo_unit';
process.env.SCHEDULING_DATABASE_URL = process.env.DATABASE_URL;
const { config } = require('../dist/config');
const { schedulingEngineController } = require('../dist/scheduling/controllers/schedulingEngineController');
const { resourcePresetController } = require('../dist/scheduling/controllers/resourcePresetController');
const { matchDemoTimeController } = require('../dist/controllers/matchDemoTimeController');

test('Demo off rejects schedule test controls and match time APIs before storage or calculations', async () => {
  config.nodeEnv = 'test'; config.matchDemoModeEnabled = false; config.schedulingTestApiEnabled = true;
  const req = { params: { matchId: '7dca54fe-7207-4ccd-af70-b310db813637', tournamentId: 'unused' }, body: {}, query: {}, userId: 'actor' };
  const res = { json() { throw Error('Disabled API returned success'); } };
  const reject = async (fn, code) => { let error; await fn(req, res, value => { error = value; }); assert.equal(error?.code, code); };
  for (const key of ['validate', 'validateSimulation', 'publicTestState', 'testState', 'saveTestState', 'resetTestState', 'publishTestSchedule', 'reopenPublishedTestSchedule', 'resourceImpact', 'setupAnalysis', 'manualCandidates', 'automaticPreview', 'refereePreview']) {
    assert.equal(typeof schedulingEngineController[key], 'function', key);
    await reject(schedulingEngineController[key], 'NOT_FOUND');
  }
  await reject(resourcePresetController.get, 'NOT_FOUND');
  await reject(resourcePresetController.save, 'NOT_FOUND');
  await reject(matchDemoTimeController.get, 'DEMO_TIME_DISABLED');
  await reject(matchDemoTimeController.change, 'DEMO_TIME_DISABLED');
});
