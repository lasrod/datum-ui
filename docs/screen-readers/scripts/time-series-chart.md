# Time-series chart: listening script

A live telemetry plot: a `<figure>` whose caption holds the title, unit and values as text, and a plot that is a
`role="slider"` named by the title, its value text the time and each series' value ("Latest: 00:24.0: Ego 52.30
km/h, Target 1 …"). Arrows move a cursor through time, Shift and PageUp/PageDown by larger steps, Home the start, End
the latest, Escape lets go. Values update about once a second for browsing; nothing is `aria-live`.

**Where:** http://localhost:5180/#page=components&locale=en&example=time-series-chart, heading "Time-series chart" (recorded data). Live:
http://localhost:5180/#page=compositions&locale=en&example=live-telemetry, heading "Live telemetry" (press Play).

## Setup

- NVDA + Firefox, NVDA + Chrome (Windows); VoiceOver + Safari (macOS); VoiceOver + Safari on iOS (touch-drag
  inspection; backlog).
- Focus mode on the plot (NVDA enters it on a slider). Browse mode for the header.

## Steps

1. **Do:** browse the first chart's header. **Expect:** "Velocity", "km/h", "Ego <value>", then the legend: "Ego",
   "Target 1 <value>", "Speed limit 60", "Set speed 50". The colour keys say nothing.
2. **Do:** Tab to the plot. **Expect:** "Velocity, slider, Latest: <time>: Ego <v> km/h, Target 1 <v> km/h"
   (backlog: the slider's value text).
3. **Do:** Left. **Expect:** "Inspecting: <time>: Ego …, Target 1 …" said at once, not after a frame. Shift+Left: a
   larger step.
4. **Do:** Home, then End. **Expect:** the window's start; then "Latest: …".
5. **Do:** Escape. **Expect:** the cursor lets go; note what is said.
6. **Do:** browse "empty" (Lateral offset). **Expect:** "Waiting for data", and the slider's value "Waiting for data".
7. **Do:** on "Live telemetry", press Play and Tab to a chart plot; stay 10 seconds. **Expect:** silence while the
   data streams (no per-frame speech). Left: the value of the moment under the cursor is said once, and all three
   charts' headers follow it.
8. **Do:** with Play running, browse the "Telemetry" values beside the charts. **Expect:** the values read as they are
   at that moment; NVDA does not speak on its own as they change.
9. **iOS:** swipe to the plot; swipe up and down. **Expect:** VoiceOver moves the cursor and reads the value text.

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
| 9 | | | | | |
