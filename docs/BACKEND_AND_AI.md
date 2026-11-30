# What needs a real backend or AI API

## Today (prototype)
- AI: `claude.use("sample")` — a claude.ai-only runtime. No key, no model choice, works only on the published page. Cannot be used by a Flutter app.
- Speech-to-text: browser SpeechRecognition (fallback: claude.ai dictation). Text-to-speech: browser speechSynthesis.
- Storage: none. All state is in memory.

## Needed for Flutter
| Need | Why | Suggested approach |
|---|---|---|
| AI "explain" call | Extract key points + simple explanation | Backend function calls an LLM; app calls your function |
| AI "check" call | Compare teach-back with key points | Same backend; JSON in/out (below) |
| Secret key storage | Keys must never be in the app | Keys only as backend environment secrets |
| Speech-to-text | Hindi/Marathi/Tamil/Telugu/Bengali accuracy | Start with on-device (speech_to_text); evaluate a cloud STT if accuracy is poor |
| Text-to-speech | Same-language voice | On-device (flutter_tts); check voices exist on test phones |
| Document reading | PDF/image/DOCX upload | Backend OCR/text extraction; limit type and size |
| Accounts (optional) | Per-user history | Guest/anonymous login first |
| Database | Persist history, settings | Rows per user: sessions, points, scores. Private rules: user sees only own rows |
| Translation | Explain in another language | Reuse the explain call with a different language |
| File storage | Uploaded documents | Private bucket, delete after analysis unless user saves |

## API contracts (keep these identical in Flutter)
POST /explain  request: {language, text}  response:
`{"title":"...","points":[{"id":1,"original":"...","simple":"..."}],"spoken":"..."}`
POST /check  request: {language, points:[{id,original,simple}] (only unresolved), answer}  response:
`{"verdicts":[{"id":1,"status":"understood|missed|wrong","fix":"..."}],"spoken":"..."}`
The exact prompts are in `ai_prompts.md`. Responses must be parsed defensively (the prototype strips code fences and slices from the first "{" to the last "}").

## Security checklist for the real build
- No API keys in the app, in git, or in screenshots. Rotate any key that was ever shared.
- Auth on the backend functions + rate limits (AI calls cost money).
- Validate uploads: allowed types, max size (e.g. 5 MB), virus/scan if storing.
- Do not log full user text or audio; users' medical/financial content is sensitive. Provide delete-my-data.
- Private database rules per user; test them.
- Keep the safety rule: only restate and check; never add medical, dosage, legal or financial advice. Test with adversarial inputs.
- Low-confidence or unclear cases should say "please ask the staff again" (already shown in the checklist).
