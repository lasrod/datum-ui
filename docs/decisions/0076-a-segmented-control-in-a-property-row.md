# 0076: A segmented control in a property grid has its label in the label column

Status: accepted (2026-12-24). Issue #348. The owner chose the layout from screenshots of four options. The engineer chose
what does not show (points 3 to 5).

## Context

Assurance Forge has a switch, EN | JA, at the top of its Element Properties. In a property grid its word and (?)
belong in the label column. `SegmentedControl` draws a shown legend above the choices, so the product hid the legend,
drew the word itself with `aria-hidden` and placed its own help mark.

## Decision

1. **The label and its toggletip are in the label column,** and the segments start at the value column's edge, as a
   field does, no wider than their labels need, on the label's baseline.
2. **It stacks when the grid stacks,** and has no narrowing rule of its own. Segments that do not fit the column wrap in
   it, as they do anywhere.
3. **`SegmentedRow`, beside `QuantityRow`,** with `SegmentedControl`'s props but `showLegend`. Both draw one group.
4. **The label's text names the group** (`aria-labelledby`), without the mark. There is no `<legend>`: it could not leave
   its fieldset for the label's cell, and a hidden one would be read as well as the label.
5. **A hint or an error has the column's width,** also for a `SegmentedControl` in a `PropertyRow`.

## Rejected

- **The legend above, as today:** it takes a line more, and stands outside the columns.
- **Segments as wide as a field:** heavy for two short codes, and their width changes as the panel is resized.
- **A row that wraps by itself:** three longer choices stay on one row in a 320px panel, but the row then leaves the
  columns, and in a narrow panel its segments start at an edge no other row has.
- **A prop on `SegmentedControl`:** its root would be a fieldset or a row by turns, and it would be valid only in a grid.

## Consequences

- Three longer choices take two rows in a panel of about 320px.
- `RadioGroup` has no row of this kind: its choices are a list, and its legend is often a question.
- A label too long for its column can still put its mark on a line of its own, as in any property row.

- **Added by #361.** Point 2 stacks a `SegmentedRow` with its grid. Assurance Forge's bar holds one switch of two codes,
  which fits beside its label in a 17rem panel, so `data-narrow="beside"` on the grid keeps its rows beside their
  labels. It is the grid's and not a row's, since one row alone would leave the shared columns; an attribute and no prop,
  as `data-values` is. Stacking stays the default. Nothing checks that the controls fit: segments wrap in their column,
  and a wider control is the product's to avoid.
