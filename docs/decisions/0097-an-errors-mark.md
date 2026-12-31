# 0097: An error's mark is a circle with a cross

Status: accepted (2026-12-31). Issue #433. Who chose it: the owner, from screenshots of four options.

## Context

`Status`, `StatusBarButton` and `StatusBarMessage` drew an error as a filled diamond. GSN marks an undeveloped element
with a diamond, so one window of Assurance Forge showed the shape for an error and for a decided gap, told apart by
colour alone, and in forced colours by nothing. The same error was a circle with a cross in its other views.

## Decision

1. An error's mark is a filled circle with a cross cut out of it, in the three components and in every product.
2. It is 10px. At 8px and 100% zoom the cross is hard to make out beside the success circle. The information bar is
   already 10px tall. The success, warning and neutral marks stay 8px.
3. The cross is cut out, not drawn in a second colour, so it shows what is behind the mark in each theme, on a hovered
   button and in forced colours.
4. No status mark is a diamond.
5. A status is aligned with the text beside it by its words, not by its mark, so a mark's size moves nothing. By the mark,
   an error's words would stand 1px from a success's, and its table row would be 1px shorter.

## Rejected

- **The same shape at 8px:** the cross is not clear at 100% zoom.
- **An octagon, 10px:** it reads as the success circle, only larger.
- **A cross alone, 8px:** clear, but not the shape Assurance Forge draws for the same error.
- **The diamond, with the product able to choose another shape:** one meaning would have a shape for each product.

## Consequences

The words after an error's mark start 2px later than after a success or a warning. Markup, props and names do not
change. The mark is not in the accessibility tree, so the words still say what is wrong.
