# 0049 — A selection list's first arrow when nothing is selected

**Status:** accepted, 12 December 2026. Answers issue #140, found while building #137 (`decisions/0048`).

## Context

A `ListBox` with `value={null}` puts its Tab stop on the first available item, as APG's listbox asks ("If
none of the options are selected before the listbox receives focus, the first option receives focus"). The
arrows moved from that item, so the first Down selected the second item: the item holding the Tab stop could
be selected by Home or a click, never by the arrows. In a grouped list it was the first group's first item.

APG lets a single-select listbox select the first option as it receives the focus. `ListBox` does not: a
Tab into a list would then call `onChange`, and a product that shows the selected item's details would change
what it shows because the focus passed through.

## Decision

With nothing selected (no `value`, or one that is not among the items), the arrows start from before the
first item, as a native list box (`<select size>`) does with no option selected:

1. **Down selects the first available item**, the one holding the Tab stop. It acts as Home.
2. **Up selects the last available item.** It acts as End. This is what Up did before, by wrapping from the
   first item, so only Down changes.
3. Home, End and a click are unchanged. Unavailable items are skipped as before, also across groups.
4. Once an item is selected, the arrows move from it, with wrapping, as before.
5. **An action list (`onAction`, `decisions/0047`) is unchanged.** It selects nothing, so "nothing selected"
   does not apply: its arrows move the focus from the item holding the Tab stop, which the user sees as the
   ring and can open with Enter.

## Options not taken

- **Either arrow selects the item holding the Tab stop.** It treats the ring as the position, but then Up,
  pressed on the first item, selects that item instead of going up, and two different keys do the same thing.
  A native list box does not do it.
- **Selecting the first item when the list receives the focus** (APG's option): a change of selection on
  focus alone, as above.

## Consequences

- A product whose selection list starts empty gets its first item from the first Down, without Home.
- The behaviour is a pure function of the selected index and the key: `nextIndex` is unchanged, and Down and
  Up are mapped to Home and End before it is called.
