# 0078: A list whose items unfold is a disclosure list

Status: accepted (2026-12-24). Issue #339. The owner took the recommended look.

## Context

An About dialog lists the licence of each component a product uses. A `Section` unfolds, but its semibold 32px header and
the rule between two of them make a hundred compete with the dialog's few real titles.

## Decision

1. **`DisclosureList` and `Disclosure`:** a named list of native `<details>`. A row is a list row tall, in regular weight,
   with no line between rows, a chevron in `text.secondary`, and what the item carries at the row's end.
2. **A row is no heading.** Moving by headings finds the real parts of the page or dialog, not a hundred names.
3. **Nothing interactive goes in a row,** since it is a `<summary>`. A toggletip belongs on the `Section` over the list.
4. **Every row is a Tab stop.** A list of more than about a hundred has a filter over it.
5. **What a row opens is as wide as the row's text,** not set in under the name, so a document in it keeps its room.

## Rejected

- **`Section` with a regular header:** still a heading and a rule for each item, and a second look for one part.
- **A `ListBox` with the chosen text under it:** one Tab stop, but it needs a larger dialog and shows one text at a time.

## Consequences

- A `ListBox` with `onAction` stays the list whose items run something (`decisions/0047`).
- The browser's find in page opens a closed row, where the browser does that for a `<details>`.
