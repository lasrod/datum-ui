# 0018 — Blocks on a frame, a type anchor, and the accent at rest

**Status:** accepted, 2 November 2026

Changes the structural rules in `design-spec.md` §2 and `component-contract.md` (Geometry, Panels).
Supersedes decision 5 of [0007](0007-emphasis-and-separators.md) (section heading size) and decision 2
of [0016](0016-quiet-labels-and-grid.md) (selected text). The owner chose all three together from flips
on the same pixels of the Studio, in both themes, against the current screen.

## Context

The Studio passed every rule it had, and the owner still judged Steam, Spotify, Epic and VS Code to look
more finished, without being able to say why. Compared on screenshots, four things differed:

- Those products stack surfaces: a darker floor, content blocks on it, lifted controls on those. DATUM
  had one grey with 1px lines through it: the canvas and panel differed by one step, and every region
  boundary was a hairline. Fourteen rules crossed the reference screen.
- They round their blocks (6–8px); DATUM's structure had radius 0, and its controls 2px, which at
  normal viewing distance read as unfinished rather than as precise.
- Each of their regions has one typographic anchor; DATUM's panel titles were control size, and a
  section heading ([0007](0007-emphasis-and-separators.md).5) was smaller than the labels under it.
- Their selected item shows the accent at rest. DATUM showed it only as a 1px edge, so a screen did
  not say what it was on until something was hovered.

The comparison is not clean: those are consumer products built on artwork, and about 40% of the
Studio screenshot is a placeholder viewport. The gaps above hold anyway.

## Decision

1. **A `surface.frame` role, below `surface.panel`.** The frame is the floor the regions sit on:
   dark `#0E1112`, light `#E4E6DD`. Regions are blocks of `surface.panel`, separated by an 8px gap on
   the frame, and no rule runs between regions. `surface.canvas` keeps its meaning as the work surface
   inside a region: a viewport's ground, a document column, a field's box. The light frame is the
   darkest structural surface, as in Spotify and Epic, so the panels stay the lightest.
2. **Radius 6/4/8px** for structure, controls and overlays, in place of 0/2/4. A block on a floor has
   corners; the step from control to overlay is kept.
3. **Bars belong to the frame.** The project bar (`data-frame`) and the status bar sit on the frame,
   above and below the blocks, with no rule. A toolbar without `data-frame` heads a block and has the
   block's surface, still with no rule under it. The viewport and the playback strip under it are one
   block. A rail is what stays of a block, so it is one.
4. **The splitter sits in the gap.** Its hit area fills the 8px gap at compact density; at touch it
   reaches 8px into each block, which both keep clear of controls. The grip stays visible.
5. **One type anchor per region, semibold.** The subject at heading size (20px), a region's name at
   prose size (16px), section headers and chart titles at control size (14px), the project name at
   prose size. Labels stay regular and secondary, so each anchor ranks above what it heads. `.datum-heading`
   is semibold too; medium is kept for a main reading and the primary action.
6. **Selected text is the accent.** `selection.text` aliases the accent, so a selected tab, segment,
   toggle and list row say so at rest. The 1px edge stays; nothing moves, because colour has no width.
   `selection.text` is now checked at 4.5:1 on `selection.surface`, `surface.raised`, `surface.panel`,
   `surface.frame` and `surface.canvas`.
7. **The light disabled colour darkens** to `#7A857B`. On the new screen the owner read the unavailable
   Recenter crosshair as white in the light theme and fine in the dark one. Measured: light disabled
   was 2.5:1 on panel, dark 3.8:1. The new value is 3.7:1 on panel, 3.2:1 on raised and 3.1:1 on the
   frame, so both themes now say "unavailable" with the same strength. Disabled text is exempt from
   WCAG 1.4.3; this is a legibility choice, not a conformance one.

## Why not

- **Lowering `surface.canvas` instead of adding a role.** The viewport's ground and the fields use
  canvas, and would have become the floor's colour: the viewport block would have had no edge.
- **A lighter `line.divider`, or fewer rules only.** Tried in spirit by [0007](0007-emphasis-and-separators.md);
  the screen was still one grey. The step in surface is what separates regions, so the rules can go.
- **Medium for the anchors.** Medium already means a main reading and the primary action
  ([0016](0016-quiet-labels-and-grid.md)); a third use would stop it ranking anything.
- **Accent as a fill behind the selected label.** More accent than the text itself, and a second
  tinted selection beside the object's row.

## Consequences

- New token `surface.frame`; `selection.text` changes value; `radius.*` change. Products on
  `@assurance-forge/datum-css` get all of this on update, and a product that aliased `--datum-surface-canvas` for its
  application background should move that alias to `--datum-surface-frame`.
- `packages/tokens/scripts/build.py` checks 178 pairs (154 before). The tightest new one is
  `line.control` on the light frame, 3.11:1.
- The ImGui header is unchanged in its mapping: `FrameBg`, `TitleBg` and `MenuBarBg` still map to
  `surface.canvas`.
- Every visual baseline changes. Reviewed in both themes, compact and touch, English and Japanese, at
  1600 and 700px before `pnpm accept --update`.
- The splitter grip is a 2×24px mark in an 8px gap. It reads as a handle in the renders, but the gap
  already says where the seam is, and a quieter grip is worth trying once the viewport is real imagery.
- Not tested with users. The judgement is the owner's, on screenshots.
