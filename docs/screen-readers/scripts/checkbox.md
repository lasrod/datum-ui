# Checkbox: listening script

A native checkbox with its label, a mixed state, an optional (?) beside the label (never inside it), and an
unavailable state with a reason.

**Where:** http://localhost:5180/#page=components&locale=en&example=checkbox, headings "Checkbox" (the matrix), "Toggletip" (live
"Show hidden nodes" with a (?) and an informing message) and "Unavailable, with a reason" (unavailable ones).

## Setup

- NVDA + Firefox, NVDA + Chrome (Windows); VoiceOver + Safari (macOS); VoiceOver + Safari on iOS.
- NVDA: Tab goes to focus mode on a checkbox; Space toggles.

## Steps

1. **Do:** Tab to the first "Show lanes". **Expect:** "Show lanes, check box, not checked". Space: "checked".
2. **Do:** Tab to the "checked" row. **Expect:** "Show lanes, check box, checked".
3. **Do:** Tab to "All layers" (mixed). **Expect:** NVDA "half checked", VoiceOver "mixed". Space: "checked".
4. **Do:** browse mode to the "disabled" cells. **Expect:** "check box, unavailable"; Tab skips them.
5. **Do:** go to the "Toggletip" heading; Tab to "Show hidden nodes". **Expect:** "Show hidden nodes, check box,
   checked". The name stops at the label: "More information" is not part of it.
6. **Do:** Tab once more. **Expect:** "More information: Show hidden nodes, button, collapsed" (the (?)).
7. **Do:** Shift+Tab back to the checkbox; Space to untick it. **Expect:** "not checked", then the informing message
   "Hidden nodes are no longer exported." once (backlog: a checkbox's state followed by an informing message). Note
   the order and whether either is cut off.
8. **Do:** Tab to "Snap to grid" under "Unavailable, with a reason" (or run that script).
   **Expect:** "unavailable" and the reason; Space keeps the state and says the reason.
9. **iOS:** swipe to "Show lanes"; double-tap. **Expect:** "Show lanes, checkbox, unchecked/checked"; VoiceOver may say
   "switch button" in some versions: note the word.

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
