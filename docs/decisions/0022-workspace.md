# 0022 — Workspace: docks around a centre surface, shared

**Status:** accepted, 17 November 2026; item 7 amended 12 December 2026 (#154). Answers issue #11. The name, the bottom span and controlled
state are the owner's choices, and the owner accepted the narrow tier's 12px below. Builds on [0010](0010-resizable-panels.md)
and [0018](0018-surface-stack.md).

## Context

Assurance Forge wants the arrangement Simulation Studio has: a centre surface with docks at the start,
the end and the bottom, each resized on its seam, closed from its own header, and reopened from a rail
at the same edge. The contract said "A composition's own grid, docking and tier CSS is legitimate and
needs no new component." That holds while one product has an arrangement. With two, resizing by pointer
and by keys, the rail, the header with Hide, keeping sizes within bounds and moving focus would be
written twice and drift apart, although the contract already states them as rules. Simulation Studio's
own copy, its dock layout, has drifted already (below).

## Decision

1. **A shared `Workspace`**, in `@assurance-forge/datum-react`, on `.datum-workspace` in `@assurance-forge/datum-css`. Regions:
   start, end and bottom docks, and the centre. They are logical, so they mirror in right-to-left text.
   It is built from `Panel`, `Tabs`, `Splitter` and `Rail`; nothing about those changes, except that
   `Splitter` passes `data-*` attributes through for placement.
2. **Controlled state only.** Which docks are open and their sizes (`WorkspaceLayout`, in rem, `null` for
   the CSS default) come from the application and go back through `onLayoutChange(next, { dock, kind })`.
   There is no store inside, so each product keeps its own persistence (Simulation Studio per view mode).
   The active view of a dock with several is controlled the same way, and kept by the dock if the
   application does not hold it.
3. **The workspace draws the dock, the product gives the views.** A view is a label (its tab and rail
   button), optional title, actions and footer, and content. Alone in a dock it is a `Panel` titled with
   the view's title or the dock's name, with Hide among its actions; several views are `Tabs` with Hide at
   the end of the tab row. Simulation Studio arrived at the same split: its shell draws every side dock's
   header, because a panel that drew its own once left a dock that could not be closed.
4. **`bottomSpan`, default `centre`.** `centre` runs the bottom dock between the side docks, as the
   workbench Studio screen does; `full` runs it under them, as the Simulation Studio product does. The
   owner chose the default; both are in the workbench (the Studio screen, and the Components matrix).
5. **Panels ask, the grid decides** ([0010](0010-resizable-panels.md).5). A chosen size is a track's
   maximum; the centre's track keeps `minmax(minimum, 1fr)`. The workspace measures each dock and the
   centre surface and reads the minimums back from the CSS, so a splitter's value, minimum and maximum
   are what the grid gave, and a dock grows only by what the centre can give up. `onMeasure` reports this
   for the product's View menu and for `WorkspaceSizes`, the stepper rows that need no dragging
   (WCAG 2.5.7, and the equivalent for the 8px compact hit area, 2.5.8). The product hosts them in its
   own dialog or menu.
6. **The centre is a surface, with optional bars in the same block.** `centreHeader` and `centreFooter`
   sit above and below the surface, so the minimum (default 36rem × 13rem, 24rem wide at the medium tier,
   from [0010](0010-resizable-panels.md)) is the surface's, as the Studio's viewport minimum always was.
   The surface and the docks are size-contained: their content never sizes the grid, so a canvas at
   `position: absolute; inset: 0` follows the surface without stretching, and `onCentreSize` gives its
   size in CSS pixels with the pixel ratio, for its backing store.
7. **Tiers as the Studio had them.** Wide (default 70rem and up): both side docks. Medium (44rem): the
   side docks become one dock of tabs at the end, the end dock's views first. Narrow: one dock below the
   centre holds every view, end, start then bottom, at a floor that still shows a field
   (`--datum-workspace-stacked-min`, default 18rem). It asks for half the workspace's height, so the
   centre block (surface and bars) and the dock share it equally; before, the viewport and the dock
   shared what the playback strip left, so the Studio's viewport at 640 × 800 is 216px tall where it was
   228px (the minimum is 208px). Two flexible rows would have kept the old split, but a grid whose
   height is not yet known gives both rows the larger minimum, and the frame then scrolled for nothing. Nothing is removed at any tier. The end dock leads
   because it usually holds the subject's properties, which a tier opens on (contract, Composition).
   Short and narrow (a size container under 40rem tall) the dock takes its content's height and the
   container scrolls ([0010](0010-resizable-panels.md).7).
   *Amended 12 December 2026 (#154): the surface takes what the dock leaves, down to its minimum
   (`minmax(minimum, 1fr)`), so a closed or short dock leaves no empty frame below it (design-spec §8).
   Every row was `max-content` before, and a size-contained surface's content height is its minimum, so
   it stayed there. A tall dock still overflows the workspace, the surface keeps its minimum and the
   container scrolls. The workspace keeps `block-size: 100%`: `block-size: auto; min-block-size: 100%`,
   as the issue proposed, takes away the minimum a host's `1fr` grid row reads from the content (a
   percentage minimum counts as 0 there), so the Studio's playback strip and status bar were drawn over
   a tall dock, in Chromium, Firefox and WebKit alike. The host must be a size container that scrolls
   ([integration](../integration.md)); without one the rule never applies.*
8. **Focus.** Closing moves focus to the rail button that replaced Hide; opening moves it to the selected
   tab, or to Hide when the dock has one view; a tier change that drops focus on `<body>` hands it to
   the subject, a tab, a field or a rail, if focus was inside at that moment (since #153, first to the same
   control of the view that had it, which is then the view chosen in its new dock; since #200 a view's rail button counts as that view). `ref.focus(dock)` moves focus
   into a dock after the application opens it, as Show diagnostics does. The medium side dock now opens
   on its selected tab, as the bottom dock always did; it opened on Hide before.
9. **Rails keep the dock's name** as their group name, a button per view with the view's label (so a
   count stays readable), and a Show button on a closed bottom dock. Before this the Studio's side rails
   were all named "Panels".

The API differs from the interaction designer's proposal where the code showed a better fit: no `label`
for the whole (the root is not a landmark; the centre and the panels are); no `count` on a view, because
the count belongs in the label, which the tab, the rail and the View menu then all show alike; view
`title`, `regionLabel`, `actions` and `footer`, because a subject panel such as the inspector has them;
`nameInText`, because languages change a name inside a sentence ("Hide bottom dock"); `icons` per dock,
because `@assurance-forge/datum-react` does not depend on an icon set ([0004](0004-icons.md)); `min` is a number in
rem, and the CSS can override it with a density-dependent value, which the measurement then reports;
`onMeasure`, and `ref.focus`.

## What Simulation Studio must change to adopt it

From its dock layout, read on 17 November 2026:

- **Sizes in rem, not percentages clamped to 10–40%,** with a centre minimum. Its sizes are fractions
  of the row, so a narrow window squeezes the viewport and the docks alike. Convert stored percentages
  once, and keep them per view mode in its store, handed to `layout`.
- **No store inside the layout.** It reads the product's store in the component; it should pass `layout`
  and take `onLayoutChange`.
- **The splitter.** Its own has no APG direction, `aria-valuemin`, `aria-valuemax` or value text, no
  Shift, Home, End or Enter-to-close, no double-click reset, no drag-past-to-close preview and no hint.
  `Workspace` uses DATUM's `Splitter`, which has them.
- **The rail.** Its rail is one icon-only button with a `title`, which a sighted keyboard user never sees
  (contract, Overlays). A rail keeps the dock's name and a button per view, with counts.
- **The bottom span:** pass `bottomSpan="full"`.
- **Focus moves** on open and close, which it does not make, and tiers below 70rem, which it does not have.
- Its `DockPanel { name, title, content }` maps directly to a one-view dock.

## Not chosen

- **Keeping it as product composition, with a workbench screen to copy.** Two copies drift: Studio's
  already lacks half of [0010](0010-resizable-panels.md).
- **Views that draw their own panel, given the Hide control.** Simulation Studio tried that; a panel that
  forgot it left a dock that could not be closed.
- **A store or persistence inside.** Each product persists differently, and a specimen must stay
  repeatable for screenshots.
- **A docking library, tear-off or floating docks.** As in [0010](0010-resizable-panels.md): far larger
  than the task, and it would have to work without React too.

## Consequences

- The Studio screen keeps only what is a product's: the layout state, the View menu, the Panel sizes
  dialog, the bars and the content. Its grid, splitters, rails, measuring and focus moves moved into the
  component, and `lib/layout.ts` keeps only the tier hook the Translation screen uses.
- Plain HTML gets the arrangement from `.datum-workspace` and its attributes
  (`packages/css/examples/workspace.html`, checked by `vanilla.mjs`); dragging, keys, moving views between
  tiers and focus remain the consumer's.
- Not tested with users, nor in either product yet.
