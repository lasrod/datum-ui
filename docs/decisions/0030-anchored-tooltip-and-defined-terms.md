# 0030 — A tooltip anchored at a rectangle, and how text with a definition is marked on a canvas

**Status:** accepted, 30 November 2026. Answers issue #27. The owner settled the details in a trial in
Assurance Forge, and the issue records them; this records how DATUM meets them. Builds on
[0009](0009-overlays.md), [0023](0023-diagram-canvas.md) and [0028](0028-context-menu.md).

## Context

Assurance Forge underlines, on its diagram canvas, each place a node's statement uses a term of the
case's glossary, and pointing at one shows the term's definition. DATUM had no way to show it: `Tooltip`
needs a focusable child to trigger and anchor it, `Popover` needs a button, and `ContextMenu`, the only
overlay that opens at a point, is a menu. A canvas has no element under the pointer for each term, so
only the product's hit test knows that the pointer is on one, and where it is.

The trial settled a plain-text definition, opened after 300 ms, and the line: 1px at baseline + 2px in
`text.secondary`, 2px in `text.primary` under the pointer. Its largest case has 260 terms, and a statement
can be almost all terms, so the line must stay quiet.

## Decision

1. **`AnchoredTooltip`**, controlled: `text`, `open`, `anchorRect` (client pixels; a `DOMRect` is one),
   `onOpenChange`, `onHoverChange`, `placement`. It is `Tooltip`'s surface and rules: plain text,
   `role="tooltip"`, through the overlay root, about 20rem wide and wrapping, never focusable. It is placed
   below the rectangle, start-aligned, 4px clear, and above it where it does not fit, kept inside the
   viewport. It does not follow the pointer. React Aria places a tooltip from an element, so an empty,
   fixed element at the rectangle stands in for one, as the hidden trigger does for `ContextMenu`; the
   tooltip state a `TooltipTrigger` would give is DATUM's, as `Table`'s cut-cell tooltip already does.
2. **Escape dismisses it wherever the focus is, without moving it, and goes no further**: the first Escape
   is the tooltip's, as React Aria's own tooltips do.
3. **`useAnchoredTooltip({ delay, closeDelay, warm })`** owns the timing for a target that is not in the
   DOM. The product reports, from its hit test, `hover({ id, rect })` or `hover(null)`:
   - it opens after `delay`, `Tooltip`'s 600 ms by default; a product sets its own (Assurance Forge 300 ms);
   - it opens at once on a new target within `warm` (300 ms) of one closing;
   - it stays while the pointer is on the tooltip, and closes `closeDelay` (200 ms) after the pointer leaves
     both, to bridge the 4px gap (WCAG 1.4.13);
   - a pointer press, a wheel, a scroll, a window blur and a key other than a modifier close it, and it
     stays closed for that target until the pointer leaves it.
4. **A new target while one is open takes over when the open one closes, not at once.** The issue asked for
   no delay when the pointer moves between targets; within the warm time after a close that holds. While a
   tooltip is open, though, the way down to it crosses the next line of a statement, and a term there took
   the tooltip away as the pointer reached for it. The browser check found this.
5. **The rectangle is the term's whole box,** every line of it when it wraps, so the definition never covers
   part of the term it explains. The hit area is each line's line box.
6. **Text with a definition** on a diagram canvas: a line 1px on screen at every zoom, at the baseline plus
   2px at 100% (the offset scales with the text, so it clears the same part of the glyphs at every zoom), in
   `text.secondary`. Under the pointer, the whole term, on every line of it, takes 2px in `text.primary`.
   Far out, where only identifiers are drawn, there is no line and no hit. Dashes and status colours stay
   for status. A linked reference keeps a link's rule, an underline in the text's own colour, so the
   quieter line says "has a definition", not "goes somewhere".
7. **Never the only route.** The same definitions are in a panel: in the workbench, the selected node's
   Details list the terms its statement uses, with their definitions. A tooltip needs a pointer that can
   hover; touch and the keyboard reach the definitions there. A click on a term is a click on its node: it
   selects the node, whose details then show the definition. Where a product opens the glossary entry
   itself on a click, it does so in a panel, as a link's owner opens.

## Not chosen

- **A `Tooltip` prop for the rectangle.** `Tooltip` wraps a focusable child and opens on its hover and focus;
  a rectangle has neither, so the two would share a name and little else.
- **Placing it with our own arithmetic** instead of React Aria's: flipping and keeping it in the viewport
  would be written twice, and differ from every other DATUM overlay.
- **Following the pointer.** A moving tooltip is hard to reach and to read.
- **Anchoring at the line under the pointer.** For a wrapped term the definition then covers the term's
  other line.
- **Switching at once to a term met while one is open** (see 4).
- **Opening on keyboard focus.** A canvas term is not focusable. The definitions are in the details panel
  for a keyboard user.

## Consequences

- `AnchoredTooltip`, `useAnchoredTooltip`, `TOOLTIP_WARM` and their types are exported from
  `@assurance-forge/datum-react`. Without React, a `.datum-tooltip` element placed by the page is the same surface; the
  timing is the page's.
- The workbench's diagram stand-in marks the terms of a small demonstration glossary, matched by plain text,
  in the state matrix (defined, selected, hovered, a wrapped term with its definition drawn in place) and in
  the live diagram and Diagram workspace, where the details list them. A product knows its terms from its
  own model.
- `AnchoredTooltip.test.tsx` covers the timing, dismissal, hover on the tooltip, Escape and the overlay
  root. `interact.mjs` checks, in Chromium: the hit area, the delay, the place (below, start-aligned, 4px
  clear; above near the bottom), staying while the pointer crosses to it, the close delay, the warm open,
  Escape keeping focus, a press, a wheel and a blur closing it, the details listing the terms, and no hit
  far out.
- Open: two terms that abut, as Japanese text can have, draw one unbroken line; hover tells them apart.
  Whether they should keep a gap is for the owner, if the trial shows it matters.
- Not checked: a real screen reader, Firefox and WebKit, a pen, touch on a device.
