# 0037 — A status-bar button, a rail for inline progress, and a message with one action

**Status:** accepted, 7 December 2026; item 6's ellipsis replaced by wrapping after review, the same day. Answers issues #49 and #52, and item 3 of #47. Builds on
[0018](0018-surface-stack.md) and [0007](0007-emphasis-and-separators.md).

## Context

Assurance Forge shows standing states in its status bar that open the panel holding them: a review in
progress ("Review R2, 3 of 5 checked"), a quiet agent, error counts. It had its own class for this in three
places, underlined only on hover, with a 16px target and the tone glyph beside the target, and a
`StatusAction` stand-in for a message with Undo. `.datum-statusbar-button` was in the CSS, with no entry
in the contract and no React component.

Three things did not work:

- The inline `ProgressBar`'s track is `progress.track`, which is `surface.pressed`: 1.03:1 on
  `surface.frame` in light and about 1.6:1 in dark. In a status bar, at 0, the bar was a blank gap.
- Its value reserved `4ch`, so "9 of 12 checked" becoming "10 of 12 checked" moved the bar's other items.
- A `div role="progressbar"` is not valid content in a `button`, so a product hid the bar and wrote the
  count into the name by hand.

The owner chose each of the five directions below from an interaction designer's options, shot from the
running workbench as temporary overrides on one status bar, in both themes at 1x and 3x.

## Decision

1. **The inline track is a rail.** For `.datum-progress[data-inline]` the track is 1px of `line.control`
   and the 4px fill sits on it. `line.control` on `surface.frame` measures 3.11:1 in light and 4.96:1 in
   dark, 3.41:1 and 3.51:1 on `surface.hover`, and 3.06:1 and 3.13:1 on `surface.pressed`, so it holds
   inside a hovered or pressed button too. No new token value. The fill is unchanged (`progress.fill`,
   6.07:1 on the frame in light). The block bar keeps its track: it sits on a panel, with a label above it.
   A 1px line has no centre in a 4px bar, so it takes the lower of the two middle rows and is a whole
   pixel high. That holds vertically only: the track's ends follow the label's width, which is fractional.
   **`line.control` is the control-boundary token, and it is used here on something that is not a
   control.** The rail is the one part of the bar that says how far there is to go, so it is information
   and needs 3:1 (WCAG 1.4.11), and `line.control` is the only line role that is measured against every
   surface a status bar can show. `line.divider` is decorative and cannot carry it. This does not make
   the rail a boundary, and it is not a licence to use `line.control` as a separator: the diagram canvas
   uses it the same way, for connectors that are content (`decisions/0023`).
