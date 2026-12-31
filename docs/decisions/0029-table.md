# 0029 — Table: records in rows under named columns

**Status:** accepted, 29 November 2026. Answers issue #26. Builds on [0019](0019-tree.md) (the
memoised rows and the Tab stop) and on the vertical collections' selection treatment.

## Context

Assurance Forge needs registers in its bottom dock, beside the Problems list: an evidence register,
one row per piece of evidence with its kind, where it is kept and what it supports, and a claim–evidence
register, one row per pairing. The largest case has a few hundred rows. `ListBox` holds one line of label
and meta per row, sized to its content, so nothing lines up down the list, and to assistive technology
its rows are flat text with no column headings. The workbench already had two ad-hoc tables
(`.scr-table`, `.scr-tl-table`), whose comment said there was no data table component yet: the
arrangement repeats, so it becomes a shared component.

## Decision

1. **A real table, laid out as one grid per row.** `<table role="grid">` with `rowgroup`, `row`,
   `columnheader`, `rowheader` and `gridcell` written out, as the APG data grid examples do, so the
   semantics do not depend on how an engine treats a restyled table. Table layout is not used: it cannot
   share the rest of the width between columns with a minimum, and `content-visibility` and an inset
   edge do not apply reliably to a `<tr>`. Subgrid is not an option either, since the containment that
   `content-visibility` brings disables it. Each row is `display: grid` on one custom property,
   `--datum-table-columns`, so the heading row and every row have the same columns.
2. **Columns are a length or `minmax(<length>, <n>fr)`.** Never a bare `fr`, `auto` or `max-content`,
   which would size each row's grid to its own content. `Table` builds the tracks from `width` (fixed)
   or `share` and `minWidth` (6rem by default); `tableColumns` is exported. The table is
   `min-inline-size: min-content`, so a dock narrower than the columns' minimums scrolls sideways.
3. **Row focus on a grid.** The rows take the roving `tabindex`, as `ListBox` and `Tree` do: one Tab
   stop, ↑/↓ move and select without wrapping, Home/End and Ctrl+Home/End go to the ends, PageUp and
   PageDown by a screenful. This is the treegrid pattern's row model on `role="grid"`, a departure from
   the APG grid, which focuses cells. In focus mode a screen reader reads the whole row; cell by cell
   reading with the headings is there in browse mode. Moving into a row's cells (→) is left for when a
   cell holds something to act on.
4. **Sorting from the headings, inside the grid's one stop.** A sortable heading is a `<button>` in its
   `columnheader`, with `aria-sort` on the cell: `ascending` or `descending` on the sorted column,
   `none` on the others that sort, and nothing on a column that does not. ↑ from the first row goes to
   the sorted heading (else the last used, else the first); ←/→ move between the headings that sort,
   mirrored right to left; Enter or Space sorts; ↓ returns to the rows. A new column sorts ascending and
   the sorted one flips; there is no unsorted state. The product sorts the rows: the table reports the
   request (`onSortChange`), so a product sorts Japanese and numbers as it means to. The result is said
   once in a polite status region mounted from the start. Without script the buttons are ordinary Tab
   stops, so the plain-HTML table is still sortable by keyboard.
5. **The row's action.** Enter on a row, or a double click, calls `onAction`; without one, Enter bubbles,
   as in `Tree`. `actionHint` describes the grid, read once on entry.
6. **A cut cell's full text** (owner's choice, below): a column marked `truncate` stays on one line with
   an ellipsis; the whole text stays in the DOM and in the row's name. A tooltip shows it on hover of a
   cell that is cut, and on the row that has keyboard focus, after the tooltip delay, one line per cut
   cell labelled by its heading when there are several. It stays while the pointer is on it, and Escape
   closes it. It is React Aria's `Tooltip` anchored to the cell, with the table's own state. Without
   script the tooltip is the page's.
7. **Wrapping.** A cell holds a name, so it wraps as a list row's name does: between words, in Japanese
   between characters by the strict line-breaking rules, and inside a word only when the word is wider
   than its column. `keep-all`, the property label's rule, was tried first and left a long Japanese name
   no break, so it was cut wherever the line ended. Headings are labels and keep their words.
8. **Empty.** The heading row stays, so a register's columns do not jump between tabs, and the body is
   one row that spans the columns with `emptyLabel`. The Tab stop is then the first heading that sorts.
