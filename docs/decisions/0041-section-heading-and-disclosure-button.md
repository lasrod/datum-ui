# 0041 — A section is a heading and a disclosure button, so its title can have a toggletip

**Status:** accepted, 9 December 2026. Answers issue #56. Builds on [0036](0036-toggletip-and-consequence-popover.md).

## Context

`Section` drew its title inside a native `<summary>`. The component contract's help mark goes "after the
label's last word", and products need one beside a section's title: Assurance Forge's Pattern Properties
has a Parameters section whose (?) says what a parameter is, and its rule is that such text sits behind a
mark, never in a standing sentence. Nothing interactive may go inside `<summary>`: a `Toggletip` there is a
control inside a control, a press on it also toggles the section, and its name joins the summary's, so the
section is read as "Parameters, About parameters". Products put the mark on the body's first line instead,
which breaks the placement, adds a row, and hides the mark with the body.

An interaction designer captured four options from the running Studio inspector ("Requested behaviour"):
A, the workaround; B, the mark before `<details>`, placed over the header; C, the mark after `</details>`,
placed the same way; D, the section as a heading holding a disclosure button, the WAI-ARIA APG accordion,
with the mark beside it. The owner could see no difference between B, C and D, which differ only in DOM and
Tab order, and chose D on the expert's recommendation: it is the only one where visual, DOM and Tab order
agree, header, then its mark, then the body, open or closed. B puts the mark before the header it explains;
C puts it after every field of an open body.

## Decision

1. **Markup.** A heading holds a `<button type="button" aria-expanded aria-controls>`, and nothing else,
   as the APG accordion has it. The mark is not in the heading, so it never joins the button's name or the
   heading's; Tab goes header, mark, body.

   ```html
   <div class="datum-section">
     <div class="datum-section-header-row">
       <h3 class="datum-section-title"><button type="button" class="datum-section-header" aria-expanded="true"
           aria-controls="b" aria-labelledby="t"></button></h3>
       <div class="datum-section-header-text"><span class="datum-section-header-label" id="t" aria-hidden="true">Requested
         behaviour</span>&#8288;<button type="button" class="datum-toggletip" aria-label="More information: Requested behaviour" …></button></div>
     </div>
     <div class="datum-section-body" id="b">…</div>
   </div>
   ```

