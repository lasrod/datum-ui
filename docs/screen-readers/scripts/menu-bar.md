# Menu bar: listening script

The application's commands under titles that stay in view, drawn in the page (`role="menubar"`): one Tab stop, Left
and Right move between titles, Enter, Space or Down open; a mnemonic letter reaches a title or item, drawn as
ファイル(F) where the label does not start with it (decisions/0025, 0073). F10 is the product's binding, not the
workbench's.

**Where:** http://localhost:5180/#page=components&locale=en&example=menu-bar, heading "Menu bar" (the live bar at the top of the block).
Japanese: add `&locale=ja`. Also the Diagram workspace's bar (http://localhost:5180/#page=compositions&locale=en).

## Setup

- NVDA + Firefox, NVDA + Chrome (Windows); VoiceOver + Safari (macOS); VoiceOver + Safari on iOS (a tap on another
  title while a menu is open).
- Focus mode. **Watch for:** NVDA and VoiceOver keys that a menu bar may collide with (NVDA uses Alt for its own
  menu only with the NVDA key; VO uses Ctrl+Option).

## Steps

1. **Do:** Tab to the bar. **Expect:** "Application, menu bar", "File, menu item, submenu, collapsed" (NVDA; Firefox
   may say "File, submenu"). VO: "File, menu bar item".
2. **Do:** Right, Right, Left. **Expect:** "Edit", "View", "Edit"; no menu opens.
3. **Do:** Down on "File". **Expect:** "File, menu", "New case…, Ctrl+N, 1 of 4" (the mnemonic N is not said; the
   shortcut is).
4. **Do:** Down to "Save". **Expect:** "Save, unavailable, Ctrl+S, Nothing has changed". Enter: "Nothing has changed"
   said once, menu stays.
5. **Do:** press O. **Expect:** focus to "Open…" (a mnemonic moves focus and runs nothing). Press E. **Expect:** "Export,
   submenu". Right: "PDF…".
6. **Do:** with File open, press Right. **Expect:** File closes and Edit opens on its first item, "Undo, unavailable,
   Ctrl+Z, Nothing to undo". **Listen for:** whether the bar is still announced as you cross (backlog: the bar is hidden
   from assistive technology while a menu is open).
7. **Do:** in View, open "Appearance" > "Theme". **Expect:** "Theme" items as radio menu items, "Dark, checked". Choose
   "Light": the menu closes; the line under the bar says "Theme: light".
8. **Do:** Escape from an open menu. **Expect:** focus back on its title, "File, menu item, collapsed".
9. **Do:** Tab from the bar. **Expect:** focus leaves the bar in one step.
10. **Do:** with `&locale=ja`, Tab to the bar. **Expect:** "ファイル" said once, not "ファイル F" (the (F) is drawn only).
    Press F with a Japanese input method on. **Expect:** File's title gets focus or opens: note which.
11. **Do:** in the Diagram workspace, Tab from the bar. **Expect:** "Agents: on, button", and that it opens a dialog where
    the reader says so; "braking.sacm" only in browse mode. Enter, then Escape: focus back on it.
12. **iOS:** double-tap File, then tap Edit. **Expect:** File closes and Edit opens; VoiceOver reads its first item.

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
| 10 | | | | | |
| 11 | | | | | |
| 12 | | | | | |
