# Table

Read-only records in rows under named columns, one row selected (the WAI-ARIA grid). For items with one name each,
use a list; for a hierarchy, a tree; for one object's properties, a property grid.

## Anatomy

- `.datum-table`: a `<table role="grid">` named by `aria-label`, its columns in `--datum-table-columns`, one CSS grid
  per row. It has no scroller of its own.
- `.datum-table-head`: the heading row, sticky in the region's scroller.
- `.datum-table-heading`: each `role="columnheader"`; a sortable one holds a `.datum-table-sort` button with its
  `.datum-table-sort-mark`.
- `.datum-table-body` and `.datum-table-row`: the `role="row"`s; `.datum-table-empty` is the one row of an empty table.
- With rows in groups (`decisions/0095`): a `.datum-table-body` per group, named by its first row, a
  `.datum-table-row.datum-table-group` whose one `.datum-table-group-heading` (`role="rowheader"`, across the columns)
  holds `.datum-table-group-text` and `.datum-table-group-count`.
- For columns that do not fit (`decisions/0096`): `data-below` on the table, and on the headings, cells and values of the
  columns that leave; `data-pin` on the name's heading and cells; and in the name's cell `.datum-table-second`, with a
  `.datum-table-value` for each such column: its heading in hidden text, and `.datum-table-value-text`.
- `.datum-table-cell`: a `role="gridcell"`, or the `role="rowheader"` that names the record, with its text in
  `.datum-table-cell-text`.
- In a cell: links (`external-link.css`), a toggletip's mark, or a `.datum-table-list` of `.datum-table-list-item`s,
  each a `.datum-table-list-mark`, an inline reference and `.datum-table-list-text`.
- `.datum-table-spacer`: in a long table, one row for each run of rows not rendered.
- A polite `role="status"` region after the table, and a `.datum-tooltip` with a cut cell's text.
- Where rows may be unavailable: a second polite region, and a `hidden` element with each unavailable row's reason.

## States

