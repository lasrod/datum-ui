# Anchored tooltip: listening script

A tooltip anchored at a rectangle, not an element: a term drawn on a canvas, or a menu item's help beside its menu.
It is `role="tooltip"`, never focusable, Escape dismisses it, and it is never the only route to its text: the canvas's
definitions are also in the node's details, and a menu item's help is its description.

**Where:** http://localhost:5180/#page=components&locale=en&example=diagram-canvas, heading "Diagram canvas"; the Diagram workspace
(http://localhost:5180/#page=compositions&locale=en); and heading "Toggletip", button "Wall 3" (a menu item's help).

## Setup

- NVDA + Firefox, NVDA + Chrome (Windows); VoiceOver + Safari (macOS).
- Most of this is a check that the reader says nothing extra: a pointer-only tooltip is for sight.

## Steps

1. **Do:** Tab to the diagram canvas in the "Diagram canvas" block. **Expect:** "<name>, tree view" and the active node,
   e.g. "<text>, <kind> <ident>, selected, level N". No tooltip text is read by arriving.
2. **Do:** with the mouse, rest the pointer on an underlined term on the canvas while NVDA runs. **Expect:** NVDA may
   or may not read the tooltip (mouse tracking). Note it; nothing is required.
3. **Do:** in the Diagram workspace, select the node with the term, and read its Details panel in browse mode.
   **Expect:** the same definitions as text (the route that does not need the pointer).
4. **Do:** under "Toggletip", open "Wall 3" and Down to "Detach from template", wait half a second. **Expect:** the help
   is said once, as the item's description, when the item gets focus; the tooltip appearing beside the menu does not
   make the reader say it again.
5. **Do:** press Escape once. **Expect:** the tooltip closes, nothing said, focus stays on the item. Escape again closes
   the menu.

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
