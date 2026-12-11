# 0047 — A list whose items open something: ListBox with an action

**Status:** accepted, 11 December 2026. Answers issue #128, for Assurance Forge's welcome page
(lasrod/assurance-forge#1066), whose recent files used `onChange` to open a file: the arrow keys opened files
and Enter did nothing.

## Context

`ListBox` had one callback, `onChange`, fired by the arrows, Home, End and a click, since selection follows
focus. A list whose items *open* something had nothing to call. It either opened an item at every arrow key,
which is a change of context on focus (WCAG 2.2 SC 3.2.2), or could not open one from the keyboard at all.
Assurance Forge wrapped `ListBox` in a stand-in that kept the arrowed item as `value` so the Tab stop would
move, and dropped it on blur. That lost the item whenever the window lost the focus, since a blur to another
window has no related target.

## Options

1. **A grid with a row action**, as `Table` has ("Enter the row's action", 0029). A grid's model is rows and
   columns. A screen reader says "grid", a row number and a cell, and its table commands apply. Recent files
   are one name and an identifier, not records under named columns. A one-column grid says more than the list
   holds, and costs the heading row or an unlabelled one. A product with columns already has `Table` and its
   `onAction`.
2. **A list of buttons or links**, each its own Tab stop. That is right for two or three items. For a list it
   costs a Tab press per item and loses the list's arrows, its length and its position ("3 of 8").
3. **`ListBox` with `onAction`.** APG's listbox pattern is for choosing an item, and its page warns that a
   listbox is not for a list of interactive elements, such as items that hold buttons or links. That warning
   is about content: an option is read as one name, so controls inside it are lost. It is not about the
   option as a whole having an action. An option that stands for an object and opens it is what a file
   dialog's list and the platform's recent-files lists do. It is also what `Table` already does for a row
   (0029): the arrows move, Enter is the row's action.

## Decision

Option 3: `ListBox` takes `onAction(value)` in place of `value` and `onChange`. The type allows one mode or the
other, never both.

1. **The arrows, Home and End move the focus only.** They skip unavailable items, as in a selection list. No
   item is selected: every option is `aria-selected="false"`. Setting it is required, not just omitting
   `"true"`. A single-selection listbox whose options carry no `aria-selected` is read with selection
   following focus (Chromium reports the focused option as selected), so the focused item would be said to
   be "selected" though choosing it does nothing.
2. **Enter or Space with no modifier, or a click, calls `onAction`** with the focused item. Enter opens as it
   goes down. Space opens as it comes up, as a button's does, and only if it went down on the same item: an
   action that opens a dialog and focuses its first button would otherwise hand the key's release to that
   button (Firefox presses a button on Space's release). Space's keydown is still prevented, so the page does
   not scroll. A key held down opens once: a repeat (`event.repeat`) is ignored. A double click opens once:
   the second click (`detail` 2) does nothing more. An unavailable item opens nothing, and a click on it does
   not take the focus, so the keys and the Tab stop go on from the item that had it. Shift, Ctrl, Alt or ⌘
   with Enter or Space are left to the product.
3. **The Tab stop is the item last focused.** It is kept in the list's own state, not in `value`, and is never
   drawn as a selection. Nothing clears it on blur, so Tab returns to it after the window loses and regains
   the focus. If that item goes or becomes unavailable, the stop falls back to the first available item. If
   none is available, the first item keeps it, so the list can still be reached and read.
4. **The look.** `data-action` on the list. The focused item has the ring. A pressed one has the pressed
   surface, whether the pointer presses it (`:active`) or Enter or Space does (`data-pressed`, while the key
   is down). There is never a selection surface or edge. In forced colours a rule keeps every outline off the
   list's items except the focus ring, so the ring is the only outline in the list.
5. **Selection lists are unchanged.** A list with `value` and `onChange` behaves and looks exactly as before.

## Consequences

- Assurance Forge drops `ActionListBox` and gives its recent files `onAction`.
- Type-ahead (#129, item 3) and a Tab stop in a selection list whose items are all unavailable (#129,
  item 2) are not part of this. The forced-colours look of a selection list (#129, item 1) is also left as
  it was.