Selection, focus and the list family's edge are the contract's [States](../component-contract.md#states) and
[Families and their active edge](../component-contract.md#families-and-their-active-edge); what a table holds, how it
sorts, cuts and reaches its links is its own section, [Table](../component-contract.md#table), and rendering only the
rows in view is [Long lists](../component-contract.md#long-lists). Its own:

- **Selected** (`aria-selected="true"`): the selected surface and text, and the edge at the inline start, which
  mirrors right to left. A focused selection shows its edge inside the ring; under the pointer it keeps its surface.
- **Sorted** (`aria-sort` on the heading): the mark shows the direction; `none` on a sortable column not sorted.
- **Cut** (`data-truncate` on a cell): one line with an ellipsis, and the whole text in a tooltip on hover and on the
  focused row.
- **A link focused in a cut cell:** the ring round the cell's text and the link's 2px underline (#135).
- **A list item the product has selected** (`aria-current="true"` on its reference): a 1px edge before it.
- **A list item that stacks** (`data-stack`, #330): its reference is too long to sit beside its text, so its text goes
  on the next line, under the reference, and the list's other items keep their columns. `TableList` sets it by
  measuring; a plain-HTML page sets it itself. Without it the text keeps a floor of 6ch and the space before it, at
  most half the list, and the reference wraps. In a cut column no item stacks: a reference takes at most half the
  list, cut with an ellipsis, and the tooltip shows it whole.
- **Unavailable** (`aria-disabled="true"` on a row, `decisions/0071`, #298): the row's action cannot run now. Its text
  is `text.disabled`, as an unavailable list item's is, on the selected surface too, so selected, unavailable and
  both are three looks; links keep their colour. It stays selectable and in the arrows' order. Its reason is the
  first line of the table's tooltip, under the row's name, after the pointer rests 300 ms and on keyboard focus.
- **Empty:** the heading row, and one row that says so.
- **A group's row** (`.datum-table-group`, `decisions/0095`, #425): a row among rows, the heading medium and the count
  regular and secondary at the row's end. No hover and no selected look: it is never selected. Focused, it has the
  row's ring. It sticks under the heading row while its group scrolls, with the rule under it; a group with no
  records is its row alone.
- **Narrow** (`data-below`, `decisions/0096`, #426): below each width a column's heading and cells go and its values stand
  in the second line, in the metadata type and `text.secondary`, on the selected surface too.
- **Scrolled sideways** (`data-more`, `data-pinned`): the name's column stays, with the row's own surface and a rule at its
  end, 8px after its text, and a chevron in the heading row while more columns lie to the end. A selected row's edge and the start of a
  focus ring stay at the pane's start.
- **Forced colours:** a selected row keeps an outline; an unavailable row is `GrayText`.

The Table block on the Components page shows the rows' matrix and a long table with the stress fixture; "Table,
several links in a cell", "Table, a (?) on every row" and "Table, a list in a cell" show what a cell may hold;
"Table, a row that is unavailable" shows its matrix beside an available row's, and a live table; "Table, rows in
groups" shows a group's row in each state, a group with none and a heading that wraps, and 3,000 rows in 60 groups
with the stress fixture; "Table, columns that do not fit" shows one table at three widths and at 200 % zoom, then the
sideways scroll, in groups too, and a link that leaves, and 3,000 rows with the stress fixture. The Diagram workspace's
evidence register lets its location and what it supports leave. The away-goal dialog on the Compositions page lists goals cited already, and "Work units in
groups" there holds a register in groups beside its selected record.

## Keyboard

The APG grid, as rows: one Tab stop, and selection follows the focus.

| Key | Does |
| --- | --- |
| ↑ ↓ | Move and select, without wrapping; ↑ from the first row goes to the sorted heading |
| Home, End, PageUp, PageDown | The first and last row; a screenful |
| ← → (headings) | Move between the headings that sort; ↓ returns to the rows |
| Enter, Space (heading) | Sort: a new column ascending, the same one flipped |
| Enter (row) | The row's action, as a double click; with none, to the row's first link; with no link, it goes on |
| Enter (unavailable row) | Selects it, shows its reason at once and says it; runs nothing and goes no further. With no `onAction`, moves into the row's links, as on any row, and says the reason only on a row with none |
| F2 (row) | To the row's first link, button or reference |
| ← →, Home, End (in a row's links) | Along the row's links and references, in reading order, without wrapping |
| Escape, F2 (in a row's links) | Back to the row; an Escape while a cut cell's tooltip shows closes only that |
| Escape (row) | Closes a tooltip that shows, a reason too, and goes no further |
| ↑ ↓, Home, End, PageUp, PageDown (rows in groups) | Through every row of every group; onto a group's row they move the focus and leave the selection |
| Space, Enter (a group's row) | Nothing, and they go no further |
| ← → (row, where the table scrolls sideways) | Scroll the pane, as the browser does |

A heading whose column has left is passed over, and so are its links: F2 goes to the link in the second line.

The Tab stop is the focused row while the focus is in the table, else the selected row, else the first, which in
groups is the first group's row; an empty table's is its first sortable heading. When the focused row goes, the focus goes to the nearest row that remains,
never to the page's body, and only when it was in the table. A focused record that goes to another group keeps it.

## Assistive technology

- **Role and name:** a grid named by `label`; headings are column headers with `aria-sort`, and the `rowHeader`
  column's cells are row headers.
- **Description:** `actionHint`, what Enter does, and `linksHint`, how to reach a cell's links, read once when the
  table is entered.
- **Live region:** the result of a sort ("Sorted by Name, ascending"), once the product has made it.
- **Unavailable row:** `aria-disabled="true"`, and its reason as its description; its links and buttons take
  `aria-disabled="false"`, since they still open what they name. Enter, or a double click where there is `onAction`,
  says the reason in a second polite region, as a new element each time, emptied when the reason closes.
- **Long tables:** past `windowFrom` rows, `aria-rowcount` and `aria-rowindex` say the size and each row's place; find
  in page and browse mode reach only the rendered rows.
- **Rows in groups** (`decisions/0095`): each group is a row group named by its heading and count; its first row is
  a row with one row header across the columns (`aria-colspan`), with no `aria-selected`. The arrows stop on it, so
  focus mode reads the heading once at the boundary and reaches a group with no records.
- **Columns that have left** (`decisions/0096`): each value is read once, in its cell or in the row's header after its
  heading's name ("Brake test report Kind: Test report Updated: 2026-12-03"). No `aria-colcount`.
- **A list in a cell:** a list a screen reader counts; a mark that means something is read by its meaning. Each
  reference is described by its item's marks and text, so moving along the references reads each item whole (#322).
  A stacked item (#330) changes the layout only: the reading order and the names stay.
- **Checked so far:** in jsdom, the grid's roles, the keys, sorting, the row action, empty tables, focus when rows go,
  links, cut cells' tooltips and their languages, unavailable rows (`Table.test.tsx`), the list in a cell
  (`TableList.test.tsx`), and windowing (`windowing.test.tsx`). In Chromium, `table.checks.mjs` measures the columns, the sticky heading row and
  the edge right to left, follows the keys, links, a (?) on a row, a long table of 3,000 rows within a 100 ms task
  budget, a long list in cells, a long reference in a 190px column and in a cut one (in WebKit and Firefox too, #330), and an unavailable row (its description in Chromium's accessibility tree, the keys,
  its tooltip, Enter in a table and in a dialog), and checks forced colours; axe runs on the Components page.
  Rows in groups: `TableGroups.test.tsx` in jsdom, and the "table groups" checks of `table.checks.mjs` for the
  structure, the keys, the stuck row, right to left, forced colours, 3,000 rows in 60 groups, and Chromium's
  accessibility tree (a named row group per group).
  Columns that do not fit: `TableFit.test.tsx`, and the "table fit" checks of `table.checks.mjs`.
  `vanilla.mjs` checks the plain-HTML row, `table-groups.html` and `table-columns.html`. No real screen reader
  has heard it ([screen-reader-passes.md](../screen-reader-passes.md)). Open in `docs/backlog.md`: NVDA and VoiceOver
  on row focus and sorting, WebKit; multiple selection, resizing and reordering columns, a cell that holds a control,
  editing, a loading state; a `Table` row a context menu is opened on is not marked; a row that becomes unavailable
  while it has focus does not say so.

## Plain HTML

```html
<table class="datum-table" role="grid" aria-label="Evidence"
       style="--datum-table-columns: 5rem minmax(12rem, 2fr)">
  <thead class="datum-table-head" role="rowgroup">
    <tr class="datum-table-row" role="row">
      <th class="datum-table-heading" role="columnheader" aria-sort="ascending"><button type="button"
        class="datum-table-sort">Identifier<span class="datum-table-sort-mark" aria-hidden="true"></span></button></th>
      <th class="datum-table-heading" role="columnheader">Name</th>
    </tr>
  </thead>
  <tbody class="datum-table-body" role="rowgroup">
    <tr class="datum-table-row" role="row" aria-selected="true" tabindex="0">
      <td class="datum-table-cell datum-mono" role="gridcell"><span class="datum-table-cell-text">E1</span></td>
      <th class="datum-table-cell" role="rowheader" scope="row"><span class="datum-table-cell-text">Brake test
        report</span></th>
    </tr>
  </tbody>
</table>
```

Selection, the keys and a cut cell's tooltip are the page's without React; without script the sort buttons are
ordinary Tab stops. So is a list item's `data-stack` (#330): give it to an item whose mark slot, reference at
`inline-size: max-content` and the text's floor (6ch and `--datum-space-8`) are wider than the list, and
measure again when the list's width changes or a font loads. Links, a list in a cell, an unavailable row, an empty table and a long table's spacers are in the
header of `packages/css/src/components/table/table.css`; `packages/css/examples/vanilla.html` has a table with a link,
and an unavailable row with a script that shows and says its reason.

Rows in groups (`decisions/0095`) are a body per group, and need no script to stick:

```html
<tbody class="datum-table-body" role="rowgroup" aria-labelledby="g-cov">
  <tr class="datum-table-row datum-table-group" role="row" tabindex="-1">
    <th class="datum-table-group-heading" role="rowheader" scope="rowgroup" aria-colspan="2" id="g-cov"><span
      class="datum-table-group-text">ATE_COV.2 Analysis of coverage</span> <span
      class="datum-table-group-count">2 of 4 decided</span></th>
  </tr>
  <tr class="datum-table-row" role="row" aria-selected="false" tabindex="-1">…</tr>
</tbody>
```

`packages/css/examples/table-groups.html` has three groups, one with no records, with the page's script for the keys.
A page whose column headings or group headings wrap sets `--datum-table-head-size` on the table and
`--datum-table-group-size` on each body, as that page does, so a record brought into view stops below both.

Columns that do not fit (`decisions/0096`) leave by the stylesheet alone. For each step the table names a width in whole
rem, from 12 to 96, and the tracks that remain below it; the column's heading, its cells and its value carry the width.
The width is what the columns up to and including that one need: their minimums, 1rem between two and 1.5rem at the
edges, rounded up. Here 5 + 12 + 6.5 + 2 + 1.5 = 27:

```html
<table class="datum-table" role="grid" aria-label="Evidence" data-below="27"
       style="--datum-table-columns: 5rem minmax(12rem, 2fr) 6.5rem; --datum-table-columns-27: 5rem minmax(12rem, 2fr)">
  …
  <th class="datum-table-heading" role="columnheader" data-below="27">Updated</th>
  …
  <th class="datum-table-cell" role="rowheader" scope="row" data-pin><span class="datum-table-cell-text">Brake test
    report</span><span class="datum-table-second"><span class="datum-table-value" data-below="27"><span
    class="datum-visually-hidden">Updated: </span><span class="datum-table-value-text">2026-12-03</span></span></span></th>
  <td class="datum-table-cell" role="gridcell" data-below="27"><span class="datum-table-cell-text">2026-12-03</span></td>
```

`packages/css/examples/table-columns.html` has three steps, and the script that sets `data-more` and `data-pinned` for a
sideways scroll. Without that script the region still scrolls, with no chevron and with the name scrolling away.

## React

`Table`, `TableList` and `TableListItem`, from `@assurance-forge/datum-react`:

| Prop | What it changes |
| --- | --- |
| `label`, `rows`, `getRowId` | The grid's name; the rows, in the order shown; each row's key |
| `groups` | In place of `rows`: `{ id, heading, count?, rows }` each, in the order shown. A group with no rows is kept |
| `columns` | Each with `id`, `header`, `cell`, `icon`, `width`, `share`, `minWidth`, `leaves`, `align`, `truncate`, `sortable`, `rowHeader`, `links` |
| `columns[].leaves` | The column may leave when they do not fit, the highest number first; its value goes under the row's name. Not a `sortable` one, unless the same sort is offered outside the table |
| `selected`, `onSelect` | The selected row, kept by the product |
| `sort`, `onSortChange`, `sortedLabel` | The sorted column and direction; a heading chosen; the words said (copy) |
| `onAction`, `actionHint` | Enter or a double click on a row, and the words that say so (copy) |
| `unavailable` | A row's reason it cannot be acted on now (copy), or nothing: the row says why instead |
| `linksHint`, `emptyLabel` | How to reach the links, and an empty table's row (copy) |
| `windowFrom`, `ref` | Past this many rows (200), only those in view are rendered; `scrollToRow(id)` |
| `TableList` `marks` | Keeps the mark's slot on every item. It measures which items stack (#330) |
| `TableListItem` `reference`, `referenceLabel`, `mono`, `onOpen` | The reference that opens the item's object, its name |
| `TableListItem` `meta`, `mark`, `markLabel`, `selected` | Text after it; a mark and its meaning (copy); the current item |
| `TableListItem` `marks` | More marks, each `{ mark, label }` (copy); the list's slot widens to the widest (#322) |

```tsx
<Table label="Evidence" rows={rows} getRowId={(row) => row.id} selected={selected} onSelect={select}
  sort={sort} onSortChange={setSort}
  columns={[{ id: 'id', header: 'Identifier', width: '5rem', cell: (row) => row.id, className: 'datum-mono' },
    { id: 'name', header: 'Name', rowHeader: true, sortable: true, cell: (row) => row.name }]} />
```

## Records

- `decisions/0096`: columns that do not fit leave for a second line, and what remains scrolls sideways (#426).
- `decisions/0095`: a table's rows in groups, each under a row of its own, in one grid (#425).
- `decisions/0071`: a table row that is unavailable says why, and stays selectable (#298).
- `decisions/0069`: a list in a table cell, and the item the product has selected (#261).
- `decisions/0056`: a toggletip on a list's rows, and why such a list is a table (#97).
- `decisions/0046`: links in a table cell, reached by F2 (#122).
- `decisions/0043`: Tree and Table render only the rows in view (#40).
- `decisions/0029`: the table (#26).
- #212 a cut cell's tooltip keeps each part's language; #135 a focused link in a cut cell.
