# Segmented control

One of a few mutually exclusive modes or settings (a camera's Chase, Cockpit or Free; units), or a question with a few
answers. For views of one region, use tabs; for a long or changing list of options, a select; for a command, a
button beside the group, never a segment.

## Anatomy

- `.datum-segmented-group`: the `<fieldset role="radiogroup">`, which carries required, invalid and the description.
- Its `<legend>`: the group's name, visually hidden by default; shown, it is a field's label (`.datum-field-label`), or
  a label row (`.datum-field-label-row`) when a toggletip's mark follows it.
- In a property grid it has no legend: the row's `<dt>` holds the word and the mark, and names the group
  (`decisions/0076`).
- `.datum-segmented`: the row of segments, with the 1px box drawn over them by its `::after` (`decisions/0040`).
- A segment: a `<label>` holding a native `<input type="radio">`, laid over it and transparent, then a `<span>` with
  an optional icon and the label's text.
- `.datum-field-message` under the row: a hint, or an error with its prefix.
- `.datum-segmented-shortcut`: a `<kbd>` after the segments, for a key that does the same from elsewhere (`decisions/0082`).
- When a segment is unavailable, `data-unavailable` on its `<label>`, and the reason's tip inside it
  (`decisions/0038`).

## States

Rest, hover, focus and disabled are the contract's [States](../component-contract.md#states); selected, and selected
and focused together, are the horizontal selection family's in
[Families and their active edge](../component-contract.md#families-and-their-active-edge). Its own:

- **Selected** (`:checked`): `surface.raised`, the block-end edge and `selection.text`.
- **No value**: no radio checked. It looks as any group does, box included (`decisions/0040`).
- **Required** (`aria-required` on the group): said, not drawn; "not yet answered" stays neutral.
- **Invalid** (`aria-invalid` on the group): the box in `status.error`, with a prefixed message under it.
- **Disabled**: a segment's text in `text.disabled`; when no segment can be chosen, the box takes `line.divider`,
  over invalid too.
- **Unavailable** (`data-unavailable`, `aria-disabled` on the radio): the disabled colour, still reachable; one that is
  on keeps its edge, in the disabled colour.
- **In a property grid** (`SegmentedRow`): beside its label, at the value column's edge; above it where the grid stacks.
- **With a shortcut**: quiet text after the segments, in `text.disabled` when no segment can be chosen. The segments wrap
  before it moves, and a message goes under both.
- **Wrapped**: segments that do not fit go whole onto another row, each still the control's height (#246).
- **Forced colours:** a selected segment has a `Highlight` outline; selected and focused, `4px double CanvasText`;
  disabled and unavailable text, and the box of a group with nothing to choose, in `GrayText`.

The Segmented selector block on the Components page shows a value, no value, required and invalid in each state;
the Selection and focus block shows selected and focused together, and Toggletip a shown legend with a mark. The
Simulation Studio screen's camera control has an unavailable segment.

## Keyboard

Native radios, so the browser gives the keys. The group is one Tab stop.

| Key | Does |
| --- | --- |
| Tab | Reaches the checked radio; with no value, the first (Shift+Tab, the last) |
| ← → ↑ ↓ | Move and choose |
| Space | Chooses the focused radio when none is checked |

An unavailable segment stays in the order: arriving on it shows its reason, choosing it changes nothing and says
the reason, and the first Escape closes the reason and goes no further. The contract's
[Keyboard](../component-contract.md#keyboard) table has the row.

## Assistive technology

- **Role and name:** a radio group, named by its legend; with a toggletip after a shown legend, by the legend's
  text alone (`aria-labelledby`), so the mark's name is not in it (#247). In a property grid, by the label's text. Each radio is named by its segment's text;
  an `accessibleName` is read after a label that is a code ("EN English").
- **States:** checked; `aria-required` and `aria-invalid` on the group; `aria-disabled` on an unavailable radio.
- **Description:** the ids given in `aria-describedby` (the statement a question is about), then the message, then
  the shortcut, whose ARIA form is the group's `aria-keyshortcuts`. An
  unavailable radio is described by its reason, which a press also puts in a polite region.
- **Checked so far:** names, required, invalid, descriptions, the toggletip's place and the keys in jsdom; in
  Chromium, the browser checks press Space on an unavailable segment, measure a wrapped segment's target, Tab from
  the Studio's project bar into the mode control, and read a focused selected segment's ring in forced colours; in
  Chromium, Firefox and WebKit they measure a row in a property grid, beside its label and stacked; axe runs on the
  Components page. No real screen reader has heard it
  ([screen-reader-passes.md](../screen-reader-passes.md)).

## Plain HTML

```html
<fieldset class="datum-segmented-group" role="radiogroup">
  <legend class="datum-visually-hidden">Camera</legend>
  <div class="datum-segmented">
    <label><input type="radio" name="cam" value="chase" checked><span>Chase</span></label>
    <label><input type="radio" name="cam" value="cockpit"><span>Cockpit</span></label>
  </div>
</fieldset>
```

The full recipe, with a required and invalid question and a shown legend with a mark, is the header of
`packages/css/src/components/segmented-control/segmented-control.css`; `packages/css/examples/vanilla.html` uses
it.

## React

`SegmentedControl`, from `@assurance-forge/datum-react`, with `Option`:

| Prop | What it changes |
| --- | --- |
| `legend`, `showLegend` | The group's name; hidden unless `showLegend` |
| `toggletip` | A `Toggletip` after a shown legend, outside the group's name |
| `options` | Each `Option`: `value`, `label`, `accessibleName`, `icon`, `disabled`, and `unavailable` with its reason |
| `value`, `onChange` | The chosen value, or `null` for none |
| `required` | An answer is needed: said, not drawn |
| `hint`, `error`, `errorLabel` | The message under the control, and the error's prefix (copy) |
| `invalid` | Invalid, with the message elsewhere |
| `disabled` | The whole group |
| `aria-describedby` | Text the question is about, read before the message |
| `shortcut` | A key that does the same from elsewhere, drawn after the segments; the product handles it |
| `aria-keyshortcuts` | The shortcut's ARIA form, where it is not read from `shortcut` ("Strg+L"), or for a key not drawn |

`SegmentedRow` takes the same props but `showLegend`, inside a `PropertyGrid`: `legend` and `toggletip` are the row's
label, `className` is the row's and `ref` the group's.

```tsx
<SegmentedControl legend="Camera" value={camera} onChange={setCamera}
  options={[{ value: 'chase', label: 'Chase' }, { value: 'free', label: 'Free' }]} />
<SegmentedControl legend="Include G4?" value={null} onChange={answer} options={ANSWERS} required
  aria-describedby="g4-statement" />
<PropertyGrid>
  <SegmentedRow legend="Language" toggletip={help} value={language} onChange={setLanguage} options={LANGUAGES} />
</PropertyGrid>
```

## Records

- `decisions/0082`: a shortcut beside a control (#372).
- `decisions/0076`: a segmented control as a row of a property grid (#348).
- `decisions/0040`: a box in every state, and a question with no answer yet (#65).
- `decisions/0038`: an unavailable segment says why, as an unavailable button does.
- `decisions/0018`: selected text is the accent at rest.
- `decisions/0015`: open fields; its item 2, segments without a box, is amended by `0040`.
- `decisions/0007`: the block-end edge for settings and views.
- #246: a segment's target is the control's height, wrapped too. #247: a toggletip after a shown legend. #211: a
  label of several nodes is one item beside its icon.
