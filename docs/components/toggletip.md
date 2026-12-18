# Toggletip

A mark after a label that opens a sentence or two someone asks to read: background on a setting, or a standing
condition worth knowing before acting. An instruction needed to fill a field is its hint; an icon-only control's
name is a tooltip; something to do is a popover.

## Anatomy

- `.datum-toggletip`: the mark, a `<button>` straight after the label's last word, never inside a `<label>`,
  `<summary>` or button. It draws its own glyph (circle-help, or triangle-alert with `data-variant="warning"`); its
  hit area overhangs the layout and is set by its host.
- `.datum-toggletip-content`: the text's surface, a polite `role="status"` region, in the page and empty while
  closed.
- Inside it, when open: `.datum-toggletip-caret` (hidden from assistive technology), `.datum-toggletip-text`, a
  warning's lead in `.datum-help-lead`, and at most one `.datum-toggletip-link`.
- Its hosts give it room: `.datum-property-row`, `.datum-checkbox-group`, `.datum-field-label-row`, a segmented
  control's shown legend, `.datum-section-header-row` and `.datum-dialog-title-row`.

## States

Its look, its placement and when to use it are the contract's [Overlays](../component-contract.md#overlays); it
is one of the tips of which one is open at a time (`decisions/0038`). Its own:

- **Hover, pressed and focus:** a chip round the glyph, on `surface.hover` and `surface.pressed`, with the focus
  ring round the chip; over a control, the chip is 2px round the glyph so neither touches the control.
- **Open** (`aria-expanded="true"`, `data-open` on the text): the chip stays pressed; the text is below the mark,
  or above where it does not fit (`data-placement`), with its caret on the glyph.
- **Warning** (`data-variant="warning"`): its glyph in `status.warning`, and a lead the product writes whole.
- **Forced colours:** the glyph in `ButtonText`, no chip fill, an outline while open and a `Highlight` ring.

The Toggletip block on the Components page has the mark's matrix (default, hover, pressed, focus, open, open and
focused) in each host, info and warning, with live marks beside it. The Case languages screen uses it.

## Keyboard

A disclosure button; no APG pattern covers the text, which is not a dialog.

| Key | Does |
| --- | --- |
| Tab | Reaches the mark; focus alone does not open it |
| Enter, Space | Open and pin it, focus staying on the mark; again, close it |
| Tab, from an open one | Reaches its link; Tab past the link goes on to what follows the mark, and closes it |
| Shift+Tab, from the link | Back to the mark |
| Escape | Closes it, focus stays on the mark, and goes no further, so a dialog that holds it stays open |

A press outside, a wheel, a scroll of what holds it and focus leaving close it. A pointer resting 300 ms opens it
until the pointer leaves the mark and the text; a click then pins it.

## Assistive technology

- **Role and name:** a button named by `label`, "More information" or `warningLabel` by default, with
  `aria-expanded` and `aria-controls`. Never in its host's name or description: a field, checkbox, select and
  dialog keep their own.
- **Live region:** the text is a polite region in the page before it opens, filled as it opens and emptied as it
  closes, so each opening is said; focus stays on the mark.
- **Checked so far:** in jsdom, the button and its empty region, opening by click, Enter and Space, the warning's
  lead, Escape, a press outside, one at a time, Tab to the link and back, hover timing, the hosts' names and the
  link's schemes (`Toggletip.test.tsx`). In Chromium, the browser checks (`toggletip.checks.mjs`) open it by key and
  hover, place it and its caret, follow Tab to the link and on, close it by Escape, a press and a scroll, measure its
  hit areas against its hosts, keep the mark out of a dialog's title and a field's name, and run axe on a quantity
  field with a mark; axe runs on the Components page. No real screen reader has heard it
  ([screen-reader-passes.md](../screen-reader-passes.md)).
- **Open** (`docs/backlog.md`): NVDA, JAWS and VoiceOver on each region; right to left, Firefox, Safari, touch and
  a pen; the mark after a label that wraps goes to a line of its own in most hosts.

## Plain HTML

```html
<dt>Snap to grid&#8288;<button type="button" class="datum-toggletip" aria-label="More information"
      aria-expanded="false" aria-controls="snap-help" popovertarget="snap-help"></button></dt>
<div class="datum-toggletip-content" id="snap-help" popover="auto"></div>
<p class="datum-visually-hidden" role="status"></p>
```

A closed native popover is not rendered, so its live region is the hidden paragraph beside it: the page fills it as
the popover opens and empties it as it closes, sets `aria-expanded`, `data-open` and `data-placement`, and does the
hover, Tab and closing rules. The recipe, filled and as a warning, is the header of
`packages/css/src/components/toggletip/toggletip.css`; `packages/css/examples/vanilla.html` has marks with that
script.

## React

`Toggletip` and `safeHref`, from `@assurance-forge/datum-react`:

| Prop | What it changes |
| --- | --- |
| `children` | The text, said in the live region |
| `variant` | `info` (default) or `warning`: the glyph, its colour and the lead |
| `label` | The mark's name; give each its whole name where several share a view (copy) |
| `warningLabel`, `warningLead` | A warning's default name, and the lead its text starts with (copy) |
| `link` | At most one: `{ label, href }`, left out with a warning unless `safeHref` allows it, or `{ label, onPress }` |
| `placement` | `bottom start` (default) or `top start`, flipping where it does not fit |

`Checkbox`, `Field`, `Select`, `SegmentedControl`, `Section`, `Dialog` and the quantity fields take one in their
`toggletip` prop; `MenuItem` has `help` instead.

```tsx
<Field label="Lane width" toggletip={
  <Toggletip label="More information: Lane width">Measured at the centre line.</Toggletip>
} />
```

## Records

- `decisions/0056`: a toggletip on a dialog's title, a select's label and a list's rows.
- `decisions/0042`: its hit area over a control, hung from the label's line (#242, #247).
- `decisions/0041`: after a section's title, beside the heading, not in its button.
- `decisions/0038`: one tip open at a time, toggletips included.
- `decisions/0036`: a toggletip, for what someone asks to read.
- #222 and #152: Escape is heard from the moment it is drawn, wherever focus is.
