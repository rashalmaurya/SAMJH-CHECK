'use strict';
// SAMJH-CHECK server: serves the frontend from /public and exposes a small JSON API.
// Zero dependencies: uses only Node's built-in modules.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { loadEnv } = require('./env');
const { getConfig } = require('./config');
const prompts = require('./prompts');
const V = require('./validate');
const ai = require('./ai');

const MAX_BODY = 32 * 1024;
const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain; charset=utf-8',
};
const CSP = [
  "default-src 'self'", "script-src 'self'", "style-src 'self' 'unsafe-inline'", "img-src 'self' data:",
  "connect-src 'self'", "media-src 'self'", "object-src 'none'", "base-uri 'self'",
  "frame-ancestors 'none'", "form-action 'self'",
].join('; ');

const errBody = (code, message) => ({ error: { code, message } });

function createApp(cfg, deps = {}) {
  const log = deps.logger || ((m) => console.log(m));
  const fetchImpl = deps.fetchImpl || fetch;
  const hits = new Map(); // ip -> { count, reset }

  function clientIp(req) {
    if (cfg.trustProxy) {
      const xff = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
      if (xff) return xff;
    }
    return req.socket.remoteAddress || 'unknown';
  }

  function limited(ip) {
    const now = Date.now();
    if (hits.size > 5000) for (const [k, v] of hits) if (v.reset <= now) hits.delete(k);
    let h = hits.get(ip);
    if (!h || h.reset <= now) { h = { count: 0, reset: now + cfg.rateLimitWindowMs }; hits.set(ip, h); }
    h.count += 1;
    return h.count > cfg.rateLimitMax ? Math.ceil((h.reset - now) / 1000) : 0;
  }

  function securityHeaders(res) {
    res.setHeader('Content-Security-Policy', CSP);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Permissions-Policy', 'microphone=(self), camera=(), geolocation=()');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  }

  function json(res, status, obj) {
    const body = JSON.stringify(obj);
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': Buffer.byteLength(body) });
    res.end(body);
  }

  function readBody(req) {
    return new Promise((resolve, reject) => {
      const declared = Number(req.headers['content-length']);
      if (Number.isFinite(declared) && declared > MAX_BODY) return reject({ status: 413 });
      const chunks = [];
      let size = 0;
      req.on('data', (c) => {
        size += c.length;
        if (size > MAX_BODY) { reject({ status: 413 }); req.pause(); return; }
        chunks.push(c);
      });
      req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
      req.on('error', () => reject({ status: 400 }));
    });
  }

  const sameOrigin = (req) => {
    const o = req.headers.origin;
    if (!o) return true; // non-browser tools, same-origin GETs
    try { return new URL(o).host === req.headers.host; } catch { return false; }
  };

  async function api(req, res, p) {
    res.setHeader('Cache-Control', 'no-store');

    if (p === '/api/health') {
      if (req.method !== 'GET' && req.method !== 'HEAD') { res.setHeader('Allow', 'GET, HEAD'); return json(res, 405, errBody('method_not_allowed', 'Use GET.')); }
      return json(res, 200, {
        ok: true, service: 'samjh-check', provider: 'groq', model: cfg.model,
        aiConfigured: cfg.aiConfigured, maxTextChars: cfg.maxTextChars,
      });
    }

    if (p === '/api/explain' || p === '/api/check') {
      if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return json(res, 405, errBody('method_not_allowed', 'Use POST.')); }
      if (!sameOrigin(req)) return json(res, 403, errBody('forbidden', 'Cross-origin requests are not allowed.'));
      const wait = limited(clientIp(req));
      if (wait) { res.setHeader('Retry-After', String(wait)); return json(res, 429, errBody('rate_limited', 'Too many requests. Please wait a moment.')); }
      if (!/^application\/json\b/i.test(req.headers['content-type'] || '')) {
        return json(res, 415, errBody('unsupported_media_type', 'Send JSON with Content-Type: application/json.'));
      }
      let body;
      try { body = JSON.parse(await readBody(req)); }
      catch (e) {
        if (e && e.status === 413) { res.setHeader('Connection', 'close'); return json(res, 413, errBody('too_large', 'Request is too large.')); }
        return json(res, 400, errBody('invalid_json', 'Request body is not valid JSON.'));
      }
      const explain = p === '/api/explain';
      const val = explain ? V.validateExplainInput(body, cfg) : V.validateCheckInput(body, cfg);
      if (!val.ok) return json(res, 400, errBody('invalid_request', val.error));
      try {
        const aiDeps = { fetchImpl, log };
        const out = explain
          ? await ai.generateJson(cfg, prompts.buildExplainMessages(val.value.language, val.value.text), V.normalizeExplainOutput, aiDeps)
          : await ai.generateJson(cfg, prompts.buildCheckMessages(val.value.language, val.value.points, val.value.answer),
              (o) => V.normalizeCheckOutput(o, val.value.points), aiDeps);
        return json(res, 200, out);
      } catch (e) {
        if (e instanceof ai.AIError) return json(res, e.status, errBody(e.code, e.message));
        log(`Unexpected error: ${e && e.name}`); // never log request bodies
        return json(res, 500, errBody('server_error', 'Something went wrong on the server.'));
      }
    }
    return json(res, 404, errBody('not_found', 'Unknown API route.'));
  }

  function serveStatic(req, res, p) {
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.setHeader('Allow', 'GET, HEAD'); return json(res, 405, errBody('method_not_allowed', 'Use GET.')); }
    let rel;
    try { rel = decodeURIComponent(p); } catch { return json(res, 400, errBody('bad_path', 'Bad path.')); }
    if (rel.includes('\0')) return json(res, 400, errBody('bad_path', 'Bad path.'));
    if (rel === '/' || rel === '') rel = '/index.html';
    const parts = rel.split(/[\\/]/).filter(Boolean);
    if (parts.some((s) => s.startsWith('.'))) return json(res, 404, errBody('not_found', 'Not found.')); // no dotfiles, no ..
    const file = path.join(cfg.publicDir, ...parts);
    if (!file.startsWith(cfg.publicDir + path.sep)) return json(res, 404, errBody('not_found', 'Not found.'));
    fs.stat(file, (err, st) => {
      if (err || !st.isFile()) return json(res, 404, errBody('not_found', 'Not found.'));
      const ext = path.extname(file).toLowerCase();
      res.writeHead(200, {
        'Content-Type': MIME[ext] || 'application/octet-stream', 'Content-Length': st.size,
        'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=300',
      });
      if (req.method === 'HEAD') return res.end();
      fs.createReadStream(file).on('error', () => res.destroy()).pipe(res);
    });
  }

  const server = http.createServer(async (req, res) => {
    const t0 = Date.now();
    let p = '/';
    try { p = new URL(req.url, 'http://localhost').pathname; } catch { /* handled below */ }
    res.on('finish', () => log(`${req.method} ${p} ${res.statusCode} ${Date.now() - t0}ms`));
    securityHeaders(res);
    try {
      if (p.startsWith('/api/')) await api(req, res, p);
      else serveStatic(req, res, p);
    } catch (e) {
      log(`Unexpected error: ${e && e.name}`);
      if (!res.headersSent) json(res, 500, errBody('server_error', 'Something went wrong on the server.'));
      else res.destroy();
    }
  });
  server.requestTimeout = 20000;
  return server;
}

if (require.main === module) {
  loadEnv();
  const cfg = getConfig();
  const server = createApp(cfg);
  server.on('error', (e) => {
    if (e.code === 'EADDRINUSE') console.error(`Port ${cfg.port} is already in use. Close the other program or set PORT in .env.`);
    else console.error(`Server error: ${e.code || e.name}`);
    process.exit(1);
  });
  server.listen(cfg.port, cfg.host, () => {
    const shown = cfg.host === '0.0.0.0' || cfg.host === '127.0.0.1' ? 'localhost' : cfg.host;
    console.log(`SAMJH-CHECK running at http://${shown}:${server.address().port}`);
    console.log(cfg.aiConfigured
      ? `AI: configured (Groq, model ${cfg.model})`
      : 'AI: NOT configured. Copy .env.example to .env and add your own GROQ_API_KEY, then restart.');
  });
  const stop = () => server.close(() => process.exit(0));
  process.on('SIGTERM', stop);
  process.on('SIGINT', stop);
}

module.exports = { createApp };
