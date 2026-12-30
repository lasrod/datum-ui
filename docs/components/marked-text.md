# Marked text

A text with the parts a search found marked. For a proposed change use changed text; for a selected item, the row's
selection.

## Anatomy

- `.datum-marked-text`: a `<span>` round the text, with its own `lang` where that differs.
- `<mark>`: each part found.

## States

None of its own. A mark is semibold and underlined, in the colour of its text; in a list's description or detail it has
the primary text colour, and in an unavailable row the row's. The underline and the weight stay in forced colours. The
rules are the contract's [Marked text](../component-contract.md#marked-text). The Marked text block on the Components
page shows it in a sentence, in a row and in a selected row.

## Keyboard

None: it is inline text.

## Assistive technology

A `<mark>` is read as its text. A row named or described by marked text has the plain text, read so in Chromium's
accessibility tree. Some readers may announce a highlight; none has been heard yet
([screen-reader-passes.md](../screen-reader-passes.md)).

## Plain HTML

```html
<span class="datum-marked-text" lang="en">Pedal <mark>sensor</mark>s, brake control unit</span>
```

`packages/css/examples/find.html` marks what was typed.

## React

`MarkedText`, from `@assurance-forge/datum-react`:

| Prop | What it changes |
| --- | --- |
| `pieces` | The text in order, each `{ text, found }`. Spaces belong to the pieces |

```tsx
<MarkedText lang="en" pieces={[{ text: 'Pedal ' }, { text: 'sensor', found: true }, { text: 's' }]} />
```

It may be a `ListBox` item's `label`, `description` or `detail`; a row menu is then named from its text.

## Records

- `decisions/0094`: a result says why it is there (#422).
