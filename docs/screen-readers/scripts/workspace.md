# Workspace: listening script

A centre surface (`<section>` named by `centreLabel`) with docks at its start, end and bottom. Each dock is a Panel
(a region named by its title), closes from a Hide button in its header, resizes on a splitter, and leaves a rail of
Show buttons at its edge. A dock's views are tabs, or stacked with a seam between them; at narrower tiers side docks
become tabs. Focus is moved, never lost, when a dock or view goes (decisions/0022, 0024, 0026).

**Where:** http://localhost:5180/#page=compositions&locale=en&example=diagram-workspace, heading "Diagram workspace" (one real workspace). The
Components page's "Workspace" block has 14 small copies, each with a "Canvas" region: use it only for tier and rail
states. Sizes: http://localhost:5180/#page=screen-studio, layout menu > "Panel sizes…".

## Setup

- NVDA + Firefox, NVDA + Chrome (Windows); VoiceOver + Safari (macOS).
- Browse mode for landmarks (NVDA: D, or NVDA+F7 > Landmarks; VO+U > Landmarks), focus mode for the rest.

## Steps

1. **Do:** list the landmarks/regions in the Diagram workspace. **Expect:** regions named "Diagram" (the centre),
   "Explorer", "Details", "Problems" (the docks, named by their titles); each once. Note any unnamed region.
2. **Do:** Tab to the Explorer's Hide button. **Expect:** "Hide Explorer, button, expanded". Enter. **Expect:** the dock
   closes; focus moves to the rail's Show button, "Show Explorer, button, collapsed" (or the dock's view button); not
   to the page.
3. **Do:** Enter on the Show button. **Expect:** the dock opens; focus goes back into it, on its Hide button or its
   first control. Note where.
4. **Do:** Tab to the seam between "Cases" and "Outline" (stacked). **Expect:** "Resize cases, separator" (or "splitter")
   with a value in rem, e.g. "12 rem". Arrow Down: the value changes and is said.
5. **Do:** Tab to the Explorer's dock seam. **Expect:** "Resize explorer, separator, N rem"; Home and End say the
   limits; Enter closes the dock and focus moves to its rail.
6. **Do:** hide "Outline" from its own header. **Expect:** "Hide outline" … then a rail in its place with "Show
   outline"; focus moves there.
7. **Do:** in the bottom dock, Tab to its tabs. **Expect:** "Problems (1), tab, selected, 1 of 3", Right: "Review (N),
   tab"; the tab panel follows.
8. **Do:** make the window narrower than the medium tier (about 1200px) while focus is in the Explorer. **Expect:** the
   side docks become tabs; focus stays on the same control or its tab, not the page. Write what is said.
9. **Do:** on the Studio screen, open "Panel sizes…". **Expect:** a dialog with rows "Make <panel> smaller/larger,
   button"; at a limit, "unavailable, Already at its smallest" (or largest).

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
