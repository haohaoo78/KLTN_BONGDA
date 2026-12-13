const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
function load(file) {
  const source = readFileSync(path.join(__dirname, '../src/components', file), 'utf8');
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  const mod = { exports: {} };
  new Function('require', 'exports', 'module', compiled)(require, mod.exports, mod);
  return mod.exports;
}
const { officialRosterMembership, personalLineupLabel, personalInvitationLabel, personalMatchStatus, personalRosterLabel } = load('playerParticipationPresentation.ts');
const { participationGuidance } = load('ActorWorkspaceParts.tsx');

test('missing or opponent-only lineups never claim a player was omitted', () => {
  assert.equal(personalLineupLabel(null, 'own', 'me'), 'Chưa xác minh được đội hình');
  assert.equal(personalLineupLabel({lineups:[]}, 'own', 'me'), 'Chưa có đội hình công khai của đội');
  assert.equal(personalLineupLabel({lineups:[{teamId:'opponent',playerId:'other',isStarting:true}]}, 'own', 'me'), 'Chưa có đội hình công khai của đội');
});
test('only this team and this player determine published selection', () => {
  const lineups = [{teamId:'own',playerId:'me',isStarting:true}, {teamId:'own',playerId:'reserve',isStarting:false}];
  assert.equal(personalLineupLabel({lineups}, 'own', 'me'), 'Có tên trong đội hình xuất phát');
  assert.equal(personalLineupLabel({lineups}, 'own', 'reserve'), 'Có tên trong danh sách dự bị');
  assert.equal(personalLineupLabel({lineups}, 'own', 'absent'), 'Không có tên trong đội hình trận');
  assert.deepEqual(lineups.map(row=>row.playerId), ['me','reserve']);
});
test('accepting an invitation and approving a team do not prove official roster or match selection', () => {
  const approved = {status:'ACCEPTED',registration_status:'APPROVED'};
  const cases = [
    [undefined, 'Chưa xác minh được tên bạn trong danh sách dự giải chính thức'],
    [false, 'Bạn chưa có tên trong danh sách dự giải chính thức'],
    [true, 'Bạn có tên trong danh sách dự giải chính thức'],
  ];
  for (const [in_approved_roster, expected] of cases) {
    const invitation = {...approved, in_approved_roster};
    assert.equal(officialRosterMembership(invitation), in_approved_roster);
    assert.equal(personalRosterLabel(invitation), expected);
    assert.equal(personalInvitationLabel(invitation), expected);
    assert.doesNotMatch(expected, /Đủ điều kiện|đội hình|ra sân/);
  }
  assert.match(personalInvitationLabel({status:'ACCEPTED',registration_status:'APPROVAL_REVOKED'}), /không còn được duyệt/);
  assert.match(personalInvitationLabel({status:'INVALIDATED',registration_status:'APPROVED'}), /không còn hiệu lực/);
});
test('a stale roster flag cannot make a withdrawn invitation or a supplement request official', () => {
  const invitation = {status:'ACCEPTED',in_approved_roster:true};
  assert.equal(officialRosterMembership({...invitation, registration_status:'NEEDS_SUPPLEMENT'}), false);
  assert.equal(officialRosterMembership({...invitation, status:'WITHDRAWN', registration_status:'APPROVED'}), false);
  assert.match(personalRosterLabel({...invitation, registration_status:'NEEDS_SUPPLEMENT'}), /chưa được BTC duyệt/);
  assert.match(personalInvitationLabel({...invitation, registration_status:'APPROVAL_REVOKED'}), /không còn được duyệt/);
  assert.match(personalRosterLabel({...invitation, status:'WITHDRAWN', registration_status:'APPROVED'}), /chưa có xác nhận tham gia còn hiệu lực/);
});
test('work guidance respects invitation, registration and tournament states without granting actions', () => {
  assert.equal(participationGuidance('APPROVED','PENDING','IN_PROGRESS').waiting, 'Cầu thủ');
  assert.equal(participationGuidance('PENDING','ACCEPTED').waiting, 'Ban tổ chức');
  assert.equal(participationGuidance('NEEDS_SUPPLEMENT').waiting, 'Đội trưởng');
  assert.match(participationGuidance('APPROVAL_REVOKED').title, /thu hồi/);
  assert.equal(participationGuidance('APPROVED','ACCEPTED','COMPLETED').title, 'Giải đã kết thúc');
  assert.equal(participationGuidance('APPROVED','WITHDRAWN','IN_PROGRESS').title, 'Đã rút xác nhận');
});
test('finishing on the pitch does not imply an official result and postponed matches stay explicit', () => {
  assert.equal(personalMatchStatus('FINISHED',false), 'Kết thúc trên sân · chưa có kết quả chính thức');
  assert.equal(personalMatchStatus('FINISHED',true), 'Kết quả chính thức');
  assert.equal(personalMatchStatus('IN_PROGRESS',false), 'Đang thi đấu');
  assert.equal(personalMatchStatus('POSTPONED',false), 'Trận tạm hoãn');
  assert.equal(personalMatchStatus('CANCELLED',false), 'Trận đã hủy');
});
