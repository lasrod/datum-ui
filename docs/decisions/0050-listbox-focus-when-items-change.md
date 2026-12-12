# 0050 — A list keeps its focus when its items change

**Status:** accepted, 12 December 2026. Answers issue #145, found by the accessibility audit of Assurance
Forge's Review tab (lasrod/assurance-forge#1031), which groups its findings under elements (`decisions/0048`).

## Context

With `groups`, each group is its own `<ul role="group">`. When a product's data moves the focused item to
another group, with its value unchanged, React draws the item's `<li>` again under the other group and
removes the old one, and the browser leaves the focus on `<body>`. The arrows then do nothing, and a screen
reader says nothing about where the user is, until they click or Tab back (WCAG 2.4.3, 2.1.1). A flat list
keeps its `<li>` and its focus. The same happens in either form when the focused item goes, as a withdrawn
finding does.

The contract already says focus never falls to `<body>` when an action removes the focused control, and a
remount restores focus only if it was inside at that moment (`component-contract.md`, "Keyboard").

## Decision

After the items change, if the option that had the focus was drawn again or removed, and the focus is now
nowhere (on `<body>`), `ListBox` gives it back:

1. **To the same item** (same `value`) if it is still there and available: in another group, or in the same
   one under a new group `id`. The Tab stop stays on it.
2. **Else, in a selection list, to the selected item**, if the product has selected one that is there. In a
   single-select list box the selection is where the focus is; focusing another item would part them.
3. **Else to the item now at its place**: the index it had in the list as last drawn, across groups, the
   last item if the list is now shorter, or the nearest available item after it, then before it. This is
   what a native list box does when its focused option is removed. The Tab stop goes with it, and the arrows
   move on from it. In a selection list with nothing selected, the item takes the Tab stop without being
   selected: a change of data never calls `onChange`. The arrows then move from that item, rather than from
   before the first as `decisions/0049` has it, since the user can see where they are. A choice the product
   does not take carries this Tab stop to the item chosen; any new `value`, the product's own included,
   ends it, so a value cleared again later starts from before the first item as before.
4. **Only when the focus was in the list.** The list records the focused option on focus and lets go of it
   when the focus leaves for another element, or for nothing, as a click on the page leaves it. A window
   losing the focus keeps it, since the focus comes back to the option. A change never takes the focus from
   elsewhere, and does nothing when something else has the focus by the time it is drawn.

The rule is a pure function of the new items, the value that had the focus, its old place and the selected
index (`refocusIndex` in `List.tsx`). Nothing is announced: the focus lands on an option, which a screen
reader reads.

## Options not taken

- **Keeping one `<ul>` for every group**, so React moves the `<li>` instead of drawing it again. A `<ul>`
  may hold only `<li>`, and APG's grouped listbox nests the options in their group: the tree is the
  semantics (`decisions/0048`).
- **Focusing the list itself** after a removal. The list is not focusable; giving it a `tabindex` adds a
  second Tab stop and an element with no option to read.
- **Selecting the item at the place of a selected item that went.** That is a change of selection no one
  made; the product decides what is selected, and the focus follows its choice (point 2).

## Consequences

- A product whose data changes under the user (an agent's findings arriving, a regrouping) keeps the
  keyboard user where they were, with no work of its own.
- The workbench's grouped selection list has changes that arrive two seconds after their button, so the
  behaviour can be seen with the focus back in the list; `list.checks.mjs` drives them in Chromium.
- Firefox and WebKit, and real screen readers, are not yet checked (`docs/backlog.md`).
