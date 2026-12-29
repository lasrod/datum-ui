# Status-bar button: listening script

A standing state in the status bar that opens the panel holding it: a native button whose label says the condition
("Review R3 stalled: agent quiet 4 min"), an optional count in words that is part of its name ("Review R2 3 of 5
checked"), a tone that is glyph and colour only, and `aria-expanded` when it opens something. A changed count is not
announced by the button (decisions/0037).

**Where:** http://localhost:5180/#page=components&locale=en&example=status-bar-button, heading "Status-bar button" (the live bar under the
matrix, with "Check one more"). Also the Diagram workspace's bar.

## Setup

- NVDA + Firefox, NVDA + Chrome (Windows); VoiceOver + Safari (macOS).
- Focus mode.

## Steps

1. **Do:** Tab to "Review R2". **Expect:** "Review R2 0 of 5 checked, button, collapsed" (NVDA may add "opens dialog";
   it opens a popover). The track and the reserved width ("5 of 5 checked") are not read.
2. **Do:** Shift+Tab to "Check one more"; Enter three times. **Expect:** each press, the bar's message says "Checked
   item 1", "Checked item 2", "Checked item 3" once each; the button itself does not speak.
3. **Do:** Tab to "Review R2". **Expect:** its name now has "3 of 5 checked".
4. **Do:** Enter. **Expect:** "Review R2, dialog", "Demonstration: a product opens its review panel here."; Escape returns
   to the button, "collapsed".
5. **Do:** Tab to "Review R3 stalled: agent quiet 4 min". **Expect:** the whole label; the warning glyph adds nothing.
6. **Do:** press "Check one more" until 5, then once more. **Expect:** "Check one more, button, unavailable, Every item
   is checked"; Enter says the reason.
7. **Do:** in the "Unavailable, with a reason" block, Tab to "Review R2" in its bar. **Expect:** "Review R2, button,
   unavailable, No review is running".
8. **Do:** in the Diagram workspace, Tab to "1 problem" and "Evidence …". **Expect:** "expanded" while their panel shows;
   Enter flips it and the message says what changed.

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
| 8 | | | | |
