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
const { groupPublicSchedule, nearestPublicMatchDay } = load('scheduleGroups.ts');
test('schedule separates local days before tournaments even when dates are interleaved', () => {
  const matches = [
    { id: '1', tournamentId: 'a', matchDate: '2026-11-28T16:00:00Z' },
    { id: '2', tournamentId: 'b', matchDate: '2026-11-28T16:30:00Z' },
    { id: '3', tournamentId: 'a', matchDate: '2026-11-28T17:15:00Z' },
    { id: '4', tournamentId: 'a', matchDate: '2026-11-28T16:45:00Z' },
  ];
  const groups = groupPublicSchedule(matches);
  assert.deepEqual(groups.map(([day]) => day), ['2026-11-28', '2026-11-29']);
  assert.deepEqual([...groups[0][1]].map(([id, fixtures]) => [id, fixtures.map(match => match.id)]), [['a',['1','4']], ['b',['2']]]);
  assert.deepEqual(groups[1][1].get('a').map(match => match.id), ['3']);
  assert.deepEqual(matches.map(match => match.id), ['1', '2', '3', '4']);
});
test('empty schedules remain empty, missing dates have an explicit group', () => {
  assert.deepEqual(groupPublicSchedule([]), []);
  const [group] = groupPublicSchedule([{ id: '1', tournamentId: 'a', matchDate: null }]);
  assert.equal(group[0], '');
});

test('nearest schedule day uses Vietnam time and prefers the later date on a tie', () => {
  const matches = [{ matchDate: '2026-12-05T16:00:00Z' }, { matchDate: null }, { matchDate: '2026-12-07T16:59:00Z' }];
  assert.equal(nearestPublicMatchDay(matches, Date.parse('2026-12-05T18:01:00Z')), '2026-12-07');
  assert.equal(nearestPublicMatchDay(matches, Date.parse('2026-12-07T19:01:00Z')), '2026-12-07');
  assert.equal(nearestPublicMatchDay([], Date.now()), '');
});

const { registrationTask, registrationLabels, invitationOpen } = load('actorTaskPresentation.ts');
const { personalInvitationLabel } = load('playerParticipationPresentation.ts');
const openTournament = { status: 'OPEN_REGISTRATION', registrationPeriods: [{ startDate: '2026-12-01', endDate: '2026-12-09' }] };
test('captain tasks keep registration, supplement and roster milestones distinct', () => {
  const now = Date.parse('2026-12-09T14:00:00Z');
  const supplement = { status: 'NEEDS_SUPPLEMENT', supplementDeadline: '2026-12-09T16:00:00Z' };
  const task = registrationTask(supplement, openTournament, now);
  assert.equal(task.owner, 'Đội trưởng');
  assert.equal(task.priority, 0);
  assert.deepEqual(task.deadlines.map(d => d.at), ['2026-12-09T23:59:59.999+07:00', supplement.supplementDeadline]);
  assert.notEqual(registrationLabels.REVISION_REQUIRED, registrationLabels.NEEDS_SUPPLEMENT);
  assert.equal(registrationTask(supplement, openTournament, Date.parse(supplement.supplementDeadline)).action, 'Xem phản hồi BTC');
  assert.equal(registrationTask({...supplement, supplementSubmissionCount:3}, openTournament, now).action, 'Xem phản hồi BTC');
  assert.equal(registrationTask(supplement, {...openTournament, status:'REGISTRATION_CLOSED'}, now).action, 'Xem phản hồi BTC');
  assert.equal(registrationTask({status:'APPROVED'}, {status:'ROSTER_LOCKED'}, now).tab, 'matches');
  assert.equal(registrationTask({status:'WITHDRAWN'}, {status:'COMPLETED'}, now).action, 'Xem chi tiết');
});
test('invitation priority requires an open deadline and a server-authorized response', () => {
  const now = Date.parse('2026-12-09T10:00:00Z');
  const pending = {status:'PENDING',expires_at:'2026-12-09T11:00:00Z',can_accept:true,can_decline:true};
  assert(invitationOpen(pending, now));
  assert(!invitationOpen(pending, Date.parse(pending.expires_at)));
  assert(!invitationOpen({...pending, can_accept:false, can_decline:false}, now));
  assert(!invitationOpen({...pending, status:'WITHDRAWN'}, now));
  assert.notEqual(personalInvitationLabel({status:'ACCEPTED',registration_status:'PENDING'}), personalInvitationLabel({status:'ACCEPTED',registration_status:'APPROVED',in_approved_roster:false}));
  assert.match(personalInvitationLabel({status:'ACCEPTED',registration_status:'APPROVED',in_approved_roster:true}),/danh sách dự giải chính thức/);
});

test('all registration states give a distinct status label and a next step', () => {
  const now = Date.parse('2026-12-09T10:00:00Z');
  const states = ['PENDING','APPROVED','REJECTED','APPROVAL_REVOKED','REVISION_REQUIRED','NEEDS_SUPPLEMENT','WITHDRAWN','WAITLIST','CONFLICT_ADJUSTMENT_REQUIRED'];
  assert.equal(new Set(states.map(status => registrationLabels[status])).size, states.length);
  for (const status of states) {
    const task = registrationTask({status}, openTournament, now);
    assert.ok(task.action && task.owner && task.next, status);
  }
  const review = {status:'OPEN',responseDeadline:'2026-12-09T11:00:00Z'};
  assert.equal(registrationTask({status:'APPROVED'}, openTournament, now, [review]).priority, 0);
  assert.equal(registrationTask({status:'APPROVED'}, openTournament, Date.parse(review.responseDeadline), [review]).priority, 1);
});
