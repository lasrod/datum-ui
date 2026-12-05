# 0006 — Time-series charts for live telemetry

**Status:** accepted, 31 October 2026

## Context

Simulation Studio needs real-time telemetry plots (velocity, acceleration, lateral offset),
and the geodata viewer will want live plots too (frame time, tile loading). The viewer has
no framework, so the chart cannot be React-only. A general charting library would bring its
own look, interaction and accessibility model.

## Decision

1. **A small framework-free module, `@assurance-forge/datum-charts`.** It covers one form: a scrolling
   time series. It draws on `<canvas>` (cheap at 60 Hz) and is bundled to a committed
   `dist/datum-charts.js`, so the vanilla viewer can import it without a build.
   `@assurance-forge/datum-react` wraps it as `TimeSeriesChart` and `ChartGroup`.
2. **Text is HTML, marks are canvas.** Title, unit, series names, values and reference
   labels live in the `.datum-chart` frame, so they wrap, translate, follow the theme and
   reach assistive technology. The canvas draws only the grid, ticks, lines, dots and the
   cursor. Reference labels went to the legend after they collided with lines on the plot.
3. **Colours come from CSS custom properties** read from the plot element, so a chart
   follows the theme of the region it sits in. It re-reads them when `data-datum-theme`
   changes or the forced-colours or colour-scheme media queries change.
4. **Small multiples, never two y-axes.** Signals in different units get separate charts
   sharing the time window. `ChartGroup` shares one cursor between them, and gives every
   plot the widest value-label gutter, so time lines up from chart to chart. The cursor
   stays as Tab moves through the group, and clears once focus and the pointer have both
   left it. In a stack, only the chart with the time axis labels the cursor's time.
5. **Inspection is a slider over time** (new interaction pattern). The plot element has
   `role="slider"`.
   - Pointer: hover or touch-drag puts a cursor at the nearest sample. It marks a *place*
     on the plot, so data scrolls under a still mouse.
   - Keyboard: focus the plot. Arrows step 1% of the window, Shift+arrow or PageUp/PageDown
     step 10%, Home/End jump to the ends, Escape leaves. It marks a *moment*, which stays
     while data scrolls, so ← always goes earlier. End returns to following the latest
     sample.
   - The header values switch to the cursor's sample, and the cursor's time is labelled on
     the time axis.
   - `aria-valuetext` reads the time and every series ("00:24.40: Ego vehicle 33.1 km/h,
     Target 1 49.4 km/h"). It is set at once on focus or key press. On a focused plot it
     never changes because data scrolled, so a screen reader is not flooded at 60 Hz. An
     unfocused plot refreshes it about once a second, for browsing. With nothing inspected
     it reads "Latest: …", and with no data it reads the empty label.

   Why a slider: it is the closest native role to "a position along time with a spoken
   value". It gives keyboard and screen-reader users the same values a sighted pointer
   user gets, which the dataviz method otherwise asks of a table view. A live 60 Hz stream
   cannot usefully be a table.
6. **A stable y-axis.** The fitted domain widens at once when data leaves it, and narrows
   only when the data uses less than 40% of it. Nice 1-2-5 ticks, with both domain ends on
   a tick. Optional `includeZero` and fixed `domain`.

## Deviations from the dataviz method, and why

- **No direct end labels.** The header legend sits beside the plot with the live value of
  each series, and end labels on a scrolling plot would jitter every frame.
- **No table view.** Live data is inspected through the slider. Recorded runs should get a
  table view when the data table component exists (backlog).

## Limits

- Time runs left to right even in right-to-left layouts. The rest of the frame mirrors.
- No decimation yet: at 60 Hz a 20 s window is 1,200 points per series, which is fine.
  Long windows need min/max decimation per pixel column.
