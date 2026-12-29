# Toolbar: listening script

A WAI-ARIA toolbar named by its label: one Tab stop for its buttons, the arrow keys move between them (mirrored right
to left); other controls inside keep their own Tab stops. Groups (`ToolbarGroup`) are `role="group"`.

**Where:** http://localhost:5180/#page=components&locale=en&example=toolbar-and-status-bar, heading "Toolbar and status bar". A real one:
http://localhost:5180/#page=compositions&locale=en&example=playback-strip, heading "Playback strip", and the Simulation Studio screen.

## Setup

- NVDA + Firefox, NVDA + Chrome (Windows); VoiceOver + Safari (macOS).
- Focus mode. VoiceOver: arrow keys without VO inside the toolbar.

## Steps

1. **Do:** Tab into the toolbar. **Expect:** "Example, tool bar", then "Play, button".
2. **Do:** Right. **Expect:** "Pause, button, unavailable, Nothing is playing" (unavailable buttons stay in the arrow order).
3. **Do:** Right, Right, Right. **Expect:** "Secondary, button", "Toggle on, toggle button, pressed", "Primary, button".
   Right at the end: wraps to "Play", or stays (note which).
4. **Do:** Tab. **Expect:** focus leaves the toolbar in one step. Shift+Tab back. **Expect:** the last button you were on.
5. **Do:** listen for the groups as you cross them. **Expect:** entering the first group, "Group label, grouping"
   (the visible label names its group); the other groups have no name and no role, so nothing is said for them.
   **Listen for:** "grouping" said with no name. Write what is said.
6. **Do:** on "Playback strip", Tab in. **Expect:** the toolbar's name and its first button; Tab once more reaches the
   speed selector (a segmented control, its own Tab stop).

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
