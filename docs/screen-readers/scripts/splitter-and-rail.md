# Splitter and rail: listening script

A focusable `role="separator"` between two blocks (WAI-ARIA window splitter): its name says what it resizes, its
value is in rem, arrows resize, Shift for bigger steps, Home and End go to the limits, Enter closes the panel. A
closed panel leaves a rail, a named group of buttons that open it.

**Where:** http://localhost:5180/#page=components&locale=en&example=splitter-and-rail, heading "Splitter and rail" (the live demo at the top;
the matrix splitters are live too but resize nothing). In a real layout: the workspace script.

## Setup

- NVDA + Firefox, NVDA + Chrome (Windows); VoiceOver + Safari (macOS); VoiceOver + Safari on iOS (a touch drag).
- Focus mode. NVDA may treat a focusable separator as a slider-like widget; note the role word.

## Steps

1. **Do:** Tab to the demo's splitter. **Expect:** "Resize panel, separator, 12 rem" (NVDA may say "splitter"; VO
   "splitter, 12 rem"). The hint tooltip "Drag to resize…" is absent here; in a workspace it is the description.
2. **Do:** Right three times. **Expect:** "13 rem", "14 rem", "15 rem", each said once.
3. **Do:** Shift+Left. **Expect:** "11 rem" (four steps).
4. **Do:** Home, End. **Expect:** "8 rem", "24 rem".
5. **Do:** Enter. **Expect:** the panel closes and focus moves to the rail's button that took its place: "Panels,
   grouping" (NVDA may say it), "Panel, button, collapsed". **Listen for:** "document" or silence (focus lost to the
   page). In the workspace, focus is moved to the rail too.
6. **Do:** Enter on "Panel". **Expect:** the panel opens and focus moves to its "Close, button".
7. **Do:** Enter on "Close". **Expect:** as step 5: the panel closes, focus on "Panel, button, collapsed".
8. **Do:** browse to the "Vertical rail" and "Horizontal rail" examples. **Expect:** "Vertical rail, grouping",
   "Outliner, button, collapsed"; "Horizontal rail, grouping", "Telemetry", "Diagnostics (2)", "Show dock, button,
   collapsed".
9. **iOS:** swipe to the splitter; swipe up and down. **Expect:** it adjusts by a step and says the value, if VoiceOver
   treats it as adjustable; note what it does.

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
