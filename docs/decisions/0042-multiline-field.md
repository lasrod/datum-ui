# 0042 — A multi-line field grows to a limit, then scrolls; a field's label row stands on its own

**Status:** accepted, 9 December 2026. Answers issue #50. Builds on [0015](0015-open-fields.md) (a text
area keeps its box) and [0036](0036-toggletip-and-consequence-popover.md) (the toggletip and its hosts).

## Context

`Field` rendered only an `<input>`. A text area had CSS in `field.css` but no component, so a product that
needed prose with a (?) built the label row by hand. In Assurance Forge that put the (?) 12px from its
label, and let its hit area reach the text area; it uses a stand-in, `FieldLabelRow`, until DATUM has one.
The issue asked for a multi-line `Field` with a label, a toggletip, a hint and a number of rows, growing to
fit its content, and for a supported way to use a field's label row in a product's own label | field grid
that is not a `PropertyRow`.

The CSS a text area had was the browser's: a fixed number of rows, a resize grip in both directions, and
no block inset, so its first line sat about 5px higher than an input's text, against the top edge.

An interaction designer captured three options from the running workbench, in a 320 × 520 inspector dock
at real size, in both themes, compact and touch, English and Japanese, with a short text and a long one:

- **A, fixed rows** (the current CSS): three lines, then a scroll inside a small window, and the browser's
  grip, which can widen the box out of its dock.
- **B, grows without limit**: the box is as tall as its text, so a long text pushes the hint and the next
  field out of view.
- **C, grows to a limit, then scrolls**: short text stays small, long text gets room, and the next field
  stays in reach.

The owner chose C on 9 December 2026, from those screenshots. The basis is the designer's survey of
Atlassian, Primer and MUI, whose text areas grow with their content, or between a least and a greatest
number of rows (MUI's `minRows` and `maxRows`), rather than leave the size to a grip.

## Decision

1. **A text area grows with its text, from a least number of lines to a greatest, then scrolls.**
   `textarea.datum-input` takes `field-sizing: content`, a least height of `--datum-textarea-rows` lines (3)
   and a greatest of `--datum-textarea-max-rows` lines (10), then scrolls inside its box;
   `data-max-rows="none"` lifts the limit. Both limits are counted in lines (`lh`), not pixels, so they hold
   at every density, text size and language.
2. **No resize grip** (`resize: none`). A box widened by hand can leave its dock and push the panel
   sideways, against reflow (WCAG 1.4.10); a vertical grip is not needed once the box grows by itself.
3. **No script fallback.** Where `field-sizing` is not supported (Chrome 123, Safari 26.2 and Firefox 152
   have it) the box keeps its `rows` attribute's height, within the same limits, and scrolls. React and
   plain HTML behave alike; a page that wants the same least height everywhere gives `rows` and
   `--datum-textarea-rows` the same number.
4. **Its first line sits where an input's text does.** The block inset is derived from tokens:
   `(--datum-control-height − 1lh) / 2 − --datum-stroke-structural`, never below 0. On a 20px line that is
   5px compact, 9px comfortable and 13px touch, so a box of one line is exactly one control tall and its
   first line is centred where a single-line field's text is. This is an optical value, recorded here and
   beside it in `field.css`; nothing else in the field moves for it.
5. **The box keeps its states.** Hover strengthens the box to `text.secondary`, as a field's returns on
   hover; `aria-invalid` draws it in `status.error`, with the focus ring moved outside so a focused invalid
   box keeps its error boundary, as an input group does; disabled takes `line.divider` and
   `surface.panel` (`GrayText` in forced colours).
6. **React: `Field` with `multiline`.** `rows` is the least number of lines (3) and `maxRows` the greatest
   (10); `maxRows={null}` lets it grow without limit (`Infinity` does the same). Values other than the
   defaults reach the CSS as `--datum-textarea-rows` and `--datum-textarea-max-rows` on the element.
   `unit` and `numeric` are refused with `multiline` by the types: a quantity is a single line. The label
   row is `Field`'s own: the label above, a `toggletip` straight after its last word, the `hint` below and
   linked by `aria-describedby`, an `error` that replaces it with its prefix.
7. **The label row is `FieldLabel`, and stands on its own.** `Field` draws it for a label with a mark;
   exported, it is the label cell of a product's own label | field grid. `.datum-field-label-row` outside a
   `.datum-field` is that cell: its line is centred on the field's first line
   (`padding-block-start: (control height − metadata line height) / 2`), one line or many, and its mark's
   hit area reaches across the column gap and no further, as in a property label. Above a control of the
   product's own, the row goes in a `.datum-field`, whatever the control is. The structure says which: no
   attribute to set. The row does not wrap at the mark, and the label in it wraps between words, never
   inside one (`keep-all`), as a property label and a section's title line do
   ([0041](0041-section-heading-and-disclosure-button.md)). Measured from 60 to 220px wide: an English label
   that wraps keeps its mark after its last word at every width (it left it at 56 widths before). A Japanese
   label with no break between its words, wider than its container, still drops the mark to a line of its
   own at some widths, before and after this change: Chromium breaks there as it wraps the run as a last
   resort. A grid with a `min-content` label column never narrows below such a label, so it does not happen
   there; the rest is in the backlog.
8. **A field label's mark is hung from the line's top** (the defect #50 also reported). Its 24px hit area
   was centred by `vertical-align: middle` on the text's middle, about 0.9px below the 16px line's centre,
   so it reached 0.91px into the control under it at every density, and a click on the control's top row of
   pixels could open the toggletip. It now hangs from the line's top, as a stacked property row's already
   did: the 4px above the line, the line and the 4px gap, ending on the control's top edge. The glyph moves
   0.91px up, onto the line's centre. Measured in Chromium at compact, comfortable and touch: no other
   host's mark moved (property labels wide and stacked, checkboxes, section titles, menu items), to 0.01px.

## Consequences

- Assurance Forge can drop `FieldLabelRow` for `FieldLabel`, or `.datum-field-label-row` in plain markup,
  and its text properties can use `Field multiline` where they are a label, a box and a hint.
- Every visual baseline with a field label's mark moved by under a pixel: the glyph, the chip and the focus
  ring are 0.91px higher.
- The Translation screen's segment editor keeps its own sizing (two lines, a 4px inset, a vertical grip),
  set by the composition over the shared text area; it gains the 10-line limit. Moving it onto the shared
  field is in the backlog.
- A box at its limit scrolls inside a dock that may scroll too. Keeping the caret in view while the box
  grows inside a scrolling dock, and scroll chaining at the box's end, are in the backlog, with WebKitGTK
  and 400% zoom, which were not checked.
