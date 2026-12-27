# Notice: listening script

Something happened that the person did not do, with one or two actions: non-modal, in the end corner. It takes no
focus when it arrives; its message is a polite live region always in the page; F6 moves to its first action and back;
Escape inside dismisses it and focus returns (decisions/0033).

**Where:** http://localhost:5180/#page=components&locale=en&example=notice, heading "Notice" (button "Arrive in 2 seconds"). Also the
Diagram workspace, whose notice "Route checker filed a finding on G2 …" arrives as the page loads.

## Setup

- NVDA + Firefox, NVDA + Chrome (Windows); VoiceOver + Safari (macOS).
- Focus mode in the "Name" field while the notice arrives.

## Steps

1. **Do:** Tab to "Arrive in 2 seconds"; Enter. **Expect:** the status beside the button says "A notice arrives in 2
   seconds. F6 moves to it, and back." as you press. Shift+Tab into "Name" and start typing. **Expect:** after two
   seconds, "Route checker proposed P1 for you to review. View it now?" said once, without interrupting your typing or
   moving focus; nothing else is said with it. **Listen for:** the notice cut off, or said twice.
2. **Do:** press F6. **Expect:** focus on "Not now, button" in the notice; NVDA may first say "Notice, region".
3. **Do:** press F6 again. **Expect:** focus back in "Name", where you were.
4. **Do:** F6 into the notice, Tab to "View", then Escape. **Expect:** the notice closes, focus returns to "Name", the
   status says "Dismissed with Escape."
5. **Do:** browse mode over the notice while it is open. **Expect:** "Notice, region", the message once, then the two
   buttons. When closed: no region and no text.
6. **Do:** open the Diagram workspace. **Expect:** "Route checker filed a finding on G2 for you to review. View it now?"
   said once after load. F6 reaches "Not now"; "View" selects G2 and the status bar says "View the finding on G2".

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
