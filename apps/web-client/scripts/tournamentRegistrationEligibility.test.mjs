import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
const require = createRequire(import.meta.url);
const ts = require('typescript');
const source = readFileSync(new URL('../src/utils/tournamentRegistrationEligibility.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
const module = { exports: {} };
new Function('exports', compiled)(module.exports);
const { findEligibleRegistrationTeam: findTeam } = module.exports;
const iuh = { id: 'iuh-club', institutionId: 'IUH' };
const uef = { id: 'uef-club', institutionId: 'UEF' };
const options = {
  IUH: [{ tournament: { id: 'iuh-cup' }, eligible: true }, { tournament: { id: 'restricted-cup' }, eligible: false }],
  UEF: [{ tournament: { id: 'iuh-cup' }, eligible: false }, { tournament: { id: 'restricted-cup' }, eligible: true }],
};
test('IUH registration is offered only for an IUH managed club', () => {
  assert.equal(findTeam('iuh-cup', [iuh], options)?.id, iuh.id);
  assert.equal(findTeam('iuh-cup', [uef], options), undefined);
});
test('a captain managing multiple clubs opens the eligible club, not the first club', () => {
  assert.equal(findTeam('iuh-cup', [uef, iuh], options)?.id, iuh.id);
  assert.equal(findTeam('restricted-cup', [iuh, uef], options)?.id, uef.id);
});
test('missing eligibility, no managed teams and unlinked schools never enable registration', () => {
  assert.equal(findTeam('iuh-cup', [iuh], {}), undefined);
  assert.equal(findTeam('iuh-cup', [], options), undefined);
  assert.equal(findTeam('iuh-cup', [{ id: 'club', institutionId: null }], options), undefined);
  assert.equal(findTeam('unknown-cup', [iuh], options), undefined);
});
