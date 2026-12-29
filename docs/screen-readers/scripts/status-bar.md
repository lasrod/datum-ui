# Status bar: listening script

The window's or region's bottom edge: a `<footer>` with no role of DATUM's; its items carry their own (Status text,
Status-bar buttons, a Status-bar message, plain text). Assurance Forge's frame.

**Where:** http://localhost:5180/#page=components&locale=en&example=toolbar-and-status-bar, heading "Toolbar and status bar" (static), and heading
"Status-bar button" (the live bar under its matrix). Also the Diagram workspace's bar.

## Setup

- NVDA + Firefox, NVDA + Chrome (Windows); VoiceOver + Safari (macOS).
- Browse mode first (D for landmarks in NVDA; VO+U > Landmarks), then Tab.

## Steps

1. **Do:** NVDA: press D until the status bar, or open NVDA+F7 > Landmarks. **Expect:** a "content info" landmark only
   where the footer is not inside a section or region; inside the workbench blocks it is likely no landmark. Note what
   is said; a product's frame (outside any section) gets "content info".
2. **Do:** browse through "Toolbar and status bar"'s bar. **Expect:** "Connected", "1 warning", "Attribution": the words,
   no shape names; the spacer says nothing.
3. **Do:** Tab through the live bar under "Status-bar button". **Expect:** only the buttons are Tab stops ("Review R2 …",
   "Review R3 stalled …", and Undo when present); "Saved", "Brake controller case" and "SACM 2.3" are passed.
4. **Do:** in the Diagram workspace, Tab to "1 problem". **Expect:** "1 problem, button, expanded" (it shows the
   Problems panel; `aria-expanded` follows it). Enter. **Expect:** "collapsed", and the message "Hid Problems"
   said once (see the status-bar-message script).
5. **Do:** Tab to "Evidence". **Expect:** "Evidence N of M located, button, expanded/collapsed": the count is in its name.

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
