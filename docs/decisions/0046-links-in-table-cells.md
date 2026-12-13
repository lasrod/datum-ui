# 0046 — Links in a table cell, reached by F2

**Status:** accepted, 11 December 2026. Answers issue #122, for Assurance Forge's evidence register
(lasrod/assurance-forge#1038). Amends [0029](0029-table.md), which held no control in a cell, and builds on
[0045](0045-external-link.md).

## Context

The `Table` is a WAI-ARIA grid with one Tab stop and keys on the row. The contract said a cell link keeps its
underline, but no cell could hold one: a link in a cell would be a Tab stop of its own, or out of reach. Assurance
Forge's register shows where each piece of evidence is kept, and a web address there should open, from the
keyboard as from the pointer, without the row's double-click action going off as well.

## Decision

1. **The APG grid's way into a cell's widgets, by row.** A cell may hold links and buttons. None is a Tab stop:
   the Table gives each `tabindex="-1"`. F2 on a row moves to the row's first; Enter does the same on a row with
   no `onAction`, since Enter is otherwise the row's action (0029). In the row's links, ← and → (mirrored in RTL),
   Home and End move along them without wrapping, as the row keys do not wrap; Escape or F2 returns to the row,
   though an Escape while the cell's tooltip shows closes the tooltip first and leaves the focus where it is, so the
   tooltip can be dismissed without moving the focus (WCAG 1.4.13), as on a row; ↑
   and ↓ return to the rows and move, which is where a person pressing them means to go, and ↑ from the first
   row goes to the headings, as on the row. Enter, Space and Tab are the link's: Enter opens it, Tab leaves the
   table and Shift+Tab returns to the row. A key the Table handles in a cell, and an Escape that closes a cut
   cell's tooltip, stops there: it is the table's, and a dialog or popover the table is in must not close too.
   The Table watches its body and takes each link or button out of the Tab order as it appears, since rows are
   memoised and a cell may add one later, for example once it has resolved an address.
2. **Said once.** A grid with any link says how to reach them in its description, `linksHint`, "F2 moves to the
   row's links, Escape back" by default. It is said once a cell has held a link, and stays, or from the start
   for a column marked `links: true`: a windowed table renders only the rows in view, and a description that
   came and went with them would be read differently each time the grid is entered.
3. **Pointer.** A click on a link selects its row and opens it, so the rest of the product shows which evidence
   was opened. The second click of a double click on a link is prevented, so the link opens once, and a double
   click on a link is not the row's action.
4. **Truncated cells.** A cell's tooltip shows its text as seen, without the hidden words a link adds to its
   name, and shows while a link in it has keyboard focus, so the address is seen before Enter opens it. A link in
   a cut cell can run on past the ellipsis, and the cell can hold several, so its focus ring is drawn round the
   cell's text, with room kept inside the clip, and the focused link takes its 2px underline. *Added 13 December
   2026 (#135):* Chromium and WebKit paint a cell scrolled past its ellipsis blank, so the ellipsis goes while a
   link in the cell has focus. The Table scrolls the cell to the link's start, since the browser shows whichever
   end is nearer, and the tooltip underlines that link where the cell holds more than it. Showing the cell's whole
   text in place was not taken: the row would change height, and the rows under it move, as focus arrives.

## Rejected

- **Left and right among the row's links from the row itself.** ← and → are free on a row today, but a row that
  moves focus sideways out of itself is not the APG's grid, and a screen reader in its focus mode would not be
  told it had entered a cell.
- **Each link a Tab stop.** A register of 300 rows would be 300 more stops between the grid and what follows it.
- **An "Open" button column.** A column for a button whose label is not the address, and the address would not
  be seen before the click.

## Consequences

- Plain HTML keeps the markup, with `tabindex="-1"` on each link; the keys are the page's.
- Only links and buttons: a field in a cell would need an editing mode, which the Table does not have.
