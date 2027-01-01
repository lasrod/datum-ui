# 0096: Columns that do not fit leave for a second line, and what remains scrolls sideways

Status: accepted (2026-12-31). Issue #426. Who chose it: the owner, from screenshots of today's table and four options
at 900, 560 and 360px and at 200 % zoom: B is the rule and A its floor. The engineer, for how the steps are made, the
keys, and what does not show.

## Context

Nothing said what a table does when its columns do not fit. The region scrolled sideways (`decisions/0029`), and the
only sign was a scrollbar, which macOS and touch hide. In a pane that does not scroll the last columns were cut with no
sign. So each product made up its own answer. `decisions/0095` left a group's heading and count, which scrolled away
sideways, to this issue.

## Decision

1. **Columns leave first.** A column with `leaves` may leave, the highest number first; equal numbers leave together.
   Without it a column never leaves, and the `rowHeader` column never does. Its value goes to a second line under the
   row's name: metadata size, `text.secondary`, 12px between two values, in the columns' order, wrapping between values.
   Each has its heading before it in visually hidden text. A record with no value there has no label either.
2. **A column leaves when the columns up to it need more than the pane has:** their minimums (`width` or `minWidth`),
   1rem between two and 1.5rem at the edges, rounded up to a whole rem. A name narrower than its minimum, or a cut
   column, is never the way a column fits.
3. **The steps are container queries in the package's CSS**, one for every whole rem from 12 to 96
   (`table-steps.css`). A query cannot read a custom property, so its width is a literal, and the table names the ones
   it uses: `data-below="48 40 33"` on the table with the tracks that remain in `--datum-table-columns-48` and so on,
   and `data-below="48"` on that column's heading, its cells and its value. So plain HTML, a server-rendered page and
   React get the same steps with no script, no `<style>` a content policy would refuse, and no first frame that is
   wrong. Zoom and larger text make the pane fewer rem wide, and act as a narrow pane does.
4. **The table is the container**, where a column may leave or its rows are in groups. Such a table takes its pane's
   width and gives it none. A table with neither sizes itself as before.
5. **Each value is in the page twice and drawn once.** The same step that takes the cell out with `display: none` puts
   the value in the second line, so a screen reader meets it once at any width. There is no `aria-colcount`: the
   columns that have left are not columns then. A group's row keeps `aria-colspan` for all of them.
6. **The floor: what remains scrolls sideways, and the name stays.** The `rowHeader` column (else the first that never
   leaves) sticks at the pane's start, with the row's own surface. Once scrolled, a 1px `line.divider` marks its end,
   and it carries the selected row's edge and the start of the focus ring. While more columns lie to the end, a chevron
   stands at the pane's edge in the heading row. It is a sign, not a button. The name is let go where another column
   would not have 6rem beside it. This holds for every table, also one that sets no `leaves`.
7. **`data-more` and `data-pinned` say it**, set by React as the pane scrolls or changes size, on the table's element and
   without a render. A plain page sets them with a few lines of script (`packages/css/examples/table-columns.html`).
8. **A group's heading and count stay in the pane** under a sideways scroll, by CSS alone: the heading's cell is as wide
   as the pane and sticks at its start.
9. **Layers.** Each body is a layer under the heading row's, in groups or not. In it, from below: the cells, the name's
   cell, the focused row's ring, a group's row. The ring is drawn after the cells for that reason, on the same pixels.
10. **A sort by a column that has left stays.** The order, and what was said of it, do not change with the width. The
    heading went with its sort button and its arrow, and nothing in the table then says or changes that order. At 200 %
    zoom that is a function lost (WCAG 1.4.4). So a column people sort by has no `leaves`, unless the product offers the
    same sort outside the table and shows the current one there, as the specimen's `Select` does. The table does not
    enforce it: it cannot know what stands outside it. ↑, ←
    and → go along the headings that are there, and an empty table's Tab stop is one that never leaves.
