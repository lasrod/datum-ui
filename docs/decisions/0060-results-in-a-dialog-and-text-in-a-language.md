# 0060 — A result said in a dialog, Ctrl+Enter, and text in a language

**Status:** accepted, 14 December 2026. The owner chose items 1, 4 and 5 from screenshots. Answers issues #156, #161,
#185 and #196. Adds to `decisions/0051`, `0042` and `0037`.

## Context

Four questions from Assurance Forge on which each product, or each dialog, had its own answer:

- A button in a modal dialog did something ("Pairing code copied."). The status bar that says so is behind the
  scrim. The product put a line under the button, which made the centred dialog taller and moved the button (#156).
- Ctrl+Enter in a multi-line field confirmed some dialogs and not others (#161).
- A name with no language showed "—" among the languages to choose, which elsewhere is no value. A read-only text
  started 9px before the editable text above it. The space between fields was not said (#185).
- 0051 covers a text in a language in a field, and not in a tree, a table, a list, a menu or a link (#196).

## Decision

1. **A result is said beside its button,** in the dialog: `.datum-action-row` round the buttons, and
   `.datum-action-result`, a live region that takes the rest of the row. With less than 8em left it has a line of its
   own, kept while it is empty. So a result of one line moves nothing. In a dialog's actions the region comes first and
   the buttons are in a row after it, so they stay together at the end. The contract says
   how long it stays, its tone, and how the same result is said twice. They are classes and no component: a `Status`
   in a live region needs no behaviour.
2. **Ctrl+Enter, or Cmd+Enter, in a multi-line field does what a press of the dialog's confirming button does,** and
   never in an `alertdialog` or where that button is `danger`. Enter is a new line there, so without it the keyboard's
   way is Tab past every other control. In a field that applies its own draft it applies it, and the focus stays. It is a
   rule for products and no prop: only the product knows what confirms.
3. **An option for no language shows "None",** in the interface's language, and is read with "no language" after it.
4. **A `ReadOnlyField`'s lines start and end where an editable field's do,** as a read-only quantity's do.
5. **One text's languages are 8px apart, and fields in a panel 16px.**
6. **`lang` goes on the text alone,** in a `<span>` given as the label, the cell or the link's children. The label of a
   tree, a list or a menu, a table's cell and a link's text already take one, so there is no `language` prop on each.

## Rejected

- **The result under the button, added when it comes:** the button moves as it is pressed.
- **The result under the button, on a line kept for it** at every width: a gap before anything has happened, and a message
  of two lines moves the button by about 9px. Beside it, that message moves it by under 2px in a dialog of the usual width.
- **A modal that keeps its top edge** while its content changes (#156): it would no longer be centred, and what is under
  the new line would still move.
- **A read-only text under its label:** the same text in two languages starts at two places.
- **16px everywhere:** it does not show which fields are one text.
- **"—", or the code "und",** for no language: the first is no value, and the second is not known outside BCP 47.
- **A `lang` prop on `ExternalLink`:** its children take the span, and its hidden words stay in the interface's language.

## Consequences

- A `ReadOnlyField` alone, with no editable field near it, has its text 9px in from its label.
- Assurance Forge's finding dialog, and its Reject proposal dialog if the button there is not `danger`, take Ctrl+Enter.
- **Changed by #352.** `ExternalLink` has `textLanguage`, against item 6 and the `lang` prop rejected above. #238 came
  after this record and put the arrow in a piece with the text's last character, which the component can only do for
  a text that is a string. A `<span lang>` as the children loses that, so the arrow could stand alone on a line.
  `lang` on the link itself would also mark "(opens in a new tab)". A span still works, without the arrow's place.
  The engineer chose the name, and that it reads its value as a field's `language` does. The tree, list, menu and
  table still take a span.
