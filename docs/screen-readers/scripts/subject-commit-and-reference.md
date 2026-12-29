# Subject, commit and reference: listening script

`Subject` is what a panel is about, in its title (it takes focus when an action replaces the control pressed);
`CommitBar` says what is pending in a polite message after a pause and keeps Apply and Revert focusable when
unavailable; `ReferenceLink` is a button that opens the object it names; `TimeContext` says which time is shown.

**Where:** http://localhost:5180/#page=components&locale=en&example=subject-commit-and-reference, heading "Subject, commit and reference". Also the
"Inspector" composition (http://localhost:5180/#page=compositions&locale=en), which edits values.

## Setup

- NVDA + Firefox, NVDA + Chrome (Windows); VoiceOver + Safari (macOS).
- Browse mode for the panel titles; focus mode for the buttons.

## Steps

1. **Do:** browse to the "one object" panel's title (H). **Expect:** "heading level 3, Ego vehicle Vehicle", with a
   pause or space between the subject and its kind (the markup has a space between them, which the title's flex row
   does not draw). **Listen for:** "Ego vehicleVehicle" run together.
2. **Do:** read the "a selection set" title. **Expect:** "3 vehicles", no kind.
3. **Do:** Tab to the reference "road_0412". **Expect:** "road_0412, button" (it is a button, not a link: note if that
   surprises).
4. **Do:** Tab to "Revert" and "Apply" in "one object". **Expect:** "Revert, button, 1 change to apply" (the note is the
   description) and "Apply, button, 1 change to apply".
5. **Do:** Tab to Apply in "a selection set". **Expect:** "Apply, button, unavailable, No changes"; Enter does nothing
   and the focus stays.
6. **Do:** in "Inspector", edit a value and stop typing. **Expect:** after about a second, the pending note ("… to
   apply") said once, not per key.
7. **Do:** press Apply in "Inspector". **Expect:** focus stays on Apply (unavailable now, not dropped), and the new
   note is said after a pause. Then open the Simulation Studio screen (http://localhost:5180/#page=screen-studio),
   select an object, delete it from the inspector and confirm Delete. **Expect:** focus goes to the inspector's
   subject, and you hear its name. **Listen for:** what is said for the focused element (backlog: Subject focuses a
   generic span where the heading would say "heading level 2"); write the exact words.
8. **Do:** browse to "time context". **Expect:** "Simulation time 00:32.40" and "Inspecting 00:24.40"; note how the
   time is read ("zero zero colon thirty-two point four zero" or similar).
9. **Do:** in "a reference in a heading and in running text", browse and Tab. **Expect:** each reference is a button in
   the sentence; the heading "Details of Ego vehicle" keeps its words in order.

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
