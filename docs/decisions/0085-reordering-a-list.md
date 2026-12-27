# 0085: Moving a row in a short list

Status: proposed (#369).

## Context

A person arranging an outline needs to move a row without losing their place. A product may require a first
row to stay first, or refuse a proposed move.

## Decision

Keep the selection list and its keys. Alt+↑ and Alt+↓ move the focused option one place. A fixed or disabled
row bounds each run of movable rows. The grip at the start owns a drag, leaving the rest of the row for
selection and touch scrolling. Crossing a neighbour's centre puts a line on its far edge. The rows stay
where they are until the product supplies the new order. Escape and a release outside cancel.

Give the selected row Move up and Move down buttons after the list. A person can make every move by clicking
or tapping (WCAG 2.5.7). The buttons leave focus on the row, including when a move makes a button unavailable.
Keep options free of nested buttons. The status region gives the new position and the total, including fixed
rows. Use the same item value throughout so selection and focus follow the item.

## Rejected

Dragging the whole row would compete with scrolling. Keyboard shortcuts alone would leave a pointer user
who cannot drag without a route. Moving rows during a drag would leave the product to undo a refused move.
