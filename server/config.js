'use strict';
// Reads settings from environment variables. The API key lives here, in server memory only.
const path = require('node:path');

const int = (v, dflt, min, max) => {
  const n = Number.parseInt(v, 10);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : dflt;
};

function getConfig(env = process.env) {
  const key = (env.GROQ_API_KEY || '').trim();
  // Placeholder values from .env.example do not count as a real key.
  const hasKey = key.length > 0 && !/^your[_-]/i.test(key) && !/_here$/i.test(key);
  const effort = (env.GROQ_REASONING_EFFORT || 'low').trim().toLowerCase();
  const temp = Number.parseFloat(env.GROQ_TEMPERATURE);
  return Object.freeze({
    port: int(env.PORT, 3000, 0, 65535),
    host: (env.HOST || '127.0.0.1').trim(),
    trustProxy: env.TRUST_PROXY === '1',
    groqApiKey: hasKey ? key : '',
    aiConfigured: hasKey,
    model: (env.GROQ_MODEL || 'openai/gpt-oss-120b').trim(),
    baseUrl: (env.GROQ_BASE_URL || 'https://api.groq.com/openai/v1').trim().replace(/\/+$/, ''),
    reasoningEffort: ['low', 'medium', 'high'].includes(effort) ? effort : '', // '' = do not send
    maxCompletionTokens: int(env.GROQ_MAX_COMPLETION_TOKENS, 4096, 256, 32768),
    temperature: Number.isFinite(temp) ? Math.min(2, Math.max(0, temp)) : 0.3,
    aiTimeoutMs: int(env.AI_TIMEOUT_MS, 30000, 1000, 120000),
    rateLimitMax: int(env.RATE_LIMIT_MAX, 30, 1, 10000),
    rateLimitWindowMs: int(env.RATE_LIMIT_WINDOW_MS, 60000, 1000, 3600000),
    maxTextChars: int(env.MAX_TEXT_CHARS, 2000, 100, 20000),
    publicDir: path.join(__dirname, '..', 'public'),
  });
}

module.exports = { getConfig };
