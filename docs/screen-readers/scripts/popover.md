# Popover: listening script

Anchored, non-modal content that can hold controls: a React Aria dialog named by `label`, with an optional
description read as focus moves in. Focus moves in and returns to the trigger; Escape or a click outside closes it
(decisions/0053).

**Where:** http://localhost:5180/#page=components&locale=en&example=popover, heading "Popover" ("Open popover", "Read-only"). Also
the status bar's "Review R2" and "Review R3" under "Status-bar button".

## Setup

- NVDA + Firefox, NVDA + Chrome (Windows); VoiceOver + Safari (macOS); VoiceOver + Safari on iOS.
- Focus mode.

## Steps

1. **Do:** Tab to "Open popover". **Expect:** "Open popover, button, collapsed" and NVDA's "opens dialog" (wording
   varies). Enter.
2. **Expect:** "Findings on this scene, dialog" (named as its visible heading), then focus on its first control,
   "Close, button". "1 warning" is not read as you arrive (no description).
3. **Do:** Escape. **Expect:** back on "Open popover, button, collapsed".
4. **Do:** Tab to "Read-only"; Enter. **Expect:** "Read-only, dialog, Another window has this case open, so changes here
   are not kept. Close it there to edit here." (the description read as focus moves in), then "Close, button".
5. **Do:** Enter on Close. **Expect:** focus returns to "Read-only".
6. **Do:** open it again, then Tab past Close. **Expect:** focus stays in the popover or leaves it: note which (a
   non-modal popover may let Tab out; it should then close or stay usable).
7. **Do:** under "Status-bar button", Tab to "Review R3 stalled: agent quiet 4 min"; Enter. **Expect:** "Review R3,
   dialog" and its text; Escape returns to the button.
8. **iOS:** double-tap "Read-only". **Expect:** VoiceOver moves into it and reads the description; a tap outside closes it.

## Results

Write what was said, word for word where it matters, then pass / fail.

- NVDA: ____  Firefox: ____  Chrome: ____  Windows: ____
- VoiceOver / Safari on macOS: ____ / ____  VoiceOver / Safari on iOS: ____ / ____
- Date: ____  Tester: ____  Language: English

| Step | NVDA+Firefox | NVDA+Chrome | VoiceOver+Safari | VoiceOver+iOS Safari | Notes |
| --- | --- | --- | --- | --- | --- |
| 1 | | | | | |
| 2 | | | | | |
| 3 | | | | | |
| 4 | | | | | |
| 5 | | | | | |
| 6 | | | | | |
| 7 | | | | | |
| 8 | | | | | |