11. **Links and buttons.** One in a column that has left is reached by F2 in the second line; its twin is not. When a
    column leaves or comes back with the focus in it, the focus goes to its row, or to a heading that is there. A link
    or a heading the keys go to is brought wholly into view, clear of the name's column and of the chevron. A cut path
    is whole in the second line, and wraps.
12. **← and → on a row scroll the pane**, as in any region the browser scrolls. ↑ and ↓ keep the place sideways.
13. **In a long table** a row reached by a key is kept in view while the rows drawn above it are measured, since rows
    grow as columns leave. So is the focused row as the width changes, if it was in view. WebKit does not keep a scroller's place by itself (`decisions/0043`).

## Rejected

- **Only the sideways scroll** (A alone): one column at a time beside the name in a narrow pane, and a record is never
  read whole.
- **Columns leave for the selected row's details** (C): a count in the heading row says how many have gone, and only one
  record's values can be read at a time. It also needs a panel the table does not own.
- **Each record a block** (D), a label and a value a line: nothing is hidden, and three records fill the pane.
- **Measuring in React and rendering one of the two places:** plain HTML would need its own script for the rule itself, and a
  server-rendered page would be wrong until it ran.
- **A generated style sheet per table:** exact widths, and a content policy may refuse it.
- **The sorted column never leaves:** choosing a sort would change the columns under the pointer.
- **A sort button, or the arrow, in the second line:** the line is for reading, and one per row would repeat it.
- **An `aria-label` or a count for the chevron:** nothing is hidden from a screen reader, which reads past the edge.

## Consequences

- A product adds `leaves` to the columns that may go. Give widths in rem: one in another unit than rem or px counts as
  6rem, and the table then scrolls a little before the column leaves.
- **Every table that overflowed now has a chevron, and its name stays.** A consumer's CSS on `.datum-table-row` or its
  outline should expect the ring in `::after` while `data-more` is there.
- A table with `leaves` or groups gives no width to a pane sized by its content: such a pane needs one of its own.
- The steps add about 26 kB to the bundled CSS, uncompressed. A table that needs more than 96rem has its steps at 96rem,
  and scrolls above it.
- An engine that still gives an inline-size container layout containment, as CSS did before 2024, may not let the pane
  scroll to what overflows such a table. The engines tested do not.
- `cell` is called twice for a column that may leave, so a cell that keeps state of its own keeps it in each place, and
  an `id` it writes would be in the page twice.
- The gaps and edges are px and are counted as at a root of 16px. With a smaller root font size a column leaves a little
  late, and the table scrolls until it does.
- The focused row's tooltip for a cut cell that is scrolled out of view stands under the name, with the heading's name.
- No screen reader has read it, and no touch device has scrolled it. Steps 18 to 20 of `screen-readers/scripts/table.md`
  are the listening.

## Checked

In jsdom (`TableFit.test.tsx`): the widths and tracks, what the page holds, the keys past a heading that has left, F2 in
either place, an empty table's stop, and the sides of a sideways scroll. `scripts/table-steps.test.mjs` holds the CSS to
the widths React may name. In Chromium, Firefox and WebKit (`table.checks.mjs`, "table fit" and "long table fit"): the
table at three widths, at 200 % zoom and with text at 200 %, each step to the pixel, every value drawn once, the focus
as columns go and come, the floor, its layers, groups, 3,000 rows, and right to left. The accessibility tree is read in
Chromium alone, and forced colours in Chromium and Firefox. The plain page is checked with script off and on
(`vanilla-table-columns.mjs`). Looked at in Chromium in both themes, compact and touch, English and Japanese, right to
left and in forced colours, beside the prototype.

- **Changed by #437.** The name's column takes 8px of the 16px after it while it stays, so its text ends 8px before the
  rule and does not touch what passes under it. Its text keeps its width, and no row grows. Whether the name stays is
  still decided by its column's width: a page that sets `data-pinned` itself leaves out the margins at both sides.
