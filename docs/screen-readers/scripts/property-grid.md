# Property grid: listening script

A `<dl>` of label, value and unit rows that share columns. A missing value is a dash drawn and "No value" said; an
editable row holds a `QuantityField`.

**Where:** http://localhost:5180/#page=components&locale=en&example=property-grid, heading "Property grid". Also the "Inspector" composition
(http://localhost:5180/#page=compositions&locale=en).

## Setup

- NVDA + Firefox, NVDA + Chrome (Windows); VoiceOver + Safari (macOS).
- Browse mode for the read-only rows (NVDA: Down arrow; VoiceOver: VO+Right); focus mode for the editable row.

## Steps

1. **Do:** browse mode into the grid. **Expect:** NVDA: "definition list with 6 items" (Firefox) or "list" (Chrome),
   then "Road", "road_0412". VO: "description list". Note the words.
2. **Do:** read "s". **Expect:** "s", "1 204.375", "m": the value and unit, the thin space not read as a pause or
   "space".
3. **Do:** read "t offset". **Expect:** "minus 1.250 m" (U+2212 read as minus).
4. **Do:** read "Heading". **Expect:** "87.5 degrees" or "87.5 °": note which.
5. **Do:** read "Elevation". **Expect:** "No value", "m"; the dash is not read.
6. **Do:** Tab to "Lane width" (the editable row). **Expect:** "Lane width, spin button, 3.50, m" (see the quantity
   script); its label is not read twice.
7. **Do:** in the "Inspector" composition, browse through a section. **Listen for:** a row met three times (label,
   value, then the name again; backlog "Screen reader noise in browse mode"). Write how many times the label is heard.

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