9. **States.** The selected row is a vertical collection's: `selection.surface`, `selection.text` and the
   1px edge on the inline-start side, on the right right to left; focused, the ring inside the row and
   the edge just inside the ring; hover `surface.hover`. In forced colours a selected row has a
   `Highlight` outline, and a focused selection the double `CanvasText` one. A sorted heading is in
   `text.primary`, never the accent, which means selected.
10. **Many rows.** Rows are memoised as in `Tree`: with `columns` stable and rows keeping their identity,
    an arrow key renders the two rows that changed, and a sort reorders rows without rendering them
    again. `content-visibility: auto` skips rows out of view. The heading row sticks to the top of the
    nearest scroller, which is the region's (a dock's body): the table has none of its own. A row brought
    into view stops below it, through `scroll-margin` from the heading row's measured height.
    *Amended 30 December 2026 (#415):* `content-visibility` is taken off the rows. With it, VoiceOver in Safari read every
    cell as "blank". A plain-HTML table of 5,010 rows takes about twice as long to appear; React renders only the rows in
    view past 200 (0043).
11. **The owner's choices**, made on 29 November 2026 from captures of the live table, both themes, with
    the rows scrolled under the heading row:
    - **Rules between rows:** a `line.divider` between rows, owned by the later row. Where rows wrap, the
      rule says which cells are one record. (Not chosen: none, as a list; banding in `surface.raised`.)
    - **The heading row:** metadata size, regular, `text.secondary`, with one `line.divider` under the
      head, which marks where rows scroll under it. (Not chosen: medium weight and no rule; control
      size; a raised band.)
    - **The sort mark:** an arrow (Lucide `arrow-up`, turned for descending), drawn from `currentColor`
      after the label, on the sorted column only; its room is kept on every heading that sorts, so
      sorting never moves a label. In an end-aligned column it comes before the label. (Not chosen: an
      up-down arrow on the other sortable columns too; the drawn chevron, which reads as disclosure.)
    - **The gap between columns:** 16px. Columns have no rules, so the gap alone separates them.
    - **A cut cell:** the tooltip of point 6. (Not chosen: the selected row showing its cut cells in
      full, which moves the rows below as the selection moves.)

## Not chosen

React Aria's `Table`, to keep the markup the plain-HTML contract shows and to control the row box for
memoisation and `content-visibility`. Separate Tab stops for the sort buttons, which break the one Tab
stop of a composite. `aria-activedescendant`, which would mean scrolling by hand past rows that are not
laid out.

## Not done

Windowing (`aria-rowcount` and `aria-rowindex` then; done in [0043](0043-windowed-tree-and-table.md)), multiple selection, resizing and reordering
columns, editing a cell, a cell that holds a control and → into the cells, typeahead on the row-header
column, disabled rows, a loading state, truncating at the start or the middle of a path, and selecting
text in a cell. The Studio's `.scr-table`s hold buttons in their cells, so they stay as they are until a
cell can hold a control.

## Found in review

The code review of the first version found, and the second fixed, each with a check that failed
without it:

- Focus that left the table for nothing (a click on a canvas that takes no focus) kept the row it had
  left, so the rescue took focus back when that row went. A blur to nothing now forgets the row, unless
  the row was removed with the focus on it.
- A tooltip waiting to open was not cancelled when the focus left its row or on Escape, so it opened on
  a row without focus. Escape closes a tooltip the pointer opened wherever the focus is, and the pointer
  passing over other cells no longer closes the focused row's.
- The hover rule outranked the selected one, so a selected row lost its surface under the pointer.
- An empty table with no heading that sorts had no Tab stop; its row is now the stop.
- The sort was said when a heading asked, before the product sorted; it is now said when `sort` changes.

## Checked

Unit tests for the roles, the one Tab stop, the keys, the headings' navigation, sorting and its spoken
result, the row action, the empty table and focus when the focused row goes; each negative check broken
once and seen to fail. In Chromium (`interact.mjs`): the columns' x in every row, the selection and the
ring, ↑ to the headings and Enter sorting, the sticky heading row and rows never left under it, the cut
cell's tooltip and Escape, 300 rows at about 43 ms per key including Playwright, the edge right to left,
and forced colours. The plain-HTML table (`vanilla.mjs`): its columns, its selected edge, the cut path
and the sort buttons as Tab stops. Looked at in both themes, compact and touch, English and Japanese, a
narrow column, and in the Diagram workspace's bottom dock. Not checked: a real screen reader, Firefox and
WebKit (Tauri's engine on macOS), and right to left beyond the selected edge.

- **Changed by #426.** Columns may leave for a second line before the table scrolls sideways, and the name stays while it
  does (`decisions/0096-columns-that-do-not-fit.md`).
