# 0056 — A toggletip on a dialog's title, a select's label and a list's rows

**Status:** accepted, 13 December 2026. The owner chose from screenshots. Answers issues #95, #96 and #97, found
moving Assurance Forge to 0.4.0-rc.5. Adds to `decisions/0036`, `0041` and `0042`.

## Context

An explanation goes behind a (?), never as a sentence in the frame (`decisions/0036`). `Field`, `Checkbox` and
`Section` take a `toggletip`; three places did not, and Assurance Forge had a stand-in for each:

- **A dialog's title.** Inside the heading the mark joins the dialog's name, and first in the body it joins the
  description.
- **A select's label.** The product hid the label and drew one of its own.
- **Each row of a list.** A `ListBox` row is an option, and a screen reader reads no control inside an option.
  Each mark would also be a Tab stop.

## Decision

1. **`Dialog` and `Select` take a `toggletip`**, straight after the last word of the title or the label and
   beside it, as a section's title and a field's label have it. It joins neither the name nor the description.
   Tab goes from a dialog's mark to its body, and from a select's mark to its field. With `hideLabel` a select
   draws none, as a `Field` does.
2. **A dialog's title row does not wrap, and the title in it does**, so the mark stays with the last word
   (`decisions/0041`).
3. **The mark is not where a dialog's focus starts.** That stays as `decisions/0055` has it. A native `<dialog>` starts
   on its first control, so plain HTML gives `autofocus` to what it should start on.
4. **A list whose rows can each be asked about is a `Table`**, with the mark in a column of its own on every row.
   The table already takes a control in a cell out of the Tab order and reaches it with F2 (`decisions/0046`),
   and a click on the mark opens it and selects its row, as a click on a link does, so the selection and the text
   are about the same row. A press in the open text is the text's, not the row's. The product's `linksHint` says what
   F2 goes to. Nothing is added to `ListBox` or `Toggletip`.

## Options for the rows

- **A (?) on every row** (chosen): each row can be asked about directly, by touch too. The marks repeat.
- **A (?) on the chosen row only:** quieter, but a row must be chosen before it can be asked about, and nothing
  shows that the others have help.
- **No (?), the text under the list:** always takes room, and is the standing text that 0036 moved away.

A slot in a `ListBox` row reached by a key of its own, and a `tabIndex` on `Toggletip`, as #97 asked, were not
added: the first would be a second grid beside `Table`, and the second would leave each product to write the
keyboard behaviour.
