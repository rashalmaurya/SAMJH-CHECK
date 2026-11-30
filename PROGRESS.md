# SAMJH-CHECK progress
Legend: ✅ run and checked | 🟡 written, not run | ⬜ not started

## Phase A: backend scaffold  (done 2026-11-24)
- ✅ Project moved into server/ + public/ (UI files byte-identical to the prototype)
- ✅ Zero-dependency Node server, API routes, validation, rate limit, security headers
- ✅ 21 tests passing
- ✅ .env.example (placeholders only), .gitignore verified to ignore .env
- 🟡 Dockerfile + docker-compose.yml (not built here)
- 🟡 Real Groq call (needs the owner's key)

## Phase B: wire frontend to backend  (done 2026-11-28)
- ✅ app.js: claude.ai-only hooks removed; explain() and check() call /api/explain and /api/check
- ✅ Home shows an honest note if the server is unreachable or the key is missing
- ✅ Voice: clear messages for unsupported browser, denied mic, no speech, unsupported language
- ✅ 9 new tests (30 total) run the real app.js against the real server (stand-in for Groq)
- 🟡 Real browser run (clicks, animation, microphone) and a real Groq call: owner to test
- Original app.js kept at reference/app.v3-original.js

## Next
- ⬜ Phase C: AI-generated check questions for teach-back

## Notes
- Owner supplies their own Groq key locally. Never paste it into chat or commit it.
