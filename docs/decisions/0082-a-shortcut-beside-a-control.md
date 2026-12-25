# 0082: A shortcut beside a control is quiet text right after it

Status: accepted (2026-12-25). Issue #372. The owner chose the look from screenshots of three options. The engineer chose
what does not show (points 3 and 4).

## Context

In Assurance Forge F8 swaps a language switch, a `SegmentedRow`, from anywhere in the window. The contract said how a
shortcut looks in a menu item and nothing about one beside a control, so the product drew a `<kbd>` of its own.

## Decision

1. **The key follows its control,** 8px after it, on its baseline: `text.secondary` at the metadata size, with no box, as a
   menu sets a shortcut.
2. **The control wraps before the key moves,** and a hint or an error goes under both. When nothing in the control can be
   chosen, the key is in `text.disabled`.
3. **It describes the control,** after any message, and is not in its name. Its ARIA form is the control's
   `aria-keyshortcuts`, read from the text or given where that is localised.
4. **It is real text,** where a menu item's is drawn from `data-keys`: a radio group is not named by its content, so the
   text cannot get into its name.

## Rejected

- **At the row's end, as in a menu:** in a wide panel the key is far from the control it belongs to.
- **A drawn key, in a box:** easy to know as a key, but a new shape, and beside segments it looks like one more button.

## Consequences

- `SegmentedControl` and `SegmentedRow` take `shortcut`. Another control takes the same look when a product needs it.
- DATUM binds no key: the product does, and answers for its conflicts.
- A screen reader may say the key twice, as description and as shortcut. No real one has been heard (#63).
