# External link: listening script

A real `<a href>` out of the product, with the address (or given words) as its text, an arrow drawn after it, and
where it opens in its name ("(opens in a new tab)", here "(opens in the note below)"). An address that may not open
(not http or https) is plain text (decisions/0045, 0046).

**Where:** http://localhost:5180/#page=components&locale=en&example=external-link, heading "External link". The workbench routes opening to
the note under the block, so nothing leaves the page. Also the Diagram workspace's Details and Evidence tab.

## Setup

- NVDA + Firefox, NVDA + Chrome (Windows); VoiceOver + Safari (macOS).
- Browse mode (NVDA: K for next link; VoiceOver: VO+U > Links) and Tab.

## Steps

1. **Do:** Tab to the first matrix link. **Expect:** "https://example.org/run-0412 (opens in the note below), link"
   (NVDA reads the address character groups its own way; note it). The arrow says nothing.
2. **Do:** Tab to "HIL run 0412". **Expect:** "HIL run 0412 (opens in the note below), link". **Listen for:** whether the
   address tooltip that appears is read as a description (it should add the address, not repeat the name).
3. **Do:** Enter. **Expect:** nothing is said by the link; read the note: "Opened https://wiki.example.org/… ".
4. **Do:** browse to the long address. **Expect:** read whole once, despite breaking across lines.
5. **Do:** browse to "https://аpple.example/login" (non-ASCII host). **Expect:** the punycode form "xn--…" as shown.
6. **Do:** browse to the three "Not http or https" examples. **Expect:** plain text, no "link", for
   `C:\Reports\…`, `file:///…` and `javascript:alert(1)`; Tab does not stop on them.
7. **Do:** browse to "日本語". **Expect:** "HIL試験結果（第0412回）（下の注記で開きます）, link" in a Japanese voice if
   installed.
8. **Do:** browse to "A text in a language of its own". **Expect:** the Japanese text in a Japanese voice if installed,
   then "(opens in the note below), link" in the English voice.
9. **Do:** in the Diagram workspace's Evidence tab, F2 into a row's link. **Expect:** the "(opens in a new tab)" words
   with the address (see the table script, step 6).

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
