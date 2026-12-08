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
2. **Place.** The end corner, 8px in from the end edge and 8px above the status bar: 24px, one row, unless
   `--datum-statusbar-block-size` says otherwise. React's `StatusBar` sets that on its parent and keeps it
   current, so beside a bar that wraps to two rows the notice rests above both (#72). The window's corner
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
- It rises clear of a keyboard-focused control it covers (#54, below). The product sets nothing for it; a page
  without React sets `--datum-notice-lift` itself (`vanilla.html`).
- Not checked: a real screen reader's announcement (only that the region is in the page before its text),
  whether a browser keeps F6 for itself in a window with its own chrome (Chromium's F6 moves to the toolbar
  only when the page does not take it, and the tests send keys to the page), Firefox and Safari, and touch.

## Changed after 0.4.0-rc.4: it rises clear of a focused control it covers (#54)

The notice takes no focus and does not time out, so it could hide a control that Tab reaches at the foot of
the page entirely: in Assurance Forge, Element Properties' "Propose a change…"; in the workbench's Diagram
workspace at 1600 by 1000, the Problems dock's Hide button, all of it under the notice. That fails WCAG 2.2
2.4.11, Focus Not Obscured (Minimum). The owner saw four options, shot from the running workspace with real
keyboard focus, in both scenarios and at 640px:

- **A. Nothing.** The control stays hidden.
- **B. A size variable, with scroll-padding and end space in the product.** The notice publishes its size, and
  each product pads each scroller so that a focused control scrolls clear. It fails where nothing scrolls, as
  a dock's header, and asks every product to pad every scroller.
- **C. The host reserves a band** above its status bar while a notice is open. It takes work surface, moves the
  layout when a notice arrives, and still failed at 640px, where the docks' minimums overflow.
- **D. It rises clear.** Chosen.

A flip to the start corner was also tried and not chosen: it covered the previous Tab stop, and below 728px
the two corners overlap.

**Now.** While the notice is open and focus that matches `:focus-visible` lands on an element that the notice
**at rest** covers in part, and that is no taller than the notice, the notice rises until its block-end edge
is 8px above the element's block-start edge. The 8px is measured to the element's box, as the owner chose from
the screenshots, so a DATUM focus ring (2px offset and 2px wide) sits 4px from the notice. For a widget with
`aria-activedescendant`, the element is the active descendant. What is measured is what can be seen of the
element, clipped by its scrollers and the window, its height included: a tall element with a short strip
showing under the notice lifts it.

Each focus move, and each key, measures again, against the resting place. If the new element is covered at
rest but already at least 8px below the risen notice's foot, and the lift still fits its host, the notice stays
where it is: Tab through a column of controls, or arrows through a list's options, under its corner do not
move it at each step. It moves only when where it is covers the element, or is less than 8px from it. It rests
again only when keyboard focus moves to something it does not cover at rest, and keeps its lift while focus is
inside it, so F6 in and back neither drops nor raises it. A key measures again because it can turn a pointer
focus into a keyboard one; a modifier alone does not, since Shift held for Shift+click is not a step through
the page. A scroll anywhere, a resize and its own size changing measure again, so a focused
control scrolled under it by the wheel is cleared, and one scrolled away lets it rest.

It never rises nearer than 8px to its host's block-start (the window's, or with `contained` its positioned
ancestor's). A lift that would cover as much of the element as resting does, or more, is never used, and the
notice rests instead: in a host too short to clear the element, the lift that fits can cover more of it than
resting does, even all of it, when the element's top is above the notice's at rest (`vanilla.html` at 640 by
400 with the notice 12rem and 48px up: 1px of Options at rest, all of it at the 42px that fit). As the notice rises, the part of the element
it covers grows and then shrinks, so the lift that fits and rest are the two to compare; on a tie it rests.
What stays covered then rests on the host's size, and on where the page puts the notice: held high in a
short window it can cover controls whole that the lift cannot clear (`vanilla.html` at 640 by 400 hid two
layer checkboxes, at 320 by 256 two sort buttons). So a page that sets `--datum-notice-offset` high lowers it
there; `vanilla.html` uses `min(12rem + 48px, max(32px, 100dvh - 20rem))`, low enough in a short window that
the notice has room to rise clear of what it covers. The component's own placement is unchanged.

Pointer focus never moves it up; it rests only when pointer focus lands on something it does not cover at
rest, and never during a press. Between a pointer's press and its release nothing the pointer causes moves
it, and it measures again just after the release, so a press on a control it uncovered lands there and is not
taken by the notice coming back down under the pointer. The keyboard is not held back by a press: keyboard
focus arriving and a key measure even while one is held. A press can end without a release reaching the page
(the pointer let go over a native context menu, a drag, another window), so a cancel, lost capture, a drag's
end, a context menu and the window losing focus also end it. A text field focused by a click matches `:focus-visible` in
browsers, since typing follows, and is cleared too.

No animation, so nothing for reduced motion; it takes no focus and does not time out: points 4 and 7 stand.
The look stays in CSS: `inset-block-end` adds `--datum-notice-lift`, and `data-lift` is set while it is not 0, a
state hook for tests and products that DATUM does not style.
`Notice` measures and sets them; a page without React does the same in its own script (`vanilla.html`).

**What it costs.** The risen notice covers what is just above the focused control, a dock's last rows or a
panel's text, for as long as focus is there. That is in view of the person and not where they are working. A
covered heading can leave its body reading as part of the item above it. The public API is unchanged; a product
that overrides `inset-block-end` on `.datum-notice` must add `var(--datum-notice-lift, 0px)` to keep the lift.

- Checked: unit tests with stubbed geometry (covered, pointer, taller, taller but a short strip seen,
  active descendant, focus inside, moving on, staying for a control already clear and moving for one that is
  not, a capped lift that would cover more than rest, pointer focus keeping the lift, no move during a press,
  keyboard focus during a press, a press lost and ended by the window losing focus, a key after pointer focus,
  a modifier alone, a scroll, the host's limit, closed). In Chromium (`interact.mjs`): Tab to Hide
  Problems in the Diagram workspace clears all of it with the foot 8px above it, Tab on to the Problems list
  and back does not move it, F6 in and back keeps it risen, Shift+Tab lets it rest, and risen for the dock's
  separator a click on Hide Problems reaches it and hides the dock. In `vanilla.html` (`vanilla.mjs`): at 1280
  by 800 Tab to the altitude field lifts it 8px clear and leaving the field lets it rest, Tab to it during a
  press lifts it, Shift alone does nothing, and the window losing focus ends a lost press; Tab walks at 640 by
  400 and 320 by 256 meet no control it hides entirely; with the notice held high at 640 by 400, Tab to Options
  leaves it at rest; at 320 by 256 all of it is in the window. Both themes, compact and touch, English
  and Japanese, at 1600, 1024 and 720px.
- Not checked: vertical writing modes (it measures top and bottom; DATUM's products are horizontal, Japanese
  included); an element in the top layer, such as a modal dialog's, which is above the notice anyway and still
  lifts it; Firefox and Safari; touch, where `:focus-visible` rarely matches.
