# Toggletip: listening script

A (?) or warning mark beside a label: a disclosure button named "More information: <subject>" or "Warning: <subject>",
with `aria-expanded`. Click, Enter or Space opens and pins its text; focus stays on the mark; the text is a polite
region in the page before it opens, filled as it opens, emptied as it closes; Tab from an open one reaches its link
(decisions/0036). Keyboard focus alone does not open it.

**Where:** http://localhost:5180/#page=components&locale=en&example=toggletip, heading "Toggletip" (the live panel at the top).

## Setup

- NVDA + Firefox, NVDA + Chrome (Windows); VoiceOver + Safari (macOS); VoiceOver + Safari on iOS (a tap opens it).
- Focus mode on the marks. The text lives at the end of the page in the DOM: in browse mode it is not next to its mark.

## Steps

1. **Do:** Tab to the mark after "Snap to grid". **Expect:** "More information: Snap to grid, button, collapsed".
   Nothing opens on focus.
2. **Do:** Enter. **Expect:** "expanded", then the text "Points snap to the nearest 0.5 m." said once (the region).
   Focus stays on the mark. **Listen for:** "Snapping guideline" (the link) read as part of the message or not.
3. **Do:** Tab. **Expect:** "Snapping guideline, link". Shift+Tab back to the mark; Escape. **Expect:** closed,
   "collapsed" if the reader reports it, nothing else said.
4. **Do:** Enter twice quickly. **Expect:** opened then closed; the text said at most once.
5. **Do:** Tab to the mark after "Lane width". **Expect:** "Warning: Lane width, button, collapsed"; Enter:
   "Warning: This value overrides the road template's." (the lead said once).
6. **Do:** Tab to "Show hidden nodes" and its mark. **Expect:** the checkbox's name is only "Show hidden nodes"; the
   mark is "More information: Show hidden nodes". Untick the checkbox: see the consequence-popover script, step 1
   (backlog: a checkbox's state followed by an informing message).
7. **Do:** Tab to "Node name" and its mark. **Expect:** the field's name is "Node name" only; its description is the
   hint "Up to 40 characters", never the toggletip's text.
8. **Do:** Tab to "Grid step" and its mark, then "Format" (segmented) and its mark. **Expect:** names without
   "More information"; each mark opens its own text.
9. **Do:** "Export settings…", in the dialog Tab to the title's mark; Enter. **Expect:** the text is read while the
   dialog is open (the region is kept visible to assistive technology over the modal).
10. **Do:** open one mark, then Tab to another and open it. **Expect:** the first closes; only the new text is said.
11. **iOS:** double-tap a mark. **Expect:** VoiceOver reads the text (or it is reachable by the next swipe); tap
    outside closes it.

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
| 10 | | | | | |
| 11 | | | | | |
