# Unavailable, with a reason: VoiceOver with Safari, 30 December 2026

A control that cannot be used now stays in the Tab order (`aria-disabled`), names why in its description, says it
again in a polite message on a press, and shows it on the tooltip surface (decisions/0038). Used by Button,
Checkbox, Radio, Segmented control, Status-bar button, Field actions, menu items and table rows.

**Where:** http://localhost:5180/#page=components&locale=en&example=unavailable-with-a-reason, heading "Unavailable, with a reason". Use the live row
under the two matrices (the matrices' controls are not Tab stops; they are for sight).

## Setup

- NVDA + Firefox, NVDA + Chrome (Windows); VoiceOver + Safari (macOS); VoiceOver + Safari on iOS (a tap pins the
  reason; a tap outside closes it).
- NVDA: keep Settings > Object presentation > "Report object descriptions" on. Focus mode for the presses.
- VoiceOver says "dimmed" where NVDA says "unavailable".

## Steps

1. **Do:** Tab to "Snap to grid". **Expect:** "Snap to grid, check box, unavailable, checked, Snapping needs a
   validated map". **Listen for:** "unavailable" said twice (backlog: an `aria-disabled` checkbox).
2. **Do:** press Space. **Expect:** the box stays checked; "Snapping needs a validated map" said once as a polite
   message. **Listen for:** no "not checked" then "checked" flicker. Press Space again: said once more.
3. **Do:** press Escape. **Expect:** nothing said; focus stays on the checkbox.
4. **Do:** Tab to "All layers". **Expect:** NVDA "All layers, check box, unavailable, half checked, The layers are
   still loading" (VO: "mixed"). Space: stays mixed, reason said once.
5. **Do:** Tab to "Run on device"; Enter. **Expect:** "Run on device, button, unavailable, Connect a runtime first";
   Enter says "Connect a runtime first" once.
6. **Do:** Tab to the icon-only "Undo". **Expect:** "Undo, button, unavailable, Nothing to undo". The name tooltip
   "Undo" stays closed; the reason takes its place.
7. **Do:** Tab to "Edit something"; Enter. **Expect:** the line beside it, a status, says "1 to undo".
   Shift+Tab to Undo. **Expect:** "Undo, button" with no "unavailable" and no reason.
8. **Do:** Enter on Undo. **Expect:** the status says "Nothing to undo: the icon button says so, and names itself
   again once there is." **Listen for:** whether the focused Undo button's change to unavailable is said.
9. **Do:** Tab past the Snap (?) to the status bar's "Review R2". **Expect:** "Review R2, button, unavailable, No
   review is running"; Space says the reason once.
10. **Do:** browse mode down through the live row. **Listen for:** each reason is met twice (once as the control's
    description, once as hidden text after it). Note it; it is a candidate for tidying, not a failure by itself.
11. **Do:** browse mode to a "disabled" cell of the matrices. **Expect:** "unavailable" with no reason, and Tab skips
    it: this is the difference the component exists for.
12. **iOS:** swipe to "Run on device" and double-tap. **Expect:** VoiceOver reads the name, "dimmed", the reason;
    double-tap says the reason and does nothing else. Tap elsewhere closes the tooltip.

## Results

Write what was said, word for word where it matters, then pass / fail.

- NVDA: not tried
- VoiceOver / Safari on macOS: 26.7.3 / 27.2  VoiceOver / Safari on iOS: ____ / ____
- Date: 2026-12-30  Tester: captured automatically, not heard by a person  Language: English

| Step | NVDA+Firefox | NVDA+Chrome | VoiceOver+Safari | VoiceOver+iOS Safari | Notes |
| --- | --- | --- | --- | --- | --- |
| 1 | | | pass | | "Snap to grid Snapping needs a validated map dimmed checked checkbox"; "dimmed" once |
| 2 | | | pass | | Stays checked; "Snapping needs a validated map" on each press |
| 3 | | | pass | | Nothing said; focus stays |
| 4 | | | pass | | "All layers The layers are still loading dimmed mixed checkbox"; Space: the reason, stays mixed |
| 5 | | | pass | | "Run on device Connect a runtime first dimmed button"; Enter: the reason |
| 6 | | | pass | | "Undo Nothing to undo dimmed button" |
| 7 | | | pass | | "1 to undo"; then "Undo button" |
| 8 | | | pass | | "Nothing to undo: the icon button says so, and names itself again once there is." The change to unavailable was not heard |
| 9 | | | pass | | "Review R2 No review is running dimmed button"; Space: "No review is running" |
| 10 | | | pass | | Each reason is met twice, as the step says |
| 11 | | | not tried | | |
| 12 | | | not tried | | iOS |

DATUM: 0.6.4 and later changes. Safari's test control pressed the keys, not a keyboard, and VoiceOver's last phrase was
read as text. A phrase cut short, or the same phrase twice running, can be missed, so words that were not heard are
written as "not tried" with a note, not as a failure.

## Problems

- Pressed again, an unavailable control said nothing: #411, fixed in #412. This pass was made with the fix.

## Not covered

- The steps marked "not tried", and the parts their notes name.
- A real keyboard, and how the speech sounds to a person.
- NVDA, iOS and Japanese.
