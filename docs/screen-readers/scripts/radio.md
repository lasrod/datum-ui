# Radio, RadioGroup and RadioList: listening script

Native radios with one name per group: one Tab stop, the arrows move and choose. None chosen is allowed. A choice can
have a description, a (?), or be unavailable with a reason. A RadioList holds many choices in groups (fieldsets)
inside one `role="radiogroup"` (decisions/0072).

**Where:**
- Group: http://localhost:5180/#page=components&locale=en&example=radio, heading "Radio".
- List: http://localhost:5180/#page=compositions&locale=en&example=one-choice-from-a-long-list, heading "One choice from a long list" (the finding dialog).

## Setup

- NVDA + Firefox, NVDA + Chrome (Windows); VoiceOver + Safari (macOS); VoiceOver + Safari on iOS (radio focus on tap).
- NVDA switches to focus mode on a radio. VoiceOver: in Safari, use Tab and the arrow keys, not VO+arrows, to choose.
- Each matrix cell is its own group of one radio: skip the matrix, start at the three examples under it.

## Steps

1. **Do:** Tab to the "When may an agent challenge?" (?) then Tab once more into the group. **Expect:** on entering:
   "When may an agent challenge?, grouping" (NVDA; VO: "radio group"), then "Never, radio button, not checked, 1 of 3,
   Only a person raises a doubt about the argument." Nothing is chosen by arriving.
2. **Do:** press Down. **Expect:** "When asked, radio button, checked, 2 of 3, An agent challenges the nodes of a
   review request of kind challenge."
3. **Do:** press Down. **Expect:** "On every review, radio button, unavailable, not checked, 3 of 3, Each review pass
   also looks for doubts, and files them as findings., Needs a review profile". **Listen for:** a brief "checked"
   before it is put back; "When asked" stays the choice.
4. **Do:** press Space on "On every review". **Expect:** "Needs a review profile" said once; nothing chosen.
5. **Do:** Tab out of the group. **Expect:** Tab goes to the (?) marks after the radios ("More information: Never,
   button, collapsed"), not to another radio. The radios' names never include "More information".
6. **Do:** Tab into "Scope" (the "none chosen" example). **Expect:** "Scope, grouping, required" (NVDA may say
   "required" on the group or on the radio), then "This node, radio button, not checked, 1 of 3".
7. **Do:** Tab into the "invalid" example's "Scope". **Expect:** "Scope, grouping, required, invalid entry, Error:
   Choose a scope." on entering (VO: "invalid data"). Choose one with Down: **Listen for:** the error ceasing to be
   said when you leave and come back.
8. **Do:** on the compositions page, Tab into "Filter guidelines", then Tab. **Expect:** focus on a guideline radio,
   with "Guideline, grouping" then the pass "Pass 1 · Structure, grouping" (a group inside the radio group; backlog:
   unverified), then the guideline's name and its description.
9. **Do:** Down past the last guideline of Pass 1. **Expect:** the next pass's name is said as you cross into it.
10. **Do:** reach the retired guideline. **Expect:** "unavailable" and "Retired in this version of the guidelines".
11. **Do:** Tab once from the list. **Expect:** focus leaves the list (no stop on the scroll area). Then type a filter
    that matches nothing in "Filter guidelines", and stop typing. **Expect:** about a second later, "No guideline
    matches …" said once, politely (a status region in the list from the start; it waits for the pause so typing is not
    read key by key). Clear the filter: nothing is said. Browse the list while it is empty: the sentence is met once
    (the drawn copy is hidden from the reader). **Listen for:** the sentence said per key, twice, or not at all.
12. **iOS:** tap a radio. **Expect:** VoiceOver reads it as chosen; focus is on the radio tapped.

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
