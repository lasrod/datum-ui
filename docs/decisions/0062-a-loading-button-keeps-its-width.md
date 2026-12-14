# 0062: A loading button keeps its width

Status: accepted (2026-12-14). Issue #220. The owner chose the look from screenshots of three.

## Context

`loading` added a spinner after the label, so the button grew by 24px and what stood before it moved. Most calls in
Assurance Forge's dialogs answer in 15 to 20 ms, so each submit was a twitch of one or two frames. On a long call the
wider button covered where the end of Cancel had been.

## Decision

1. **The button's size never changes.** The spinner takes no room.
2. **The spinner is in the label's place,** in the middle, and an icon goes with the label. The label is transparent, not
   removed, so it still gives the button its width and its name.
3. **Nothing is drawn for 300 ms.** A call that answers before that shows no change but the `progress` cursor. `aria-busy`
   and the ignored clicks come at once. The design spec says to avoid delayed feedback; this is not late feedback on the
   press, which the pressed surface gives, but no report of a wait that did not happen.
4. **In CSS alone,** so a plain HTML button with `data-loading` does the same.
5. **In forced colours** the button sets the system's button colours itself, since a forced label cannot be transparent.

## Rejected

- **The spinner over a dimmed label:** the two are drawn on each other, and neither can be read.
- **A moving line under the label:** the word stays, but a line at a control's bottom edge is how DATUM shows what is
  selected or on.
- **Room kept for a spinner from the start:** every button that may load would be 24px wider, or off centre.

## Consequences

- The word cannot be read while it works. Where a long wait needs words, say it beside the button, in a `Status`.
- An answer just after 300 ms shows the spinner briefly. A least time for it would need a script, and nothing has asked.
- A product that waited before it set `loading` can set it at once.
