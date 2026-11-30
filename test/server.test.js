'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { start, post, fakeGroq, TEST_KEY, EXPLAIN_OK, closeAll } = require('./helpers');
test.after(closeAll);

const goodExplain = { language: 'hi', text: 'Dawai khane ke baad leni hai, saat din baad aana hai.' };
const pts = [
  { id: 1, original: 'take medicine after food', simple: 'Take your medicine after you eat.' },
  { id: 2, original: 'come back in 7 days', simple: 'Come back after 7 days.' },
];

test('health: reports AI not configured and never leaks a key', async () => {
  const s = await start({});
  const r = await fetch(s.base + '/api/health');
  const j = await r.json();
  assert.equal(r.status, 200);
  assert.equal(j.ok, true);
  assert.equal(j.aiConfigured, false);
  assert.equal(j.model, 'openai/gpt-oss-120b');
  assert.ok(!JSON.stringify(j).toLowerCase().includes('key'));
  await s.close();
});

test('health: placeholder key from .env.example counts as NOT configured', async () => {
  const s = await start({ GROQ_API_KEY: 'your_groq_api_key_here' });
  assert.equal((await (await fetch(s.base + '/api/health')).json()).aiConfigured, false);
  await s.close();
});

test('explain/check: 503 not_configured when no key (no fake answers)', async () => {
  const s = await start({});
  let r = await post(s.base, '/api/explain', goodExplain);
  assert.equal(r.status, 503);
  assert.equal((await r.json()).error.code, 'not_configured');
  r = await post(s.base, '/api/check', { language: 'en', points: pts, answer: 'take medicine' });
  assert.equal(r.status, 503);
  await s.close();
});

test('validation rejects bad input with 400/413/415', async () => {
  const s = await start({ GROQ_API_KEY: TEST_KEY }, fakeGroq([EXPLAIN_OK]));
  assert.equal((await post(s.base, '/api/explain', { language: 'xx', text: 'long enough text here' })).status, 400);
  assert.equal((await post(s.base, '/api/explain', { language: 'en', text: 'hi' })).status, 400);
  assert.equal((await post(s.base, '/api/explain', { language: 'en', text: 'a'.repeat(2001) })).status, 400);
  assert.equal((await post(s.base, '/api/explain', 'not json')).status, 400);
  assert.equal((await post(s.base, '/api/check', { language: 'en', points: [], answer: 'abc' })).status, 400);
  assert.equal((await post(s.base, '/api/check', { language: 'en', points: [{ id: 1, original: 'a', simple: 'b' }, { id: 1, original: 'a', simple: 'b' }], answer: 'abc' })).status, 400);
  const bad = await fetch(s.base + '/api/explain', { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: 'x' });
  assert.equal(bad.status, 415);
  const big = await post(s.base, '/api/explain', JSON.stringify({ language: 'en', text: 'x'.repeat(40000) }));
  assert.equal(big.status, 413);
  await s.close();
});

test('explain: sends the right request to Groq and returns cleaned JSON', async () => {
  const f = fakeGroq(['```json\n' + EXPLAIN_OK + '\n```']);
  const s = await start({ GROQ_API_KEY: TEST_KEY }, f);
  const r = await post(s.base, '/api/explain', goodExplain);
  const j = await r.json();
  assert.equal(r.status, 200);
  assert.equal(j.points.length, 2);
  assert.equal(j.title, 'Doctor visit');
  const c = f.calls[0];
  assert.equal(c.url, 'https://api.groq.com/openai/v1/chat/completions');
  assert.equal(c.opts.headers.Authorization, `Bearer ${TEST_KEY}`);
  assert.equal(c.body.model, 'openai/gpt-oss-120b');
  assert.equal(c.body.reasoning_effort, 'low');
  assert.equal(c.body.max_completion_tokens, 4096);
  assert.equal(c.body.messages[0].role, 'system');
  assert.match(c.body.messages[0].content, /Never add advice, doses/);
  assert.match(c.body.messages[1].content, /Hindi/);
  assert.ok(!JSON.stringify(j).includes(TEST_KEY), 'key must never appear in a response');
  await s.close();
});

test('model and reasoning effort are configurable', async () => {
  const f = fakeGroq([EXPLAIN_OK]);
  const s = await start({ GROQ_API_KEY: TEST_KEY, GROQ_MODEL: 'openai/gpt-oss-20b', GROQ_REASONING_EFFORT: 'none' }, f);
  await post(s.base, '/api/explain', goodExplain);
  assert.equal(f.calls[0].body.model, 'openai/gpt-oss-20b');
  assert.equal('reasoning_effort' in f.calls[0].body, false);
  await s.close();
});

test('explain: retries once when the AI answer is not valid JSON', async () => {
  const f = fakeGroq(['sorry, here you go', EXPLAIN_OK]);
  const s = await start({ GROQ_API_KEY: TEST_KEY }, f);
  const r = await post(s.base, '/api/explain', goodExplain);
  assert.equal(r.status, 200);
  assert.equal(f.calls.length, 2);
  await s.close();
});

