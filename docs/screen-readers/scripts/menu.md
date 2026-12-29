# Menu: listening script

Commands and options in a popup from a menu button (React Aria): arrows, typeahead and mnemonics move; Enter runs;
Escape closes and returns focus. Items can have a shortcut (said from `aria-keyshortcuts` and a hidden description),
a note, help (a description, with a tooltip beside the menu), be unavailable with a reason, or sit in checkable
sections; submenus open to the side.

**Where:** http://localhost:5180/#page=components&locale=en&example=menu, heading "Menu" (live buttons "Actions", "View",
"Repair", "Export" above the matrix). Help and a confirming consequence: heading "Toggletip", button "Wall 3".

## Setup

- NVDA + Firefox, NVDA + Chrome (Windows); VoiceOver + Safari (macOS); VoiceOver + Safari on iOS.
- Focus mode (NVDA switches to it in a menu). VoiceOver: arrow keys without VO inside the menu.

## Steps

1. **Do:** Tab to "Actions". **Expect:** "Actions, menu button, collapsed". Enter.
   **Expect:** "Actions, menu" (the menu is named as its trigger), then
   "Duplicate, Ctrl+D" and a position (NVDA reads the shortcut from the description or `aria-keyshortcuts`; note the words
   and whether it is said twice).
2. **Do:** Down. **Expect:** "Disabled: skipped" is not landed on; next is "Paste, unavailable, Ctrl+V, The clipboard
   is empty". Enter on it. **Expect:** "The clipboard is empty" said once; the menu stays open.
3. **Do:** Down to "Move to". **Expect:** "Move to, submenu, collapsed". Right. **Expect:** "Front" in the submenu.
   Down twice to "A group": "unavailable, Nothing is grouped yet". Left: back to "Move to".
4. **Do:** Down to "Delete…". **Expect:** "Delete…" (danger is colour only; the word carries it). Escape. **Expect:**
   menu closes, "Actions, menu button, collapsed".
5. **Do:** open it again and press Tab. **Expect:** the menu closes and focus goes on from the trigger (#273); note
   where it lands.
6. **Do:** open "View". **Expect:** the group names "Panels" and "Layout" said as you enter them; items as "check box"
   or "menu item check box, checked" in Panels, "radio menu item, checked" in Layout. Space or Enter toggles one: the
   new state is said.
7. **Do:** Tab to "Repair". **Expect:** "Repair, menu button, collapsed, unavailable, The case is still being checked";
   Enter says the reason and opens nothing.
8. **Do:** Tab to "Export". **Expect:** "Export, menu button, busy" (or without "busy"); Enter opens nothing.
9. **Do:** under "Toggletip", open "Wall 3" and Down to "Detach from template". **Expect:** its description "Warning:
   Later changes to the template will not reach it." read with the item. The help tooltip beside the menu is not read
   again (it is hidden while the menu is open). Escape once closes the tooltip only; Escape again closes the menu.
10. **Do:** choose "Detach from template". **Expect:** a confirming question at the button: see the
    consequence-popover script, step 6.
11. **iOS:** double-tap "Actions". **Expect:** VoiceOver moves into the menu; swipe reads each item with its state;
    "Paste" says it is dimmed and why.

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
