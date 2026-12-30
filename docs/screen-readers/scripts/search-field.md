# Search field: listening script

A search box over a list of results that stays: ↓ goes to the results, ↑ on the first goes back, Enter opens the first.
Moving in the list opens nothing (decisions/0093, 0094).

**Where:** http://localhost:5180/#page=compositions&locale=en&example=find-and-its-results, heading "Find and its results", the first
panel.

## Setup

- NVDA + Firefox, NVDA + Chrome (Windows); VoiceOver + Safari (macOS).
- Focus mode in the field and the list. VoiceOver: use the arrow keys without VO.

## Steps

1. **Do:** Tab into the field. **Expect:** "Find", a search field, "sensor failure". Write whether the results are
   mentioned (`aria-controls`).
2. **Do:** type "x", wait, then delete it. **Expect:** the number of results said once each time ("No match", then
   "7 results" or the number shown).
3. **Do:** ↓. **Expect:** "Results", list, the group's name with its number ("All the words 1"), then the row: "G7 Goal A sensor
   failure is detected", then its excerpt and "Under S2, G2, G6". The marked words sound like the rest. Write whether
   "highlight" or the like is said.
4. **Do:** ↓ twice. **Expect:** each row's name and description; the next group's name once; nothing opens.
5. **Do:** Enter, then ↓, then ↑. **Expect:** "selected" on the row opened when the focus returns to it, and not on the
   other. Read the line under the panel: "Opened …".
6. **Do:** ↓ to "Show 3 more", Enter. **Expect:** its words as an option; then the first new row is said.
7. **Do:** Home, ↑. **Expect:** the search field again, with its text.
8. **Do:** Tab from the opened row. **Expect:** "Actions for …", menu button.
9. **Do:** in Japanese (`locale=ja`), with a real input method, type せんさー, convert it and press Enter to accept.
   **Expect:** Enter accepts the word and opens nothing; the results come once.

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
| 9 | | | | |
