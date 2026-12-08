# 0032 — A select, for one value from a longer list, with options that say why they cannot be chosen

**Status:** accepted, 4 December 2026. Answers issue #33. Builds on [0009](0009-overlays.md),
[0015](0015-open-fields.md) and [0028](0028-context-menu.md).

## Context

Assurance Forge's "Add an away goal" dialog is being redesigned: the person picks a module from a list
that may hold tens of entries, then filters and picks a goal in a `Table`. "All modules" sits at the top,
apart from the rest. A module with nothing to cite stays in the list, cannot be chosen, and says why
("No goals").

DATUM had `SegmentedControl` and `Tabs` for a few modes, and `Menu` for commands, but nothing that picks
one value from a longer list. The prototype used the browser's `<select>` styled with DATUM tokens. Its
popup ignores the theme, and an `<option>` cannot carry a reason that a keyboard user meets.

React Aria's `Select` gives the select-only combobox pattern: a button that opens a listbox in a popover,
with typeahead on the closed button and in the list, focus return and dismissal. It treats a disabled
option as out of reach of the arrow keys, which would hide a reason from a keyboard user, as a `disabled`
menu item does ([0028](0028-context-menu.md)).

## Decision

1. **`Select`**, controlled: `label`, `options`, `value` (or `null`), `onChange`, and as `Field` has them,
   `hideLabel`, `hint`, `error` and `errorLabel`; `placeholder`, `disabled` and `name`. An option is the
   `Option<V>` of `SegmentedControl` and `Tabs` (`value`, `label`, `icon`, `disabled`, `unavailable`) with
   `detail`, secondary text at the row's end such as "4 goals", and `textValue` for a label that is not a
   string. Copy is a prop with an English default.
2. **Groups.** An item of `options` is an option or a section, `{ title?, label?, options }`. When there is
   a section, the options outside one form a group of their own, and a 1px `line.divider` owned by the
   later group sets each group apart, with 4px of space either side, as a menu's separator. A title is a
   menu heading. A group is `role="group"`, so the listbox holds only groups and options.
3. **Keys**, those of React Aria's `Select`: Enter, Space, ↓ or ↑ open the list on the chosen option; ↑/↓,
   Home/End, PageUp/PageDown and typing a name move; Enter, Space or a click chooses and closes; Escape
   closes; focus returns to the field. On the closed field, typing a name or ← and → choose at once, and
   right to left ← and → are mirrored.
4. **An unavailable option stays in reach.** In the open list it keeps its place in the arrow-key order and
   in typeahead, has `aria-disabled="true"`, and its reason is a line under its name that is also its
   accessible description, as a menu item's `note`. Choosing it does nothing: the list stays open and
   `onChange` is not called. A `disabled` option is skipped. On the closed field, where a key chooses at
   once, both are skipped. This is React Aria's `disabledBehavior: 'selection'` and a keyboard delegate of
   DATUM's own for each of the two places, passed as props React Aria reads but does not type.
5. **The field is a field.** The trigger is an open field ([0015](0015-open-fields.md)): a raised fill with
   a bottom line in `line.control`, whose full box returns on hover, while open, invalid and disabled, and a
   drawn chevron at its end, the tree's closed mark turned down. It takes its container's width. A value too
   long for it is one line ending in an ellipsis, since a field keeps its height in a form, and it is whole
   in the field's accessible name and in a tooltip on hover and keyboard focus, shown only when it is cut.
6. **The list is a menu's surface and rows.** The popover is `.datum-popover` with `data-kind="listbox"`
   in the root's theme, density and language, at least as wide as the field and up to a popover's width.
   Rows are a menu item's height, padding, hover and focus. Options wrap, as list rows' names do: there is
   room, and the contract never truncates a name silently.
7. **The chosen option has a mark, not an edge.** A check in a column every option keeps, as a menu's
   checked item: a value is a setting, and the list's edge and selected surface say which object is being
   worked on ([component contract](../component-contract.md), Families). Its text stays `text.primary`.
8. **No new token.** Every colour, size and space is an existing role. New classes: `.datum-select` and
   `.datum-select-value(-text)` for the field, `.datum-select-list`, `-section`, `-heading`, `-option`,
   `-option-label`, `-option-note` and `-option-detail` for the list.

## Not chosen

- **The browser's `<select>`.** Its popup does not take the theme, and a reason for a disabled option is
  not reachable.
- **A `Menu` with a single-selection section.** A menu holds commands; a form value read with its label is
  a combobox's job, and a screen reader announces it as one.
- **The reason in the detail column, beside the name.** It fits "No goals", but a longer reason would be
  cut or would push the name, and every overlay in DATUM already says why on a line under the name.
- **The full selected treatment of a list (surface, edge, accent text).** It would compete with the
  selection of the object being worked on, such as a goal in the table below.
- **Truncating options.** A list of names that may differ only at their ends must show them whole.
- **Multiple selection and a searchable combobox.** Not asked for: the dialog filters in a field beside the
  select.

## Consequences

- `Select` is on the Components page, with a state matrix (value, placeholder, cut value, invalid; default,
  hover, open, focus, disabled), whole lists in place with one option focused, and live fields, and in the
  Compositions page as the "Add an away goal" dialog, also opened from the Diagram workspace's Edit menu,
  over plain fixture modules and goals.
- `quietFocusReturn` covers `.datum-select`, so a choice by pointer does not leave a keyboard ring on the
  field.
- Plain HTML gets the look from the classes and a native popover placed by anchor positioning
  (`vanilla.html`); keys, placement and choosing are the page's.
- React Aria's `Select` renders its children twice, once hidden to build its collection, so the cut value's
  tooltip is rendered outside it, or it would show twice.
- Not checked: a real screen reader (only Chromium's accessibility tree and the roles in tests), Firefox and
  Safari, a touch device, where the cut value's tooltip does not open (the open list shows it whole), and a list of hundreds of options,
  which React Aria would need windowing for.

## Note after 0038

A menu item's reason moved from a line under its name to a tip beside the menu
([0038](0038-unavailable-controls-say-why.md)). A select's unavailable option keeps its line, on purpose.
