# Tooltip: listening script

Names or explains a control on hover and keyboard focus (React Aria): plain text, Escape dismisses it. Where its text
repeats the control's name, it is not added as a description (#268). On an unavailable button with a reason it stays
closed: the reason takes its place.

**Where:** http://localhost:5180/#page=components&locale=en&example=tooltip, heading "Tooltip" (Undo, Redo). Also every icon-only
button with a tooltip, such as the Diagram workspace's zoom bar.

## Setup

- NVDA + Firefox, NVDA + Chrome (Windows); VoiceOver + Safari (macOS).
- Focus mode. Tooltips open on keyboard focus after a short delay: wait a second on each.

## Steps

1. **Do:** Tab to "Undo". **Expect:** "Undo, button" once. **Listen for:** "Undo, button, Undo" (the tooltip repeating
   the name as a description: it should not).
2. **Do:** wait for the tooltip, press Escape. **Expect:** nothing said; focus stays on Undo; the tooltip is gone.
3. **Do:** Tab to "Redo". **Expect:** "Redo, button, unavailable, Nothing to redo"; the name tooltip does not open,
   the reason shows instead.
4. **Do:** browse mode past the static tooltip text. **Expect:** "Static tooltip, with a longer explanation that wraps"
   read as plain text (it is a drawing of the surface, not a live tooltip).
5. **Do:** in the Diagram workspace, Tab to a zoom-bar icon button whose tooltip says more than its name (if any).
   **Expect:** the name, then the tooltip text as a description while it is open. Note which buttons have one.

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
