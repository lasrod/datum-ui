# 0074: A number reads left to right in a right-to-left page

Status: accepted (2026-12-21). Issue #63. The engineer chose it: it settles how a number's own characters are
ordered, which has one right answer, and leaves where a unit goes, which shows, as it was.

## Context

Issue #63 added a right-to-left run of the workbench (`dir=rtl`). Its screenshots showed the Studio inspector's
values out of order: −1.250 drawn as "1.250−", and 1 204.375, grouped with a space, drawn as "204.3751". The
Unicode bidirectional algorithm orders a minus sign and the runs either side of a space by the paragraph's
direction, so in a right-to-left paragraph the sign moves after the digits and the groups change places. A value
read that way is a wrong value. The time-series chart's tick labels and readings did the same: its canvas inherits
the page's direction.

Right-to-left scripts write numbers left to right, with the sign before the digits. Nothing here translates into a
right-to-left language yet; the products may.

## Decision

1. **A quantity's value and its input, and a chart's value, are a left-to-right isolate:** `direction: ltr` and
   `unicode-bidi: isolate` on `.datum-quantity-value`, `.datum-quantity-input` and `.datum-chart-value`. The
   characters inside keep the order they were formatted in, and the text around them is not reordered by them.
2. **Their alignment stays the page's.** In a right-to-left page (`:dir(rtl)`) the value is aligned to the left,
   the page's end, next to its unit, as it is aligned to the right in a left-to-right page. The input's target still
   reaches out on the page's start side, and a reference in a value overhangs the page's end, as it does left to
   right. These are the only physical sides, each said why on its line.
3. **A text value is not a number:** in a property grid whose values are text (`data-values="text"`) the value takes
   the page's direction, so words in a right-to-left language read in their order and start at the page's start.
4. **The chart's canvas draws its text left to right** (`direction = 'ltr'`): its plot is drawn on physical
   coordinates, time running to the right, in either direction.
5. **Where the unit goes is unchanged:** after the value in reading order, as the grid's columns put it. A
   right-to-left product that wants otherwise decides it with the owner, from screenshots.

## Rejected

- **`dir="ltr"` in the markup on every value.** It works without CSS, but each product would have to remember it on
  each value, and a plain-HTML page would differ from React's. The CSS states it once.
- **`unicode-bidi: plaintext` on the input.** A number has no strong character, so its direction would come out left
  to right, but `text-align: end` would then resolve against that direction and put the value at the wrong edge.
- **Mirroring the chart's time axis.** Time running to the left is a design question for a right-to-left product,
  not a defect; nothing asks for it yet.

## Consequences

- The right-to-left run of `interact.mjs` (`rtl-and-forced-colours.mjs`) checks that a negative and a grouped value
  in a quantity are drawn in their characters' order, so this cannot silently come back.
- A number drawn as plain text elsewhere is not covered: it is listed in `docs/backlog.md`.

**Added by #63 (2026-12-24).** The text of an end-aligned table cell (`data-align="end"`) is the same isolate: such a
column holds numbers. The check walks every page of the workbench, not the Studio screen alone.
