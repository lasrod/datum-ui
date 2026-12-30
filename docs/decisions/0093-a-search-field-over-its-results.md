# 0093: A search field and its results are two controls, and a result opens only when pressed

Status: accepted (2026-12-30). Issue #422. Chosen by the interaction design of Assurance Forge's Find panel.

## Context

A find panel has a text to search for over a list of results that stays. `Field` with suggestions is a combobox: its list
is a popup that completes the text. `ListBox` selects as the arrows move, and there a selection opens another module and
draws a diagram, so each arrow would. An action list (`decisions/0047`) has no selected row, so it cannot show which
result is open, and has no row menu.

## Decision

1. **`SearchField` is a search box** (`role="searchbox"` on a text input) and not a combobox. The results are a list of
   their own, named in `aria-controls`. `type="search"` is not used: it empties on Escape in some browsers.
2. **Two Tab stops with real focus**, the field and the list. ↓ in the field goes to the results; ↑ on the first
   available row goes back (`onLeaveStart`). There is no `aria-activedescendant`: screen readers follow real focus more
   dependably in a long grouped list, and a row's menu needs it.
3. **Enter submits, Escape leaves, × empties and keeps the focus.** × is not a Tab stop, since select-all and Delete do
   the same, and undo brings the text back. An Escape the field uses goes no further.
4. **While an input method composes**, `onChange` fires and nothing else does: the search is made once, as the
   composition ends. Enter, ↓ and Escape are the input method's, with the Enter WebKit sends after it (key code 229).
5. **`activation="manual"` on a selection list:** the arrows, Home, End and typing a name move the focus only. Enter,
   Space on its release, or a click calls `onChange`, also for the selected row. `aria-selected` stays on the opened row,
   which keeps its row menu. When `value` changes while the focus is elsewhere, the next Tab arrives on that row.
6. **When items go from under the focus**, it stays at that place and does not jump to the opened row, which the person
   had moved away from. Otherwise `decisions/0050` holds.
7. **`ref` gives `reveal(value)` and `focus(value)`.** Neither selects anything. Both scroll the least distance, so the
   field and the number of results stand outside what scrolls: stuck over the rows, they would hide the one shown.

## Rejected

- **A combobox with the list open:** one Tab stop, but the list would close, and its options could hold no menu.
- **Automatic selection with a delay:** an arrow would open some result the person only passed.
- **Focus on the first result as the answer comes:** it would take the focus from someone still typing.

## Consequences

- The default is unchanged: a `ListBox` without `activation` selects as the arrows move.
- On a keyboard that composes ordinary words, such as many on Android, the search waits for the word to end.
- No screen reader has read either pattern yet, and no real input method was used: the checks compose through Chromium,
  and send WebKit's key code. Both are in the [backlog](../backlog.md).
