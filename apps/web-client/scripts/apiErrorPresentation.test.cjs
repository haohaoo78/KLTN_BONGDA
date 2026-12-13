const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

const source = fs.readFileSync(path.join(__dirname, '../src/api/client.ts'), 'utf8')
  .replace('import.meta.env.VITE_API_BASE', 'undefined');
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;
const mod = { exports: {} };
new Function('exports', 'module', compiled)(mod.exports, mod);

test('event-chain business rejection shows the authoritative reason; stale conflicts keep retry guidance', async () => {
  const originalFetch = global.fetch;
  try {
    for (const [code, message, expected] of [
      ['EVENT_CHAIN_INVALID', 'Chưa đủ điều kiện bổ sung người sau truất quyền theo bộ luật.', 'Chưa đủ điều kiện bổ sung người sau truất quyền theo bộ luật.'],
      ['EVENT_PERIOD_EXPIRED', 'Thời gian thi đấu thực tế của hiệp đã hết.', 'Thời gian thi đấu thực tế của hiệp đã hết.'],
      ['STALE_VERSION', 'Version mismatch', 'Dữ liệu đã thay đổi hoặc bị xung đột. Hãy tải lại rồi thử lại.'],
    ]) {
      global.fetch = async () => new Response(JSON.stringify({ error: { code, message } }), { status: 409 });
      await assert.rejects(mod.exports.apiFetch('/match-events'), error => {
        assert.equal(error.code, code);
        assert.equal(error.status, 409);
        assert.equal(error.message, expected);
        return true;
      });
    }
  } finally {
    global.fetch = originalFetch;
  }
});

test('withdrawal decision explains stage and team-count rules instead of advising a retry', async t => {
  const response = (code) => new Response(JSON.stringify({ error: { code } }), { status: 409 });
  const fetch = t.mock.method(global, 'fetch', async () => response('WITHDRAWAL_REQUIRES_COMPETITION_CHANGE_WORKFLOW'));
  await assert.rejects(mod.exports.apiFetch('/withdrawal-requests/example/decision'), /bốc thăm, bảng đấu hoặc lịch thi đấu/);
  fetch.mock.mockImplementation(async () => response('MINIMUM_TEAMS_NOT_MET'));
  await assert.rejects(mod.exports.apiFetch('/withdrawal-requests/example/decision'), /thấp hơn mức tối thiểu/);
  fetch.mock.mockImplementation(async () => new Response(JSON.stringify({
    error: { code: 'MINIMUM_TEAMS_NOT_MET', details: { remainingApprovedTeams: 3, minimumTeams: 4 } },
  }), { status: 409 }));
  await assert.rejects(mod.exports.apiFetch('/withdrawal-requests/example/decision'), /còn 3 đội đã duyệt; điều lệ yêu cầu tối thiểu 4 đội/);
  fetch.mock.mockImplementation(async () => new Response(JSON.stringify({
    error: { code: 'WITHDRAWAL_LOCAL_SYNC_PENDING' },
  }), { status: 503 }));
  await assert.rejects(mod.exports.apiFetch('/withdrawal-requests/example/decision'), /Tiếp tục áp dụng quyết định/);
});
