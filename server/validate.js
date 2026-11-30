'use strict';
// Checks everything coming IN (from the browser) and everything coming BACK (from the AI).
const LANGUAGES = ['en', 'hi', 'mr', 'ta', 'te', 'bn'];
const STATUSES = ['understood', 'missed', 'wrong'];
const MAX_POINTS = 20;
const MAX_FIELD = 600;
const CONTROL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

const clean = (s) => s.replace(CONTROL, '').trim();
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const fail = (error) => ({ ok: false, error });
const str = (v, max = MAX_FIELD) => (typeof v === 'string' ? clean(v).slice(0, max) : '');

function validateExplainInput(body, { maxTextChars }) {
  if (!isObj(body)) return fail('Request body must be a JSON object.');
  if (!LANGUAGES.includes(body.language)) return fail('Unsupported language.');
  if (typeof body.text !== 'string') return fail('"text" must be a string.');
  const text = clean(body.text);
  if (text.length < 8) return fail('Please give at least a few words of instructions.');
  if (text.length > maxTextChars) return fail(`Text is too long (maximum ${maxTextChars} characters).`);
  return { ok: true, value: { language: body.language, text } };
}

function validateCheckInput(body, { maxTextChars }) {
  if (!isObj(body)) return fail('Request body must be a JSON object.');
  if (!LANGUAGES.includes(body.language)) return fail('Unsupported language.');
  if (!Array.isArray(body.points) || body.points.length < 1 || body.points.length > MAX_POINTS) {
    return fail(`"points" must be a list of 1 to ${MAX_POINTS} items.`);
  }
  const seen = new Set();
  const points = [];
  for (const p of body.points) {
    if (!isObj(p) || !Number.isInteger(p.id) || p.id < 1 || p.id > 1000 || seen.has(p.id)) {
      return fail('Each point needs a unique whole-number "id".');
    }
    const original = str(p.original), simple = str(p.simple);
    if (!original || !simple) return fail('Each point needs "original" and "simple" text.');
    seen.add(p.id);
    points.push({ id: p.id, original, simple });
  }
  if (typeof body.answer !== 'string') return fail('"answer" must be a string.');
  const answer = clean(body.answer);
  if (answer.length < 3) return fail('Please say or type what you understood.');
  if (answer.length > maxTextChars) return fail(`Answer is too long (maximum ${maxTextChars} characters).`);
  return { ok: true, value: { language: body.language, points, answer } };
}

// Returns a cleaned object, or null if the AI's answer is unusable.
function normalizeExplainOutput(obj) {
  if (!isObj(obj) || !Array.isArray(obj.points) || obj.points.length < 1 || obj.points.length > MAX_POINTS) return null;
  const points = [];
  const seen = new Set();
  for (const p of obj.points) {
    if (!isObj(p)) return null;
    const id = Number(p.id);
    const original = str(p.original), simple = str(p.simple);
    if (!Number.isInteger(id) || id < 1 || seen.has(id) || !simple) return null;
    seen.add(id);
    points.push({ id, original: original || simple, simple });
  }
  const title = str(obj.title, 120), spoken = str(obj.spoken, 1500);
  if (!spoken) return null;
  return { title: title || 'Your instructions', points, spoken };
}

function normalizeCheckOutput(obj, inputPoints) {
  if (!isObj(obj) || !Array.isArray(obj.verdicts)) return null;
  const wanted = new Set(inputPoints.map((p) => p.id));
  const byId = new Map();
  for (const v of obj.verdicts) {
    if (!isObj(v)) return null;
    const id = Number(v.id);
    if (!wanted.has(id) || byId.has(id) || !STATUSES.includes(v.status)) return null;
    const fix = str(v.fix);
    if (v.status !== 'understood' && !fix) return null; // a gap must come with an explanation
    byId.set(id, { id, status: v.status, fix: v.status === 'understood' ? '' : fix });
  }
  if (byId.size !== wanted.size) return null; // every point needs a verdict
  const spoken = str(obj.spoken, 1500);
  if (!spoken) return null;
  return { verdicts: inputPoints.map((p) => byId.get(p.id)), spoken };
}

module.exports = { LANGUAGES, validateExplainInput, validateCheckInput, normalizeExplainOutput, normalizeCheckOutput };
