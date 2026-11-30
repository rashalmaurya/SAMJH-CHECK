'use strict';
// Runs the REAL public/app.js in a minimal fake browser and drives its explain/check logic
// against the REAL server (with a local stand-in for Groq). It does NOT test visuals, clicks or voice.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { start, fakeGroq, TEST_KEY, EXPLAIN_OK, closeAll } = require('./helpers');
test.after(closeAll);

const SRC = fs.readFileSync(path.join(__dirname, '..', 'public', 'app.js'), 'utf8');
const CHECK_OK = JSON.stringify({
  verdicts: [{ id: 1, status: 'understood', fix: '' }, { id: 2, status: 'missed', fix: 'Remember to go back after 7 days.' }],
  spoken: 'Good! One thing is missing: the visit.',
});

// Loads app.js into a fresh fake browser whose fetch() goes to `base`.
async function loadApp(base, fetchOverride) {
  const el = () => ({ innerHTML: '', style: {}, dataset: {}, onclick: null, value: '', textContent: '', focus() {}, setSelectionRange() {} });
  const scr = el(), nav = el();
  const calls = [];
  const ctx = vm.createContext({
    document: {
      querySelector: (s) => (s === '#scr' ? scr : s === '#nav' ? nav : null),
      querySelectorAll: () => [],
      documentElement: { dataset: {} },
    },
    window: {},
    setTimeout: () => 0, setInterval: () => 0, clearInterval() {},
    fetch: fetchOverride || ((u, o) => { calls.push({ u, body: o && o.body ? JSON.parse(o.body) : null }); return fetch(base + u, o); }),
  });
  vm.runInContext(SRC, ctx);
  const run = (code) => vm.runInContext(code, ctx);
  // Wait (up to 5 s) until the page's startup health check has finished, however slow the computer is.
  for (let i = 0; i < 100 && !run('S.ai'); i++) await new Promise((r) => setTimeout(r, 50));
  return { run, scr, calls };
}

test('app.js has no claude.ai-only hooks, keys or outside URLs', () => {
  assert.ok(!/claude\.use|sample\(|dictation|sendPrompt/.test(SRC));
  assert.ok(!/gsk_|Bearer|api\.groq\.com|api\.anthropic\.com/.test(SRC));
});

test('home shows an honest "AI isn’t set up" note when the server has no key', async () => {
  const s = await start({});
  const app = await loadApp(s.base);
  app.run('S.scr="home";render()');
  assert.equal(app.run('S.ai.reachable'), true);
  assert.equal(app.run('S.ai.configured'), false);
  assert.match(app.scr.innerHTML, /AI isn’t set up yet/);
  await s.close();
});

test('home says the server is unreachable when the health check fails', async () => {
  const app = await loadApp('http://127.0.0.1:1', async () => { throw new TypeError('fetch failed'); });
  app.run('S.scr="home";render()');
  assert.match(app.scr.innerHTML, /Can’t reach the SAMJH-CHECK server/);
});

test('explain: sends language+text to /api/explain and fills the explanation screen state', async () => {
  const s = await start({ GROQ_API_KEY: TEST_KEY }, fakeGroq([EXPLAIN_OK]));
  const app = await loadApp(s.base);
  app.run('S.scr="type";S.lang="hi";S.text="Dawai khane ke baad leni hai, saat din baad aana hai.";explain()');
  await new Promise((r) => setTimeout(r, 200));
  assert.equal(app.run('S.scr'), 'explain');
  assert.equal(app.run('S.points.length'), 2);
  assert.equal(app.run('S.title'), 'Doctor visit');
  assert.equal(app.run('S.busy'), false);
  const c = app.calls.find((x) => x.u === '/api/explain');
  assert.deepEqual(Object.keys(c.body).sort(), ['language', 'text']);
  assert.equal(c.body.language, 'hi');
  assert.match(app.scr.innerHTML, /Take your medicine after you eat/);
  await s.close();
});

test('check: sends only unresolved points, shows score and gaps', async () => {
  const s = await start({ GROQ_API_KEY: TEST_KEY }, fakeGroq([EXPLAIN_OK, CHECK_OK]));
  const app = await loadApp(s.base);
  app.run('S.scr="type";S.lang="en";S.text="Take medicine after food and come back in 7 days.";explain()');
  await new Promise((r) => setTimeout(r, 200));
  app.run('S.ans="I take my medicine after food";check()');
  await new Promise((r) => setTimeout(r, 200));
  assert.equal(app.run('S.scr'), 'result');
  assert.equal(app.run('pct()'), 50);
  assert.equal(app.run('S.status[2]'), 'missed');
  assert.match(app.scr.innerHTML, /Remember to go back after 7 days/);
  const c = app.calls.find((x) => x.u === '/api/check');
  assert.equal(c.body.points.length, 2);
  assert.equal(c.body.answer, 'I take my medicine after food');
  await s.close();
});

test('errors from the server are shown to the user and the screen stays put', async () => {
  const s = await start({});
  const app = await loadApp(s.base);
  app.run('S.scr="type";S.lang="en";S.text="Take medicine after food and come back.";explain()');
  await new Promise((r) => setTimeout(r, 200));
  assert.equal(app.run('S.scr'), 'type');
  assert.match(app.run('S.err'), /AI is not configured/);
  assert.equal(app.run('S.busy'), false);
  await s.close();
});

test('too-short text is stopped in the browser without calling the server', async () => {
  const s = await start({ GROQ_API_KEY: TEST_KEY }, fakeGroq([EXPLAIN_OK]));
  const app = await loadApp(s.base);
  app.run('S.scr="type";S.text="hi";explain()');
  await new Promise((r) => setTimeout(r, 50));
  assert.match(app.run('S.err'), /speak or type/);
  assert.equal(app.calls.filter((x) => x.u === '/api/explain').length, 0);
  await s.close();
});

test('server unreachable during explain gives a clear message', async () => {
  const app = await loadApp('http://127.0.0.1:1', async () => { throw new TypeError('fetch failed'); });
  app.run('S.scr="type";S.text="Take medicine after food and come back.";explain()');
  await new Promise((r) => setTimeout(r, 100));
  assert.match(app.run('S.err'), /Can’t reach the SAMJH-CHECK server/);
});

test('voice: unsupported browser gives a clear message instead of a silent failure', async () => {
  const s = await start({});
  const app = await loadApp(s.base);
  app.run('S.scr="listen";listen("text")');
  assert.match(app.run('S.err'), /Voice input isn’t supported/);
  assert.equal(app.run('S.rec'), false);
  await s.close();
});

test('home note still appears when the health check is slow (slow computer)', async () => {
  const s = await start({});
  const slow = (u, o) => new Promise((r) => setTimeout(r, u === '/api/health' ? 400 : 0)).then(() => fetch(s.base + u, o));
  const app = await loadApp(s.base, slow);
  app.run('S.scr="home";render()');
  assert.match(app.scr.innerHTML, /AI isn’t set up yet/);
  await s.close();
});
