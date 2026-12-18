# 0071: A table row that is unavailable says why, and stays selectable

Status: accepted (2026-12-18). Issue #298, from the DATUM design review of Assurance Forge's "Cite existing
evidence…" dialog (lasrod/assurance-forge#1404). The look follows precedent (a list item's unavailable look, 0038's
reason); the engineer chose where the reason stands and what a double click does, which the issue did not settle.

## Context

A dialog that lists every record of a case keeps those the user cannot choose again, such as a record the Solution
already cites, so the user can see why it is not offered. A `Table` row had no unavailable state: the row was drawn
as any other, and the reason appeared only on the dialog's primary button once the row was selected. `ListBox` has
unavailable items, which the keys skip; `Select` has unavailable options, which the arrows reach and which say why
(0032); a button, a checkbox, a segment and a menu item say why under 0038.

## Decision

1. **`unavailable` on `Table`**, a function of the row that gives its reason, or nothing. A function, as `getRowId`
   is, since a table's rows are the product's own records.
2. **Selectable, and in the order.** The row is reached by the arrows, Home, End and the pointer, and is selected
   there, as an unavailable `Select` option is reached: the user chose it to learn why. Only the table's action is
   refused.
3. **`aria-disabled="true"` and the reason as its description**, in a `hidden` element after the table: read as the
   row's description, and not as stray text after the table in browse mode. `aria-disabled` on a row reaches
   everything in it (Chromium reports a link in it as disabled), so the row's links and buttons, which still open
   what they name, take `aria-disabled="false"`.
4. **The look is a list item's unavailable look:** the row's text in `text.disabled`, icons, marks and meta with it;
   on the selected surface too, which keeps its edge. Selected, unavailable and both are three looks. Links and
   references in the row keep their colour: they still open what they name. Forced colours: `GrayText`.
5. **The reason is the table's tooltip's first line**, under the cell that names the row (its row header, else its
   first cell), from its start, as the table's tooltip for a cut cell stands. Not centred under the row, as 0038
   centres it under a control: a row spans the table, and the centre of a wide row is far from its name. The row's
   cut cells follow it, each labelled by its heading. It opens after the pointer rests 300 ms anywhere on the row,
   and stays as the pointer crosses the row; it opens on keyboard focus after 300 ms, so holding an arrow key does not
   flash it. While it shows a reason it is one of the tips of which one is open at a time.
6. **Enter says it, and runs nothing**: the row is selected, the reason shows at once and is said in a polite region
   (0038's `Said`), as a new element each time, and the region empties when the reason closes. On a table with no
   `onAction`, Enter goes into the row's links and buttons, as on any row; on a row with none, it says the reason
   and goes no further, where it would otherwise reach a dialog's default button. A double click says it where the
   table has `onAction`, as the pointer's reason, which closes when the pointer leaves the row. Escape closes the
   reason and keeps the focus on the row. F2 still reaches the row's links.

## Rejected

- **Skipping the row, as a list skips an unavailable item.** The user would never reach the reason by keyboard.
- **`ReasonTip` on each row.** It cancels every click on its control, which would stop a click from selecting the row
  and a link in the row from opening; and a second tooltip would stand beside the table's own for a cut cell.
- **A click pins the reason**, as it does on a button. A click on a row selects it, which is allowed; the pointer
  that clicked already rests on the row, which shows the reason.

## Consequences

- `Table` takes `unavailable`; `table.css` styles `[aria-disabled="true"]` on a row. Nothing to migrate.
- The Components page has "Table, a row that is unavailable", and the away-goal dialog composition shows goals cited
  already. `table.checks.mjs` checks the keys, the description, the tooltip, Enter in a table and in a dialog, and
  forced colours; `vanilla.html` has a row with its script.
- Open: a row that becomes unavailable while it has focus does not say so (a control does, #288); no screen reader
  has heard the description or the region.
