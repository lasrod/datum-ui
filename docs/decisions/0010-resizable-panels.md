# 0010 — Resizable panels and rails

**Status:** accepted, 31 October 2026

## Context

The Studio's panels had fixed sizes, and opening or closing one meant finding one of three icon
buttons at the far end of the project bar, away from the panel itself. Once closed, a panel left no
trace of where it had been or what it held.

## Decision

1. **A `Splitter` on each seam** (new interaction pattern), on the WAI-ARIA window splitter: one Tab
   stop, `role="separator"` with its size and limits. Arrow keys resize, Shift takes bigger steps,
   Home and End go to the limits, Enter closes the panel. Double-click returns to the default size.
   The seam keeps its one 1px rule: the splitter adds a hit area and an always-visible grip, so
   resizing is not found by hovering.
2. **Closing happens at the panel:** a button in its header. Dragging well past the minimum (3rem)
   also closes it, which is the gesture people try first.
3. **A `Rail` is what stays.** A closed side panel leaves a strip at the same edge with its name
   turned, and all of its height opens it again. A closed bottom dock keeps a button per view, so
   Diagnostics (2) stays readable, and any view is one click away.
4. **A View menu** replaces the three icon toggles. It lists the panels, and three layouts as
   commands: Default layout, Viewport only and Largest panels. Layouts began as radio items, but
   nothing keeps a layout selected once a panel changes, and Default did nothing when marked.
   Panel sizes… opens − and + steppers: an audit found fixed presets are not equivalent to
   dragging (WCAG 2.5.7). The steppers are also the equivalent control for the 8px compact hit
   area (WCAG 2.5.8). Touch density has 24px, kept clear of neighbouring controls.
5. **Panels ask, the grid decides.** A requested size is a grid track's maximum, so the viewport
   keeps its minimum (36rem × 13rem, 24rem wide at the medium tier) whatever was asked for. A
   narrower window takes the room back, and returns it when it widens. Sizes are in rem, so they
   follow the text size.
6. **The splitter reports what was measured, not what was requested,** so `aria-valuenow` is true
   after the grid has limited a panel. Each region is observed, not only the frame: a region can
   change size while the frame does not, and the first version reported false sizes that way.
7. **Narrow, the dock holds the inspector,** so it has an 18rem floor. On a stage under 40rem tall
   it takes its content's height and the stage scrolls, and there is no splitter to offer.
8. **A dragged-past close is previewed:** the seam turns dashed before letting go closes the panel.

## Why not

- **Icon toggles kept beside the new controls.** Two places to do one thing, and neither obvious.
- **A docking library.** Tabs and floating docks are a far larger pattern than this task needs,
  and would have to work without React too.
- **Remembering sizes.** A product should; a specimen must stay repeatable for screenshots.

## Limits

- Only the Studio specimen has these so far. The Translation tool still has fixed panels.
- Without React, the splitter is styles and markup only: dragging is the consumer's to add.
