# 0048 — A list item with a second line, and groups under headings in one list

**Status:** accepted, 12 December 2026. Answers issues #136 and #137, for Assurance Forge's Review tab
(lasrod/assurance-forge#1031, decided by its owner on 12 December 2026), whose findings list shows each
finding as a one-sentence summary over its marks, grouped under the element it is on.

## Context

`ListBox`'s `ListItem` had `label`, `icon`, `meta` and `level`, all on one line, and the list was flat. A
finding's text either ran to many lines, a wall of text, or the product cut it with its own CSS, which a
product must not do. Two lists one after another, one per element, give a Tab stop per group and break the
arrows; headings the product draws between options break the listbox's semantics.

## Decision

### A second line (#136)

1. **`ListItem.description?: ReactNode`.** The item's text is a `.datum-list-item-text` column holding the
   label and a `.datum-list-item-description` under it. The icon and the meta stay where they are: the meta
   on the label's first line (baseline), the icon centred on that line.
2. **Named by the label, described by the second line.** An option takes its name from its content, so the
   second line would join the name. With a description, the option is `aria-labelledby` its label and meta,
   as its name was before, and `aria-describedby` the second line: the arrows read the summary, then the
   marks after a pause, and a voice command says the summary. An item with no description keeps its
   markup, with no ids.
3. **The label wraps to two lines at most, the second line to one, each with an ellipsis.** A one-line item
   names an object and is never cut, since cutting hides which object it is (`list.css`). An item with a
   second line is a summary of something whose full text is shown elsewhere, as the selected finding's
   details are. The contract says so: give the full text elsewhere. The cut is visual only; the name and
   description carry the whole text.
4. **The look.** The second line is in the metadata role (12/16) in the secondary text colour, as the meta
   is, also on the selection surface (5.3:1 light, 6.4:1 dark, `check_pairs` already holds the pair); an
   unavailable item's second line takes the disabled colour. The item's padding is 4px a side instead of the
   one-line item's 2px optical inset, so stacked two-line items are told apart by space, not by a rule. The
   text column fills the row's minimum height and centres in it, so at touch density a short item is
   centred and not top-aligned. No new token.

### Groups (#137)

5. **`groups?: ReadonlyArray<{ id; heading; items }>` in place of `items`.** The type allows one or the
   other. Values are unique across the groups. A group with no items is left out: a heading over nothing is
   a group a screen reader enters and finds empty.
6. **The WAI-ARIA listbox with grouped options** (APG's "Listbox with grouped options"): the list is a
   `<div role="listbox">`, since a `<ul>` may hold only `<li>`; each group a `<ul role="group">`
   `aria-labelledby` its heading; the heading the group's first row, `<li role="presentation">`. React Aria's
   `ListBoxSection` gives the same tree. The heading has no `tabindex` and no role a key can reach.
7. **One Tab stop; the keys go through every group's items in order.** Up, Down, Home and End move across
   groups, skipping headings, which are not items, and unavailable items, with wrapping as before. Selection
   (`value`/`onChange`) and action (`onAction`, `decisions/0047`) behave as in a flat list: the arrows select,
   or only move.
8. **A heading's look** is the section-label role a menu's heading already has (`.datum-menu-heading`):
   metadata size, medium weight, secondary text, on the items' 12px inset. The 12px above it is the only
   separation between groups: space, not a rule (`design-spec.md` §2). The first group's heading sits 4px
   from the list's top. In forced colours it is text, told apart by size and weight.

## Options not taken

- **A heading as a disabled option** keeps the list flat but is read as an option ("dimmed"), counted in
  "3 of 8", and must be skipped by every key; APG's grouped pattern exists to avoid it.
- **A `Tree`** expands and collapses, which the findings do not, and says "level 2" for every finding.
- **The second line as part of the name**, as a product's own markup would have it, reads every mark at every
  arrow press before the next finding can be reached.

## Consequences

- Assurance Forge passes a finding's first sentence as `label` and its marks as `description`, and the
  elements' findings as `groups`.
- The action-list rules that reached only an item that is the list's child now reach a grouped item too
  (`:is(.datum-list[data-action], :where(.datum-list[data-action] > .datum-list-group)) > .datum-list-item`),
  with the flat list's specificity unchanged, so a product's override of the old selector still wins.
- Not part of this: sticky headings in a long grouped list, collapsing a group, and windowing a `ListBox`.
- A screen-reader record (NVDA, VoiceOver) of how a grouped listbox's group name and an option's description
  are spoken is still to be made; only Chromium's accessibility tree has been checked.
