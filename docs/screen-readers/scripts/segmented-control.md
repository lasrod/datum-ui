# Segmented control: listening script

Native radios in a `fieldset role="radiogroup"`, drawn as segments: mutually exclusive modes, or a question with
no answer yet (`value={null}`, `required`, `error`). An option can be disabled or unavailable with a reason.

**Where:**
- http://localhost:5180/#page=components&locale=en&example=segmented-control, heading "Segmented selector" (matrix, Camera, Units).
- Same page, heading "Toggletip": "Format", a legend with a (?) in it.
- http://localhost:5180/#page=compositions&locale=en&example=questions-with-no-answer-yet, heading "Questions with no answer yet" (the Use pattern dialog).

## Setup

- NVDA + Firefox, NVDA + Chrome (Windows); VoiceOver + Safari (macOS); VoiceOver + Safari on iOS.
- NVDA: focus mode on the radios; read the legend again in browse mode at step 8.

## Steps

1. **Do:** Tab to "Camera". **Expect:** "Camera, grouping" (VO: "radio group"), "Chase, radio button, checked, 1 of
   3". The camera icon says nothing.
2. **Do:** Right, Right. **Expect:** "Cockpit, … 2 of 3", "Free, … 3 of 3", each checked as it lands.
3. **Do:** Tab to "Units". **Expect:** "Units, grouping", "Metric, radio button, checked, 1 of 2". Right arrow does
   not land on "Imperial" (disabled); in browse mode it reads "Imperial, radio button, unavailable".
4. **Do:** in the matrix, Tab into a "required, no value" group ("Include G4 in this instance?"). **Expect:** the
   legend as the group's name, "required", and "Include, radio button, not checked, 1 of 2". Nothing chosen by Tab.
5. **Do:** Tab into an "invalid" group. **Expect:** "invalid entry" (VO: "invalid data") and the description "Error:
   Choose Include or Leave out." once, on entering.
6. **Do:** on the compositions page, Tab into the first question of "Use pattern: Hazard mitigation". **Expect:**
   "Include G… in this instance?, grouping, required", its description (the element's statement, read once), then
   "Include, radio button, not checked, 1 of 2".
7. **Do:** Tab to Apply with questions open; press Enter. **Expect:** focus moves to the first open question, which
   now says "invalid entry" and "Error: Choose Include or Leave out.". "N elements still need an answer." is shown
   under the questions and not announced, so nothing competes with the focus move. **Listen for:** anything said
   besides the question. Then answer every question and press Apply twice. **Expect:** "Every element has an answer.
   Apply has nothing behind it here." said politely, once each time (a new element each Apply, so a repeat is said).
8. **Do:** answer one question with an arrow. **Expect:** its error is no longer said when you return to it.
9. **Do:** under "Toggletip", Tab to "Format" (legend with a (?)). **Expect:** the group named "Format" only, not
   "Format More information: Format". Then browse mode over the legend: note how the legend and its mark are read
   (backlog: unchecked by any reader).
10. **iOS:** swipe through Camera. **Expect:** each segment as a radio button with its state; double-tap chooses.
11. **Do:** under "Segmented selector", Tab to "Language" in the first property grid (`SegmentedRow`). **Expect:** "Language,
    grouping", then the checked choice. **Listen for:** "Language" said twice, once as the row's label and once as the
    group's name; in browse mode, whether the label is read on its own before the group. Write down which.
12. **Do:** Tab to "Language" in the grid captioned "With a key that does the same: F8". **Expect:** the group's name, then
    "F8" as its description or its shortcut. **Listen for:** "F8" said twice. Write down which.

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
