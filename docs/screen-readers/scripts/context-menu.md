# Context menu: listening script

A menu opened at a point, not from a button: a right click at the pointer, or the menu key or Shift+F10 at a point
the product gives (the selected row or node). It is named after what it is for; its items are a menu's; the row it is
open for is marked for sight only (decisions/0028, 0065).

**Where:** http://localhost:5180/#page=components&locale=en&example=list, heading "List" ("Entities") or "Tree" (both trees), and
heading "Toggletip" (the board "Right-click here, or focus it and press Shift+F10"). Also the Diagram workspace's
canvas (http://localhost:5180/#page=compositions&locale=en&example=diagram-workspace, heading "Diagram workspace").

## Setup

- NVDA + Firefox, NVDA + Chrome (Windows); VoiceOver + Safari (macOS: VO+Shift+M opens a context menu);
  VoiceOver + Safari on iOS (backlog: a long press sends no `contextmenu` event; record what happens).
- NVDA: in browse mode, Shift+F10 may be taken by NVDA's own handling; use focus mode (NVDA+Space) first.

## Steps

1. **Do:** Tab into "Entities"; Down to "Target 1"; Shift+F10. **Expect:** "Target 1, menu", "Rename…, 1 of 3". Focus
   is in the menu.
2. **Do:** Down to "Delete Target 1". **Expect:** the item names the row it deletes. Escape. **Expect:** focus back on
   "Target 1" in the list, said again.
3. **Do:** press the Applications (menu) key on a row. **Expect:** as step 1.
4. **Do:** in the "Argument" tree, Alt+Up to a line, then Shift+F10. **Expect:** the menu named "Supported by line,
   Strategy S1 to Goal G3" (the part's name), with "Delete Supported by line, …".
5. **Do:** choose "Duplicate". **Expect:** the menu closes, focus returns to the row; the note under the tree says
   "Chose Duplicate for …" (read it; it is not a live region).
6. **Do:** under "Toggletip", Tab to the board ("Diagram, grouping"), Shift+F10, choose "Hide G3". **Expect:** an
   informing message "G3 is hidden, and no longer exported." said once, with Undo reachable by F6 (see the
   consequence-popover script).
7. **Do:** in the Diagram workspace, Tab to the canvas ("Assurance diagram, tree view"), Down to a Strategy node,
   Shift+F10. **Expect:** "Strategy S…, menu" and its "Add" group; "Add Solution, unavailable, A Strategy is supported by
   goals: add a Goal first."; Enter says the reason once and keeps the menu.
8. **Do:** right-click a row with the mouse while NVDA runs. **Expect:** the menu's name and its first item said; focus
   in the menu, not left on the row.
9. **iOS:** long-press a row in "Entities". **Expect:** record what happens (no menu is the documented gap).

## Results

Write what was said, word for word where it matters, then pass / fail.

- NVDA: ____  Firefox: ____  Chrome: ____  Windows: ____
- VoiceOver / Safari on macOS: ____ / ____  VoiceOver / Safari on iOS: ____ / ____
- Date: ____  Tester: ____  Language: English

| Step | NVDA+Firefox | NVDA+Chrome | VoiceOver+Safari | VoiceOver+iOS Safari | Notes |
| --- | --- | --- | --- | --- | --- |
| 1 | | | | | |
| 2 | | | | | |
| 3 | | | | | |
| 4 | | | | | |
| 5 | | | | | |
| 6 | | | | | |
| 7 | | | | | |
| 8 | | | | | |
| 9 | | | | | |
