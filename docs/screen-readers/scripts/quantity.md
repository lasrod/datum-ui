# Quantity: listening script

A value with its unit: `QuantityField` (an editable `role="spinbutton"` text input) and `QuantityRow` (read-only).
The unit is the description; pending, invalid and refused are words, never colour alone; an error is said once in a
polite message, since a description that changes under focus is not read.

**Where:** http://localhost:5180/#page=components&locale=en&example=quantity, headings "Quantity" and "Quantity, a count". Also
http://localhost:5180/#page=compositions&locale=en&example=quantity-group, heading "Quantity group".

## Setup

- NVDA + Firefox, NVDA + Chrome (Windows); VoiceOver + Safari (macOS); VoiceOver + Safari on iOS (backlog: a real
  iPhone set to a comma locale such as Swedish).
- Focus mode (NVDA enters it on a spin button).

## Steps

1. **Do:** Tab to the first "Lane width". **Expect:** "Lane width, spin button, 3.50, m" (NVDA; the unit is the
   description). VO: "3.50, Lane width, stepper/incrementable, m". Note the role word.
2. **Do:** press Up, then Down. **Expect:** each new value said ("3.60", "3.50"), with no unit repeated each time,
   or with it: note which.
3. **Do:** type "9" over the value and press Enter. **Expect:** "Lane width: Error: …" said once (the range message);
   the field reports "invalid entry". Press Enter again: said once more.
4. **Do:** press Escape. **Expect:** the stored text comes back; nothing else said.
5. **Do:** Tab to "t lateral". **Expect:** "minus 1.250" (U+2212 is read as minus, not "dash" or nothing).
6. **Do:** Tab to "pending" (3.20). **Expect:** the description "m, Not applied".
7. **Do:** Tab to "refused by owner". **Expect:** "invalid entry" and "Error: Overlaps the next lane."
8. **Do:** Tab to "missing" (Elevation). **Expect:** "No value" as the value, not "blank" or a dash.
9. **Do:** Tab to "mixed" (Set speed). **Expect:** "Mixed" as the value.
10. **Do:** browse mode to "unavailable". **Expect:** "Set speed", "Unavailable" and "The controller is external." as
    text; Tab does not stop there.
11. **Do:** under "Quantity, a count", type "12.5" into "Findings". **Expect:** the fraction refused, with its error said
    once; no unit is said (a count has none).
12. **Do:** press "Review settings…", Tab to "Findings before I am asked", change it, press Escape once, then again.
    **Expect:** the first Escape puts the text back and the dialog stays; the second closes it and focus returns to
    "Review settings…".
13. **iOS:** swipe to Lane width; swipe up and down. **Expect:** it steps by 0.10 and reads each value; editing with
    the keyboard in a comma locale accepts "3,6".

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
| 12 | | | | | |
| 13 | | | | | |
