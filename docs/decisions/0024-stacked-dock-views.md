# 0024 — Workspace: a dock that stacks its views

**Status:** accepted for the behaviour, 18 November 2026. Answers issue #19, which sets the split, the
per-view Hide, controlled state and the fall-back to tabs. Where a hidden view's rail goes (point 4) is
the engineer's choice and awaits the owner, who has not yet seen the alternatives side by side. Builds on
[0010](0010-resizable-panels.md), [0018](0018-surface-stack.md) and [0022](0022-workspace.md).

## Context

Assurance Forge's C++ application has two panels in its left column, a case explorer above an argument
navigator, with a splitter between them, and each closes on its own. `Workspace` gave a dock several
views only as tabs, so one showed at a time, and the product would have had to show its two panels as
tabs or build the column itself, which is what 0022 exists to prevent.

## Decision

1. **`WorkspaceDock.arrangement: 'tabs' | 'stacked'`**, default `tabs`. A stacked dock with two or more
   views shows them all along its length: one above another in a side dock, side by side in the bottom
   dock.
2. **Each view is a block of its own**, 8px from the next, as docks are ([0018](0018-surface-stack.md)).
   The dock draws no surface; the frame shows in the seams. Each view is a `Panel` titled with the
   view's title or label, with the view's own Hide at the end of its header.
3. **DATUM's `Splitter` sits on each seam** that has a view showing on both sides, with its keys,
   double-click reset, drag-past-to-close and hint. It moves the end of the view before it, and only
   that: the views before that one which nobody has sized are given the size they measure, or they
   would give up room too and the seam would move at half the pointer's speed. A view takes an equal
   share until someone sizes it; then it asks for that size in rem, and the views nobody sized share
   what is left. The last view showing always takes what is left, whatever size it has stored, so the
   stack fills the dock. Panels ask, the layout decides ([0010](0010-resizable-panels.md).5): each view
   keeps a minimum (`WorkspaceView.min`, default 8rem, or `--datum-workspace-view-min`), a sized view
   gives up its size before another goes below its minimum, and a splitter states what was measured and
   lets a view grow only by what the views after it that flex can give up. Below the views' minimums the stack
   scrolls.
4. **A hidden view leaves a rail in its place**, across the dock: a horizontal rail in a side dock, a
   vertical one in the bottom dock, holding one button with the view's label. It is not a group: a group
   around one button would repeat a name, and two hidden views would be two groups with the same one.
   The other views take the room. Hiding the last view showing closes the dock, whose own rail already
   has a button per view; opening the dock from one of those shows that view with it.
5. **Controlled state, in `WorkspaceLayout`**, both optional so existing layouts are unchanged:
   `hidden`, the ids of the views hidden, and `viewSize`, the sizes people chose by view id (rem, `null`
   for an equal share). `onLayoutChange`'s second argument gains `view` when the change is one view's:
   `{ dock: 'start', kind: 'close', view: 'outline' }`. View ids were already unique across a workspace,
   because docks merge into one set of tabs. If `hidden` lists every view of a dock, the first shows,
   and the next change leaves it out of `hidden`.
6. **The wide tier only.** At the medium and narrow tiers a stacked dock's views are tabs, hidden or not,
   as they are when docks merge: nothing is removed, and a narrower dock has no room to divide.
7. **Focus.** Hiding a view moves focus to the rail button that replaced its Hide; showing it moves focus
   to its Hide; hiding the last moves focus to that view's button on the dock's rail. `ref.focus(dock)`
   goes to the first view showing.
8. **No dragging needed.** `onMeasure` reports each view that has a seam after it, with its size and
   limits, and `WorkspaceSizes` adds a stepper row for each, after its dock's (WCAG 2.5.7, and 2.5.8 for
   the 8px hit area at compact density).
9. **Names in sentences.** `WorkspaceView.nameInText` is the view's name inside "Hide …" and "Resize …".
   It defaults to the label when that is text, and to the dock's name when it is not.

## Not chosen

- **A rail at the dock's outer edge for a hidden view**, beside the views still showing. It adds a
  column to an open dock, and moves the hidden view away from where it was. In place, the view's name
  stays where the eye left it. This is the alternative the owner should see.
- **A split stored as a fraction.** A fraction keeps proportions when the window resizes, but DATUM
  sizes panels in rem ([0010](0010-resizable-panels.md)), `Splitter` speaks rem, and a list of five
  cases wants the same height in a tall window as in a short one.
- **Stacking at the medium tier**, where a lone side dock keeps its height. The issue asks for tabs
  there, and one rule for every narrower tier is simpler to predict.
- **A header for the whole dock above the stack**, with its own Hide. Each view already closes, the
  dock's seam closes it with Enter, and the product's View menu lists it; a third header would cost a
  row in the column that has least room.

## Consequences

- Plain HTML gets the arrangement from `.datum-workspace-dock[data-arrangement="stacked"]`,
  `.datum-workspace-stack[data-axis]`, `.datum-workspace-stack-view` with `data-sized` and
  `--datum-workspace-view-size` (`workspace.css`, `packages/css/examples/workspace.html`). Dragging,
  keys, hiding and focus remain the page's.
- The Diagram workspace composition stacks its cases above its outline, and its View menu's panel items
  read and write the same layout.
- Not tested with a screen reader, with users, or in a product.
- A product's View menu asks the workspace which views show, and shows or hides one, rather than reading
  `hidden` itself ([0026](0026-workspace-view-placement.md)).

Points 3 and 4 were corrected on 19 November 2026 after a code review of the first version: a seam in a
stack of three or more moved at half the pointer's speed, and a hidden view's rail was a group named
after its dock.
