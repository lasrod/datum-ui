# Field

A label above a control for text, with one message under it: a single line, prose with `multiline`, or a value
shown and not edited. For a value with a unit, use a quantity; for one of a few options, a segmented control or a
select; for any text with a few usual values, `suggestions`; for a text whose value carries one of a few options, such as its language, a choice field.

## Anatomy

- `.datum-field`: the field, a label row or label, then the control, then the message. A read-only one is a
  `role="group"` named by its label.
- `.datum-field-label-row`: the label row, where it holds more than the label. On its own it is the label cell
  of a product's own label | field grid.
- `.datum-field-label`: the `<label>`, or a `<span>` over a read-only value.
- `.datum-field-language`: the language's code after the label's text, hidden from assistive technology; a
  `.datum-visually-hidden` piece after it says the code and the language.
- A toggletip's mark after the label's last word, beside the `<label>`, never in it (`toggletip.css`).
- `.datum-field-label-status`: a `Status` at the row's end, outside the `<label>`.
- `.datum-field-label-action`: the row's one action, its last child: an icon-only menu trigger (the ellipsis), or a
  single command with its own icon as an `<svg>` child in the ellipsis's place (#309).
- `.datum-input-group` round an `<input class="datum-input">`, with `.datum-input-unit` after it, or a
  `.datum-input-suggest` chevron that opens a [Select](select.md)'s list of usual values (`decisions/0081`); or a
  `<textarea class="datum-input">` with no group.
- `.datum-field-value`: a read-only value's text, with `lang`.
- `.datum-field-message`: the hint, or the error with its text prefix in a `<strong>`.
- `.datum-field-action`: a text `<button>` under the field, or at the end of a list of groups of fields.

## States

