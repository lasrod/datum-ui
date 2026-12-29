# Button: VoiceOver with Safari, 30 December 2026

A native `<button>`: an action, a toggle (`pressed`), a menu button, loading (`aria-busy`), or unavailable with a reason
(`aria-disabled` plus a description).

**Where:** http://localhost:5180/#page=components&locale=en&example=button, heading "Button" (NVDA: H, or NVDA+F7 > Headings;
VoiceOver: VO+U > Headings). Do this one first: it calibrates what your reader says for name, role, state and
description, which every other script relies on.

## Setup

- NVDA + Firefox, NVDA + Chrome (Windows); VoiceOver + Safari (macOS).
- NVDA: Tab switches to focus mode on a button by itself. Turn on Tools > Speech viewer to copy exact words.
- VoiceOver: in Safari, turn on Settings > Advanced > "Press Tab to highlight each item", or Tab skips buttons.
- The matrix's hover, pressed and focus cells are real buttons with a look forced on: Tab passes through every one.
  Use them for step 1, then skip to the rows under the matrix.

## Steps

1. **Do:** Tab to the first button of the matrix. **Expect:** "Apply, button". The primary row: "Run, button" (the
   Play icon says nothing). Danger: "Delete road, button" (red is not said; the words carry it).
2. **Do:** Tab to the matrix's "toggle on" row. **Expect:** NVDA "Snap, toggle button, pressed"; VoiceOver "Snap,
   selected, toggle button" (VO words a pressed state as "selected").
3. **Do:** Tab to the "icon only" row. **Expect:** "Recenter, button". Nothing else: no "graphic", no "unlabelled".
4. **Do:** Tab to "menu button" (Arrange) and "menu, icon only". **Expect:** "Arrange, menu button, collapsed"
   (NVDA; Firefox may say "button, collapsed, submenu"); "More actions, menu button, collapsed". VoiceOver: "menu
   pop-up button". The chevron is drawn only: nothing extra is said.
5. **Do:** in the row under the matrix, Tab to "Arrange" (unavailable). **Expect:** "Arrange, menu button,
   collapsed, unavailable, The case is still being checked" (VO: "dimmed" for unavailable). Press Space. **Expect:**
   "The case is still being checked" said once more (a polite message); no menu opens.
6. **Do:** Tab to "Publish" (loading). **Expect:** the name "Publish" (the spinner is not the name), plus "busy" if
   the reader reports `aria-busy` (NVDA usually does; VO often does not). Note what is said.
7. **Do:** Tab to "Open popover" (`aria-haspopup="dialog"`, a static example). **Expect:** NVDA "Open popover,
   button, collapsed, opens dialog" (wording varies by version); VO "pop-up button".
8. **Do:** in the loading row, Tab to "Download" and "Recenter the view". **Expect:** each name whole, plus "busy" as
   in step 6.
9. **Do:** in the demo row, press "Create in 2 s". **Expect:** while it loads, the name stays "Create in 2 s"; listen
   whether "busy" is said and whether anything is said when it ends (nothing is expected). Press "Create in 20 ms":
   nothing changes audibly.
10. **Do:** Tab to "Run on device". **Expect:** "Run on device, button, unavailable, Connect a runtime first". Press
    Enter, then Enter again. **Expect:** "Connect a runtime first" once per press, nothing else happens. Escape:
    nothing said, focus stays.
11. **Do:** Tab to "Wireframe" and press Space twice. **Expect:** "Wireframe, toggle button, pressed", then the
    new state "not pressed", then "pressed". The name stays "Wireframe"; only the state changes. **Listen for:** the
    name said again with each press, or the state not said.
12. **Do:** browse mode (NVDA+Space, or VO arrows) through the "disabled" column. **Expect:** "Apply, button,
    unavailable" with no reason; Tab never lands there.

## Results

Write what was said, word for word where it matters, then pass / fail.

- NVDA: not tried
- VoiceOver / Safari on macOS: 26.7.3 / 27.2
- Date: 2026-12-30  Tester: captured automatically, not heard by a person  Language: English

| Step | NVDA+Firefox | NVDA+Chrome | VoiceOver+Safari | Notes |
| --- | --- | --- | --- | --- |
| 1 | | | pass | "Apply button"; "Run button"; "Delete road button" |
| 2 | | | pass | "Snap selected toggle button" |
| 3 | | | pass | "Recenter button" |
| 4 | | | pass | "Arrange menu pop up button"; "More actions menu pop up button" |
| 5 | | | pass | "Arrange The case is still being checked dimmed menu pop up button"; Space: "The case is still being checked" |
| 6 | | | pass | "Publish website pop up button busy menu pop up button": "website" and the role said twice come from VoiceOver's wording of `aria-busy` |
| 7 | | | pass | "Open popover dialog pop up button" |
| 8 | | | pass | "Download website button busy button"; "Recenter the view website button busy button" |
| 9 | | | pass | The name stays; neither "busy" nor the end was said |
| 10 | | | pass | "Run on device Connect a runtime first dimmed button"; the reason on 5 of 5 presses with #412 (1 of 5 before it); Escape: nothing |
| 11 | | | not tried | Unsettled. "Wireframe selected toggle button" on arrival. No new state was heard after Space, nor on a plain HTML toggle button; with VoiceOver's own press, "selected" was. Needs a real keyboard |
| 12 | | | pass | VoiceOver's cursor: "Apply dimmed button" |

DATUM: 0.6.4 and later changes. Safari's test control pressed the keys, not a keyboard, and VoiceOver's last phrase was
read as text. A phrase cut short, or the same phrase twice running, can be missed, so words that were not heard are
written as "not tried" with a note, not as a failure.

## Problems

- Pressed again, an unavailable control said nothing: #411, fixed in #412 and heard again with it.
- Step 11 is unsettled: no new state was heard after Space.

## Not covered

- The steps marked "not tried", and the parts their notes name.
- A real keyboard, and how the speech sounds to a person.
- NVDA, iOS and Japanese.
