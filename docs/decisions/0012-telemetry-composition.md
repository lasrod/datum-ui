# 0012 — Telemetry takes the room it is given

**Status:** accepted, 31 October 2026

Extends [0006](0006-time-series-charts.md), which stands except where this says otherwise.

## Context

Studio passed `height="4.5rem"` to its charts, so enlarging the dock from 192 to 396px left every
plot at 72px. Velocity's header was 64px against its neighbours' 20px, leaving 44px of dead space
above them. Seeking restarted a plot from one sample, because history was read once on mount. A
reading could not say whether it was the latest sample or an inspected one.

## Decision

1. **`fill` on a `ChartGroup`:** the plots take what is left. The group measures the region it was
   given, and headers, the time context and the axis take what they need first. The measurement
   lives in `@assurance-forge/datum-react`, because any product with a dock wants it. Without `fill` a chart keeps
   its `height`, and the CSS frame needs no JavaScript.
2. **One header shape.** Every chart has two lines: quantity, unit and main reading, then series and
   references. This replaces "one series shows no legend" from 0006, because a chart in a row must
   not be a different shape from its neighbour, and the series name is worth one quiet line. Plots
   stay level through subgrid on the row's two tracks, however a legend wraps.
3. **The main reading is one step stronger,** prose size and medium weight, with its series key
   beside it. Its width is reserved as a whole, so a changing value moves nothing else.
4. **Layout follows measured space.** `layout="auto"` keeps a row down to 13rem columns, below
   which a title, unit and reading no longer fit on a line. A row is preferred because a stack
   shares one time axis, which a short region would scroll away. Thresholds are in rem, so enlarging
   text moves to the simpler arrangement.
5. **Compact is one line.** When full headers would push a plot below its minimum, each folds to
   title, unit, keys, values and reading. The title and reading always stay. Other series come
   before references, so references leave the line first, and they stay in the assistive text.
6. **The minimum plot is 3.5rem:** two value ticks at 28px spacing, the least that still shows a
   scale, and the time labels. In a stack, plots above the last have no labels and may be 2.5rem.
   Value ticks stop at seven, because a taller plot should gain resolution, not rules. When ticks
   crowd, every second or third is kept, so labels never touch.
7. **References say what they are.** `kind` is `limit` (a constraint of the domain), `target` (what
   something was asked to do) or `reference` (any other comparison), and the dash differs, so it
   survives forced colours. A label names the thing, and the number is separate, so compact can
   keep the number.
8. **`TimeContext` says which moment numbers belong to,** in one line that never changes height.
   Inspected gains a boundary and readings a dotted rule, so the state does not rest on a colour.
   Its words are the product's: Studio says Simulation time, not "Latest", because after a seek to
   00:12.00 that is not the latest of anything.
9. **`revision` replaces a history.** After a seek or a changed run the plot replaces its samples.
   A cursor resting on the newest sample still counts as latest.

## Consequences

- `.datum-chart-readout` and `.datum-chart-references` are gone. `.datum-chart-reading` and
  `.datum-chart-legend` replace them (`CHANGELOG.md`). `data-reference` now holds a kind.
- The time context costs one line of plot height. It was kept because the alternative is a reader
  who cannot tell a past value from a live one.
- Thresholds are judgement, checked at the sizes in the design note, and not with operators.
