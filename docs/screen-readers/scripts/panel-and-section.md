# Panel and section: listening script

`Panel` is a docked region: a `<section>` named by its heading, with actions, a scrolling body and a footer.
`Section` is a collapsible group inside it (the APG accordion): a heading holding a disclosure button named by the
title, with `aria-expanded`; a (?) after the title stays outside the button; a closed body is `hidden="until-found"`,
so find in page opens it (decisions/0041).

**Where:** http://localhost:5180/#page=components&locale=en&example=panel-and-section, heading "Panel and section". Also the Simulation Studio
screen's inspector (http://localhost:5180/#page=screen-studio).

## Setup

- NVDA + Firefox, NVDA + Chrome (Windows); VoiceOver + Safari (macOS).
- Browse mode (H for headings, D for regions) and focus mode for the section buttons.

## Steps

1. **Do:** browse to the panel "Region name". **Expect:** "Region name, region" (NVDA in Firefox; Chrome may only say
   the heading), "heading level 2, Region name".
2. **Do:** press H to "Open section". **Expect:** "heading level 3, Open section, button, expanded". **Listen for:**
   the title read twice (once as the button's name, once as text): it is hidden from the reader on purpose, so once.
3. **Do:** Tab to "Closed section"; Enter. **Expect:** "expanded"; Down arrow in browse mode reads "Section body".
   Enter again: "collapsed".
4. **Do:** Tab to "With a help mark". **Expect:** the button "With a help mark, expanded" (no "More information" in
   it), then Tab: "More information: With a help mark, button, collapsed".
5. **Do:** Tab to the panel with a subject title. **Expect:** "Subject: a long object name wraps and is never
   truncated Kind" as the region's name; note whether "truncated" and "Kind" run together.
6. **Do:** with a section closed, Ctrl+F for a word in its body (e.g. "body"), then Escape and read. **Expect:** the
   section opens and its button reports "expanded" when you return to it.
7. **Do:** read the footer. **Expect:** "Footer: stays below the scrolling body" once, after the body.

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
