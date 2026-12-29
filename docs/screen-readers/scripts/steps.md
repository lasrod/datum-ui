# Steps: listening script

The stages of a long operation, an `<ol role="list">` named by `aria-label`, each step's state as shape plus word, and
`aria-current="step"` on the current or failed step.

**Where:** http://localhost:5180/#page=components&locale=en&example=steps, heading "Steps". Live: http://localhost:5180/#page=compositions&locale=en&example=startup,
heading "Startup", and the screen http://localhost:5180/#page=screen-startup (add `&fixture=failed` for a failure).

## Setup

- NVDA + Firefox, NVDA + Chrome (Windows); VoiceOver + Safari (macOS).
- Browse mode (NVDA: L for next list; VoiceOver: VO+Right).

## Steps

1. **Do:** browse into the "running" example. **Expect:** "Import, list with 3 items", then "Read file Done",
   "Validate geometry against OpenDRIVE 1.8 In progress, current step" (NVDA: "current step"; VO: "current step"),
   "Write map Waiting".
2. **Do:** read "failed". **Expect:** "… Failed, current step" on the failed one, and "Write map Not run".
3. **Do:** read "complete". **Expect:** three "Done"; no "current".
4. **Do:** on the Startup composition, wait while it runs. **Expect:** a polite announcement when the step changes (the
   composition's own region), once per step; the list itself does not talk.
5. **Do:** on `#page=screen-startup&fixture=failed`. **Expect:** what failed and what to do is said or reachable as
   text after the list.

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
