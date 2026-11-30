# Design tokens (from styles.css, v3)

## Dark theme (default)
| Token | Value | Use |
|---|---|---|
| background | radial gradient: #2a1d7a (top) -> #0b0e3a (45%) -> #060822 | screen background |
| card | rgba(38,44,120,0.45) | glass cards, rows |
| card-highlight | rgba(70,80,190,0.50) | selected row (Speak) |
| line | rgba(140,150,255,0.35) | borders |
| ink | #eef0ff | main text |
| mute | #9aa1d6 | secondary text |
| gradient-1 / gradient-2 | #b58cff / #5fa8ff | buttons, progress, ring, tag (left->right) |
| text-on-gradient | #0b0e3a | button label |
| ok / warn / bad | #35d399 / #ffb84d / #ff7a8a | success, review, error |
| glow | rgba(110,100,255,0.55) | shadows on buttons/orb |
| phone frame / outer | #1a1c5c / #0a0b24 | desktop preview only |

## Light theme
background gradient #d8c8ff -> #eae4ff (45%) -> #f6f3ff; card rgba(255,255,255,0.70); card-highlight rgba(255,255,255,0.95);
line rgba(110,100,220,0.35); ink #1d1850; mute #6b68a0; text-on-gradient #ffffff; glow rgba(130,110,255,0.40); frame #cfc6f5; outer #ddd6f7. Other colours same as dark.

## Special graphics (all drawn in code, no image files)
- Orb: radial gradient centred at 35%/28%: #a9bbff -> #4a4fe0 (52%) -> #14125a; outer glow (glow token, 44px), inner white glow; face = two closed-eye arcs + smile (#e8ecff strokes); tilted ring ellipse: 3px border rgba(190,160,255,0.75), 150% wide, 38% tall, rotated -12deg. Sizes used: 54, 78, 90, 96 (mic), 120, 140 (mic), 150.
- Logo: bold letter "S", 130px, gradient #d6b8ff -> #5fa8ff, white check mark on top, glow.
- Waveform: 8 bars each side, 4px wide, animates height 12 -> 52 px, 1 s loop.
- Score ring: circle r=70, stroke 10, gradient #b58cff -> #5fa8ff, progress = score%. Crown emoji if score >= 80.

## Typography
System font stack: system-ui, -apple-system, Segoe UI, Noto Sans Devanagari, Noto Sans Tamil, Noto Sans Telugu, Roboto. No custom font files.
Sizes: body 16; h2 22; home title 20; mute 14; tag 12; logo 130; wordmark 34 (letter-spacing 2px); score 38.
For Flutter, bundle Noto Sans (Latin) + Noto Sans Devanagari/Tamil/Telugu/Bengali so Indian scripts render the same on every phone.

## Shape and spacing
Buttons: fully rounded (pill), min height 50. Cards: radius 18, 1px border, blur 8px. Rows: radius 14. Inputs: radius 14. Screen padding 18. Gaps 8-12.

## Icons (currently EMOJI; replace in Flutter)
🎙 mic, 📄 document, Tx text, 🌐 language, 🔊 speaker, ▶ play, ☁️ upload, 🗑 delete, 🏠 home, 🕒 history, 📖 learn, ⚙️ settings, ☰ menu, 👤 user, 👑 crown, ✔ ✅ ⚠️ 💡 ❓ 🔍 🔒 ❔ 🌓 ▣ stop, ‹ back.
Suggestion: use one icon set (Material Icons ships with Flutter) so icons are identical on Android and iOS.

## Assets
No images, SVG files, audio files or fonts are included. Everything visual is CSS or emoji. Original mockups (poster + 12-screen board) are in your chat uploads; save them into the Flutter repo under `design/` as the visual reference.
