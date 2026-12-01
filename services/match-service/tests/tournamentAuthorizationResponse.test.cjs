const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const source = fs.readFileSync(path.join(__dirname, '../src/scheduling/authorization.ts'), 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
class AppError extends Error {
  constructor(status, message, code) { super(message); this.status = status; this.code = code; }
}
const mod = { exports: {} };
new Function('require', 'module', 'exports', compiled)(name => {
  if (name === './lib/errors') return { AppError };
  if (name === '../config') return { config: { internalApiKey: 'unit-only', tournamentServiceUrl: 'http://unit.invalid' } };
  return {};
}, mod, mod.exports);

test('tournament management authorization preserves hidden-scope 404 and explicit 403', async () => {
  const original = global.fetch;
  try {
    for (const [status, code] of [[404, 'TOURNAMENT_NOT_FOUND'], [403, 'FORBIDDEN'], [500, 'UPSTREAM_ERROR']]) {
      global.fetch = async () => new Response(null, { status });
      await assert.rejects(mod.exports.assertCanManageTournament({ userRoles: ['BTC'], userId: 'organizer' }, 'tournament'), error => {
        assert.equal(error.status, status === 500 ? 502 : status);
        assert.equal(error.code, code);
        return true;
      });
    }
    global.fetch = async () => new Response(null, { status: 204 });
    await mod.exports.assertCanManageTournament({ userRoles: ['BTC'], userId: 'organizer' }, 'tournament');
  } finally { global.fetch = original; }
});

test('non-organizer roles are refused before contacting the upstream service', async () => {
  const original = global.fetch;
  let called = false;
  global.fetch = async () => { called = true; throw new Error('Unexpected call'); };
  try {
    await assert.rejects(mod.exports.assertCanManageTournament({ userRoles: ['REFEREE'], userId: 'referee' }, 'tournament'), error => error.status === 403);
    assert.equal(called, false);
  } finally { global.fetch = original; }
});