2. **The title is a line of text over the button, and names it.** The decision note had the title as the
   button's content. A button is always an inline-block box (the HTML rendering rules turn `display:
   inline` into `inline-block`), so a title inside one wraps inside that box, and a mark after the button
   sits after the box, at the end of the longest line, not after the last word. So the title is a span in a
   line of its own, `aria-hidden`, and the button is `aria-labelledby` it: the button's name and the
   heading's are the title alone, and a voice command can say what it sees.
3. **One grid cell, nothing positioned.** The row is a grid; the heading spans it and its 12px inset, the
   button fills the heading, and the title line lies over the button in the second column, letting presses
   through to it except on the mark (`pointer-events`). The button draws the summary's chevron, hover and
   focus ring from the same rules as the summary. A first build covered the row with an absolutely
   positioned button in a `position: relative` row: with any field in the panel focused, Chromium drew the
   title with grayscale antialiasing instead of subpixel, a visible difference at 2x that the
   `invalid-focused` and `pending` baselines caught. Nothing in the row is positioned now, and nothing makes
   a stacking context.
4. **The title starts where a summary's does, whatever box the chevron gets.** The row's first column is
   an unseen copy of the chevron (`::before`, `visibility: hidden`), so the title's start is derived from
   the chevron itself, not from a number. The chevron is 6px, a 1px stroke and 3px either side, and it is a
   content box (DATUM's base sets `border-box` on `*` only), so a computed 12px put the title 1px left of
   a summary's; a product whose own reset makes pseudo-elements `border-box` gets 12px in both forms.
5. **The mark stays after the last word when the title wraps.** A word joiner alone does not hold it: CSS
   Text 3 (5.1) keeps a soft wrap opportunity before every atomic inline "even when adjacent to a character
   that would normally suppress" one, and Chromium wraps the mark alone. The title line is `white-space:
   nowrap` and the title span in it `normal`, so the title wraps as text does and the boundary before the
   mark, which the line owns, does not. Measured in English and Japanese.
6. **The mark's hit area starts at the title's end**, with the glyph 8px in, as after a `<label>`: the
   header button is a target of its own. `.datum-section-header-row` sets the toggletip's host property.
7. **Closed, the body is `hidden="until-found"`.** The browser's find in page reaches it and fires
   `beforematch`, and the section opens, as a closed `<details>` does in Chromium. A browser without it
   treats the value as `hidden`. `.datum-section-body[hidden]` drops its padding, since `until-found` keeps
   the box.
8. **React's `Section` always uses this form**, with or without a mark, so every section in a panel has
   one structure and the same keys. It looks as the `<details>` one did: every visual baseline passed
   unchanged before the Studio's mark was added, the 2x focused states included.
9. **API.** `toggletip` takes a `Toggletip` node, as `Field`'s and `Checkbox`'s slots do (the issue's
   working name was `help`; `MenuItem`'s `help` is a string that draws a mark which is not focusable, a
   different thing). `defaultOpen` stays; `open` and `onOpenChange` control it, as on `Dialog`. `level` sets
   the heading; by default it is one below the `Panel` or `Section` it is in, which a context carries: h3
   under a panel's h2, h4 under a panel at `level={3}`.
10. **Plain HTML keeps `<details>`.** `.datum-section` on `<details>`/`<summary>` is unchanged, and looks the
   same as the button form. The button form is a second supported form, for a title with a mark; it needs a
   few lines of script, which `vanilla.html` has.

## Not chosen

- **A and B and C**: see Context.
- **The mark inside the heading**, beside the button, as the decision note had it. The heading's name and
  a screen reader's reading of the heading line would include "More information: …". `aria-labelledby` on
  the heading fixes the name only, not the reading.
- **The title as the button's content**: see 2.
- **`display: contents` on the button**, which would put its text in the line: focus and the
  accessibility tree of such an element differ between engines, and the products run in Chromium and
  WebKit (Tauri on macOS).
- **The button only when there is a mark.** Two structures and two keyboard paths in one panel, and a
  product's tests would find a different element in each.
- **A `help` prop taking `{ label, text }`**: it repeats `Toggletip`'s API and leaves out its `variant`
  and `link`.

## Consequences

- `@assurance-forge/datum-css`: `.datum-section-header-row`, `.datum-section-title`,
  `.datum-section-header-text`, `.datum-section-header-label`; `.datum-section-header` on a `<button>`
  with `aria-expanded`; `.datum-section-body[hidden]`.
- `@assurance-forge/datum-react`: `Section` renders a `div`, a heading and a button instead of
  `<details>`. Its props are a `div`'s; `toggletip`, `open`, `onOpenChange` and `level` are new. A product
  that styled or queried `.datum-section[open]`, `summary` or `details` in a section, or passed `onToggle`,
  must move to `button.datum-section-header[aria-expanded]` and `onOpenChange`.
- The Studio's "Requested behaviour" has a mark saying that its numbers are requests, which the observed
  values may not meet. The Components page has a section with a mark in every state of its header and its
  mark, and a long title that wraps; the panel example has one live.
- `interact.mjs` checks, in Chromium's own accessibility tree, the button's name and state, the heading
  around it and the mark's name; Tab order open and closed; that the mark never toggles; Enter, Space and
  a press on the title or the row; the hit area at the title's end; hover; the title's coordinates against
  a `<details>` one at compact and touch; and the mark after the last word in Japanese. `vanilla.mjs`
  checks the plain-HTML form the same way, and `beforematch`.
- A word joiner does not keep any toggletip with its label's last word where the label wraps (5); the
  other hosts have the same gap, in the backlog.
- Not checked: a real screen reader, Firefox and Safari (`until-found` among them), right to left
  in a browser, and the browser's own find in page (only its `beforematch` event, fired by the test).
