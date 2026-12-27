# Status-bar message: listening script

The status bar's flexible middle: a short message in a polite live region that is always in the page, and at most
one action (Undo) outside it. Each message has its own key, so the same words a second time are said again. When the
action goes while it has focus, focus moves to the message that replaced it. A message that arrives while a Dialog is
open is still said (decisions/0037, #131).

**Where:** http://localhost:5180/#page=components&locale=en&example=status-bar-button, heading "Status-bar button" (the live bar with "Check one
more"; the "Status-bar message" block itself is static). Also the Diagram workspace's bar.

## Setup

- NVDA + Firefox, NVDA + Chrome (Windows); VoiceOver + Safari (macOS).
- Focus mode on the buttons; the message is heard, not visited.

## Steps

1. **Do:** press "Check one more". **Expect:** "Checked item 1" said once. Press again: "Checked item 2".
2. **Do:** Tab to "Undo" in the bar. **Expect:** "Undo, button". Enter.
   **Expect:** "Undone" said once, by the focus moving to the message (Undo has gone); the region is quiet for the
   message focus moves to (`aria-live="off"` until the next message), so it is not also said as a live message.
   **Listen for:** "Undone" said twice, or not at all, and what role word is said with it ("status bar" or none):
   write the exact words.
3. **Do:** press "Check one more" (its message is said: the region is live again), then Undo again. **Expect:** "Undone"
   said again, once, though the words are the same (the keyed repeat; backlog).
4. **Do:** press "Start again". **Expect:** the message empties; nothing is said.
5. **Do:** in the Diagram workspace, open the File menu and choose "New case…". **Expect:** "Demonstration: New case…
   has nothing behind it here." said once. Choose it again: said again.
6. **Do:** Tab to "1 problem" in the bar; Enter. **Expect:** "Hid Problems" and an "Undo" appears after the message.
   Tab to Undo, Enter. **Expect:** "Undone"; the Problems panel is back; focus on the message.
7. **Do:** open File > "Connect an agent…" (a modal dialog), then trigger a message if one can be made from inside it
   (Copy gives its own result). **Expect:** a bar message that arrives while the dialog is open is still said (#131);
   note whether you could produce one.
8. **Do:** browse mode over the static "Status-bar message" block. **Expect:** each example's message once; "Layout
   failed: G4 links to itself" carries the failure in words (the red is not said).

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
