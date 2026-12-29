# Consequence popover: listening script

One line at the moment of action, anchored to the control just used. Informing: it is done; the message is a polite
region already in the page, Undo is outside it, no focus is taken, F6 moves to Undo and back, the next interaction
closes it. Confirming: a non-modal dialog named by its message; focus moves to its action (or Cancel when risky); Tab
stays between the two; focus returns to the control (decisions/0036).

**Where:** http://localhost:5180/#page=components&locale=en&example=toggletip, heading "Toggletip" (the live panel: the checkbox, "Wall
3" > Detach, the board's context menu) and heading "Consequence popover" (the "Cancel review" buttons in the region
examples). Also the Diagram workspace's "Cancel review" at the end of the diagram's bar.

## Setup

- NVDA + Firefox, NVDA + Chrome (Windows); VoiceOver + Safari (macOS).
- Focus mode.

## Steps

1. **Do:** under "Toggletip", Tab to "Show hidden nodes" (checked) and press Space. **Expect:** "not checked", then
   "Hidden nodes are no longer exported." once. **Listen for:** the order, and whether the state or the message is
   cut off (backlog).
2. **Do:** press F6. **Expect:** focus on "Undo, button, Ctrl+Z" (the shortcut is its description). F6 again: back on
   the checkbox.
3. **Do:** untick again (Space twice to get back there), F6 to Undo, Enter. **Expect:** the box is checked again,
   focus back on the checkbox, and the line under the panel says "Last: undone" (a status).
4. **Do:** untick, then press any letter key. **Expect:** the popover closes; nothing more is said. Read the page later:
   the message is no longer met (it leaves the page a few seconds after closing).
5. **Do:** Tab to the board, Shift+F10, "Hide G3". **Expect:** "G3 is hidden, and no longer exported." said once at
   the menu's point; focus back on the board.
6. **Do:** open "Wall 3", choose "Detach from template". **Expect:** a dialog named by its message: "Detach Wall 3 from
   its template? Later changes to the template will not reach it., dialog", focus on "Detach, button". The message is
   the dialog's name and its text; a confirming popover has no status region, so it is said once as focus arrives.
   **Listen for:** the message said twice (as the name and again as the dialog's content).
7. **Do:** Tab, Tab. **Expect:** Detach, Cancel, Detach: focus stays between the two. Escape. **Expect:** "Wall 3,
   button" (focus returned) and "Last: cancelled".
8. **Do:** again, then Enter on Detach. **Expect:** focus back on "Wall 3"; the line says "Last: Detached from template."
9. **Do:** under "Consequence popover", press a "Cancel review" button. **Expect:** "Cancel this review? Its findings so
   far stay in the case., dialog", focus on "Cancel review". "Keep reviewing" returns focus to the button.
10. **Do:** in the Diagram workspace, open "Cancel review" while the notice is still open, then press F6. **Expect:** F6
    goes to the question first, not the notice.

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
