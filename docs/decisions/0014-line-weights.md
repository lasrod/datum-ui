# 0014 — Thin active lines, a separate focus ring

**Status:** accepted, 31 October 2026

Changes the weight named in [0007](0007-emphasis-and-separators.md). Its rules for what marks a
selection, and how focus and selection combine, stand.

## Context

Selection edges, tab and segment underlines, the focus ring, chart lines and the viewport's selection
brackets were all 2px, from one token and two canvas constants. Together they made the screen heavier
than the information needed. The owner compared four weights in both themes (`designs/quantity-telemetry.md`)
and chose the third: thinner lines give a better impression.

## Decision

1. **`stroke.active` is 1px.** Edges and underlines still carry the selection: the edge is 3:1 against
   its surface at any width, and a list selection keeps its tinted surface.
2. **`stroke.focus` is 2px, a new token.** A focus ring must be found by someone who is not looking at
   the control, and it has to stay stronger than the thing it surrounds. It was only ever 2px because
   it shared a token. At 1px it nearly merged with a selected row and a field's boundary.
3. **Selected and focused: the inner edge is the ring plus the active stroke,** 3px. Doubling a 1px edge
   gives 2px, which sits exactly under a 2px ring, so a focused selection would stop reading as
   selected. The rule from 0007 stands: one rectangle, with the edge visible inside it.
4. **Chart lines are 1.25px,** and the viewport's selection marks match. A canvas line has no pixel grid
   to fall on, so a fraction draws cleanly, and at 1px two crossing series were harder to tell apart.
5. **What stays heavy:** forced-colours outlines, which are the only cue left there, and the spinner.

## Consequences

- `stroke.focus` is a new value, recorded here as the rules require.
- The ImGui header follows `stroke.active`, so `TabBarOverlineSize` becomes 1.
- 1.5px was rejected. At 100% display scale it draws one full pixel and one half-strength one, so
  edges look soft. 1px is crisp at 100% and 200%.
- A tab's underline is quiet at 1px, where only the line and bright text mark it. Watch this in use.