test('explain: 502 bad_output when the AI keeps giving unusable answers', async () => {
  const f = fakeGroq([JSON.stringify({ points: [] })]);
  const s = await start({ GROQ_API_KEY: TEST_KEY }, f);
  const r = await post(s.base, '/api/explain', goodExplain);
  assert.equal(r.status, 502);
  assert.equal((await r.json()).error.code, 'bad_output');
  assert.equal(f.calls.length, 2);
  await s.close();
});

test('check: returns one verdict per point, in order', async () => {
  const out = JSON.stringify({ verdicts: [
    { id: 2, status: 'missed', fix: 'Remember to go back after 7 days.' },
    { id: 1, status: 'understood', fix: '' },
  ], spoken: 'Good! You forgot the visit.' });
  const s = await start({ GROQ_API_KEY: TEST_KEY }, fakeGroq([out]));
  const r = await post(s.base, '/api/check', { language: 'en', points: pts, answer: 'I take the medicine after food' });
  const j = await r.json();
  assert.equal(r.status, 200);
  assert.deepEqual(j.verdicts.map((v) => v.id), [1, 2]);
  assert.equal(j.verdicts[1].status, 'missed');
  await s.close();
});

test('check: rejects incomplete or invented verdicts (502)', async () => {
  for (const verdicts of [
    [{ id: 1, status: 'understood', fix: '' }],                                   // point 2 missing
    [{ id: 1, status: 'understood', fix: '' }, { id: 9, status: 'missed', fix: 'x' }], // unknown id
    [{ id: 1, status: 'understood', fix: '' }, { id: 2, status: 'missed', fix: '' }],  // gap without explanation
    [{ id: 1, status: 'great', fix: '' }, { id: 2, status: 'missed', fix: 'x' }],      // bad status
  ]) {
    const s = await start({ GROQ_API_KEY: TEST_KEY }, fakeGroq([JSON.stringify({ verdicts, spoken: 'ok' })]));
    const r = await post(s.base, '/api/check', { language: 'en', points: pts, answer: 'abc def' });
    assert.equal(r.status, 502);
    await s.close();
  }
});

test('upstream errors map to safe messages', async () => {
  for (const [status, code, http] of [[401, 'ai_auth', 502], [429, 'ai_rate_limited', 429], [500, 'ai_error', 502]]) {
    const s = await start({ GROQ_API_KEY: TEST_KEY }, fakeGroq(['{}'], status));
    const r = await post(s.base, '/api/explain', goodExplain);
    assert.equal(r.status, http);
    assert.equal((await r.json()).error.code, code);
    await s.close();
  }
});

test('upstream unreachable and timeout are handled', async () => {
  let s = await start({ GROQ_API_KEY: TEST_KEY }, async () => { throw new TypeError('fetch failed'); });
  let r = await post(s.base, '/api/explain', goodExplain);
  assert.equal((await r.json()).error.code, 'upstream_unreachable');
  await s.close();
  s = await start({ GROQ_API_KEY: TEST_KEY, AI_TIMEOUT_MS: '1000' }, (url, opts) => new Promise((_, rej) => {
    opts.signal.addEventListener('abort', () => { const e = new Error('aborted'); e.name = 'AbortError'; rej(e); });
  }));
  r = await post(s.base, '/api/explain', goodExplain);
  assert.equal(r.status, 504);
  await s.close();
});

test('rate limit: 429 after too many requests', async () => {
  const s = await start({ RATE_LIMIT_MAX: '2' });
  assert.equal((await post(s.base, '/api/explain', goodExplain)).status, 503);
  assert.equal((await post(s.base, '/api/explain', goodExplain)).status, 503);
  const r = await post(s.base, '/api/explain', goodExplain);
  assert.equal(r.status, 429);
  assert.ok(r.headers.get('retry-after'));
  await s.close();
});

test('cross-origin POST is rejected', async () => {
  const s = await start({ GROQ_API_KEY: TEST_KEY }, fakeGroq([EXPLAIN_OK]));
  const r = await post(s.base, '/api/explain', goodExplain, { Origin: 'http://evil.example' });
  assert.equal(r.status, 403);
  await s.close();
});

test('static files: index served with security headers; traversal and dotfiles blocked', async () => {
  const s = await start({});
  const r = await fetch(s.base + '/');
  assert.equal(r.status, 200);
  assert.match(await r.text(), /SAMJH-CHECK/);
  assert.match(r.headers.get('content-security-policy'), /script-src 'self'/);
  assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
  assert.equal((await fetch(s.base + '/app.js')).status, 200);
  assert.equal((await fetch(s.base + '/styles.css')).status, 200);
  for (const bad of ['/../server/config.js', '/%2e%2e/server/config.js', '/..%5Cserver%5Cconfig.js', '/.env', '/server/config.js', '/%00']) {
    const x = await fetch(s.base + bad);
    assert.ok([400, 404].includes(x.status), `${bad} -> ${x.status}`);
  }
  const api404 = await fetch(s.base + '/api/nope');
  assert.equal(api404.status, 404);
  assert.equal((await api404.json()).error.code, 'not_found');
  await s.close();
});
