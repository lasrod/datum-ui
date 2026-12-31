# Table: listening script

A read-only WAI-ARIA grid of records: one Tab stop; Up and Down move and select a row; Up from the first row reaches
the sortable headings, where Enter sorts and a polite message says the new order. Enter on a row runs its action
(described by `actionHint`); F2 moves into a row's links, Escape returns. A row can be unavailable with a reason; a
cell can hold a list (`TableList`) with references (decisions/0029, 0045, 0069, 0071). Its rows can stand in groups,
each a row group under a row of its own that the arrows stop on and that is never selected (decisions/0095).

**Where:** http://localhost:5180/#page=components&locale=en&example=table, headings "Table", "Table, several links in a cell",
"Table, a (?) on every row", "Table, a row that is unavailable", "Table, rows in groups", "Table, a list in a cell".
Long table: add `&fixture=stress`. Also the Diagram workspace's Evidence tab (bottom dock), and "Work units in groups"
on the Compositions page.

## Setup

- NVDA + Firefox, NVDA + Chrome (Windows); VoiceOver + Safari (macOS).
- NVDA: focus mode in the grid (NVDA enters it on Tab). Ctrl+Alt+arrows are browse-mode table keys; this grid moves by
  rows with plain Up and Down. VoiceOver: plain arrows; note whether VO announces row or cell.

## Steps

1. **Do:** Tab into "Evidence" under "Table". **Expect:** "Evidence, grid/table", the description "Enter shows the
   evidence on the diagram", then the selected row: its cells with their column names, and "selected" (backlog: row
   focus). Note how much of the row is read.
2. **Do:** Down, Up. **Expect:** each row read once, with "selected"; Down at the last row says nothing new.
3. **Do:** Up from the first row. **Expect:** a column heading: "ID, column header, sorted ascending/not sorted, button".
   Right and Left move between sortable headings.
4. **Do:** Enter on a heading. **Expect:** "Sorted by <heading>, ascending" (or descending) said once, from a polite
   message; the heading reports its new sort state. Down returns to the rows.
5. **Do:** Enter on a row. **Expect:** the note under it changes ("Row action on …"); read it.
6. **Do:** under "Table, several links in a cell", Tab in, press F2. **Expect:** focus on the first link; the grid's hint
   "F2 moves to the row's links, Escape back" was said on entering. Right and Left: each link read whole. Escape: back
   on the row.
7. **Do:** under "Table, a (?) on every row", F2 on a row. **Expect:** focus on "About this problem: <text>, button,
   collapsed"; Enter opens it and its text is said; Escape closes it; Escape again returns to the row.
8. **Do:** under "Table, a row that is unavailable", Down to E2. **Expect:** the row, "unavailable", and its description
   "Already cited by Sn1" (backlog: the row's description). Enter. **Expect:** "Already cited by Sn1" said once; the note
   does not say "Cited".
9. **Do:** under "Table, a list in a cell", Tab in and F2 on G1. **Expect:** the first reference read with its text and
   meta as its description ("Sn1, button, Brake test report Test result"); the cell counted as a list ("list, 3 items")
   if the reader counts lists in grid cells (backlog: the items counted).
10. **Do:** Right to the counter-evidence item. **Expect:** "Counter-evidence" said with it (the mark's meaning).
    On "Claims, several marks": "Counter-evidence, Defeated". **Listen for:** "Counter-evidence" said twice when the
    item's meta is also "Counter-evidence".
11. **Do:** on the row whose reference is the current one (the 日本語 example starts with Sn2), land on Sn2. **Expect:**
    "current" (from `aria-current`; backlog).
12. **Do:** with `&fixture=stress`, Tab in; End, then Home. **Expect:** the last row and the first said with true row
    numbers ("row N of M"); browse mode reaches only rows near the view (documented).
13. **Do:** browse mode (NVDA+Space; VoiceOver: VO arrows) through a row of "Table, a list in a cell" with a
    counter-evidence item. **Expect:** "Counter-evidence", "Sn3, button", "Field incident record Observation", in
    that order. The mark's meaning and the item's text are in the reading order and are also the reference's
    description, so that ← and → in the grid read each item whole (`decisions/0069`, item 2). **Listen for:** the
    description read again on the button in browse mode ("Sn3, button, Counter-evidence Field incident record
    Observation"): write whether it is, with "Report object descriptions" on and off. It is not changed before this
    pass, since taking either copy away would leave one mode without the meaning.
14. **Do:** under "Table, rows in groups", Tab into "Work units". **Expect:** "Work units, grid/table", then the selected
    row "COV.2-2, Each interface has at least one test, Pass", "selected". **Listen for:** whether the reader names the
    group on entering ("ATE_COV.2 Analysis of coverage 2 of 4 decided"); write what it says, and nothing is wrong if it
    does not: the row group's name is there for a reader that uses it.
15. **Do:** Down to COV.2-4, then Down once more. **Expect:** the next group's row, read once: "ATE_IND.2 Independent
    testing, sample 0 of 0 decided", with "row header" or the reader's word for it, and not "selected". The heading and
    the count are heard apart, not run together ("sample0 of 0"). **Listen for:** "column 1 through 3" or another word
    for the span; whether "not selected" is said (it has no `aria-selected`, so it should not be); and whether the
    column headings are read for it (they should not be: it is one row header).
16. **Do:** Space, then Enter, on that row. **Expect:** nothing said and nothing changed: COV.2-4 is still the selected
    row (Up reads it with "selected"). Then Down twice from the group's row. **Expect:** the next group's row
    ("ATE_FUN.1 Functional testing, …, 1 of 3 decided"), read whole though it takes two lines, then its first record
    with "selected". **Listen for:** the group's heading read again with each record; it should be heard once, at the
    boundary.
17. **Do:** Home, then End. **Expect:** Home: the first group's row, "ATE_COV.2 Analysis of coverage 2 of 4 decided";
    End: the last record, "DPT.1-2 …, selected". Then browse mode (NVDA+Space; VoiceOver: VO arrows) down the table.
    **Expect:** each group's row met as one cell that spans the row, between the records, in order; the empty group met
    too. With `&fixture=stress`: End says the last row with its true number ("row 3001 of 3001"), and browse mode meets
    only the groups near the view (documented in decisions/0043 and 0095).
18. **Do:** open "Table, columns that do not fit". In browse mode go along the first row of the 860px table, then of the
    360px one. **Expect:** 860px: six cells, each value under its column's heading, and no second line. 360px: two cells,
    "E1" and "Brake test report, Kind: Test report, Size: 1 204 kB, Status: Passed, Updated: 2026-12-03". **Listen for:**
    a value read twice, or one missing; and whether the whole second line is repeated as the row's header on each cell.
19. **Do:** in focus mode, Down through the 360px table. **Expect:** each row with its identifier, its name and the four
    values with their names. Then Up from the first row. **Expect:** the Name heading, sorted ascending.
20. **Do:** zoom the browser to 200 % with the 860px table read in focus mode. **Expect:** the focus stays on its row, and
    the row now reads as in step 19.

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
| 13 | | | | |
| 14 | | | | |
| 15 | | | | |
| 16 | | | | |
| 17 | | | | |
| 18 | | | | |
| 19 | | | | |
| 20 | | | | |
