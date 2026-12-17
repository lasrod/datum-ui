# 0065: The row a context menu is for

Status: accepted (2026-12-17). Issue #252. The owner chose the look from screenshots of four.

## Context

A context menu opened on a list or tree row that is not the selected row showed nothing on the row. Assurance Forge
opens a row's menu without selecting the row, so the diagram does not move, and its commands act on "this" row: the
Case Explorer's menu now, and **Hide problems like this** in the Problems panel later. The person could not see which
row "this" was. While the menu is open the focus is in the menu, so a keyboard user had no ring on the row either.

## Decision

1. **The row a context menu is open for has `data-context-target`**, from when the menu opens until it closes. It is a
   list's option or a tree's item.
2. **list.css outlines it 1px in `line.control`, inside the row,** when it is not selected: `stroke.structural`, offset
   inward by its width, so the row's size and its neighbours do not change. In an inset list the outline follows the
   row's corners. `line.control` is 3:1 or more on the panel, the hover and the pressed surface in both themes and both
   palettes (the tokens' contrast check), as a state indicator must be (WCAG 1.4.11).
3. **A selected row that is the target looks as it did.** Its edge and surface already show it.
4. **The focus ring wins.** Written as the row marked, then the focused one restated, rather than
   `:not(:focus-visible)`, which list.css already avoids.
5. **In forced colours the mark is 1px `CanvasText`**, thinner than the 2px `Highlight` ring and unlike the selection's
   4px `Highlight` bar (decisions/0052). It is set after an action list's rows lose their outline, so it shows there too.
6. **`useContextMenu` sets and removes it.** From the pointer, the row under the event; from Shift+F10 or the Menu key,
   the row with the focus, or the active descendant. It is removed when the menu closes, when it opens on another row,
   and when the hook's component goes. Where there is no such row, as on a canvas or outside the rows, nothing is set;
   `openAt` sets nothing. Without React the page sets and removes the attribute itself (the recipe in list.css).
7. **The mark is visual only.** ARIA has no state for it, and the menu takes the focus, so a screen reader hears the
   menu, not the row. The product names the menu after its row, and scopes its destructive items: a menu "Pedestrian 3"
   with **Delete Pedestrian 3**.

VS Code's explorer does the same: a thin outline on the row a menu is open for, apart from the selection.

## Rejected

- **A, nothing:** the problem in #252.
- **C, the hover surface held while the menu is open:** a surface difference is under 3:1 (WCAG 1.4.11), and it reads as
  a second hover, which the pointer has already left for the menu.
- **D, an outline in the accent:** it reads as a second focus ring, and competes with the selection, which uses the
  accent too.

## Consequences

- A product that wraps a `ListBox` or a `Tree` with `useContextMenu`'s trigger props gets the mark with no change.
- A product that selects the row in `onOpen`, as Assurance Forge's canvas selects a node, shows no mark: the row is
  selected.
- A row that is drawn again while the menu is open, in another group or after the window scrolled it out and back,
  loses the mark. A scroll that moves the row closes the menu anyway (decisions/0028).
- The Components page shows the mark in the List and Tree matrices, and a context menu on the List's and the Tree's
  examples, whose commands do nothing.
- Not checked: a real screen reader, Firefox, Safari and Windows High Contrast itself (Chromium's forced-colours
  emulation only).
