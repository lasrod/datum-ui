# 0057 — Focus moves on before what a question starts

**Status:** accepted, 13 December 2026. Answers issue #102. Adds to `decisions/0036` (D9) and `0055`.

## Context

A confirming `ConsequencePopover` gave focus back to its control after it had closed. When what closed it also
opened a modal dialog, that was too late, as measured in Chromium:

- **A click without a press**, as an assistive technology or a script sends, cancelled the question and opened the
  dialog. Focus went to the question's control for about 90 ms, hidden behind the dialog, then into the dialog.
  When the dialog closed, focus was lost to the page's body.
- **An answer that opens a dialog** lost it to the body in the same way. The dialog remembered the question's
  button, which had gone.

With a mouse press the first did not happen: the browser had already put focus on what was pressed.

A general rule, never to send focus where it cannot stay, was tried in pull request #101 and taken out. It had to
guess which dialog was on top, in every kind of page.

## Decision

1. **Focus leaves the question before the product hears the answer**, whichever it is: the action, Cancel, Escape or a
   press outside. It goes back to the control that asked, or to `returnFocus` where that has gone. Whatever the
   answer then gives focus to keeps it. Where the answer removes the control, a list or a table that has focus in
   it finds it another row, and `returnFocus` is for when nothing has.
2. **A click outside without a press does what a press does:** focus goes to what was clicked, or the nearest
   thing around it that takes focus, and then the question is cancelled. Where nothing there takes focus, it goes
   back to the control, as in 1.
3. **What the product clicks or focuses while it answers is not someone leaving**, so it does not also cancel.
4. **No rule looks for a dialog.** Focus is where the person is before the product acts, so any dialog that opens
   next, DATUM's or a product's own, a native one or one in a container of its own, finds it there and gives it back.

## Kept as it is

- **Escape** closes an informing popover first, also under a dialog opened over it: the latest thing said is the
  first to go, and one more Escape closes the dialog (`decisions/0036`).
- **A click without a press leaves an informing popover open** (D2): it takes no focus as it opens.
- **A toggletip's link** already gives focus back to its mark before the page draws what the link opened.
- **A popover mounted only while it is needed** is not supported: `open` is documented to switch one that stays mounted, since its
  message must have a region to arrive in.
