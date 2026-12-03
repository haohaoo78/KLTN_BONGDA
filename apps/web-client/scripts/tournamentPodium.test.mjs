import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url), ts = require('typescript');
const compile = (file, imports = require) => {
  const module = { exports: {} };
  const js = ts.transpileModule(readFileSync(new URL(file, import.meta.url), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  new Function('require', 'module', 'exports', js)(imports, module, module.exports);
  return module.exports;
};
const podium = compile('../src/utils/tournamentPodium.ts');
const { officialThirdPlaceTeamId: winner } = podium;
const bronze = () => ({ slotType: 'THIRD_PLACE', matchId: 'bronze', homeTeamId: 'T03', awayTeamId: 'T07', winnerTeamId: 'T03', roundNumber: 3, position: 2 });
const approved = () => ({ id: 'result-bronze', matchId: 'bronze', status: 'APPROVED', homeScore: 2, awayScore: 0 });

test('public result and BTC operations DTOs identify the same official bronze winner', () => {
  assert.equal(winner(bronze(), approved()), 'T03');
  assert.equal(winner(bronze(), { id: 'bronze', status: 'VERIFIED', resultStatus: 'APPROVED', winnerTeamId: 'T03' }), 'T03');
});
test('pending, rejected and withdrawn results never publish a cached bronze winner', () => {
  for (const status of ['PENDING', 'REJECTED', 'VOIDED', null]) assert.equal(winner(bronze(), { ...approved(), status }), null);
  assert.equal(winner(bronze(), undefined), null);
});
test('uses the canonical away or penalty winner rather than deriving a team from scores', () => {
  assert.equal(winner({ ...bronze(), winnerTeamId: 'T07' }, { ...approved(), homeScore: 1, awayScore: 1, homePenaltyScore: 3, awayPenaltyScore: 4 }), 'T07');
  assert.equal(winner({ ...bronze(), winnerTeamId: null }, approved()), null);
});
test('only the exact bronze fixture and a participating winner are accepted', () => {
  assert.equal(winner(bronze(), { ...approved(), matchId: 'final' }), null);
  assert.equal(winner({ ...bronze(), slotType: 'MATCH' }, approved()), null);
  assert.equal(winner({ ...bronze(), winnerTeamId: 'other' }, approved()), null);
  assert.equal(winner(null, approved()), null);
});
test('conflicting official sources stay unresolved', () => {
  assert.equal(winner(bronze(), { id: 'bronze', resultStatus: 'APPROVED', winnerTeamId: 'T07' }), null);
});
test('preserves the existing resolved administrative forfeit contract', () => {
  assert.equal(winner(bronze(), { id: 'bronze', forfeit: true, resolved: true, winnerTeamId: 'T03' }), 'T03');
  assert.equal(winner(bronze(), { id: 'bronze', forfeit: true, resolved: false, winnerTeamId: 'T03' }), null);
});

const { PublicTournamentRecap } = compile('../src/components/PublicTournamentRecap.tsx', name => {
  if (name === '../utils/tournamentPodium') return podium;
  if (name === '../utils/officialFixtureViewState') return { buildOfficialFixturePresentation: () => null };
  if (name === './DrawDemoFixtureWorkspace') return { DrawDemoFixtureWorkspace: () => null };
  if (name === './TournamentStandingsTable') return { TournamentStandingsTable: () => null };
  if (name === './ProfileLink') return compile('../src/components/ProfileLink.tsx');
  if (name === './TournamentStatisticsPanel') return {TournamentStatisticsPanel:()=>null};
  return require(name);
});
const React = require('react'), { renderToStaticMarkup } = require('react-dom/server');
const props = () => ({
  tournament: { id: 'tour', name: 'Cup', status: 'IN_PROGRESS', competitionFormat: 'KNOCKOUT' },
  draw: null, fixtures: { stages: [], bracket: [{ ...bronze(), slotType: 'MATCH', matchId: 'final', position: 1, winnerTeamId: null }, bronze()] },
  fixtureStandings: null,
  teams: [{ id: 'T03', name: 'IUH Điện – Điện tử' }, { id: 'T07', name: 'IUH Công nghệ hóa học' }],
  results: new Map([['bronze', approved()]]), loading: false, error: null,
});
const render = p => renderToStaticMarkup(React.createElement(PublicTournamentRecap, p));
const thirdPlaceText = html => html.match(/<article><span>Hạng ba<\/span><strong>(.*?)<\/strong>/)?.[1]?.replace(/<[^>]+>/g,'');
for (const competitionFormat of ['KNOCKOUT', 'GROUP_AND_KNOCKOUT']) test(`recap renders bronze before the final in ${competitionFormat}`, () => {
  const p = props(); p.tournament.competitionFormat = competitionFormat;
  const html = render(p);
  assert.equal(thirdPlaceText(html), 'IUH Điện – Điện tử');
  assert(html.includes('CHƯA CÔNG BỐ ĐỘI VÔ ĐỊCH'));
  assert(html.includes('Chờ kết quả chung cuộc'));
});
test('recap still waits for the official bronze result and hides absent bronze fixtures', () => {
  const p = props(); p.results.clear(); assert.equal(thirdPlaceText(render(p)), 'Chờ trận tranh hạng ba');
  p.fixtures.bracket = p.fixtures.bracket.filter(s => s.slotType !== 'THIRD_PLACE');
  assert.equal(thirdPlaceText(render(p)), undefined);
});
test('round-robin third place remains dependent on the official final standings', () => {
  const p = props(); p.tournament.competitionFormat = 'ROUND_ROBIN';
  p.fixtureStandings = { groups: [{ groupId: 'all', name: 'BXH', complete: true, championTeamId: 'T01', standings: [{ teamId: 'T01', groupRank: 1 }, { teamId: 'T02', groupRank: 2 }, { teamId: 'T03', groupRank: 3 }] }] };
  assert.equal(thirdPlaceText(render(p)), 'Chờ kết quả chung cuộc');
  p.tournament.status = 'COMPLETED'; assert.equal(thirdPlaceText(render(p)), 'IUH Điện – Điện tử');
});
