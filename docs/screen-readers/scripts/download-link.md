# Download link: listening script

A real `<a href download>` in the look of a button. Its description is the file's name; unavailable, it has no address
and says why (decisions/0075, 0038).

**Where:** http://localhost:5180/#page=components&locale=en&example=download-link, heading "Download link", the row under the matrix.

## Setup

- NVDA + Firefox, NVDA + Chrome (Windows); VoiceOver + Safari (macOS).
- Browse mode (NVDA: K for next link; VoiceOver: VO+U > Links) and Tab.

## Steps

1. **Do:** Tab to the row's first link. **Expect:** "Download the file, link, datum-demonstration.txt". The icon says
   nothing.
2. **Do:** Enter. **Expect:** the browser's own words about the download, if any; focus stays.
3. **Do:** Tab to the next. **Expect:** "Download datum-demonstration.txt, link", with the file's name said once.
4. **Do:** Tab to "Download for Linux". **Expect:** "link, unavailable, datum-demonstration.txt No file for this
   system" (VoiceOver: "dimmed"). Press Enter. **Expect:** "No file for this system" once more, and no download.
5. **Do:** browse through the row. **Listen for:** the file's name read again as text after each link; note whether it
   disturbs.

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
