# Status: listening script

Status text with a shape cue drawn by CSS, so it never rests on colour alone. It is a plain `<span>`: the words carry
the meaning, and nothing is announced by itself.

**Where:** http://localhost:5180/#page=components&locale=en&example=status, heading "Status".

## Setup

- NVDA + Firefox, NVDA + Chrome (Windows); VoiceOver + Safari (macOS).
- Browse mode only: a status is not focusable.

## Steps

1. **Do:** browse through the first row. **Expect:** "Idle", "Map validated", "2 warnings", "Runtime disconnected",
   "Tiles loading": the words only. No "graphic", no symbol name for the shape (it is CSS).
2. **Do:** browse the wrapped English row. **Expect:** each sentence once, whole.
3. **Do:** browse the 日本語 row. **Expect:** each sentence in a Japanese voice if installed.
4. **Do:** with Windows High Contrast on (or forced colours), browse again. **Expect:** the same words; nothing new is read.

## Results

Write what was said, word for word where it matters, then pass / fail.

- NVDA: ____  Firefox: ____  Chrome: ____  Windows: ____
- VoiceOver / Safari on macOS: ____ / ____
- Date: ____  Tester: ____  Language: English

| Step | NVDA+Firefox | NVDA+Chrome | VoiceOver+Safari | Notes |
| --- | --- | --- | --- | --- |
| 1 | | | | |
| 2 | | | | |
| 3 | | | | |
| 4 | | | | |
