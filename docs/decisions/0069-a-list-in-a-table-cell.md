# 0069: A list in a table cell, and the item the product has selected

Status: accepted (2026-12-18); items 2 and 3 amended 20 December 2026 (#322); items 3 and 6 amended 21 December 2026 (#330). Issue #261, from the design review and accessibility audit of Assurance Forge's Claims
and evidence register (lasrod/assurance-forge#1330). The layout, semantics and keys are the issue's; the API is the
component engineer's; the owner chose the look of the selected item (A, a 1px edge before it) from screenshots of
three options and today's state.

## Context

A register row can name several objects in one cell: a claim's pieces of evidence, each an identifier, its text and
its kind, some marked as counter-evidence. Assurance Forge put a line break between them. A wrapped line then read as
another item, identifiers moved with the mark, a reference's focus ring sat on the line above, a screen reader read one
run of text with no count, and once the product selected the piece an item names nothing in the row said which.

## Decision

1. **A list, in spans.** `TableList` holds `TableListItem`s: `<span role="list">` and `<span role="listitem">`. The
   cell's text box is a span (phrasing content), where a `<ul>` is not valid HTML; the explicit roles also survive
   `list-style: none`, which drops a list's semantics in WebKit. A screen reader counts the items.
2. **Each item: a mark's slot, a reference, its text, its meta.** The reference is `ReferenceLink` in its inline form
   (0059): a button to an object inside the product, the text's colour and an underline, so it reads in the chosen
   row's selection text in both themes. The meta is `datum-meta`. The mark is a glyph or a small icon in a slot as
   wide as a small icon plus 4px; `markLabel` says what it means in hidden text, and the glyph is hidden.
   *Amended 20 December 2026 (#322): an item may carry several marks (`marks`, each with its label), such as
   counter-evidence and GSN's defeated cross, 4px apart, each as wide as a small icon; one hidden text after them
   names them all, a list in the interface's language. The reference is described (`aria-describedby`) by that text
   and the item's text, so moving along a row's references with ← and → reads each item whole, not its identifier
   alone (WCAG 1.3.1).*
3. **One grid, items as its rows (subgrid).** The references share a column and the texts another, so a wrapped line
   starts under the text, past the mark and the reference (a hanging indent), and the identifiers of items with and
   without a mark line up. The slot is kept on every item once one has a mark; `marks` (`data-marks`) keeps it on a
   list with none, so a column's identifiers line up from row to row.
   *Amended 20 December 2026 (#322): the slot is at least a small icon plus 4px, and as wide as the widest marks of
   the list, so the references of a list still share a column when an item has two. Lists without such an item keep
   the one-icon slot, and so still line up from row to row.*
   *Amended 21 December 2026 (#330), chosen by the owner from screenshots (A1): a long identifier with no break in
   it, such as `ACP2[FmeaConfidence]`, took the reference column (`auto`) nearly whole in a narrow cell, and its text
   wrapped one character a line. Now an item whose mark slot, reference and a floor for the text (6ch and the 8px
   before it) are wider than the list stacks (`data-stack`): its reference and its text span from the reference's
   line to the end, the text on the next line under the reference, the mark still in its slot. An item that spans
   the flexible text track does not size the references' track, so the other items keep their columns, and the
   identifier is not broken mid-word where a line has room for it. A wide cell looks as it did. `TableList`
   measures it: every list is watched by one shared ResizeObserver, and measured again when a font loads and when
   it renders; the lists that changed are measured together, each reference set to `max-content` for the read and
   put back before the paint. Its whole width does not depend on whether the item stacks, so an item at the
   threshold does not flip. The CSS reads only `data-stack`, so a plain-HTML page can set it; without it, the text
   track keeps its floor, at most half the list (`minmax(min(6ch + space-8, 50%), 1fr)`), and the reference wraps.*
4. **4px between items** (`space-4`, the module). The reference's ring sits on its box (`outline-offset: 0`), so it
   reaches 2px: off the line above, and inside a compact row, whose cell keeps 2px above its first line and whose
   row clips what it paints. The ring is round the reference, never the cell, a cut cell too.
5. **Keys are decision 0046's.** F2 on the row (or Enter on a row with no action) goes to the row's first reference;
   ← and → go along every link and button of the row in reading order, across items and cells, without wrapping;
   Home and End; Escape or F2 back. Nothing new: the items are buttons in a cell.
6. **A cut column** shows each item on one line, its text cut with an ellipsis. The row's tooltip, and a focused
   reference's, list every item whole, one a line, a space between its parts, each part in its own `lang`, the
   focused reference underlined (0029, #135, #212).
   *Amended 21 December 2026 (#330), chosen by the owner (C3): a cut column never stacks, since stacking would break
   one line an item. The text keeps its floor, the references' column is at most half the list (`fit-content(50%)`),
   and a longer reference is cut with an ellipsis, as the text is; the tooltip lists it whole, and shows when only a
   reference is cut.*
7. **The item the product has selected:** `selected` on the item puts `aria-current="true"` on its reference. Not
   `aria-selected`, which a button may not carry, and the row already does; not `aria-pressed`, which would make the
   reference a toggle when it opens. `aria-current` is the APG's mark for the current item of a set, and on the
   focusable reference it is read as focus arrives ("Sn3, button, current"). The CSS reads the attribute.
8. **Its look: A, chosen by the owner.** Proposed from the selection language (design-spec: a 1px indicator on the
   family's edge, and selected text), captured side by side in both themes:
   - **A. A 1px edge before the item** (chosen): `selection.indicator`, `stroke.active`, on the item's inline start,
     in the room the cell keeps for a ring (3px out), as high as the item's lines. The list's own edge at the item's
     scale, the thinnest line that says it; it stays when the focus leaves. Risk: quiet at real size.
   - **B. A 1px outline round the item**, control radius. The clearest; but a box reads near a focus ring, and is the
     heaviest line in the row.
   - **C. Only the item keeps the selected text**, the list's other items in `text.primary`. No line at all; but the
     difference is colour alone, and the row's other cells stay in the selected text, so the item's neighbours look
     least selected of all.
   Forced colours draw the edge in `Highlight`.
9. **Windowed rows of different heights (0043, amended).** Rows of one to four items in like numbers made the
   windowed table forget every height each time the view moved, and End never settled. Heights are now forgotten when
   most rendered rows measured before change size at once.

## Rejected

- **For a long reference (#330), shown beside today's state:** every item of the list stacking below a width (a
  container query), which gave items that fit two lines too; each item wrapping with plain CSS (`flex-wrap`), which
  in a wide cell started a long identifier's text after it, off the column; and a floor for the text alone, the
  identifier wrapping at its bracket or cut, which in a narrow cell still broke the identifier or hid its end, and
  pushed every item's text past it. In a cut column, the floor alone cut every text to its first word.

- **`<ul>` and `<li>`.** Not valid in the cell's span; changing the text box to a `<div>` for every cell would change
  every product's markup and its rows' names in a test's DOM.
- **A gap of 2px.** The ring reaches 2px: it would touch the line above.
- **The edge in the column gap (8px out).** In the first column it stands 3px from the row's own edge, a double line.

## Consequences

- Plain HTML: the markup in `table.css`'s header, with `tabindex="-1"` on each reference; the keys are the page's,
  and so is `data-stack` on an item that does not fit (#330).
- The row's accessible name still holds every item. A shorter name (the row header, the rest as a description) was
  raised in the issue and is not part of this decision.
