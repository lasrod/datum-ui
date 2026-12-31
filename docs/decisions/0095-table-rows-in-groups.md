# 0095: A table's rows stand in groups, each under a row of its own, in one grid

Status: accepted (2026-12-31). Issue #425. Who chose it: the owner, from screenshots of four looks, two places for the
count, two treatments of an empty group and two of scrolling; the engineer, for the structure, the keys and what does
not show.

## Context

Assurance Forge lists work units under the heading each belongs to, with how many are decided: "ATE_COV.2, 4 of 7
decided". One work unit across all the groups is selected. `Table` held one flat list of rows (`decisions/0029`), so
the product drew a table per group: the column headings repeated, each table was a Tab stop, the arrows stopped at a
group's end, and the product kept the one selection across them.

`ListBox` has groups (`decisions/0048`, `decisions/0094`): a heading that is never focused, a count at its end, and an
empty group left out. A table's rows are read with their columns, scroll under a heading row, and may be thousands
(`decisions/0043`).

## Decision

1. **One grid, one heading row, a body per group.** `groups` takes the place of `rows`:
   `{ id, heading, count?, rows }[]`. Each group is a `<tbody role="rowgroup">` named by its first row
   (`aria-labelledby`). That row, the group's row, is a `role="row"` with one `role="rowheader"` cell,
   `scope="rowgroup"`, across every column (`aria-colspan`), holding the heading and the count as text with a space
   between them. Row ids are unique across the groups; `selected`, `onSelect`, `onAction`, `unavailable`,
   `scrollToRow` and sorting are as they were, and the product sorts within each group.