2. **A value reserves its longest text.** `.datum-progress-value` may hold a hidden
   `.datum-progress-value-sizer` with the longest text and then the current one, in one grid cell, so the
   slot is as wide as the longest in whatever face is drawn (`ProgressBar`'s `longestValueLabel`). Without
   it the value still reserves "100%". Inline, a value starts beside the track either way, with its spare
   room at the end; before, an unreserved one was end-aligned in its 4ch, which left a gap between the
   track and a short value.
3. **A status-bar button at rest has a line under its label only**: 1px of `line.control`, 3px under the
   baseline. Not in the tone colour, and not under the glyph, the track or the count. The control-boundary
   colour is what marks this text as a control, as a field's bottom line does, and the tone stays in the
   glyph and the words. **The tone glyph is inside the target** (`data-tone` on the button: warning, error,
   success; a neutral button draws none), so a status is never colour alone and the glyph is part of what
   is pressed. The glyph is not in the accessibility tree, so the label must state the condition in words
   ("2 errors", "Review R3 stalled"); the tone only repeats it (WCAG 1.3.1).
4. **States.** `surface.hover` on the frame is 1.10:1 in light and `surface.pressed` 1.02:1, so no state
   rests on its surface: on hover and while pressed the line takes the text's colour. Pressed
   (`surface.pressed`) is new; the class had none. Focus is the 2px ring inside the target. **Open**
   (`aria-expanded="true"`) is the selection family's edge on the hover surface: 1px of
   `selection.indicator` on the block end, on `surface.hover`, in place of the line under the label. It is
   not the toggle button's rule, which is the edge and `selection.text` with no surface: here the text
   keeps its tone. The edge is a border on a pseudo-element, so forced colours keep it (`Highlight`), and
   it is inset by the control radius, which is also the button's padding: it is straight, as wide as the
   content, and does not curl round the 4px corners as the toggle button's box-shadow does. Open and
   focused, it moves in by the ring's width and shows just inside it, as a focused tab's does.
5. **Progress in the button**: label, a 48px track on the same rail, then the count in a slot that
   reserves its longest text, so the button is one width at every count. Plain spans: the track is
   `aria-hidden` with no role, and the count is visible text, so the name is "Review R2 3 of 5 checked".
   `StatusBarButton` takes `progress` and builds this. A product announces a changed count through its
   own live region, not through the button.
6. **A message and at most one action** (`StatusBarMessage`, `.datum-statusbar-message`): the bar's
   flexible middle, in place of the spacer. The message is `role="status"`, in the page from the start, in
   `text.primary`, since what just happened ranks above the standing states beside it. The action is a
   status-bar button after it, outside the live region, and is never cut. The next message replaces the
   last. There is no timeout: a message that goes on its own can be missed, and Undo with it (WCAG 2.2.1).
   If the action goes while it has focus, focus moves to the message that replaced it; an empty message
   takes none, so a product replaces the message when it withdraws a focused action. Each message can be
   a new element (`messageKey`), so the same words twice are announced twice (WCAG 4.1.3).
   **A long message wraps; it is not cut.** The owner's option had an ellipsis. The accessibility audit
   found that it failed resize and reflow (WCAG 1.4.4, 1.4.10): at 200% text and at 320px the message was
   cut with no route to the rest. A tooltip on the cut text would need the message in the Tab order only
   so that it could be read. So a message that does not fit beside the other items takes a row of its
   own and wraps there, each line a 24px row, with the action at the end of its last line. The cost is
   height: with a 71-character message a reference bar is still 24px at 1280px wide, and 48px at 760px,
   96px at 520px and 120px at 320px.
7. **24px rows at every density.** The status bar and its buttons do not grow at touch density. 24px meets
   WCAG 2.5.8 (AA), and a 48px status bar would take the height from the work surface for states that
   are also reachable in their panels. Every item is at least 24px high with its content centred, and a
   button at least 24px wide, so a wrapped bar is a multiple of 24px; a single row is where it was.

## Rejected, and not offered

- **A solid track at 3:1 on the frame.** It needs a new colour, and leaves the fill about 1.95:1 on it in
  light (6.07 over 3.11), so the value would rest on a difference under 3:1. Not offered.
- **Today's track with a `line.divider` edge**, and **an outlined empty track in `line.control`**: the
  first is still under 3:1, and the second draws a 4px box that reads as a field.
- **An underline in the tone colour, or the old full underline.** A row of four coloured underlines
  competes with the work above it; the line only has to say "this opens".
- **Plain at rest, underlined on hover** (the product's stand-in): nothing says it is a control without a
  pointer, and DATUM does not rely on hover to show an action.
- **A chevron after the label.** It reads as a menu, and these open a panel.
- **Open as a pressed surface with no edge**, the menu bar's rule: 1.02:1 on the frame in light.
- **The track along the button's block end**, and **the count before the track**: the first is where the
  open edge goes, and the second separates the label from its bar.
- **The message as two ordinary items**, **the action in the link colour**, and **the slot at the start of
  the bar**: the first lets the action be cut or wrap away from its message, the second gives the accent a
  second meaning in the frame, and the third moves every standing state when a message arrives.
- **Buttons at the density's control height at touch.** See 7.
- **A timeout on the message.** See 6.
- **An ellipsis on a long message**, the option first chosen, and **a tooltip on the cut text**. See 6.

## Consequences

- `StatusBarButton` (`tone`, `progress`, `unavailable`, any button prop) and `StatusBarMessage` (`action`,
  `messageKey`), and
  `ProgressBar`'s `longestValueLabel`. `.datum-statusbar-button` keeps working with a `.datum-status`
  inside it, as before; its underline changes to the quiet one. New classes:
  `.datum-statusbar-button-label`, `-count`, `-sizer`, `.datum-statusbar-message`, `-text`, and
  `.datum-progress-value-sizer`.
- Every inline progress bar changes shape, wherever it sits: the geodata viewer's status bar, and the
  plain-HTML example's performance overlay, where the rail is on a panel (`line.control` holds 3:1 there
  too).
- Three contrast pairs are added to the report, because the fill and the edge now sit on surfaces they
  were not checked on: `progress.fill` on `surface.frame` and on `surface.pressed`, and
  `selection.indicator` on `surface.hover`. All pass in both themes.
- A status-bar button has an unavailable state (`unavailable`, as `Button`'s: `aria-disabled`, in the Tab
  order, a press does nothing; `text.disabled`, the rail and the line in `line.divider`, `GrayText` in
  forced colours, no surface), which nobody chose from options: it follows the contract's rule for
  disabled. Its reason is whatever `aria-describedby` points at; the shared reason tip is #47 item 1.
- The plain-HTML example has a status bar (a progress button, a toned button, and a message with Undo
  wired by the page's own script), and the vanilla check drives it.
- The workbench shows the button in every tone and count in every state on the frame, a working bar, the
  message slot's states, and inline progress on the frame, on the Components page; the Simulation Studio's
  warning count is a `StatusBarButton`; and the Diagram workspace's status bar has a button per panel
  (problems, and evidence with a count), which open and close their panels and say so in the message
  slot, with Undo.
- Seen, and left as chosen: at 0 the bare rail is a 48px line between the label and the count, and at 1x
  in light it can read as a dash. Open and focused, the edge touches the ring and the two read as one
  3px side, as on a focused tab; the missing line under the label is the other cue. Pressed keeps a
  surface that barely differs from hover's in light.
- Accepted as they are: open and hovered looks the same as open. Hover on a toned button draws the line
  under its label in the tone's colour, since that is the text's colour. An indeterminate inline bar
  under reduced motion is a dimmed full fill on the rail, as the block bar's is on its track.
- A button whose own label is longer than the bar wraps inside the button at the metadata line height,
  so that row is not a multiple of 24px. And `Notice` stands 8px above a one-row bar: over a wrapped bar
  it covers the upper rows (`--datum-notice-offset` is the product's to set).
- Not checked: a real screen reader's reading of the button's name and of the message region (only
  Chromium's accessibility tree), Firefox and Safari, a touch device, and Windows' own high-contrast themes
  (forced colours were emulated in Chromium).

## Changed after: an unavailable button's reason (#47 item 1)

The consequences above leave an unavailable button's reason to whatever `aria-describedby` points at.
`StatusBarButton` now takes `reason`, and shows and says it as an unavailable `Button` does
([0038](0038-unavailable-controls-say-why.md)). In a status bar on the window's bottom edge the tip has
no room under the button and opens above it.
