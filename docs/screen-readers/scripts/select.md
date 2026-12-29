# Select: listening script

One value from a list: a field-like button that opens a listbox (React Aria's Select). Options can carry a count
(`detail`) and be grouped; an option that cannot be chosen now is unavailable with its reason, read as its
description (decisions/0032).

**Where:** http://localhost:5180/#page=components&locale=en&example=select, heading "Select" (the live fields at the top; the matrix
and the three static lists below are for sight). Also http://localhost:5180/#page=compositions&locale=en&example=choosing-from-a-long-list, heading
"Choosing from a long list" (the Add an away goal dialog).

## Setup

- NVDA + Firefox, NVDA + Chrome (Windows); VoiceOver + Safari (macOS); VoiceOver + Safari on iOS.
- Focus mode. In NVDA the list opens in focus mode by itself.

## Steps

1. **Do:** Tab to "Module". **Expect:** "Module, All modules, button, collapsed" or "combo box" (the role word differs
   by browser; note it), then the hint "All modules lists every goal."
2. **Do:** press Down (or Enter). **Expect:** the list opens on the chosen option: "All modules, 37 goals, 1 of 6"
   (the count is the description; the position count may differ).
3. **Do:** Down. **Expect:** the group is said as you enter it: "Modules, grouping" then "Braking, 4 goals".
4. **Do:** Down to "Front cameras". **Expect:** "Front cameras, unavailable, No goals" (VO: "dimmed"). Enter: nothing is
   chosen; note whether anything is said.
5. **Do:** Down. **Expect:** "Legacy hazard log" is skipped (disabled), so the next is "Steering assistance, 6 goals"
   after "Sensor fusion and object tracking, 7 goals".
6. **Do:** type "st". **Expect:** focus goes to "Steering assistance". Enter. **Expect:** the list closes, focus is on
   the field, which now says "Steering assistance"; the status line under the fields says "Module: Steering
   assistance. …".
7. **Do:** Tab to "Units", open it, Down to "Nautical". **Expect:** "Nautical, unavailable, The scenario stores metres".
8. **Do:** Tab to "Module, none yet". **Expect:** the placeholder "Choose a module" as its value.
9. **Do:** Tab to "Module, refused". **Expect:** "invalid entry" and "Error: Braking is cited already."
10. **Do:** browse mode to "Module, disabled". **Expect:** "unavailable"; Tab skips it.
11. **Do:** Tab to "Module, narrow" (its value is cut on screen). **Expect:** the whole value read, "Sensor fusion and
    object tracking"; the tooltip that shows it is not read as an extra description.
12. **iOS:** double-tap "Module". **Expect:** the list opens and VoiceOver moves into it; options read with their
    count; an unavailable one says why.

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
