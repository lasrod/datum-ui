# Tree: listening script

A single-selection WAI-ARIA tree: one Tab stop; Up and Down move and select, Right opens or goes in, Left closes or
goes out, Home, End, `*` and typing a name. Rows are flat with `aria-level`, `aria-setsize` and `aria-posinset`. A
row below the root can carry a part, the line into it, reached with Alt+Up and left with Alt+Down (decisions/0068).
Assurance Forge's argument navigation.

**Where:** http://localhost:5180/#page=components&locale=en&example=tree, heading "Tree" ("Storyboard" and "Argument" trees). Long
tree: add `&fixture=stress` (5,010 rows). Also the Diagram workspace's "Outline".

## Setup

- NVDA + Firefox, NVDA + Chrome (Windows); VoiceOver + Safari (macOS).
- Focus mode in the tree (NVDA enters it on Tab). VoiceOver: arrow keys without VO; VO may need VO+Shift+Down to
  interact with the tree first: note it.

## Steps

1. **Do:** Tab into "Storyboard". **Expect:** "Storyboard, tree view", then the selected row with its state, e.g.
   "<label> <meta>, expanded/collapsed, selected, 2 of 3, level 4" (NVDA order varies; VO: "row … level 4").
2. **Do:** Down, Up. **Expect:** each row with level, position and selected; a leaf has no expanded state.
3. **Do:** Left on an open branch, then Right. **Expect:** "collapsed", then "expanded", focus stays on the branch.
   Right again goes to its first child.
4. **Do:** Home, End, then type the first letters of a visible row. **Expect:** focus moves there and the row is said.
5. **Do:** in "Argument", Down to "Unintended braking is mitigated G3". **Expect:** "… G3, selected, 2 of 2, level 3".
6. **Do:** Alt+Up. **Expect:** the part takes the row's place: "Supported by line, Strategy S1 to Goal G3", selected,
   at the same level and position (backlog: the swap from row to part, a new element focused, and its name).
7. **Do:** Alt+Down. **Expect:** back to "Unintended braking is mitigated G3".
8. **Do:** Alt+Up on the root "Braking is acceptably safe G1". **Expect:** nothing happens (it has no line).
9. **Do:** Shift+F10 on a row, and on a part. **Expect:** a menu named after the row, or after the line's name
   ("Supported by line, …"); "Delete <name>" in it.
10. **Do:** Tab to "Select Line". **Expect:** available with a row selected; "unavailable, The line is selected" once the
    part is selected.
11. **Do:** with `&fixture=stress`, Tab into the tree; End, then Home. **Expect:** the last and the first rows said with
    their true positions ("… of N"); in browse mode, only rows near the view can be read (documented, not a fault).

## Results

Write what was said, word for word where it matters, then pass / fail.

- NVDA: ____  Firefox: ____  Chrome: ____  Windows: ____
- VoiceOver / Safari on macOS: ____ / ____
- Date: ____  Tester: ____  Language: English

| Step | NVDA+Firefox | NVDA+Chrome | VoiceOver+Safari | Notes |
| --- | --- | --- | --- | --- |
| 1 | | | | |
| 2 | | | | |
| 3 | | | | |
| 4 | | | | |
| 5 | | | | |
| 6 | | | | |
| 7 | | | | |
| 8 | | | | |
| 9 | | | | |
| 10 | | | | |
| 11 | | | | |
