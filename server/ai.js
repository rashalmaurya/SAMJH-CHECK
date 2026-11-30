'use strict';
// Talks to GroqCloud (OpenAI-compatible chat completions). The key is added here, on the server only.

class AIError extends Error {
  constructor(code, message, status) { super(message); this.name = 'AIError'; this.code = code; this.status = status; }
}

const BAD = () => new AIError('bad_output', 'The AI gave an unusable answer. Please try again.', 502);

function parseJson(text) {
  const t = String(text).replace(/```json|```/g, '').trim();
  const a = t.indexOf('{'), b = t.lastIndexOf('}');
  if (a < 0 || b <= a) throw BAD();
  try { return JSON.parse(t.slice(a, b + 1)); } catch { throw BAD(); }
}

async function chat(cfg, messages, { fetchImpl = fetch, log = () => {} } = {}) {
  if (!cfg.aiConfigured) {
    throw new AIError('not_configured', 'AI is not configured on the server. Add GROQ_API_KEY to the .env file and restart.', 503);
  }
  const body = {
    model: cfg.model,
    messages,
    temperature: cfg.temperature,
    max_completion_tokens: cfg.maxCompletionTokens,
  };
  if (cfg.reasoningEffort) body.reasoning_effort = cfg.reasoningEffort;

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), cfg.aiTimeoutMs);
  const TIMEOUT = () => new AIError('timeout', 'The AI took too long. Please try again.', 504);
  try {
    let res;
    try {
      res = await fetchImpl(`${cfg.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${cfg.groqApiKey}` },
        body: JSON.stringify(body),
        signal: ctrl.signal,
      });
    } catch (e) {
      if (e && e.name === 'AbortError') throw TIMEOUT();
      throw new AIError('upstream_unreachable', 'Could not reach the AI service. Check the internet connection.', 502);
    }
    if (!res.ok) {
      log(`AI upstream returned HTTP ${res.status}`); // status only; never the request or the key
      if (res.status === 401 || res.status === 403) throw new AIError('ai_auth', "The AI service rejected the server's API key. Check GROQ_API_KEY.", 502);
      if (res.status === 429) throw new AIError('ai_rate_limited', 'The AI service is busy. Please try again in a moment.', 429);
      throw new AIError('ai_error', 'The AI service returned an error. Please try again.', 502);
    }
    let data;
    try { data = await res.json(); } catch (e) {
      if (e && e.name === 'AbortError') throw TIMEOUT();
      throw BAD();
    }
    const content = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
    if (typeof content !== 'string' || !content.trim()) {
      throw new AIError('empty_answer', 'The AI returned no answer. Please try again.', 502);
    }
    return content;
  } finally {
    clearTimeout(timer);
  }
}

// Asks the AI, parses the JSON, validates it. Retries once if the answer is unusable.
async function generateJson(cfg, messages, normalize, deps = {}) {
  let last;
  for (let attempt = 1; attempt <= 2; attempt++) {
    const content = await chat(cfg, messages, deps);
    try {
      const out = normalize(parseJson(content));
      if (out) return out;
      last = BAD();
    } catch (e) {
      if (!(e instanceof AIError)) throw e;
      last = e;
    }
    if (deps.log) deps.log(`AI answer failed validation (attempt ${attempt})`);
  }
  throw last;
}

module.exports = { AIError, chat, generateJson, parseJson };
