# SAMJH-CHECK

A voice-first assistant that explains instructions in simple words, then **checks whether the person really understood** (teach-back). Built for the Wispr x Scaler hackathon, Round 2.

> Status: **Phases A and B done.** The screens are your original design. Explain and Check now call the server
> (`/api/explain`, `/api/check`), and the server calls Groq with the key from your `.env`.
> Without a key the app says so clearly; it never invents answers.

## Quick start (Windows PowerShell)

You need **Node.js 20 or newer** (check: `node --version`). Nothing else to install: there are no npm packages.

```powershell
cd samjh-check
copy .env.example .env      # make your private settings file
notepad .env                # paste YOUR OWN Groq key after GROQ_API_KEY=  then save
npm start                   # then open http://localhost:3000
```
No key yet? Skip the `notepad` step. The app still runs and clearly says "AI not configured".
Check the server any time: open http://localhost:3000/api/health (it never shows your key).

Run the automated tests: `npm test`

## Run with Docker (optional)
```powershell
copy .env.example .env      # if you have not already, then add your key
docker compose up --build   # open http://localhost:3000    (stop: Ctrl+C, then: docker compose down)
```
The key is passed in when the container starts. It is never copied into the image.
The compose file only listens on your own computer. See the comment inside it to open it to your Wi-Fi.

## Folder structure
```
server/index.js     web server + API routes + security headers + rate limit
server/ai.js        calls GroqCloud; retries once if the answer is unusable
server/prompts.js   the two AI prompts (explain, check) - your safety rules live here
server/validate.js  checks input from the browser AND the AI's answers
server/config.js    reads settings from environment variables
server/env.js       reads the .env file
public/             your frontend (index.html, styles.css, app.js) - same design; app.js now calls the server
test/               automated tests
docs/               specs from the migration package (screens, design tokens, API notes)
reference/          your original single-file prototypes (v1, v2, v3) - kept for safekeeping
.env.example        placeholder settings (safe to commit)  |  .env = your real key (NEVER commit)
Dockerfile, docker-compose.yml, .gitignore, .dockerignore
```

## API (same-origin only)
| Route | Purpose |
|---|---|
| `GET /api/health` | `{ok, aiConfigured, model, ...}`. No secrets. |
| `POST /api/explain` | `{language, text}` -> `{title, points[{id,original,simple}], spoken}` |
| `POST /api/check` | `{language, points[], answer}` -> `{verdicts[{id,status,fix}], spoken}` |

Languages: `en hi mr ta te bn`. `status` is `understood`, `missed` or `wrong`.
Errors look like `{"error":{"code":"...","message":"..."}}`; for example `not_configured` (503) when no key is set. The app never invents an answer.

## Settings (.env)
`GROQ_API_KEY` (yours), `GROQ_MODEL` (default `openai/gpt-oss-120b`), `GROQ_REASONING_EFFORT` (`low`/`medium`/`high`),
plus limits and ports. All listed with comments in `.env.example`.

## Security notes
- The key exists only in the server's environment. The browser never receives it, and the frontend code contains no keys.
- `.env` is git-ignored (verified); only `.env.example` with placeholders is committed.
- Server logs show request paths and status only: never user text, audio or keys.
- Inputs are length-limited and cleaned; requests are rate-limited; cross-origin POSTs are refused; strict browser security headers are set.
- If a key is ever pasted into a chat, a screenshot or Git: delete it in the Groq console and create a new one.
- The AI is instructed to only restate and check the user's instructions, never to add medical or financial advice. Test this before demoing.

## What is verified (legend: ✅ run and checked | 🟡 written, not run | ⬜ not started)
| Item | Status |
|---|---|
| Server starts, serves your UI, health endpoint, security headers | ✅ run locally |
| 30 automated tests (validation, errors, rate limit, path safety, retry, request format, screen wiring) | ✅ pass (`npm test`) |
| Groq request format (endpoint, model, `max_completion_tokens`, `reasoning_effort`) | ✅ checked against Groq docs, ✅ tested against a local stand-in |
| **A real call to Groq with your key** | 🟡 not possible to test without your key |
| Dockerfile and docker-compose.yml | 🟡 written, YAML parses; Docker was not available to build or run them |
| Frontend wired to the backend (app.js logic run against the real server with a stand-in for Groq) | ✅ 9 tests |
| Frontend in a real browser: screens, clicks, animations, microphone | 🟡 not run here; you test it |
| AI-generated check questions (teach-back) | ⬜ Phase C |
| Voice (Hindi/English/Marathi) checks | ⬜ Phase D |
| Saved history and settings | ⬜ Phase E |

## Roadmap
B: done · C: AI-generated questions · D: voice checks on real phones · E: saved history + polish · F: demo script and final cleanup.
