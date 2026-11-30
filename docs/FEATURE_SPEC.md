# SAMJH-CHECK Feature Specification (reconstructed from the v3 code)

Status key: WORKS = implemented in code (author has not run device tests). PARTIAL = limited. PLACEHOLDER = visual only / not implemented. NEEDS AI = needs the AI backend.

## 1. Screens (state `S.scr`)
| # | Screen (id) | What it shows | Status |
|---|---|---|---|
| 1 | Splash (`splash`) | "S✓" logo, name, UNDERSTAND · VERIFY · PROCEED, auto-advances after 2.4 s | WORKS |
| 2 | Welcome (`welcome`) | Orb, "Welcome to SAMJH-CHECK!", Get Started, Continue as Guest | PARTIAL: both buttons just go Home (no accounts) |
| 3 | Home (`home`) | Greeting, orb, Speak / Upload / Type rows, language picker, Demo button | WORKS |
| 4 | Listening (`listen`) | Mic orb, waveform, timer, Tap to stop | WORKS (browser speech) |
| 5 | Upload (`upload`) | Drop zone, recent files, Upload & Analyze | PARTIAL: text files only; "drag & drop" is shown but not implemented |
| 6 | Type / Check What I Heard (`type`) | Text box (max 2000, counter), Submit, Speak again | WORKS |
| 7 | Simple Explanation (`explain`) | Title, explanation, Key Points, Listen Again, Translate, Check My Understanding | WORKS + NEEDS AI |
| 8 | Understanding Check (`check`) | Progress n/3, prompt, mic, text box, Submit Answer | WORKS + NEEDS AI. Differs from mockup: spoken teach-back, not A/B/C quiz |
| 9 | Results (`result`) | Score ring, crown if >=80, Correct Answers, Topics to Review + fixes, Try/Learn Again, Listen Again | WORKS |
| 10 | Checklist (`checklist`) | Tick-list of points, Play voice summary | PARTIAL: ticks are not saved |
| 11 | History (`history`) | Search, list of sessions with score, tap opens checklist | PARTIAL: memory only, lost on reload |
| 12 | Learn (`learn`) | Five-step explainer + safety note | WORKS (static text) |
| 13 | Settings (`settings`) | Language, Appearance (dark/light), Voice (slow/normal), Clear history, Help | PARTIAL: nothing is saved between visits |

Light mode (mockup screen 12) = Settings -> Appearance.

## 2. Buttons that do NOT do anything real
- Welcome "Continue as Guest" and "Get Started" are identical (no login exists).
- Avatar and the profile card are decoration (no profile data, no editing).
- Upload: PDF, image and Word files are rejected with a message. "Drag & drop" is text only.
- Not built (were in the mockup): Notifications, wake word "Hey SAMJH", bookmark icon, A/B/C quiz, "More Languages" list.

## 3. Navigation and user journey
Bottom nav (only on Home, History, Learn, Settings): Home | History | Learn | Settings.
```
Splash -(2.4s)-> Welcome -> Home
Home --Speak--> Listening --Tap to stop--> Type ("Check What I Heard") --Submit--> Explanation
Home --Type--> Type --Submit--> Explanation
Home --Upload--> Upload --Analyze (text file)--> Type (prefilled) --Submit--> Explanation
Home --Demo--> Type (Hindi demo text) --Submit--> Explanation
Explanation --Translate--> pick language -> Explanation again in that language
Explanation --Check My Understanding--> Check --Submit Answer--> Results
Results --Try Again (gaps left)--> Check   |   --Learn Again (100%)--> Explanation
Results --Listen Again--> speaks AI feedback   |   --View my checklist--> Checklist (session saved to History)
History -> tap item -> Checklist        Settings -> Language / Appearance / Voice / Clear history / Help
```
Back button: listen/type/upload/explain -> Home; check/result -> Explanation; checklist -> History (or Home).

## 4. Core loop (the product's real value)
1. Capture text (speech-to-text, typing, or text file).  2. User reviews/edits the text.
3. AI extracts key points + simple explanation (same language).  4. Spoken aloud (text-to-speech).
5. User says it back.  6. AI marks each point understood / missed / wrong and writes a simple fix for gaps only.
7. Score = understood points / total points.  Retry (up to 3 tries shown).  8. Checklist + voice summary + saved history.
Safety rule in the prompt: only restate the original instructions; never add advice or doses.

## 5. State model (object `S` in app.js) -> becomes Flutter models
- Session: title, originalText, points[{id, original, simple}], status{id: pending|understood|missed|wrong}, spokenExplanation, userAnswer, feedback{verdicts[{id,status,fix}], spoken}, tries
- HistoryItem: title, score%, timestamp, points, status
- Settings: language (en, hi, mr, ta, te, bn), theme (dark|light), slowVoice
- UI flags: busy, error, recording, seconds, search query, translate-panel open

## 6. Languages
English, Hindi, Marathi, Tamil, Telugu, Bengali. Speech locale codes: en-IN, hi-IN, mr-IN, ta-IN, te-IN, bn-IN.
Demo text is Hinglish (a doctor's instructions: medicine after food, drink water, check-up after 7 days).

## 7. Known limitations to fix in Flutter
Nothing persists; no accounts; PDFs/images unreadable; voice quality for Indian languages untested; "tries" shows 1-3 but retry is not hard-blocked; score uses the last known status of each point; emoji icons look different on each phone.
