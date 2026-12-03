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
const { personalLineupLabel, personalInvitationLabel, personalMatchStatus } = load('playerParticipationPresentation.ts');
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
  assert.equal(personalInvitationLabel({status:'ACCEPTED',registration_status:'APPROVED'}), 'Đã xác nhận · hồ sơ đội đã duyệt');
  assert.doesNotMatch(personalInvitationLabel({status:'ACCEPTED',registration_status:'APPROVED'}), /Đủ điều kiện|đội hình|ra sân/);
  assert.match(personalInvitationLabel({status:'ACCEPTED',registration_status:'APPROVAL_REVOKED'}), /không còn được duyệt/);
  assert.match(personalInvitationLabel({status:'INVALIDATED',registration_status:'APPROVED'}), /không còn hiệu lực/);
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
