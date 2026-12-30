# List (ListBox): listening script

A WAI-ARIA listbox: one Tab stop, Up and Down move. A selection list selects as it moves; an action list only moves,
and Enter, Space or a click opens. Items can have a meta, a second line (the description), groups named by a heading,
and a row action, a "⋯" menu after the list (decisions/0047 to 0050, 0052, 0067).

**Where:** http://localhost:5180/#page=components&locale=en&example=list, heading "List". Also the Diagram workspace's Cases and
Problems: http://localhost:5180/#page=compositions&locale=en&example=diagram-workspace, heading "Diagram workspace".

## Setup

- NVDA + Firefox, NVDA + Chrome (Windows); VoiceOver + Safari (macOS).
- Focus mode in the list (NVDA enters it on Tab). VoiceOver: use the arrow keys without VO.
- The notes under the lists, which say what an action did, are plain text, not live regions: read them with the
  reading keys after an action.

## Steps

1. **Do:** Tab into "Entities" (selection). **Expect:** "Entities, list" then "Ego vehicle, 1 of 5, selected"
   (NVDA; "Ego vehicle" is label then meta). VO: "Ego vehicle, selected, 1 of 5".
2. **Do:** Down, Down. **Expect:** "Target 1 vehicle, 2 of 5", "Route trajectory, 3 of 5", each selected as it moves.
   Level 2 is indentation only: no level is said.
3. **Do:** End. **Expect:** focus does not land on "Signal group (locked)" if it is skipped, or reads it as
   "unavailable": note which.
4. **Do:** Shift+F10 on a row. **Expect:** a context menu named after the row ("Target 1"); Escape returns focus to the
   row (see the context-menu script).
5. **Do:** Tab into "Recent files" (action). **Expect:** options with no "selected" or "not selected"; Down only moves.
   Enter: nothing is said (the note under the block changes; read it).
6. **Do:** Tab into "Findings" (groups and a second line, selection). **Expect:** the group's name as you enter it
   ("G1 The braking system is acceptably safe to operate, grouping"), the option's name (label and meta), then its
   second line as the description (backlog: a group's name and an option's description).
7. **Do:** Down across a group boundary. **Expect:** the next group's name said once.
8. **Do:** Tab into "Recent files, not ready" (nothing available). **Expect:** the list is still a Tab stop and its first
   item reads "unavailable".
9. **Do:** in "A row action", Tab into "Problems", then Tab. **Expect:** the next stop after the list is "Actions for
   Sn1: …, menu button, collapsed" (named for the selected row; backlog: the made name, and finding it after the list).
10. **Do:** Enter on it, choose "Hide problems like this". **Expect:** focus returns to the "⋯" button. Read the note
    under the list: "Chose Hide problems like this for …".
11. **Do:** in the Diagram workspace, select an item in "Cases", then change the selection with the canvas or outline
    so the Problems list changes under focus. **Expect:** focus stays on its item, or the item now in its place, and
    that item is said (backlog: the option focus is given back to).

12. **Do:** the results list, as in [search-field.md](search-field.md), steps 3 to 8. **Expect:** as there.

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
| 12 | | | | |
