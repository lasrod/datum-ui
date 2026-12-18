# 0023 — Diagram canvas: text on the canvas, roles, reading tokens, navigation

**Status:** accepted, 17 November 2026. Answers issue #10. The owner chose the bindings (scroll pans,
tree keys, Shift+1/2/0) from a written comparison, and the visual options from the specimen on the
Components page, where each could be switched in place. Builds on [0006](0006-time-series-charts.md),
[0014](0014-line-weights.md), [0019](0019-tree.md) and [0021](0021-measured-fonts.md).

## Context

Assurance Forge's main view is a GSN diagram: shaped nodes holding wrapped text, joined by
connectors with arrowheads, drawn on a Canvas 2D surface from geometry computed in Rust. Its spike
measured SVG at 7 to 50 frames a second with 7,500 nodes, because every text element is redrawn on
each zoom; a canvas stays at full rate. The contract's chart rule ("marks only on the canvas; text is
HTML") cannot hold for it, and DATUM had no guidance for a canvas that draws text and is selected and
navigated. The renderer stays in the product; the issue asks for the language it draws in.

Two things in the repository disagreed: `integration.md` told canvas surfaces to read colours from
the TS tokens, while `@assurance-forge/datum-charts` read custom properties, and the workbench's viewport stand-in
claimed a canvas cannot read them.

## Decision

1. **A diagram may draw its text.** Everything around it stays HTML: toolbar, zoom field, legend,
   tooltips, details.
2. **Text** at 100% is `type.control` (14/20px at the default text size), regular, `text.primary`,
   with the identifier in Plex Mono at metadata size in `text.secondary`. 100% resolves the token, so
   it follows the user's text size. Laid out outside the browser, it uses the measured faces in the
   interface's order (0021), and the identifier the measured Plex Mono
   ([0027](0027-measured-mono.md)). The line box is the token's; the face sets only the baseline.
