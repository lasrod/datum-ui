# 0033 — A notice, for something the person did not do, with one or two things to do about it

**Status:** accepted, 4 December 2026. Answers issue #31. Builds on [0009](0009-overlays.md).

## Context

When an agent connected to Assurance Forge over MCP files a finding or a proposal, the application asks
whether to show it: "Route checker proposed P1 for you to review. View it now?", with Not now and View.
It must not take focus or block anything, since the person may be typing on the canvas. Assurance Forge
has a stand-in built from `.datum-popover` and `Button`, with a hand-written shadow.

DATUM had overlays that open from something the person did (menu, popover, dialog, tooltip) and polite
live regions inside components, but nothing that arrives on its own.

## Decision

1. **`Notice`**, controlled: `open`, the message as `children`, `actions` (`{ label, onClick, primary? }`,
   one or two), `onDismiss`, `label` (the region's name, "Notice") and `contained`. It keeps the stand-in's
   API, so the swap is an import. The product closes it in its actions and in `onDismiss`.
2. **Place.** The end corner, 8px in from the end edge and 8px above a 24px status bar. The window's corner
   by default; with `contained`, its nearest positioned ancestor's, as in the workbench, where the
   workspace is a block on a page. `--datum-notice-offset` sets the space below it. At most 22rem wide,
   and never wider than its host less 8px each side, so it stays inside at a narrow width.
3. **An overlay's surface, with a shadow.** `surface.panel`, a `line.control` boundary and the overlay
   radius ([0009](0009-overlays.md)), with 12px inside and between the message and the actions, which sit at
   the end as a dialog's do, and a shadow: `0 4px 16px` at 32% and `0 1px 3px` at 20% of `shadow.floating`, a
   new opaque colour role (black in both themes; the token build takes opaque colours only, so the strength
   is the component's, as the scrim's is). The owner chose it from three options shot on the same corner of
   the diagram workspace: the boundary alone, the boundary with this shadow, and the boundary on
   `surface.raised`. Unlike a menu or a popover, a notice is not beside what opened it: it arrives on its own
   over the work, and the shadow says it floats above that work. It is the only overlay with one; forced
   colours drop it and keep the boundary.
4. **It takes no focus.** It arrives under the pointer's and the keyboard's work, not in it.
5. **Announced, by a region that was already there.** The element is in the page from the start, empty;
   the message is its `role="status"` (`aria-live="polite"`) and is filled when it opens, since a live
   region added with its text is usually not announced. The actions are outside the live region, so the
   announcement is the message alone. While open, the element is a `region` named by `label`, so it is in
   the landmarks.
6. **Keys.** F6 from anywhere moves focus to its first action, and F6 from inside returns to where focus
   was; the listener is in the capture phase, so a canvas that handles its own keys cannot keep the person
   out. Tab moves between the actions. Escape with focus inside calls `onDismiss`. Closing with focus inside
   returns focus to where it came from.
7. **One at a time, no timeout.** A product with several things to say says them in one notice ("three
   findings and two proposals"). A notice that asks a question waits for an answer: a timeout would take the
   question away from someone who is reading slowly or busy elsewhere (WCAG 2.2.1).

## Not chosen

- **A stack of notices.** It grows over the work, and each needs its own keyboard route. The case that asks
  for one merges filings.
- **Taking focus on arrival**, or a `role="alertdialog"`: either interrupts typing, which is what the notice
  must not do.
- **The whole notice as the live region.** Its buttons would be read with the message.
- **The boundary alone**, as other overlays have it ([0009](0009-overlays.md)). It separated the notice in
  both themes, but did not lift it off the work it arrives over.
- **The boundary on `surface.raised`.** A tonal step reads as a control's fill, not as something on top.
- **A shadow on every overlay.** A menu, popover or dialog is opened by the person beside what they are
  doing; 0009 stands for them.
- **A close button beside the actions.** One of the actions dismisses, and Escape does.

## Consequences

- A new colour role, `shadow.floating`, in both themes, for a surface that arrives on its own; not for
  anchored overlays.
- `Notice` and `.datum-notice`, `-message` and `-actions`; plain HTML toggles `data-open`, fills the message
  and adds the keys itself (`vanilla.html`).
- The workbench shows it on the Components page, live in a host with a field to be typing in and as a state
  matrix, and in the Diagram workspace on the Compositions page, where an agent's finding arrives after the
  first paint and View selects G2.
- Not checked: a real screen reader's announcement (only that the region is in the page before its text),
  whether a browser keeps F6 for itself in a window with its own chrome (Chromium's F6 moves to the toolbar
  only when the page does not take it, and the tests send keys to the page), Firefox and Safari, and touch.