Rest, hover, focus and disabled are the contract's [States](../component-contract.md#states); what a field
holds and how it is laid out are its [Fields](../component-contract.md#fields) section, and drafts and problems
are under [Editing](../component-contract.md#editing). Its own:

- **Invalid** (`aria-invalid="true"` on the control): the error boundary, and the message with its prefix in place
  of the hint. A focused invalid field keeps the boundary, with the ring outside it.
- **Read-only** (`readonly` on the control): the secondary text colour. A `ReadOnlyField` is text, not a control.
- **In a language** (`lang` on the control): the code in the label; `lang=""` for no language.
- **Mono** (`.datum-mono`): an identifier or a code.
- **A label row's action open** (`aria-expanded="true"`): its chip on the pressed surface.
- **A label row's command unavailable** (`aria-disabled="true"`): the disabled colour, no chip under the pointer or a
  press, its ring and its Tab stop kept; it says why. A menu's trigger is never unavailable.
- **A text action unavailable** (`aria-disabled="true"`): it keeps its Tab stop and says why (see
  [Unavailable, with a reason](unavailable-with-a-reason.md)).

The Field, Multi-line field, Field in a language and Field action blocks on the Components page show each state
in a matrix (the Field action block has the command's: rest, hover, focus, pressed, unavailable, beside a menu's
trigger), and a panel of texts and citations with a menu and two commands; the diagram workspace composition has a
Description text area in its Details.

## Keyboard

The native `<input>` and `<textarea>`: Tab reaches the control, and Enter in a text area starts a new line.

| Key | Does |
| --- | --- |
| Tab | Goes from the label row's mark to its action, then to the control; a status and a read-only value are no Tab stop |
| Enter, Space, ↓ on the action | Open its menu, after the APG menu button pattern (see Menu) |
| Enter, Space on a command | Run it; an unavailable one only says why |
| Escape in the menu | Closes it, and focus goes back to the action |
| ↓, ↑ with single-line `suggestions` | Open the list on the text's own value, else the first or the last; then move, wrapping |
| Enter, Escape, Tab in that list | Types the active value in; closes the list alone; closes it and chooses nothing |
| ↑, ↓ in a multiline suggestion list | Move through the matches, wrapping |
| Enter or Tab in that list | Replace the trigger and query with the active choice |
| Escape in that list | Close and keep the typed text |
| Enter, Space on a text action | Run it; an unavailable one only says why |

A field that applies its own draft does so as the contract's [Editing](../component-contract.md#editing) says.
At the end of a list of groups of fields, adding moves focus into the new item's first field; Escape on that item
while it is empty removes it and puts focus back on the action (`decisions/0066`, #288).

## Assistive technology

- **Role and name:** a textbox named by its label. In a language the name has the code seen, then the language in
  the interface's language ("Description EN, English"); the control has `lang`. A read-only value is a group named
  by its label.
- **Description:** in order, the status, the full language tag where it says more, the unit, then the hint or the
  error with its prefix.
- **Live region:** an error that comes or changes while the field has focus is also said once in the field's
  polite region, since a changed description is not read (#251).
- **The label row's action:** a button with `aria-haspopup="menu"` and `aria-expanded`, named from the label as it
  is read ("Actions for Description EN, English"); its menu has the same name. A command there is a button with no
  popup, named by the command ("Stop citing"), its name shown as a tooltip that does not describe it, and described by
  the field's label.
- A multiline field keeps focus in the textarea. While its list is open, `aria-controls` names the listbox,
  `aria-activedescendant` names the active option and a polite status announces the match count.
- **With single-line suggestions:** a combobox named by its label, its list a listbox with the same name, the active option by
  `aria-activedescendant`.
- **Checked so far:** names, descriptions, the polite region and the suggestions' keys in jsdom; in Chromium, the browser checks find it
  by role and name, follow its Tab order and its error region, and axe runs on the Components page. No real screen
  reader has heard it ([screen-reader-passes.md](../screen-reader-passes.md)).

## Plain HTML

```html
<div class="datum-field">
  <label class="datum-field-label" for="w">Lane width</label>
  <div class="datum-input-group">
    <input id="w" class="datum-input" data-numeric inputmode="decimal" value="3.50">
    <span class="datum-input-unit">m</span>
  </div>
  <p class="datum-field-message">Between 2.50 and 5.00 m</p>
</div>
```

The full recipe, with a text area, the label row on its own, a value in a language, a status, an action and a
read-only value, is the header of `packages/css/src/components/field/field.css`;
`packages/css/examples/vanilla.html` uses it.

## React

`Field`, `FieldLabel`, `ReadOnlyField`, `FieldMenu`, `FieldCommand`, `FieldAction` and `LanguageLabel`, from
`@assurance-forge/datum-react`:

| Prop | What it changes |
| --- | --- |
| `label`, `hideLabel` | The label; hidden, it stays the name |
| `hint`, `error`, `errorLabel` | The message under the control, and the error's prefix (copy) |
| `multiline`, `rows`, `maxRows` | Prose: the lines it starts with and grows to |
| `unit`, `numeric` | A single line's unit inside the boundary, and right-aligned tabular digits |
| `suggestions` | Usual values offered beside any text, on a single line without a unit, or a `CaretSuggestions` object for prose |
| `mono` | Monospace, for an identifier or a code |
| `toggletip`, `status`, `action` | The mark, the status and the one action in the label row: a `FieldMenu` or a `FieldCommand` |
| `after` | A `FieldAction` under the field |
| `language`, `languageName`, `locale`, `languageLabel`, `noLanguageLabel` | A value in a language, and the words that say it (copy) |
| `actionLabel`, `label` on `FieldMenu` | The words round the field's name, or the whole name |
| `label`, `icon` on `FieldCommand` | The command's name and tooltip (copy), and its 16px icon, set at the row's stroke |
| `unavailable`, `reason` on `FieldAction` and `FieldCommand` | Focusable but unavailable, and why |

`FieldLabel` is the label row on its own, for a product's grid, with `htmlFor`, `statusId` and `labelId`.

```tsx
<Field label="Name" hint="Shown in the outliner" />
<Field multiline label="Description" language="en" action={<FieldMenu>…</FieldMenu>}
  after={<FieldAction>Add a language…</FieldAction>} />
<ReadOnlyField label="Evidence" action={<FieldCommand label="Stop citing" icon={<Unlink />} onClick={stop} />}>
  reports/brake-test.pdf
</ReadOnlyField>
```

For prose, type the trigger and any part of a name. Matching ignores case and waits for an input method
to finish composing. A string serves as both name and inserted text. Supply `{ label, text }` to insert
a code instead. `onChange` receives the ordinary textarea event and `onInsert` receives just the inserted
text. Use `countLabel` to translate the match count, including zero.

```tsx
<Field multiline label="Test notes" suggestions={{
  trigger: '[',
  items: ['Entrance', { label: 'East gate', text: '[P1]' }],
  onInsert: (text) => recordReference(text),
}} />
```

## Records

- `decisions/0086` covers suggestions at the caret (#368).

- `decisions/0081`: a text with suggestions (#359).
- `decisions/0066`: an action on a field, at its label row's end or under it (#250, #288, #289, #309).
- `decisions/0060`: a read-only value's lines, the gaps between fields, and Ctrl+Enter.
- `decisions/0051`: a field in a language, and a status in the label row.
- `decisions/0042`: a multi-line field grows to a limit, then scrolls; the label row stands on its own.
- `decisions/0016`: regular control labels.
- `decisions/0015`: open fields.
- #251: an error that comes while the field has focus is said. #254: a standalone input takes the error boundary.
