# 0088: A pressed primary button goes well past hover

Status: accepted (2026-12-28). Issue #388. Chosen by the owner from screenshots of two options beside the
button as it was, in both palettes and themes.

## Context

A primary button's hover and pressed fills were 72% and 56% of `action.primary`, mixed with the text colour. The
step from hover to pressed was about 60% of the step from rest to hover, so a press hardly showed, least in dark.

## Decision

1. **Hover is 80% of `action.primary` and pressed is 30%**, each mixed with `text.primary`. Both go the same way:
   darker in light, paler in dark. In OKLab the step from hover to pressed is over twice the step from rest to hover.
2. **The label's contrast only rises** from rest to hover to pressed, in each palette and theme.
3. **An open menu button that is primary has the pressed fill**, as before.
4. No token is added: the two are derived, so a product's own `action.primary` gets both.

## Rejected

- **Pressed turns back past the resting colour**, mixed with the label's colour. The step is the largest, but in
  light the button looks washed out and its label falls to 4.9:1.
- **A token for the pressed fill.** Each palette and theme would need its own, for what one rule gives.

## Consequences

- Hover is slightly fainter than it was. The pointer's shape and place still say what is under it.
- In forced colours neither state shows, as on a native button: the system's colours have none for them.
