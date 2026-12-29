# Disclosure list: listening script

A list where each item unfolds: a named list of native `<details>` (decisions/0078).

**Where:** http://localhost:5180/#page=components&locale=en&example=disclosure-list, heading "Disclosure list", example "Under a Section title". Also
the Diagram workspace's File > "About this workbench…".

## Setup

- NVDA + Firefox, NVDA + Chrome (Windows); VoiceOver + Safari (macOS).
- Tab, then read in browse mode (NVDA: Down arrow; VoiceOver: VO+arrows).

## Steps

1. **Do:** Tab to "component-001" under "Components". **Expect:** the list "Components" with 6 items, then "component-001
   Apache-2.0", collapsed. The role differs by reader: "button", "disclosure triangle" or "summary".
2. **Do:** Enter. **Expect:** "expanded". Tab: "Licence of component-001, grouping".
3. **Do:** Shift+Tab, then Space. **Expect:** the row again, then "collapsed".
4. **Do:** move by headings (NVDA: H). **Expect:** the rows are skipped.
5. **Do:** open the About dialog. **Expect:** "About this workbench, dialog", then its hint as the only description. Tab:
   "About this workbench, grouping", the part that scrolls. Tab: "Filter, edit, 80 of 80".
6. **Do:** type "007". **Expect:** "1 of 80" said once typing stops.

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
