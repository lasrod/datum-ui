# 0050 — A list keeps its focus when its items change

**Status:** accepted, 12 December 2026. Answers issue #145, found by the accessibility audit of Assurance
Forge's Review tab (lasrod/assurance-forge#1031), which groups its findings under elements (`decisions/0048`).

## Context

With `groups`, each group is its own `<ul role="group">`. When a product's data moves the focused item to
another group, with its value unchanged, React draws the item's `<li>` again under the other group and
removes the old one, and the browser leaves the focus on `<body>`. The arrows then do nothing, and a screen
reader says nothing about where the user is, until they click or Tab back (WCAG 2.4.3, 2.1.1). The same
happens in either form when the focused item goes, as a withdrawn finding does.

A reorder is different. A flat list sorted again, or a group moved, keeps its elements, and React moves
them with `insertBefore`; the browser drops the focus from a node it moves (Chromium fires a blur), but
React gives the focus back to the same node after its commit, since the node is still in the page. Measured
in Chromium and jsdom on 12 December 2026: the focus ends on the moved option. The list does not depend on
that: it acts on a lost focus, not on a removed element (point 5).

The contract already says focus never falls to `<body>` when an action removes the focused control, and a
remount restores focus only if it was inside at that moment (`component-contract.md`, "Keyboard").

## Decision

After the items change, if the focus was on an option and is now nowhere (on `<body>`, not on that option),
`ListBox` gives it back:

0. **In a selection list whose `value` changed in the same change, to the newly selected item**, if it is
   there and available. A product that moves the focused item to another group and selects another in one
   update means the focus to go with its choice; otherwise the focus, the selection and the Tab stop part.
1. **To the same item** (same `value`) if it is still there and available: in another group, or in the same
   one under a new group `id`. The Tab stop stays on it.
2. **Else, in a selection list, to the selected item**, if the product has selected one that is there. In a
   single-select list box the selection is where the focus is; focusing another item would part them.
3. **Else to the item now at its place**: the index it had in the list as last drawn, across groups, the
   last item if the list is now shorter, or the nearest available item after it, then before it. This is
   what a native list box does when its focused option is removed. The Tab stop goes with it, and the arrows
   move on from it. In a selection list with nothing selected, or whose selected item is unavailable, the
   item takes the Tab stop without being selected: a change of data never calls `onChange`. The arrows then move from that item, rather than from
   before the first as `decisions/0049` has it, since the user can see where they are. A choice the product
   does not take carries this Tab stop to the item chosen; any new `value`, the product's own included,
   ends it, so a value cleared again later starts from before the first item as before.
4. **Only when the focus was in the list.** The list records the focused option on focus and lets go of it
   when the focus leaves for another element, or for nothing, as a click on the page leaves it. A window
   losing the focus keeps it, since the focus comes back to the option. A change never takes the focus from
   elsewhere, and does nothing when something else has the focus by the time it is drawn. Kept over a lost
   window focus, the record is let go of by any press or focus outside the list, and by the window getting
   the focus back with the focus outside the list, so a user who comes back by clicking the page is not
   pulled back into the list by a later change.
5. **On a lost focus, not a removed element.** The list acts when the focus is nowhere after a change,
   whether its option was removed, drawn again or moved; when React has given the focus back to a moved
   option, there is nothing to do.
6. **When the list is empty**, the focus stays on `<body>`: there is no option to put it on, and the list
   itself is not focusable (see below). A product that empties a list under the focus moves the focus itself,
   to the next thing in its task. With items but none available, it goes to the item that had it if that is still
   there, else to the one that holds the Tab stop (amended by `decisions/0052`; before, it stayed on `<body>` there too).

The rule is a pure function of the new items, the value that had the focus, its old place, the selected
index and whether the value changed (`refocusIndex` in `List.tsx`). Nothing is announced: the focus lands on an option, which a screen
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
