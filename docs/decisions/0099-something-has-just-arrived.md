# 0099: What has just arrived is marked once, on its text

Status: accepted (2027-01-02). Issue #446. Who chose it: the owner, in the issue, for how it looks; the engineer, for
the token and the parts, which do not show.

## Context

A count or a tag can change while a person looks elsewhere. Assurance Forge needs to show that something came
(lasrod/assurance-forge#2052). It cannot know that an agent is still at work, so a spinner would claim too much.
DATUM's longest duration was 240 ms, for a layout that changes under the eye.

## Decision

1. The mark is on an inline text, never on a row or a region, so a selected row keeps its surface.
2. Its ground goes once from `surface.pressed` to transparent, with `motion.ease.standard`. Nothing moves, changes size
   or repeats.
3. It takes 480 ms, as a token of its own, `motion.duration.arrival`. It is not a transition between two states, so the
   other durations do not fit it, and a raw value would escape the rule that reduced motion sets durations to zero.
4. A change within a second of a marked one is part of it, and does not make that second longer.
5. Nothing when it is first shown.
6. With reduced motion and in forced colours there is no mark. The words carry it.
7. A class with an attribute, `.datum-arrival` and `data-arrived`, is the whole look, so plain HTML has it. React's
   `ArrivalMark` is given a `value` and sets the attribute when that changes. It announces nothing.

## Rejected

- **A spinner:** it says that work goes on, which the product does not know.
- **A hook beside the class:** each product would join the two by hand, and could mark the first showing.
- **Marking a rise only:** a value may be words. A product that wants it gives a number that never falls.

## Consequences

How well the mark shows depends on what is under it. `surface.pressed` against a surface, in light and dark, moss
palette, measured in Chromium:

| On | Light | Dark |
| --- | --- | --- |
| `surface.panel` | 1.22:1 | 1.37:1 |
| `surface.canvas` | 1.15:1 | 1.49:1 |
| `surface.frame` | 1.02:1 | 1.58:1 |
| `selection.surface` | 1.04:1 | 1.00:1 |

So it is not seen on the frame in light, where a status bar is, and on a selected row it is a faint change of hue. Open:
whether those two need another ground.
