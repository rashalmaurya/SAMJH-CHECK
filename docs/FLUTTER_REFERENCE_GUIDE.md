# Using the web prototype as the visual reference for Flutter

## How to use it
1. Keep the published link open on a phone next to your Flutter emulator. Match screen by screen in the order of FEATURE_SPEC.md section 3.
2. Take a screenshot of every screen (dark + light) into `design/screens/` in the Flutter repo. These are your pixel references.
3. Copy colours from DESIGN_TOKENS.md into one `AppColors` / `ThemeData` file first. Do not hard-code colours in widgets.
4. Rebuild the shared pieces first (orb, glass card, gradient button, waveform, score ring, bottom nav), then the screens.
5. Port the logic from `app.js` function by function: explain(), check(), listen(), save(). The data shapes are in FEATURE_SPEC.md section 5.
6. Build the core loop (Type -> Explain -> Check -> Results) before voice, upload and history.

## Web -> Flutter mapping
| Web prototype | Flutter idea |
|---|---|
| `S` state object + `render()` | State management (Riverpod/Provider/Bloc) + widgets rebuilding |
| `S.scr` screen switch | Named routes (e.g. go_router) |
| `<nav>` bottom bar | NavigationBar / custom BottomNavigationBar (4 items) |
| `.glass` card | Container + BackdropFilter + border |
| `.btn` gradient pill | Container with LinearGradient + InkWell |
| `.orb` + ring | Container with RadialGradient + CustomPaint ring |
| `.bars` waveform | AnimationController + row of animated bars |
| Score ring | CustomPaint arc with SweepGradient |
| `[data-theme]` tokens | ThemeData dark + light, ThemeExtension for custom colours |
| `listen()` / SpeechRecognition | speech_to_text package (locale per language) |
| `speak()` / speechSynthesis | flutter_tts (rate 0.9, slow 0.7) |
| file input | file_picker |
| `ask()` / claude sample | HTTP call to YOUR backend (/explain, /check) |
| in-memory `S.hist` | Local DB or cloud DB |
(Package names are suggestions. Add packages only when you reach the feature that needs them.)

## Suggested Flutter folders
```
lib/
  main.dart
  theme/            colours, text styles, light+dark themes
  widgets/          orb, glass_card, gradient_button, waveform, score_ring
  screens/          splash, welcome, home, listening, type, upload, explanation, check, results, checklist, history, learn, settings
  models/           session, point, verdict, history_item, settings
  services/         api_client (explain, check), speech_service, tts_service, storage_service
  state/            providers / controllers
```

## Suggested build order (so something always works)
1. Theme + shared widgets  2. Home + Type + Explanation + Check + Results with a fake/mock API  3. Real backend /explain and /check
4. Voice in/out  5. Checklist + History (local first)  6. Settings + light mode  7. Upload  8. Accounts + cloud sync.

## Do not forget
- Android: RECORD_AUDIO permission (+ INTERNET). iOS: NSMicrophoneUsageDescription and NSSpeechRecognitionUsageDescription in Info.plist.
- Test Hindi/Marathi speech on real phones, in noise.
- The web prototype stays as your fallback demo.
