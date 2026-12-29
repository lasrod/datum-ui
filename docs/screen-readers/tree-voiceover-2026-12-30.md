# Tree: VoiceOver with Safari, 30 December 2026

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

- NVDA: not tried
- VoiceOver / Safari on macOS: 26.7.3 / 27.2
- Date: 2026-12-30  Tester: captured automatically, not heard by a person  Language: English

| Step | NVDA+Firefox | NVDA+Chrome | VoiceOver+Safari | Notes |
| --- | --- | --- | --- | --- |
| 1 | | | not tried | Part heard: "Change lane to −1 action selected outline row (1 of 3)". The tree's name and the level were not |
| 2 | | | not tried | Part heard: "Slow to 46 km/h action selected outline row (2 of 3)". The level was not |
| 3 | | | not tried | Left went to the parent and Right to its first child, each said by name. No branch was closed |
| 4 | | | not tried | Home and End: "Init init selected collapsed outline row (1 of 3)", "Stop after 40 s trigger selected outline row (3 of 3)". Typing letters was not tried |
| 5 | | | not tried | Part heard: "Unintended braking is mitigated G3 selected outline row (2 of 2)". The level was not |
| 6 | | | not tried | Alt+Up does not arrive whole through the test control |
| 7 | | | not tried | As step 6 |
| 8 | | | not tried | As step 6 |
| 9 | | | not tried | Shift+F10 does not arrive whole through the test control |
| 10 | | | not tried | |
| 11 | | | not tried | |

DATUM: 0.6.4 and later changes. Safari's test control pressed the keys, not a keyboard, and VoiceOver's last phrase was
read as text. A phrase cut short, or the same phrase twice running, can be missed, so words that were not heard are
written as "not tried" with a note, not as a failure.

## Problems

- Every row was read without its name: #413, fixed in #414. This pass was made with the fix.
- The level was not heard in this pass. It was heard once before the fix, after Alt+Up: "Sn1 level 3 outline row
  (1 of 1)". A person needs to settle when VoiceOver says it.

## Not covered

- The steps marked "not tried", and the parts their notes name.
- A real keyboard, and how the speech sounds to a person.
- NVDA, iOS and Japanese.
