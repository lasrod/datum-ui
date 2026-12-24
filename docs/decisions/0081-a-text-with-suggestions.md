# 0081: A text with a few usual values is a field that suggests them

Status: accepted (2026-12-24). Issue #359. The owner took the recommended look; the keys are the engineer's.

## Context

A document's approval status may be any words, and a few are usual: Draft, In review, Approved, Released. A `Select` allows
only its own values. Assurance Forge put the values in a `FieldMenu`, whose "⋯" holds commands on the fields beside it.

## Decision

1. **`Field` takes `suggestions`,** on a single line without a unit. It is the WAI-ARIA editable combobox with a listbox.
2. **A `Select`'s chevron, inside the field at its end,** says that values are here. "⋯" stays for commands.
3. **The list is a `Select`'s,** and is the same whatever is typed. The value the text equals has the check mark.
4. **It opens only when asked for:** ↓, ↑, Alt+↓ or a press on the chevron. Never on focus or on typing.
5. **Choosing is typing.** The text is put in as typing puts it, so `onChange` hears it and Ctrl+Z takes it back. The focus
   stays, and Enter or leaving commits it as the product commits any text.
6. **A press on the chevron or a value never leaves the field,** so a text half typed is not committed on the way.
7. **Escape closes the list and goes no further.** The next one is the product's, then the dialog's.
8. **Tab closes the list and chooses nothing.** An edit leaves no value about to be chosen.
9. **No key acts while an input method composes.**

## Rejected

- **A chevron in place of "⋯" on the label row:** it is still said to be a menu, is away from the text, and takes the row's
  one action.
- **The values as quiet buttons under the field:** a line of height and a Tab stop for each, on every such field.
- **`<datalist>`:** it hides values as a person types, and does not follow the theme.
- **React Aria's `ComboBox`:** it keeps a chosen key beside the text and resets one of the two on Enter, Escape and leaving,
  and an Escape that closes its list also closes the dialog around it.

## Consequences

- In plain HTML the keys, the placement and the list's opening are the page's, as a `Select`'s are.
- A searchable `Select`, whose list narrows as a person types, is a different part and stays open in the backlog.
- `ChoiceField` and `PropertyRow` do not take suggestions.
