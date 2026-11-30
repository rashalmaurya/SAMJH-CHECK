'use strict';
// Test helpers. The "AI" here is a local stand-in used ONLY by tests; the app itself never fakes AI.
const { createApp } = require('../server/index');
const { getConfig } = require('../server/config');

// Test-only value used against local stand-ins. It is NOT a real credential.
const TEST_KEY = 'test-only-placeholder-not-a-real-key';

const open = new Set();

async function start(env = {}, fetchImpl) {
  const cfg = getConfig({ ...env }); // explicit env: never reads the developer's real .env
  const server = createApp(cfg, { logger: () => {}, fetchImpl });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  open.add(server);
  const close = () => new Promise((r) => {
    open.delete(server);
    if (server.closeAllConnections) server.closeAllConnections();
    server.close(() => r());
  });
  return { base, cfg, close };
}

const post = (base, path, body, headers = {}) =>
  fetch(base + path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body) });

// Builds a fake fetch that returns the given assistant messages one after another.
function fakeGroq(contents, status = 200) {
  const calls = [];
  const fn = async (url, opts) => {
    calls.push({ url, opts, body: JSON.parse(opts.body) });
    const content = contents[Math.min(calls.length - 1, contents.length - 1)];
    return new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status, headers: { 'Content-Type': 'application/json' } });
  };
  fn.calls = calls;
  return fn;
}

const EXPLAIN_OK = JSON.stringify({
  title: 'Doctor visit',
  points: [
    { id: 1, original: 'take medicine after food', simple: 'Take your medicine after you eat.' },
    { id: 2, original: 'come back in 7 days', simple: 'Come back to the doctor after 7 days.' },
  ],
  spoken: 'Take medicine after food and come back in 7 days. Can you tell me in your own words?',
});

// Safety net: closes any server a failed test forgot to close, so a failure can never hang the run.
const closeAll = () => Promise.all([...open].map((srv) => new Promise((r) => { if (srv.closeAllConnections) srv.closeAllConnections(); srv.close(() => r()); })));

module.exports = { start, post, fakeGroq, TEST_KEY, EXPLAIN_OK, closeAll };