2. **The look is a row among rows** (the owner's choice, B of four): one list row high, the row's type size, the
   heading medium in `text.primary`, the count regular in `text.secondary`, ruled as every row is. No fill, no line
   the table did not have, no new token. It has no hover: pressing it does nothing.
3. **The count is at the row's end**, in whole words ("2 of 4 decided"), as a list group's is.
4. **An empty group is its row alone**, kept, with a count that says it is empty. `ListBox` leaves an empty group
   out: its groups sort what a search found, and a group with nothing found is noise. A register's groups are the
   structure of the work, and a group with no records is a fact the person needs.
5. **The group's row sticks under the heading row** while its records scroll, and the next group's pushes it off: it
   is `position: sticky` inside its own body. It owns the rule under it, which stays with it as records pass beneath,
   on the pixel the first record's rule would have. A later group's row owns the rule above it; stuck, or brought into
   view, that rule goes under the heading row's own, so there is one rule and the headings' text stops at one place.
   Each group's body is a layer of its own (`isolation`), under the heading row's: in it the group's row is over
   whatever a cell positions, such as a link, and never over the column headings, with the focus or without. Its focus
   ring is drawn between its rules, so none of it goes under the heading row's.
   A group with no records has no rule under it, so the next group's is the only one. A long heading wraps as a
   cell does, in Japanese between phrases; the count keeps its line.
6. **A group's row is a stop of the arrow keys, and is never selected.** ↑/↓, Home, End, Ctrl+Home, Ctrl+End, PageUp
   and PageDown work on every row of every group in order. On a group's row the selection stays where it was; the
   row has no `aria-selected`; Space and Enter do nothing and are not passed on, so the page does not scroll and a
   dialog's default button does not run from a heading. F2 does nothing there: a heading holds no link or button.
   A click on it moves the focus to it and selects nothing.
7. **Why a table's group row takes the focus when a list's heading does not.** A `ListBox` option is announced with
   its group by the listbox pattern (`role="group"` with a name), and its heading is one line that never scrolls out
   of sight of its few items. A grid has no such announcement: a screen reader in focus mode reads the focused row,
   and nothing tells it that the row's `rowgroup` changed. With the group's row in the arrows' order the heading is
   heard once, at the boundary, in the order the eye meets it; an empty group, which has no record to carry its name,
   can be reached at all; and Space and Enter are free there for folding a group later.
8. **The Tab stop** is the focused row while the focus is in the table, a group's row too; else the selected record;
   else the first row, which is the first group's row. Before groups it was the first row as well. Entering there says
   which group comes first, and it is where Home goes.
9. **A record brought into view stops below the heading row and its group's row**, by a key, by the browser's own
   focus scrolling or by `scrollToRow`: `scroll-margin` of the heading row's height and the group's row's, which
   React measures onto each body (`--datum-table-group-size`) as it does the heading row's
   (`--datum-table-head-size`). Plain HTML has one list row and its rule for each unless the page sets them.
   A group's row that is stuck, or pushed off by the next group's, is drawn away from its place, and a browser asked
   to show it scrolls to where it is drawn. So React brings its body to the start instead, which is where the row
   belongs: Home from the end of a long group shows the group's start, and so does Tab into a scrolled table whose stop
   is that row. PageUp and PageDown leave the stuck row's height out of a screenful.
   A focused record that new data puts in another group keeps the focus there.
10. **Past the window threshold** (`decisions/0043`) the groups' rows count as rows: in `windowFrom`, in
    `aria-rowcount` and `aria-rowindex`. A body holds spacers for its own rows left out. The groups wholly out of
    view are one body with `aria-hidden` and one spacer, so the page holds only the groups in view, however many
    there are. The row of the group whose records are in view is always rendered, though its place may be far
    above: it is the one that is stuck. `useRowWindow` takes where to find the rows and the first row's top, since
    the rows are in several bodies below a heading row.
11. **The heading and count are nodes, and the table needs no string of them.** A table has no typeahead
    (`decisions/0029`, Not done), and the row and the body are named by their content. So there is no `textValue`.
12. **The count takes its direction from its own first letter** (`unicode-bidi: plaintext`). A count often starts
    with a number, and in a right-to-left page "1 of 3 decided" was drawn "of 3 decided 1". It still stands at the
    row's end.
13. **Plain HTML first.** The markup is in `table.css`'s header and `packages/css/examples/table-groups.html`, a
    page of its own with the script for the keys. Without React the page moves the focus and the selection, as for
    any table.

## Rejected

- **The list's heading** (A): a small secondary label with space above and no rule. It is the quietest, and in a
  ruled table it reads as a gap in the rules, and is not a row a key can stop on.
- **A band** (C): the frame's surface across the grid. A fill per group competes with the one selected row.
- **The count straight after the heading:** it moves with the heading's length, so counts do not line up down the table.
- **An empty group with a row saying it is empty:** a second row that says what the count says.
- **A heading that scrolls away:** in a region a few rows high, which group the rows in view are in is not shown.
- **A group's row that is skipped by the arrows, with each record described by its group:** the group would be read on
  every row, and an empty group could not be reached.
- **`aria-activedescendant` or a separate tree of groups:** two structures for one list; the table is already a grid of rows.
- **A table per group, inside one composite:** the columns would have to be kept equal by the product, and the
  heading row repeated or hidden.

## Consequences

- A product with groups passes `groups` and drops its tables per group, its own selection across them and the
  repeated headings. `rows` is unchanged, with the same markup and CSS as before.
- A consumer's CSS that takes every `.datum-table-row` as a record now meets the group's row too
  (`.datum-table-group`), and a table may have more than one `.datum-table-body`.
- **Sideways scrolling is open** (#426): where the region is narrower than the columns' minimums, the heading and its
  count scroll with the table, so the count can be out of view at the table's end. Keeping both in the visible pane
  needs the region's width in the table, which CSS alone does not give without a container the product would have to
  declare. It was left for the work on columns that do not fit.
- **Folding is not built.** Nothing here prevents it: the group's row has the focus, Space and Enter, and a body of its own.
- **No screen reader has heard it.** The listening script has the steps (`screen-readers/scripts/table.md`, 14 to 17);
  whether NVDA, JAWS and VoiceOver read the row header once at the boundary, and what they say for the row group, is
  not known. Chromium's accessibility tree has each body as a row group named by its heading and count.
- The selected record may be out of the page in a long table while the focus is on another row; it is rendered again
  as the Tab stop once the focus leaves, as before.

## Checked

In jsdom (`TableGroups.test.tsx`): the roles and names, the one Tab stop, every key over groups with an empty one,
Space and Enter on a group's row, a click, the headings above, the focus when a group goes, `scrollToRow`, and
windowing with groups. In Chromium, Firefox and WebKit (`table.checks.mjs`, "table groups" and "long table groups"):
the structure, the rules, the keys, the stuck row and the one that pushes it off, a record never left under either,
`scrollToRow` in the Compositions page, right to left, forced colours, and 3,000 rows in 60 groups. The accessibility
tree is read in Chromium alone, and forced colours in Chromium and Firefox. Looked at in Chromium, in both themes,
three densities, English and Japanese, 360px wide, right to left and forced colours. No screen reader has read it
(`docs/screen-readers/scripts/table.md`, steps 14 to 17).

- **Changed by #426.** Under a sideways scroll the heading and its count stay in the pane
  (`decisions/0096-columns-that-do-not-fit.md`).
