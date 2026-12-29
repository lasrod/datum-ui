# Progress bar: listening script

React Aria's `role="progressbar"` with a label, a value as text (`aria-valuetext`), an indeterminate state described by
"Loading", a detail line as its description, and an inline form on the frame. A value change is not announced by
itself.

**Where:** http://localhost:5180/#page=components&locale=en&example=progress-bar, headings "Progress bar" and "Inline progress on the frame".
Live: http://localhost:5180/#page=compositions&locale=en&example=startup, heading "Startup".

## Setup

- NVDA + Firefox, NVDA + Chrome (Windows); VoiceOver + Safari (macOS).
- Browse mode (a progress bar takes no focus). NVDA: Settings > Object presentation > "Progress bar output" changes
  what NVDA does on value changes; leave it at the default and note it.

## Steps

1. **Do:** browse to "started". **Expect:** "Loading road network, progress bar, 0%" and the description "Step 1 of 5 ·
   road_0412.xodr" (Chrome and Firefox may differ on reading the description in browse mode: note it).
2. **Do:** browse to "partway" and "complete". **Expect:** "45%", "100%", "Done".
3. **Do:** browse to "steps as value". **Expect:** "Importing scenario, progress bar, 2 of 5" (the value text, not "40%").
4. **Do:** browse to "indeterminate". **Expect:** "Connecting to runtime, progress bar, busy" or no value, and "Loading",
   "Waiting for port 7400".
5. **Do:** browse to "failed". **Expect:** "28%" and "Error: Runtime did not answer within 10 s." (the colour is not said;
   the words are).
6. **Do:** browse the inline examples on the frame. **Expect:** "Tiles, progress bar, 182 of 240"; "Review R2, 9 of 12
   checked"; the reserved longest value ("240 of 240") is not read.
7. **Do:** run the "Startup" composition and stay on its progress bar in browse mode. **Expect:** the bar does not
   speak on every change; the composition's polite step message does, once per step. Note any beeps from NVDA.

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
| 5 | | | | |
| 6 | | | | |
| 7 | | | | |
