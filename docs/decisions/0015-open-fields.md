# 0015 — Open fields, and segments without a box

**Status:** accepted, 31 October 2026. Item 2 is amended for segmented controls by
[0040](0040-segmented-box-and-no-value.md): a segmented control has a box in every state.

Changes the rule in `component-contract.md` that a control boundary is never reduced.

## Context

After [0014](0014-line-weights.md) thinned the marks, control boxes became the brightest lines on the
screen: about 11 boxes in the Studio, five of them stacked in the inspector, each about 2.6 times the
contrast of a rule. The owner compared four options in both themes and chose the open form, because
thin lines win.

## Decision

1. **A single-line field is a raised fill with a bottom line.** The other three sides of its border are
   transparent, not removed, so the geometry does not change and no digit moves. Carbon's text input
   has this form, Fluent offers it, and WCAG 1.4.11 accepts a bottom border at 3:1. The line is
   `line.control`: 3.80:1 dark and 3.25:1 light on `surface.raised`.
2. **A segmented control loses its outer box and fill.** Its dividers and its selected segment remain.
3. **The whole box returns whenever it says something:** hover, pending (dashed), invalid, disabled.
   Focus keeps its ring. So a boundary appears exactly when a field is being acted on.
4. **What keeps its box:** buttons and checkboxes, which have no fill to carry them, and multi-line text
   areas, where one line at the bottom does not describe a tall block.
5. **Selected settings keep the accent.** Decision 3 of that round is closed by this one. A selected
   edge is a block-end line, and so is a field's. With neutral selected edges the two would differ
   only by brightness, Set speed directly above Controller. The accent is what keeps them apart.

## Consequences

- A field's fill is only 1.13:1 against its panel, so the bottom line alone identifies it at rest. A
  field must not be placed on a surface where that line falls below 3:1.
- Figma moved the other way in UI3, adding backgrounds and borders because subtle controls were
  hard to find. This is the known risk, and it has not been tested with users.
- The ring on a focused field and the bottom line both sit at the end edge; the ring stays outermost.
