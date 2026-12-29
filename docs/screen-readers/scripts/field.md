# Field: listening script

A labelled text input or text area, with a hint, an error with a text prefix, a unit inside the box, a language
in its label, a status, a (?) and actions at the label row's end, and a text action under it (`FieldAction`). Also
`ReadOnlyField`, a value shown and not edited, which is no Tab stop.

**Where:** http://localhost:5180/#page=components&locale=en&example=field, headings "Field", "Multi-line field", "Field in a
language", "Field action". Also the screen http://localhost:5180/#page=screen-languages&locale=en.

## Setup

- NVDA + Firefox, NVDA + Chrome (Windows); VoiceOver + Safari (macOS).
- Focus mode in the fields (NVDA enters it on Tab). Read each block once more in browse mode at the end.
- NVDA: keep "Report object descriptions" on; hints, units, status and errors are descriptions.

## Steps

1. **Do:** under "Field", Tab to the first "Name". **Expect:** "Name, edit, Ego" (NVDA; VO: "Ego, Name, edit text").
2. **Do:** Tab to an "invalid" one. **Expect:** "Name, edit, invalid entry, Error: Enter a name." (VO: "invalid data").
3. **Do:** Tab to a "hint" one. **Expect:** the description "Shown in the outliner" after the value.
4. **Do:** Tab to "code, read-only". **Expect:** Tab passes it (a read-only value is not a Tab stop); in browse mode
   it reads "Language tag, grouping, zh-Hant-TW".
5. **Do:** in the example "checked as it is typed", type a space into "Language tag". **Expect:** "Error: A tag has no
   spaces, such as en-GB." said once as you type (#251), not on every key. Delete the space: nothing said.
6. **Do:** under "Multi-line field", Tab to "Description". **Expect:** "Description, edit, multi line" and its text;
   with a hint, "Plain text. Shown under the name in the report." Invalid: "Error: Enter a description, or remove
   the node from the report." Enter adds a new line and keeps focus.
7. **Do:** under "Field in a language", Tab to the English one. **Expect:** the name "Description EN, English" (one
   name, no pause between "Description" and "EN"; backlog), then "edit, multi line".
8. **Do:** Tab to "Japanese, shown". **Expect:** name "Description JA, Japanese", then "Shown" as the description
   (the status read as the description). NVDA may read the text with a Japanese voice.
9. **Do:** Tab to "full tag en-GB" and "no language". **Expect:** "Description EN, English" with "en-GB" in the
   description; and "Description no language" (the word, not a dash).
10. **Do:** under "Field action", Tab through "language field". **Expect:** Tab goes mark, action, control. The action:
    "Actions for Description EN, English, menu button, collapsed" (its tooltip repeats the name and is not read as a
    description). Enter opens its menu; Escape returns to it.
11. **Do:** Tab to "Stop citing" (single command). **Expect:** "Stop citing, button, Evidence" (described by the
    field's label). The unavailable one: "Stop citing, button, unavailable, Evidence, A reviewed case keeps its
    citations"; Enter says the reason.
12. **Do:** in "adds an item", Tab to "Add a description"; Enter. **Expect:** before: "Add a description, button,
    Descriptions" (described by the list's heading). After: focus in the new item's first field, whose label (the
    new description's name) is what you hear: that is the announcement of the add (backlog).
13. **Do:** press Escape while the new item is empty. **Expect:** the item goes and focus is back on "Add a
    description". In "the list cannot grow": "Add a description, button, unavailable, Descriptions, This specimen
    holds up to 2 descriptions"; Enter says the reason, adds nothing.
14. **Do:** under "Field with suggestions", Tab to the live "Approval status". **Expect:** "Approval status, combo box,
    editable, Draft, collapsed". Down: "expanded", then "Draft, selected, 1 of 4"; Down: "In review, 2 of 4".
15. **Do:** Enter. **Expect:** the list closes and the new text is read, or is read with NVDA+Up: note which. Then type a
    word of your own: the letters are read, and nothing about the list.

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
