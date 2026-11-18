# 0026 — Workspace: which dock holds a view, and showing or hiding one

**Status:** accepted, 19 November 2026. Answers issue #20. Builds on [0022](0022-workspace.md) and
[0024](0024-stacked-dock-views.md).

## Context

A product's View menu lists panels, each a `WorkspaceView`, and checks and toggles them. To do that it
must know whether a view shows right now, and be able to show or hide it. Only `Workspace` knows: at the
medium tier the side docks' views are one dock of tabs, at the narrow tier every view is in the dock
below, and a stacked dock ([0024](0024-stacked-dock-views.md)) hides views one at a time at the wide tier
and shows them as tabs below it. Assurance Forge copied both rules into its View menu, and the copy
could drift: `tiers` changes the rule, and it depends on which docks exist.

The workbench had the same fault. The Diagram workspace composition's View menu read `layout.open.start`
and `layout.hidden`, which mean what it assumed only at the wide tier: at 1024px wide, unchecking Cases
did nothing, and unchecking Details closed the dock that held Cases and Outline while the menu still
showed them checked.

A merged dock also took the selected tab from one dock's `activeView`, so the start dock's was not
honoured there, and no dock's `activeView` could name a view of another.

## Decision

1. **`onMeasure` says where each view is.** Every entry of `WorkspaceMeasure.docks` has `views`, the
   views this tier puts in that dock, in order, each with `shown`. A view shows when its dock is open
   and it is the selected tab, a stacked view that is not hidden, or the dock's only view. A tab that is
   not selected does not show, because the person cannot see it.
2. **`ref.showView(id)`** shows a view wherever this tier holds it: it opens the dock, and selects the
   view's tab or takes it out of `hidden`. **`ref.hideView(id)`** hides one that shows: a stacked view
   goes to its rail, and the last one showing, a selected tab or an only view closes its dock, as Hide
   does. A tab that is not selected is left alone: it is not showing, and closing the dock would hide
   something else. Both go through `onLayoutChange` and `onActiveViewChange`, as the rail, the tab and
   Hide do, so the application still holds the layout.
3. **Neither moves focus.** They are for a control of the application's own, a View menu item, which
   keeps focus or returns it to its title. `ref.focus(dock)` remains for an action that should end in
   the dock, such as Show diagnostics.
4. **A merged dock keeps its own selected tab**, and tells the dock a view belongs to through that
   dock's `onActiveViewChange`. It starts from the leading dock's `activeView`.
5. **The views a stacked dock can resize** move from `views` to `resizable` in `WorkspaceMeasure.docks`,
   so `views` can mean every view. Both names are unreleased, so nothing migrates.

## Not chosen

- **Exporting `arrange` for products to call.** A product would then hold a second arrangement that
  could disagree with the one drawn, and would still have to combine it with `layout` and the selected
  tabs.
- **`shown` true for every tab of an open dock.** A View menu would then show a panel checked that the
  person cannot see, and unchecking it would have to close a dock that is showing something else.
- **`showView` moving focus into the view.** The person chose a menu item, and focus returning to the
  menu's title is what a menu does. A product that wants focus in the dock calls `focus`.
- **Making a merged dock's selected tab a controlled prop.** It would need a prop on the workspace for
  a state that exists only at two tiers. The dock a view belongs to is told, and can act on it.

## Consequences

- The Diagram workspace composition's View menu holds no copy of where a view lives: it reads `shown`
  from `onMeasure`, and calls `showView` and `hideView`. It is right at every tier.
- Below the wide tier a View menu's check marks follow the selected tab, so checking one panel unchecks
  the one that shared its dock. That is what is on screen.
- `onMeasure` now fires when a tab is selected or a view is hidden, as well as when sizes change.
- Not used in a product yet.
