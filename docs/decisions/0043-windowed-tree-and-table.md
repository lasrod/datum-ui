# 0043 — Tree and Table render only the rows in view

**Status:** accepted, 9 December 2026. Answers issue #40. Builds on [0019](0019-tree.md) (flat rows,
memoised, one Tab stop) and [0029](0029-table.md) (the table's row focus and sticky heading row).

## Context

Assurance Forge's Case Explorer is DATUM's `Tree`. With a case of 5,000 nodes every row was in the page,
and its longest main-thread tasks were 50 to 64 ms after an edit and 97 to 173 ms opening a case, partly
React rendering those rows. Its budget is no task over 50 ms during an edit at 5,000 nodes, in Chromium.
Its registers are `Table`s, and can hold thousands of rows too.

DATUM measured the same on its own stress fixtures, before this change: a tree of 5,010 rows (10 acts, 10
maneuvers each, 49 events each, every branch open) and a table of 3,000 records. The longest task in each
action, from a Chromium trace, three runs, in the workbench's production build:

| Action | Before | After |
| --- | --- | --- |
| Tree: open (mount 5,010 rows) | 156–174 ms | 11–18 ms |
| Tree: ↓, move and select | 36–41 | 9–10 |
| Tree: click a row | 62 | 10–13 |
| Tree: End | 55–70 | 10–12 |
| Tree: type a name, to a row 500 on | 48–67 | 11–12 |
| Tree: close a branch of 490 rows | 47–60 | 10–12 |
| Tree: open it again | 67–101 | 10–13 |
| Tree: edit, rename the selected row | 37–48 | 12–16 |
| Tree: edit, add a row | 52–71 | 12 |
| Table: open (mount 3,000 rows) | 137–205 | 16–19 |
| Table: ↓ | 29–41 | 10–11 |
| Table: End | 47–72 | 16–17 |
| Table: PageUp | 33–40 | 10–12 |
| Table: sort by name (the page sorts 3,000 records) | 76–103 | 16–19 |

Chromium 149 (Playwright's), Windows 11, on the workbench's stress page, which also holds every other
component. Before, 10 of these 14 actions had a task over 50 ms in at least one run; now none has one over
20 ms. In the development build, where React checks and logs more, the tree's actions took 8 to 22 ms and
the table's up to 53 ms (a sort), against 32 to 387 ms and 51 to 493 ms before.

## Decision

1. **Past 200 rows, only the rows in view are rendered**, and 10 more at each end, so a key press or a fast
   scroll meets rows already there. `windowFrom` changes the number, and `Infinity` turns windowing off for
   a list that must be found and read as a document (Not done, below). A list of 200 rows or fewer
   renders every row, as before, with the same markup: no spacer, no `data-windowed`, no row count. At the
   cost measured before (about 31 µs a row in production), 200 rows render in about 6 ms, and every small
   tree, table, test and screen stays exactly as it was.
2. **Rows stay in the list's flow.** Each run of rows left out is one spacer of their height: a
   `<li class="datum-list-spacer">` in a tree, a `<tr class="datum-table-spacer">` in a table, both
   `aria-hidden`, with their size in a custom property. Rows are not positioned absolutely or moved by a
   transform, so the markup keeps the shape 0019 gave it, a row's rule, focus ring, selection edge and
   hover are the same CSS, the table's heading row still sticks, and the list, its scroller and the
   scrollbar's thumb are as long as with every row. A spacer has no role and is hidden, so a tree still owns
   only tree items (axe's `aria-required-children` passes). Neither class is needed in plain HTML, and an
   unknown spacer is harmless there: it is zero high without its property. A row after a spacer owns its
   rule, as a row after a row does. A spacer is never the scroll anchor (`overflow-anchor: none`), so when
   the browser keeps the view steady as rows above change height, it keeps a row in place.
3. **Heights are measured, not fixed.** The issue allowed a fixed row height, but names wrap (the contract:
   labels may wrap, never truncate silently), and density, text size and fonts change heights. So each row
   rendered is measured, and again when it changes size; a row not yet seen is taken as the mean of those
   that have been (before any, 32px); when the usual height changes (a density, zoom or font change), or the
   list's width does (names rewrap), every remembered height is forgotten and measured again as rows are
   seen. A windowed list lays out every row it renders (`content-visibility: visible` under
   `data-windowed`), so what is measured is real. Nothing about how a row looks changes: a long name wraps as
   it did, at every density and in Japanese. The scrollbar is exact for rows of one height, the tree's
   usual case; where some rows wrap, the length is an estimate that settles as rows are seen (3,000 table
   rows of which one in eight wraps to three lines: 89,900px from the first screen against 90,024px once
   every row was seen, never more than 0.7% off on the way). *Amended 18 December 2026 (#261):* a density,
   zoom or font change is known by most of the rendered rows measured before changing size at once, not by
   the most common height of the rows rendered changing: in a table whose rows hold one to four items in like
   numbers, that flipped as the view moved, every height was forgotten each time, and End never settled.
4. **The focused row and the Tab stop are always rendered**, in their place between spacers, wherever the
   view is. A tree also renders the ancestors of each run's first row, the kept rows' too (at most one row
   per level above a run), so every rendered row's nearest earlier rendered row of a lower level is its
   parent: an engine that takes a flat tree's parent from that row, rather than from the levels and
   positions, gets it right, and a reader in browse mode has the context. The Tab stop is the focused row while focus is in the list, else the selection (or, in a tree,
   its nearest visible ancestor), else the first row, as before. So scrolling away with a wheel or a
   scrollbar never removes the focused element: focus never falls to `<body>`, a screen reader keeps the
   row's `aria-level`, `aria-posinset` and `aria-setsize`, which every row carries, and Tab leaves from
   where it was. A key that moves to a row not rendered renders it, then focuses it in the same frame,
   and the browser's own focus scrolling brings it into view, as before. The APG tree keys (↑/↓, ←/→,
   Home/End, `*`, typing a name) and the table's (↑/↓, Home/End, Ctrl+Home/End, PageUp/PageDown, ↑ to the
   headings and ↓ back) work on the row list, not on the elements, so they reach every row.
5. **Scrolling is followed in the same frame.** The list listens to scrolling anywhere (a capturing
   listener on the window), takes the part of it that its clipping ancestors and the window leave visible,
   and when the rows in view change, renders them before the frame is painted. In 60 random jumps in each of
   seven combinations of theme, density, language and width, the first painted frame after each jump
   showed rows across the whole view every time: no blank frames.
6. **A product brings a row into view through a handle**: `ref.scrollToRow(value)` on a `Tree`
   (`TreeHandle`), `ref.scrollToRow(id)` on a `Table` (`TableHandle`). It scrolls the least distance that
   shows the row (in a tree, its nearest visible ancestor's while a branch above it is closed), renders it
   first if needed, and moves neither focus nor selection. A change of `selected` from outside does not
   scroll by itself: whether a selection made on a diagram should move the tree the person is reading is
   the product's decision, and doing it unasked would change every product's small trees too.
7. **A windowed table says its size**: `aria-rowcount` on the grid, counting the heading row, and
   `aria-rowindex` on the heading row (1) and every row, as the APG grid pattern asks when not every row is
   in the DOM. A tree needs nothing new: its rows' level and position already describe the whole tree.
8. **No dependency.** The rows are already one flat list (`treeRows`, the table's `rows`), so the window is
   about 250 lines of DATUM's own (`windowing.ts`): pure functions for the offsets, the range and the runs
   of rows and gaps, tested on their own, and one hook both components share.
9. **A tree's unseen row is a one-line row's height.** `contain-intrinsic-block-size` gave the content of
   a row not yet laid out the row's height, and the row's 4px optical padding was added to it, so at compact
   density a row not yet seen counted 28px against 24px seen. A plain-HTML tree of 5,010 rows was 139,964px
   long until scrolled through, 16% too long, and its length changed as it was read. The size is now the
   row's height less that padding; a row that wraps is still remembered at its own height once seen.
   *Amended 30 December 2026 (#413):* a tree's rows no longer have it, so each has its own height from the start.
10. **When new data removes the focused row, focus stays near it.** It went to the Tab stop, which is the
    selection or the first row, so in a long list the view jumped to the top. Now, in a tree, it moves to
    the row's parent if that remains, else, in both, to the nearest row that remains, the next as they were
    drawn and else the one before; the Tab stop only if none does. A branch closing over the focused row
    still moves focus to the branch.

## Not done

- WebKit (Safari, and Tauri's WebView on macOS) has no scroll anchoring. There, a row whose measured height
  differs from the estimate, rendered just above the view as one scrolls up, moves the rows in view by the
  difference, once per such row: only rows that wrap. Not checked in WebKit or Firefox.
- `ListBox` and `Select` lists are not windowed; nothing long uses them.
- A tree has no PageUp/PageDown, as before (the APG tree view does not ask for it).
- A real screen reader's reading of a windowed tree and table (NVDA, JAWS, VoiceOver): only the DOM,
  Chromium's accessibility tree and axe were checked.
- **Rows not rendered cannot be found or read in the page.** Find in page (Ctrl+F) finds only rendered
  rows: at 5,010 tree rows Chromium's accessibility tree holds about 30 tree items, and `window.find` does
  not reach "Event 7.3.20". A screen reader's browse mode, and its table navigation, read only rendered rows
  too. Its focus mode, entered when Tab lands in the tree or grid, reaches every row through the keys, with
  `aria-level`, `aria-posinset` and `aria-setsize` on each tree row and `aria-rowcount` and `aria-rowindex`
  on the grid. That is what the APG provides for a long tree or grid, and what VS Code's tree, AG Grid and
  MUI X's data grid do. The contract promises find in page elsewhere (a closed section is
  `hidden="until-found"`), so the limit is stated in the contract, and a list read as a document can opt
  out with `windowFrom={Infinity}`, as AG Grid's `suppressRowVirtualisation` and MUI X's
  `disableVirtualization` do.
- A tree's total size is not announced: ARIA has no property for it, and the APG does not ask for one. A
  row's level and position in its set are.

## Checked

- Unit tests (`windowing.test.tsx`): the offsets, range, runs and when to forget the heights as pure functions; a tree of
  1,000 rows and a table of 500 in jsdom: only the rows in view rendered, spacers hidden and sized, row
  positions and counts, End, Home, typing a name 500 rows on, closing and opening far away, a scroll that
  leaves the focused row in the page with the focus and an arrow that continues from it, a Tab stop out of
  view, an edit that renames the focused row, `scrollToRow`, no change at 200 rows, `windowFrom` (`Infinity`
  renders every row, a lower number windows a short list), the ancestors of each run and of the Tab stop
  rendered so that every rendered row's nearest earlier row of a lower level is its parent, and the focus
  moving to the parent or the nearest remaining row when new data removes the focused one.
- In Chromium (`interact.mjs`): on the 5,010-row tree and the 3,000-row table, the rows in the page are at
  most a view plus 20 plus 8 (the kept rows and a tree's rows above them and above the view); every
  rendered tree row follows its parent; the tree's scroll height is exactly every row's; End reaches the
  last row, rendered, focused and in view (the table's says 3,001 of 3,001, below the heading row); Home;
  typing a name; closing and opening a branch of 490 rows keeps focus; a wheel scroll keeps the focused row
  and its focus, and an arrow then continues from it into view; PageUp; an edit. Timing, from a Chromium
  trace on every run: no tree task over 50 ms, the budget, even in the development build (measured 8 to
  22 ms); no table task over 100 ms there (End measured up to 47 ms alone and 83 ms within a full `pnpm accept`, too near to hold it to the
  budget; a sort, which includes the page's own sort of 3,000 records, is reported and not held). The
  production build's numbers above were measured by hand.
- Looked at both themes, compact, comfortable and touch, English and Japanese, 1024px wide, at real size:
  the top, the middle and the end of the tree and the table, a focused last row, rows that wrap in the
  table and in a tree narrowed to 9rem, text at 200% (rows 44px, scroll height exact), and the scrollbar's
  thumb at 0%, 40% and 100%.
