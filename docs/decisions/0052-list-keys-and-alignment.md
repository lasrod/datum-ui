# 0052 — Choosing, typing a name, and one line for a list item's icon and meta

**Status:** accepted, 13 December 2026. Answers issues #148, #129, #134 and the first part of #151, found by
Assurance Forge's reviews of its welcome page and Review tab. Number 0051 is the language fields' (#163 to #165).

## Context

- In a selection list with nothing selected, the Tab stop is on an item that is not selected. Enter and Space
  did nothing there, so the key most people try first gave nothing (#148).
- A listbox had no type-ahead, which APG recommends for every listbox and `Tree` and `Select` have; a
  selection list whose items were all unavailable had no Tab stop; and in forced colours a selected item and a
  focused one had the same outline (#129).
- An item's icon and meta were centred on the row, so beside a label of two lines they sat between its lines
  (#134).

## Decision

1. **Enter or Space, with no modifier, selects the focused item** when it is available and not already
   selected. A held key selects once. Both still bubble, so a product's own Enter on a selected item works as
   before; Space never scrolls the page.
2. **The first arrow stays as `decisions/0049` has it.** #148 also asked for the first Down to move to the
   second item. With Enter there to choose the first, that would be workable, but 0049 settled it on what a
   native list box does, and a product whose users have only arrows would again not reach the first item
   without Home.
3. **Typing a name** goes to the next available item whose label starts with it, as in `Tree`: keys within
   500 ms add up, a repeated letter goes through the items that start with it, and the search wraps. A
   selection list selects the item, since there the selection follows the focus; an action list only moves.
   A choice is said once, however many letters follow. The text matched is the label's, as drawn, so without
   its visually hidden text, and never the meta, the second line or a heading. A space inside a
   name being typed is part of it, as in a native list box; on its own it is a press. Keys with Ctrl, Alt or
   the command key, and keys an input method is composing with, are left alone.
4. **With no available item the first holds the Tab stop**, in both kinds of list. It is read as unavailable,
   and no key chooses it. If the items change under the focus and none is available any more, the item that
   had the focus keeps it, and the Tab stop, so a list that is unavailable for a moment does not lose the
   user's place; if that item is gone, the selected item gets both, else the first, and the old place
   is not remembered. Not `<body>` (amends `decisions/0050`, point 6).
5. **In forced colours the selection is a 4px bar on the inline-start edge**, where the edge otherwise is, in a
   list and a tree. The outline is the focus's alone; on a selected and focused row the ring goes round the bar.
6. **An option's icon and meta sit on its label's first line**, however many lines the label has: the meta on
   its baseline, the icon's middle on the middle of its capitals. The label fills the row's minimum height and
   centres its lines in it, so a one-line row looks and measures as before. A tree's rows keep theirs centred,
   with their toggle.
7. **A row is the containing block of what is placed absolutely in it** (`position: relative`), so visually
   hidden text in a label scrolls with the row and does not enlarge the scroller.

## Options not taken

- **Selecting on focus**, so there is never a focused item that is not selected: refused in 0049, since a Tab
  through the page would change the selection.
- **A `textValue` for an item**, as `Tree` has. The drawn label is enough, also when it is not a string; the
  list is never windowed, so every label is on the page.

## Consequences

- A product that took a plain letter as a shortcut inside a list loses it there, as in a `Tree`.
- `align-content` on a block, which centres the label, needs Chromium 123, Firefox 125 or Safari 17.4. In an
  older browser a one-line label in a tall row is at its top, with its icon and meta on the same line.
- Assurance Forge can drop its own Enter in the Review tab and `.af-review [data-row-key]`'s position.
- Still to design: a shared column for the metas of a list (#134), and #151's rules for one command per item
  and for an ellipsis on a command that opens a dialog.

## Changed after 0.4.3: the row a context menu is open for, in forced colours (#252)

Point 5 gave the outline to the focus alone and the selection a 4px bar. The row a context menu is open for, when it is
not selected, now has a 1px `CanvasText` outline: thinner than the 2px `Highlight` ring, which still wins on a focused
row, and unlike the bar. A selected target keeps only its bar ([0065](0065-the-row-a-context-menu-is-for.md)).
