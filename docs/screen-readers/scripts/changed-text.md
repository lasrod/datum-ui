# Changed text: listening script

A proposed change in a sentence or a table cell: the old text in a `<del>` and the new in an `<ins>`. Some readers say
"deletion" and "insertion" by themselves, some only in browse mode, and some not at all, so a table's cells also carry
hidden words, "Removed:" and "Added:". It takes no focus.

**Where:** http://localhost:5180/#page=components&locale=en&example=changed-text, heading "Changed text".

## Setup

- NVDA + Firefox, NVDA + Chrome (Windows); VoiceOver + Safari (macOS).
- Browse mode; VoiceOver: VO+Right.

## Steps

1. **Do:** read the sentence under the heading as a whole. **Expect:** "The test starts at the east west gate.", with
   "deletion" and "insertion" (or the reader's own words) round "east" and "west". Write whether they are said.
2. **Do:** read the same sentence word by word. **Expect:** "east", then "west", each once, with a space between.
3. **Do:** read a table cell that has a change. **Expect:** "Removed:" before the old text and "Added:" before the new,
   once each. Write whether the reader's own words double them.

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
