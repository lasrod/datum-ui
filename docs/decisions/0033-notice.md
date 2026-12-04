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
3. **An overlay's surface, no shadow.** `surface.panel`, a `line.control` boundary and the overlay radius
   ([0009](0009-overlays.md)), with 12px inside and between the message and the actions, which sit at the end
   as a dialog's do. 0009 left a shadow until a boundary proved insufficient over real content. Over the
   diagram workspace, the place it is for, the boundary separates it in both themes; a shadow was all but
   invisible in dark and added little in light (screenshots in #31). No new token.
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
- **A shadow token.** See 3. A boundary over a 3D viewport is not yet tested; that is where to look again.
- **A close button beside the actions.** One of the actions dismisses, and Escape does.

## Consequences

- `Notice` and `.datum-notice`, `-message` and `-actions`; plain HTML toggles `data-open`, fills the message
  and adds the keys itself (`vanilla.html`).
- The workbench shows it on the Components page, live in a host with a field to be typing in and as a state
  matrix, and in the Diagram workspace on the Compositions page, where an agent's finding arrives after the
  first paint and View selects G2.
- Not checked: a real screen reader's announcement (only that the region is in the page before its text),
  whether a browser keeps F6 for itself in a window with its own chrome (Chromium's F6 moves to the toolbar
  only when the page does not take it, and the tests send keys to the page), Firefox and Safari, and touch.
