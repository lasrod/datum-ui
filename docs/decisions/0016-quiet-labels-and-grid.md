# 0016 — Regular control labels, and a grid in one direction

**Status:** accepted, 31 October 2026. Decision 2 is superseded in part by [0018](0018-surface-stack.md):
selected text is the accent, still without weight.

Extends [0007](0007-emphasis-and-separators.md) and [0012](0012-telemetry-composition.md). The owner
chose both by flipping options on the same pixels, on a monitor, after side-by-side sheets showed no
visible difference.

## Context

About 30 strings in the Studio were medium weight, including every control label, so weight no longer
ranked anything. Thinner series lines ([0014](0014-line-weights.md)) also narrowed the gap between data
and the chart lattice, so the grid competed with what it supports.

## Decision

1. **Control labels are regular.** Buttons, segments and tabs. Weight is kept for headings, the
   subject, main readings and the one primary action, so medium ranks things again. Carbon sets
   button labels at 400.
2. **Selection does not use weight.** A selected tab or segment is its line and brighter text.
   Medium for selected labels was rejected, because the width change moves its neighbours.
3. **Charts draw horizontal rules only.** Most charts need one set of gridlines, and line charts use
   horizontal (ONS). Plots sit side by side, so vertical lines did not align across them, and the shared
   cursor does that job. Time labels stay, and so does the stronger zero line.
4. **A series key is its end mark:** circle, diamond or square, everywhere a key appears. After 0014 a
   1px line key showed too little colour to read, and nearly black in the light theme. A mark shows
   the hue and adds a shape. A reference keeps its dash, which says what kind it is.

## Consequences

- A selected tab is quiet: a 1px line and brighter text. The owner judged it on a monitor.
- In forced colours a legend key is still a dash pattern, because colour cannot tell marks apart.
  The key beside a reading stays a dot, because only the first series has one.
- Reading a time off a plot now relies on the cursor. Not tested with users.