3. **Roles map onto existing tokens; there are no `diagram.*` tokens.** Ground and node fill
   `surface.canvas` (the outline does the work); outline, connector and arrowhead `line.control`
   (3:1 on every surface it meets, where `line.divider` is 1.3 to 1.8); hover `surface.hover`;
   selected `selection.surface` with a `selection.indicator` outline doubled inside, two 1px lines 1px
   apart, so a selection differs by pattern as well as colour (changed by #256, below);
   focus a 2px `focus.ring` 3px outside the shape; status a glyph and words. Every role already has
   a meaning a diagram shares, so a new token would only be an alias to keep in step.
4. **Lines keep their screen width.** Outlines and connectors are 1px at every zoom, as in CAD line
   weight display and SVG's `non-scaling-stroke`; shapes, text and arrowheads scale. A line that
   scaled would be 4px at 400% and vanish below 100%. Straight lines snap to device pixels.
5. **Zoomed far out** (node text under 7px on screen), only identifiers are drawn, at metadata size,
   where they fit: enough to keep one's place, and cheapest to draw.
6. **Every canvas reads custom properties,** on its own element, through `watchCanvasStyle` in
   `@assurance-forge/datum-charts`, which also says when to draw again: theme or density on an enclosing root,
   colour scheme, forced colours, a face loading, and a device pixel ratio change. Charts use it,
   which fixes their missing redraw on a pixel-ratio-only change. TS token values are for surfaces
   with no element. It lives in charts rather than a new package, because charts already ships a
   framework-free bundle to every product, including the vanilla viewer.
7. **Bindings, chosen by the owner.** Scroll pans on both axes, because it is the only binding with
   which a laptop touchpad pans both ways; Ctrl or ⌘ with the wheel, and a pinch, zoom about the
   pointer. Drag pans. Arrow keys follow the Tree (`role="tree"` on the canvas, the active node by
   `aria-activedescendant`), so the canvas and its outline move alike, and selection follows. Shift+1,
   Shift+2 and Shift+0 fit all, fit the selection and return to 100%, by key position, which leaves
   letters to typeahead. Ctrl or ⌘ with + − 0 stays the browser's.
8. **The accessible structure** is one item per node, in the page, over the node, drawing nothing:
   a screen reader names the active one, and a magnifier follows it.

## Not chosen

- **12px or 16px text.** 12px is marginal for Japanese; 16px makes nodes about 30% larger.
- **A lifted node fill** (`surface.panel` or `surface.raised`). Panel lifts by 1.07 to 1.09:1, too
  little to read; raised sinks in the light theme, where it is darker than canvas.
- **Corner brackets for selection,** which crowd small nodes with the focus ring outside them, and
  **an accent outline alone,** which differs from the normal outline by 1.95:1 in light: colour alone.
- **A 2px selected outline** (#256), what Assurance Forge shipped and forced colours drew: it reads without
  colour, but it is the heaviest look, a selected and focused node carries two 2px rings, and on a solid
  shape the silhouette grows by half a pixel a side, too little to see.
- **A 1px halo outside the outline** (#256): it sits half a pixel from the focus ring, so a selected and
  focused node is one thick band, and its gap cuts the arrowheads that meet the node.
- **Scaled or clamped lines.**
- **Greeked text when far out,** which draws more and tells less than identifiers.
- **Wheel zooms.** Mouse users like it, but touchpad users lose panning. A product may offer it as a
  preference; the default is the same everywhere.
- **Spatial arrow keys** (↑ parent, ←/→ siblings by position): intuitive on the picture, but a
  custom pattern that a screen reader cannot announce as a tree.

## Consequences

- Simulation Studio's 3D viewport differs where it must (a drag orbits, the wheel dollies) and should
  adopt the rest: middle drag pans (it orbits today), + and − zoom, Shift+1 as an alias for its F. Its
  WASD and F are window-wide single-character keys, which WCAG 2.1.4 allows only while the viewport
  has focus, and which will collide with the outliner's typeahead now that it is a Tree.
- The workbench draws a demonstration diagram over plain fixture geometry, with a state matrix and a
  composition in a `Workspace`. `interact.mjs` checks the Tab stop, the tree keys, scroll and Ctrl
  zoom, Shift+1 and Shift+0, redrawing on a theme change, and that a redraw after a pixel-ratio
  change uses the new ratio.
- Not checked: a real screen reader on `aria-activedescendant` in a canvas, WebKit's `gesture*`
  events for a pinch in Safari or a Tauri WebView, touch on a device, and moving a window to a screen
  with another scale: Chrome's emulation fires no resolution media query, which is what starts that
  redraw.
- **Changed by #290.** Assurance Forge's move to the doubled outline (its #1391) kept two departures and left three
  points 0023 did not settle. The owner chose 1 to 3 from screenshots of options; 4 and 5 differ by a pixel or a
  system colour, so the lead settled them.
  1. **A selected connector is a heavier line**, as in Figma, draw.io, yEd and Visio: 2.5px in `selection.indicator`,
     snapped up to whole device rows from the 1px line's rows (3 at a ratio of 1, 5 at 1.5 and 2); a hovered one is
     2px in `line.control`. A dotted connector keeps its dash pattern, and the selected one is drawn over the others.
     It differs by weight as well as colour, so it reads in greyscale; rule 4's 1px is for a connector at rest. Not
     chosen: **(ii) a cased double line** (3 device px in `selection.indicator` with 1px of `surface.canvas` along its
     middle), which would match the node's pattern, but its core cuts a line it crosses, empties into a filled
     arrowhead, and turns a dotted line into hollow dashes; and **no selected look**, the workbench's until now, where
     a selected, a hovered and a plain connector look the same.
  2. **A selected solid shape**, such as GSN's choice (a solid diamond), keeps its fill whole: the second 1px line of
     the doubled outline goes 1px outside the shape, in `selection.indicator`, so the shape's own edge is the first
     line and every line stays 1px. This replaces #256's knocked-out inner line for a solid shape. Not chosen: **the
     knocked-out inner line**, which at 100% reads as a hollow diamond round a dot, close to GSN's hollow
     "undeveloped" decorator, a different meaning; **a 2px ring outside** (Assurance Forge #1353), which keeps the
     shape solid but is heavier than every other selection mark and doubles up with the focus ring. The focus ring is
     3px outside this outer line, the outermost mark (#257).
  3. **A shape too small for the inner line** (8px or less on screen in either direction), where nothing else says it
     is selected, as in Assurance Forge's exported viewer with no selection fill, and in forced colours, whose fill is
     `Canvas`: its one outline is 2px in `selection.indicator` (`Highlight`), only there. Where a selection fill shows,
     the one 1px line stays. Not chosen: **one 1px line without a fill**, colour alone and lost in greyscale (WCAG
     1.4.1); **a solid `selection.indicator` fill**, as maps and minimaps mark an overview, the strongest in greyscale,
     but a solid shape means something else in GSN (a solid ball, a choice).
  4. **A badge on a node's corner**, such as a problem mark, that sits over the selection or focus lines has a 1px
     `surface.canvas` halo round it (`Canvas` in forced colours), as map labels and avatar badges carry one: the
     badge keeps its edge, and the lines stop 1px short of it and read on past it. Not chosen: **no ground**
     (Assurance Forge now), where up to four lines run into the badge, its edge is hard to find, and its colour meets
     the accent with nothing between; **the badge moved inside the corner**, clear of every mark, but it takes room
     from the text and moves where Assurance Forge puts its problem mark.
  5. **Forced colours, focused:** the focus ring is a single 2px `CanvasText` ring 3px outside, as it is 2px
     `focus.ring` otherwise; the selection stays the doubled 1px `Highlight` outline. Focus and selection then differ
     by pattern, solid and doubled, as well as by system colour, as a tree row's part does (0068). Not chosen: the two
     1px `CanvasText` lines drawn before, which made a selected and focused node four alike 1px lines told apart by
     system colour and spacing only, and made focus alone look like a selection.

  The workbench's `DiagramCanvas` draws 3 (in forced colours, its only mode without a selection fill) and 5, and
  `interact.mjs` measures both. It has no selectable connector, no solid shape and no corner badge, so 1, 2 and 4 are
  the contract's for a product to draw. Assurance Forge keeps its 2px ring on the choice until it adopts 2.
- **Changed by #256.** A selected node differed from the others by colour alone: its fill is 1.24:1 against an
  unselected fill, and its outline 1.19:1 (dark) to 1.69:1 (light) against a normal one, so Assurance Forge's WCAG
  2.2 assessment found it failed 1.4.1. The selected outline is now doubled: a second 1px line in
  `selection.indicator`, 1px inside the outline. It is a change of pattern, so it reads in greyscale; every line
  stays 1px (rule 4 holds as written), the node's footprint does not change, and the focus ring stays apart. Forced
  colours, which drew a 2px outline, draw the same double line in `Highlight`. On a solid shape, whose outline is its
  fill's colour, the gap knocks out a visible inner line. Chosen by the owner from screenshots of four options. A
  product that drew a 2px selected outline (Assurance Forge, its #1296) moves to the double line.
- **Changed by #257** ([0068](0068-a-tree-rows-part.md)). Point 8's "one item per node" has one exception: a connector is
  reached as a part of the node it leads to, by Alt+↑, and left by Alt+↓, and while it is active its item replaces the
  node's at the same level and position, named by the product, answering Delete and the context menu. Point 7's keys
  gain Alt+↑ and Alt+↓, which a `Tree` outlining the diagram shares. A connector's ring is a 2px `focus.ring` band 3px
  clear of each side along its whole route, beneath the diagram, its ends hidden under the nodes it joins. A node's ring
  (point 3) is 3px outside the outermost mark the product draws round the node, and beneath the connectors so
  arrowheads stay whole. Both rings are `CanvasText` in forced colours, apart from the selection's `Highlight`. With an
  item active its ring replaces the canvas's own; with none, the canvas's stays. Not settled: an arrowhead wider than
  the band's inner gap, which the band touches, and rings not snapped to device pixels (#142).
