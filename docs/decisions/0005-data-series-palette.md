# 0005 — Data-series colours

**Status:** accepted, 31 October 2026

## Context

Telemetry charts need colours that tell series apart. Until now `data.series-1` was the
brand accent (lime/moss) and `data.series-2` the info blue, and neither had been checked
for charts (VALIDATION.md said so). The accent is also the focus ring, the selection
indicator and the primary action, so a chart line in it competes with all three.

## Decision

Three new palette colours per theme, used only for chart marks (lines, dots, fills, line
keys), never for text:

| Role | Hue | Dark | Light |
| --- | --- | --- | --- |
| `data.series-1` | blue | `#3987E5` | `#2A78D6` |
| `data.series-2` | orange | `#D95926` | `#C4511F` |
| `data.series-3` | aqua | `#199E70` | `#14875E` |

**At most three series per plot.** A fourth goes into another chart (small multiples).

## Why these

- Hues are taken from the dataviz skill's validated reference palette. In a line chart,
  lines cross arbitrarily, so every pair must be distinguishable, not just neighbours.
  With all pairs checked, the reference palette holds up to three slots; violet failed
  against blue (normal-vision ΔE 9.8, below the 15 floor).
- Checked with `validate_palette.js --pairs all` against each theme's canvas, panel,
  raised and hover surfaces. Dark: worst CVD ΔE 9.4 (deutan, aqua–orange), worst
  normal-vision ΔE 20.9. Light: worst CVD ΔE 9.5 (protan), normal-vision ΔE 20.5. All pass
  (target ≥ 8 and ≥ 15).
- The reference light steps for orange and aqua fell below 3:1 on DATUM's light surfaces,
  so they were darkened (`#C4511F`, `#14875E`) and re-validated.
- `scripts/build.py` now checks every series against canvas, panel, raised and hover at 3:1
  (WCAG 1.4.11). Tightest: dark series-2 on hover, 3.45:1.

## Relation to other roles

- Blue sits near `status.info`, and aqua near `status.success`. Status is always a shape
  plus a word, and series identity is always a key plus a name (a line key then, an end mark since
  `0016`), so neither relies on
  hue alone.
- In forced-colours mode every line is drawn in `CanvasText`, and identity moves to dash
  patterns: solid, long-short, dotted. The legend keys draw the same patterns. A reference
  line stays a thin 1px dash, so it cannot be mistaken for a series.
- A series colour may also mark the same entity in a viewport, to tie it to its chart line
  (Target 1 is the orange line and the orange vehicle). That is identity, the same job.

## Also added: progress roles

`progress.fill` (the accent) and `progress.track` (the pressed surface) alias existing
palette colours, so no new colour is involved. They are checked at 3:1: the fill against
the track and the surfaces, and `status.error` against the track for failed progress.
