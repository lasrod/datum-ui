# Time-series chart

A live, scrolling plot of up to three series of one unit over time, with its readings in text, that can be inspected
by pointer and key. For more series or another unit, use more charts in a `ChartGroup`; for one value now, a
quantity; for how far an operation has got, a progress bar.

## Anatomy

- `figure.datum-chart`: the chart.
- `figcaption.datum-chart-header`: two lines, the same in every chart:
  - `.datum-chart-title`, `.datum-chart-unit` and `.datum-chart-reading`, the main reading with its
    `.datum-chart-key` and `.datum-chart-value`;
  - `.datum-chart-legend`: a `.datum-chart-item` for each series (`data-series`) and reference (`data-reference`),
    each a key, a `.datum-chart-name` and a value.
- `.datum-chart-plot`: the plot, a `role="slider"` and one Tab stop, holding the `<canvas>` (hidden from assistive
  technology), and `.datum-chart-empty` before the first sample.
- `.datum-chart-group`, with `.datum-chart-stack` or `.datum-chart-row`: charts that share one cursor.
- `p.datum-time-context`: one line above a group, `.datum-time-context-state` and the time in `.datum-mono`.

The canvas, the slider's attributes and its keys are `@assurance-forge/datum-charts` (`createTimeSeriesChart`); the
frame, the header and the group are the CSS and React here.

## States

What a chart draws and how its header reads are the contract's [Charts](../component-contract.md#charts) section;
latest and inspected are [Data inspection and time context](../component-contract.md#data-inspection-and-time-context);
its readings follow [Quantities](../component-contract.md#quantities). Its own:

- **Empty:** "Waiting for data", or the product's words, in the plot.
- **Latest:** the readings follow the newest sample; the time context says the clock's name.
- **Inspecting** (`data-inspecting` on each chart, `data-state="inspected"` on the context): a cursor at a past
  moment, the readings dotted and the context bounded, so it differs by more than colour.
- **Focus:** the focus ring on the plot.
- **Missing value:** a dash, with "No value" for assistive technology.
- **Compact** (`data-compact`): in a `fill` group with too little height, the header folds to one line.
- **Forced colours:** the plot keeps the platform's crosshair, and the keys draw each series' dash in `CanvasText`.

The Time-series chart block on the Components page shows two series with references, an inspected cursor, a compact
header, a focused plot with a zero line, and an empty plot; the Studio screen's telemetry dock is a `fill` group with
its time context.

## Keyboard

The plot is a WAI-ARIA slider over the window's time; nothing moves the clock.

| Key | Does |
| --- | --- |
| Tab | Reaches the plot and speaks the latest values; in a group, the next chart at the same moment |
| ← ↓, → ↑ | Move the cursor 1% of the window earlier or later; with Shift, 10% |
| Page Down, Page Up | 10% earlier or later |
| Home, End | The window's start; the latest sample |
| Escape | Clears the cursor, if there is one |

The cursor clears when the focus and the pointer have both left the plot, or the group.

## Assistive technology

- **Role and name:** a slider named by the title, with `aria-valuetext` of the time and each series' value with its
  unit, after `latestLabel` ("Latest") or, at an earlier moment, `inspectingLabel` ("Inspecting").
- **Changes:** the value text changes on a key only; data that scrolls under a still cursor says nothing. An
  unfocused plot keeps its text current about once a second, for browsing.
- **Header:** the main reading carries its series' name in hidden text; keys are hidden.
- **Checked so far:** in jsdom, the spoken latest values and a step by key, the names, a reference, the time axis of
  a stack, a new history, one moment kept across a group's Tab and a fourth series refused
  (`TimeSeriesChart.test.tsx`), and `TimeContext`'s state (`datum.test.tsx`). In Chromium, `interact.mjs` checks the
  telemetry dock: plots level, room taken, compact headers, the time context, seek and inspection; axe runs on the
  Components page. No real screen reader has heard the slider's value text
  ([screen-reader-passes.md](../screen-reader-passes.md)), nor has touch-drag inspection, Firefox or Safari been
  checked (`docs/backlog.md`).

## Plain HTML

```html
<figure class="datum-chart">
  <figcaption class="datum-chart-header">
    <span class="datum-chart-title">Velocity</span>
    <span class="datum-chart-unit">km/h</span>
    <span class="datum-chart-reading" data-series="1">
      <span class="datum-chart-key"></span><span class="datum-chart-value">42.3</span>
    </span>
    <span class="datum-chart-legend">
      <span class="datum-chart-item" data-series="1">
        <span class="datum-chart-key"></span><span class="datum-chart-name">Ego</span>
      </span>
    </span>
  </figcaption>
  <div class="datum-chart-plot" id="plot" style="--datum-chart-height: 6rem"></div>
</figure>
```

The page calls `createTimeSeriesChart(plot, { label, series, unit, … })` from
`packages/charts/dist/datum-charts.js` and writes the header's values from its `onInspect`. The recipe is the header
of `packages/css/src/components/time-series-chart/time-series-chart.css`; `packages/css/examples/vanilla.html` has a
working chart (`#frame-chart`).

## React

`TimeSeriesChart`, `ChartGroup` and `TimeContext`, from `@assurance-forge/datum-react`:

| Prop | What it changes |
| --- | --- |
| `title`, `unit`, `series` | The name, the unit, and one to three series; a fourth throws |
| `sample`, `initialSamples`, `revision` | The newest sample; the history; a new history replaces the old |
| `window`, `domain`, `includeZero` | Seconds shown (20); the value range |
| `references` | Limit, target or reference lines, with their legend items |
| `timeAxis`, `height` | Time labels (by default only a stack's last chart); the plot's height (6rem) |
| `formatValue`, `formatTime` | The readings and times, as shown and spoken |
| `emptyLabel`, `latestLabel`, `missingLabel`, `inspectingLabel` | The words spoken and shown (copy) |
| `cursor`, `onCursorChange` | A cursor the product holds, in place of the group's |
| `ChartGroup` `layout`, `fill` | Stack, row or `auto`; take the parent's height and hand it to the plots |
| `ChartGroup` `timeContext` | The line above the group, with its words and the time |
| `TimeContext` `state`, `label`, `time` | Latest or inspected, its word, and the moment |

```tsx
<ChartGroup fill layout="auto"
  timeContext={{ latestLabel: 'Simulation time', inspectedLabel: 'Inspecting', time, formatTime }}>
  <TimeSeriesChart title="Speed" unit="km/h" series={[{ label: 'Ego' }]} sample={sample} />
  <TimeSeriesChart title="Acceleration" unit="m/s²" series={[{ label: 'Ego' }]} sample={sample} includeZero />
</ChartGroup>
```

## Records

- `decisions/0063`: the `blue` palette, whose series 1 is near the accent; open, a look beside a selected item.
- `decisions/0016`: quiet labels and grid, and a shared cursor.
- `decisions/0014`: line weights; series lines 1.25px.
- `decisions/0012`: telemetry takes the room it is given.
- `decisions/0006`: time-series charts for live telemetry.
- `decisions/0005`: the data series palette, three series at most.
- Open (`docs/backlog.md`): a table view for recorded runs, decimation, an event lane, a right-to-left time axis; and
  from reading, it would not yet fit Studio's telemetry in a real run.
