# 0099: What has just arrived is marked once, on its text

Status: accepted (2027-01-02). Issue #446. Who chose it: the owner, in the issue and from
screenshots of four grounds; the engineer, for the token and the parts, which do not show.

## Context

A count or a tag can change while a person looks elsewhere. Assurance Forge needs to show that something came
(lasrod/assurance-forge#2052). It cannot know that an agent is still at work, so a spinner would claim too much.
DATUM's longest duration was 240 ms, for a layout that changes under the eye.

## Decision

1. The mark is on an inline text, never on a row or a region, so a selected row keeps its surface.
2. Its ground goes once from `text.primary` at 16%, over whatever is behind, to transparent, with
   `motion.ease.standard`. Nothing moves, changes size or repeats. The tint is mixed in the component, as a dialog's scrim
   is, because a token is an opaque colour.
3. The ground goes 2px past the text on every side (`optical.offset-2`), so no letter touches its edge. The ring is a
   shadow, which takes no room, so the text and what is beside it do not move.
4. It takes 480 ms, as a token of its own, `motion.duration.arrival`. It is not a transition between two states, so the
   other durations do not fit it, and a raw value would escape the rule that reduced motion sets durations to zero.
5. A change within a second of a marked one is part of it, and does not make that second longer.
6. Nothing when it is first shown.
7. With reduced motion and in forced colours there is no mark. The words carry it.
8. A class with an attribute, `.datum-arrival` and `data-arrived`, is the whole look, so plain HTML has it. React's
   `ArrivalMark` is given a `value` and sets the attribute when that changes. It announces nothing.

## Rejected

- **`surface.pressed`,** as the issue proposed: 1.02:1 on the frame in light, and 1.04:1 and 1.00:1 on a selected row, so
  it is hardly seen there.
- **The tint with the text in `text.primary` too:** the text keeps 4.5:1 throughout, but two things change at once, and a
  coloured text loses its colour for a moment.
- **The 2px as padding, with a negative margin:** Firefox broke a count in a list's row over two lines.
- **The accent at 20%:** no clearer, and the accent means selected.
- **A spinner:** it says that work goes on, which the product does not know.
- **A hook beside the class:** each product would join the two by hand, and could mark the first showing.
- **Marking a rise only:** a value may be words. A product that wants it gives a number that never falls.

## Consequences

The first moment of the fade, moss palette, measured in Chromium: the ground against what is behind it, then secondary
text on the ground.

| On | Light | Dark |
| --- | --- | --- |
| `surface.panel` | 1.38:1, text 4.51:1 | 1.59:1, text 5.50:1 |
| `surface.frame` | 1.36:1, text 3.81:1 | 1.53:1, text 6.60:1 |
| `selection.surface` | 1.36:1, text 3.87:1 | 1.58:1, text 4.04:1 |

Secondary text starts under WCAG's 4.5:1 on a selected row, and on the frame in light. In both palettes it is over it
again within 106 ms in light and 54 ms in dark. WCAG has no exception for a moment. It is accepted here, because the text
is the same before and after, and the mark is a cue to look, not something to read.
