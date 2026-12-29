# Choice field: listening script

A single-line text whose value carries one of a few options, such as a name and its language (decisions/0051). The
choice is a segmented control before the text; the pair is committed together; a refusal names which part it is about.

**Where:** http://localhost:5180/#page=components&locale=en&example=choice-field, heading "Choice field". Use the live field at the top
(the matrix below it repeats the field about 40 times; skip it). Also the screen
http://localhost:5180/#page=screen-languages&locale=en (Case languages).

## Setup

- NVDA + Firefox, NVDA + Chrome (Windows); VoiceOver + Safari (macOS); VoiceOver + Safari on iOS (in Safari a click
  on a radio does not focus it; the field focuses the chosen radio).
- Focus mode throughout. Optional: a Japanese input method, to check that the Enter that confirms a conversion does
  not commit.

## Steps

1. **Do:** Tab into the live field. **Expect:** first the choice: "Name language, grouping", "EN English, radio
   button, checked, 1 of 2" (the code then the language's name; backlog: "the options' spoken names").
2. **Do:** Tab. **Expect:** "Name, edit, Braking is acceptably safe" and the hint "Enter or leaving the field applies
   the name and its language together. Escape puts both back."
3. **Do:** Shift+Tab, Right to "JA Japanese". **Expect:** the radio checked, plus "Not applied" as part of the
   description (pending), and the text's language changes (NVDA may switch voice if Japanese is installed).
4. **Do:** Escape. **Expect:** back to EN; nothing else said, or "Not applied" no longer said on return.
5. **Do:** in the text, clear it and press Enter. **Expect:** "Error: Enter a name." said once in a polite message;
   the field reports "invalid entry". Press Enter again: said once more.
6. **Do:** type a name and press Enter. **Expect:** the line under the fields (a status) says "EN: <name> · 1".
7. **Do:** in the matrix, browse-mode read the "refused, choice" row. **Expect:** only the choice is invalid; the
   text is not. "refused, text": only the text is invalid. Note where "invalid" is said.
8. **Do:** read the "unavailable" row in browse mode. **Expect:** text field "unavailable" with "A review is running on
   this element", and each segment too. **Listen for:** the reason said for every segment as well as the text.
9. **Do:** read the "read-only" row. **Expect:** the text is read-only ("read only"), described by the language
   ("English"); no radios.
10. **Plain HTML:** `packages/css/examples/vanilla.html` names its options the same way ("JA Japanese", "EN English";
    `vanilla.mjs` checks the names). If you open it, Tab to its "Name" choice. **Expect:** "JA Japanese, radio button,
    checked", the code first, as in React.
11. **iOS:** double-tap the JA segment. **Expect:** it is read as chosen and focus stays on it.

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
