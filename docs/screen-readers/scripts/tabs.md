# Tabs: listening script

A WAI-ARIA tab list named by its label: one Tab stop on the selected tab, the arrows move and select (mirrored right
to left), a disabled tab is skipped; the panel is a `tabpanel` named by its tab and is a Tab stop of its own.

**Where:** http://localhost:5180/#page=components&locale=en&example=tabs, heading "Tabs". Also the Diagram workspace's bottom dock
(Problems, Review, Evidence).

## Setup

- NVDA + Firefox, NVDA + Chrome (Windows); VoiceOver + Safari (macOS).
- Focus mode (NVDA enters it on a tab). VoiceOver: arrow keys without VO.

## Steps

1. **Do:** Tab to the tabs. **Expect:** "Bottom dock, tab list", "Diagnostics, tab, selected, 1 of 4".
2. **Do:** Right. **Expect:** "Events, tab, selected, 2 of 4"; the panel changes.
3. **Do:** Right, Right. **Expect:** "Timeline, … 3 of 4", then "Diagnostics" again (Profiler, disabled, is skipped).
4. **Do:** browse mode over the tab list. **Expect:** "Profiler, tab, unavailable".
5. **Do:** Tab from the selected tab. **Expect:** "Timeline panel" or "<tab name>, tab panel"; the panel is a Tab stop
   even though it holds no control here (a known defect: "Tab panels always take a Tab stop").
6. **Do:** in the Diagram workspace's bottom dock, Tab to its tabs. **Expect:** "Problems, tab list", "Problems (1),
   tab, selected, 1 of 3"; the count is in the name.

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
