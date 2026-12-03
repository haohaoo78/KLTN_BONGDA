const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
function load(file) {
  const source = readFileSync(path.join(__dirname, '../src/components', file), 'utf8');
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const mod = { exports: {} };
  new Function('exports', 'module', compiled)(mod.exports, mod);
  return mod.exports;
}
const { accountNavigation, canOpenSection, roleForPath, isKnownSection } = load('accountNavigation.ts');
const ids = (role, roles = [role]) => accountNavigation(role, roles).flatMap(group => group.items.map(item => item.id));
test('personal role requests stay available to captain, player and viewer', () => {
  for (const role of ['TEAM_CAPTAIN', 'PLAYER', 'VIEWER']) assert.ok(ids(role).includes('roleApplications'));
});
test('admin review entry never implies organization or team management', () => {
  assert.ok(ids('ADMIN').includes('roleApplications'));
  for (const section of ['managedTournaments', 'myTeams', 'teamRequests', 'refereeReports']) assert.equal(canOpenSection(section, ['ADMIN']), false);
  assert.equal(canOpenSection('managedTournaments', ['ADMIN', 'BTC']), false);
});
test('captain, player and referee do not share operational entries', () => {
  assert.equal(canOpenSection('myTeamTournaments', ['PLAYER']), false);
  assert.equal(canOpenSection('teamRequests', ['PLAYER']), false);
  assert.equal(canOpenSection('refereeReports', ['TEAM_CAPTAIN']), false);
  assert.equal(canOpenSection('managedTournaments', ['REFEREE']), false);
  assert.ok(ids('REFEREE').includes('tournaments'));
  assert.ok(ids('REFEREE').includes('matches'));
  assert.ok(!ids('REFEREE').includes('teams'));
});
test('multi-role navigation honors only actual granted roles and valid landing paths', () => {
  assert.equal(roleForPath('/player', ['TEAM_CAPTAIN', 'PLAYER', 'VIEWER']), 'PLAYER');
  assert.equal(roleForPath('/team', ['TEAM_CAPTAIN', 'PLAYER']), 'TEAM_CAPTAIN');
  assert.equal(roleForPath('/btc', ['PLAYER']), 'PLAYER');
  assert.equal(roleForPath('/referee/reports', ['VIEWER', 'REFEREE']), 'REFEREE');
  assert.equal(canOpenSection('myTeamTournaments', ['PLAYER', 'TEAM_CAPTAIN']), true);
});
test('reload validation recognizes admin and private sections but rejects unknown input', () => {
  for (const section of ['accounts', 'institutions', 'managedTournaments', 'myTeams', 'playerRequests']) assert.ok(isKnownSection(section));
  for (const section of [null, '', 'arbitrary', 'createTournament', 'ADMIN']) assert.equal(isKnownSection(section), false);
});
const { groupPublicSchedule } = load('scheduleGroups.ts');
test('schedule separates tournaments before days even when dates are interleaved', () => {
  const matches = [
    { id: '1', tournamentId: 'a', matchDate: '2026-11-28T16:00:00Z' },
    { id: '2', tournamentId: 'b', matchDate: '2026-11-28T16:30:00Z' },
    { id: '3', tournamentId: 'a', matchDate: '2026-11-28T17:15:00Z' },
    { id: '4', tournamentId: 'a', matchDate: '2026-11-28T16:45:00Z' },
  ];
  const groups = groupPublicSchedule(matches);
  assert.deepEqual(groups.map(group => group.tournamentId), ['a', 'b']);
  assert.deepEqual(groups[0].days.map(day => day.matches.map(match => match.id)), [['1', '4'], ['3']]);
  assert.match(groups[0].days[1].label, /29\/11\/2026/);
  assert.deepEqual(matches.map(match => match.id), ['1', '2', '3', '4']);
});
test('empty schedules remain empty, missing dates have an explicit group', () => {
  assert.deepEqual(groupPublicSchedule([]), []);
  const [group] = groupPublicSchedule([{ id: '1', tournamentId: 'a', matchDate: null }]);
  assert.equal(group.days[0].label, 'Chưa xếp ngày');
});
