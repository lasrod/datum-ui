# Dialog: listening script

Modal (React Aria): focus is held inside, Escape closes, focus returns to what opened it or to `returnFocus`. Named by
its title; described only by its `description` (a form is not read out whole); an `alertdialog` is described by its
paragraphs and starts on the safe action (decisions/0053, 0055).

**Where:** http://localhost:5180/#page=components&locale=en&example=dialog, heading "Dialog" (live buttons first; the drawn dialogs
under them are static). Also the Diagram workspace's File > "Connect an agent…" and Edit > "Add an away goal…", and
"Choosing from a long list" on the compositions page.

## Setup

- NVDA + Firefox, NVDA + Chrome (Windows); VoiceOver + Safari (macOS); VoiceOver + Safari on iOS.
- Focus mode; read inside with browse mode at step 3.

## Steps

1. **Do:** Tab to "Open dialog"; Enter. **Expect:** "Export scenario, dialog", with focus on the dialog itself (it names no starting
   point, so it starts on itself; decisions/0055). No description is read. Tab: "File name, edit, shibuya_crossing.xosc".
2. **Do:** Tab repeatedly. **Expect:** File name, Cancel, Export, then back to the start: focus never leaves the dialog.
3. **Do:** NVDA browse mode (NVDA+Space) and read down. **Expect:** only the dialog's content; the page behind is not
   reachable (VO: VO+arrows stay inside).
4. **Do:** Escape. **Expect:** focus back on "Open dialog".
5. **Do:** "Open alert dialog". **Expect:** "Delete Target 2?, alert dialog, It is removed from the scene and the
   viewport. You can undo this.", focus on "Cancel" (the safe choice). Click outside does not close it; Escape does.
6. **Do:** "Open dialog with a code"; Tab to "Copy code"; Enter. **Expect:** "Code copied." said once (a status inside
   the dialog). Enter again: said again.
7. **Do:** "Rename views…". **Expect:** "Rename Overview, dialog", focus in "Name, edit, Overview" (it names where it
   starts). "Next view": the next dialog, "Rename Side", focus in its field. Close: focus on "Rename views…".
8. **Do:** "Remove Side…"; Remove. **Expect:** the button that opened it is gone; focus goes to the first control of
   the group ("Remove Overview…") and is said. Not "document" or silence.
9. **Do:** under "Toggletip", "Export settings…". **Expect:** "Export settings, dialog"; the title's (?) is not part of
   the name ("More information: Export settings" is a separate button reached by Tab).
10. **Do:** on the compositions page, open "Choosing from a long list" through the Diagram workspace's Edit > "Add an
    away goal…". **Expect:** the dialog's name, then its hint as the only description; the table is not read out.
11. **Do:** in the Diagram workspace, File > "About this workbench…"; Tab. **Expect:** "About this workbench, grouping": the
    part that scrolls, with the dialog's name. Whether saying the name twice is in the way is worth a note.
12. **iOS:** open "Open alert dialog". **Expect:** VoiceOver starts inside it and cannot swipe out to the page.

## Results

Write what was said, word for word where it matters, then pass / fail.

- NVDA: ____  Firefox: ____  Chrome: ____  Windows: ____
- VoiceOver / Safari on macOS: ____ / ____  VoiceOver / Safari on iOS: ____ / ____
- Date: ____  Tester: ____  Language: English

| Step | NVDA+Firefox | NVDA+Chrome | VoiceOver+Safari | VoiceOver+iOS Safari | Notes |
| --- | --- | --- | --- | --- | --- |
| 1 | | | | | |
| 2 | | | | | |
| 3 | | | | | |
| 4 | | | | | |
| 5 | | | | | |
| 6 | | | | | |
| 7 | | | | | |
| 8 | | | | | |
| 9 | | | | | |
| 10 | | | | | |
| 11 | | | | | |
| 12 | | | | | |
