# Select

One value from a list, shown as a field-like button that opens a listbox (the WAI-ARIA select-only combobox). For a
few options all in sight, use a segmented control; for commands, a menu; for a value that carries a text, a choice
field.

## Anatomy

- `.datum-field`: the field, with its `.datum-field-label`, or a `.datum-field-label-row` that holds the label and a
  toggletip's mark after it, and its `.datum-field-message`.
- `.datum-select`: the trigger, a `<button>` with `aria-haspopup="listbox"`, a chevron at its end.
- `.datum-select-value` and `.datum-select-value-text`: the chosen option's icon and label, or the placeholder.
- `.datum-popover[data-kind="listbox"]`: the list's surface (`popover.css`), at least as wide as the field.
- `.datum-select-list`: the `role="listbox"`, named by the label.
- `.datum-select-section`: a `role="group"`, with a `.datum-select-heading` or a name of its own; a later section owns
  the rule between two.
- `.datum-select-option`: each `role="option"`, named by its label with `aria-labelledby`, with
  `.datum-select-option-label` holding the name and an unavailable option's `.datum-select-option-note`, and a
  `.datum-select-option-detail` at its end. The note and the detail are drawn from `data-text` and are `aria-hidden`;
  the same text in a `.datum-visually-hidden` element is the option's description (#315).
- `.datum-tooltip`: a value too long for the field, whole, beside it.

## States

Rest, hover, focus and disabled are the contract's [States](../component-contract.md#states); the field's look is
under [Fields](../component-contract.md#fields), and the list's opening, placement and dismissal under
[Overlays](../component-contract.md#overlays). Its own:

- **Open** (`aria-expanded="true"`): the field's full box, as on hover.
- **Chosen** (`aria-selected="true"`): a mark in a reserved column, as a menu's checked item; a value is a setting,
  so it takes no list edge.
- **Unavailable option** (`aria-disabled="true"`, in the arrow-key order): its reason on a line under its name.
- **Disabled option:** skipped by the keys.
- **Invalid** (`data-invalid` on the trigger): the error boundary, and the message with its prefix.
- **Cut value:** an ellipsis on one line, and the value whole in a tooltip on hover and keyboard focus.
- **Forced colours:** a focused unavailable option keeps an outline.

The Select block on the Components page shows each state, with groups, details, reasons and a long value.

## Keyboard

The APG select-only combobox, as React Aria's Select.

| Key | Does |
| --- | --- |
| Enter, Space, ↓, ↑ (field) | Open the list on the chosen option |
| A letter, ← → (closed field) | Choose at once, past what cannot be chosen; ← → mirrored right to left |
| ↑ ↓, Home, End, PageUp, PageDown, a letter | Move in the list, past disabled options, not unavailable ones |
| Enter, Space | Choose and close; on an unavailable option nothing happens and the list stays open |
| Escape | Closes the list without choosing, or dismisses the value's tooltip; the field keeps the focus |

When the list closes, focus returns to the field.

## Assistive technology

- **Role and name:** a button named by its value and its label, with `aria-haspopup="listbox"` and `aria-expanded`;
  the listbox is named by the label.
- **Options:** named by their label alone; an unavailable option's reason and an option's detail are its description
  (#213), and the unavailable one has `aria-disabled`. The reason and the detail are drawn, not text in the option, so
  axe's `label-content-name-mismatch` counts only the label as the option's visible text (#315).
- **Description:** the hint, or the error with its prefix in place of it.
- **The tooltip:** shows the value the field already names; it is no Tab stop.
- **Checked so far:** in jsdom, the name, opening, groups, descriptions, the keys, choosing, Escape, the closed
  field's keys, the error, disabled and a toggletip (`Select.test.tsx`). In Chromium, `select.checks.mjs` opens it on
  the chosen option, reaches an unavailable option and passes a disabled one, closes with Escape, shows and dismisses
  the cut value's tooltip, aligns the list right to left, keeps the outline in forced colours, and chooses a module in
  a dialog; with the list open, axe's `label-content-name-mismatch` finds no option whose name differs from its
  visible label, and an unavailable option's reason is drawn and is its description (#315); axe runs on the
  Components page. No real screen reader has heard it
  ([screen-reader-passes.md](../screen-reader-passes.md)). NVDA and VoiceOver on an unavailable option's description,
  Firefox, WebKit and the tooltip on touch are open in `docs/backlog.md`, as is a search, multiple selection and
  windowing for hundreds of options.

## Plain HTML

```html
<div class="datum-field">
  <span class="datum-field-label" id="m-label">Module</span>
  <button type="button" class="datum-select" id="m" aria-haspopup="listbox" aria-expanded="false"
          aria-labelledby="m-value m-label" popovertarget="m-list">
    <span class="datum-select-value" id="m-value"><span class="datum-select-value-text">All modules</span></span>
  </button>
</div>
<div class="datum-popover" popover id="m-list" data-kind="listbox">
  <div class="datum-select-list" role="listbox" aria-labelledby="m-label">
    <div class="datum-select-option" role="option" aria-selected="true" tabindex="-1">
      <span class="datum-select-option-label"><span>All modules</span></span>
    </div>
  </div>
</div>
```

Keys, placement, dismissal and the tooltip are the page's without React (`decisions/0032`). Groups, details, an
unavailable option and a toggletip are in the header of `packages/css/src/components/select/select.css`;
`packages/css/examples/vanilla.html` has a select.

## React

`Select`, from `@assurance-forge/datum-react`:

| Prop | What it changes |
| --- | --- |
| `label`, `hideLabel`, `toggletip` | The field's name; hidden, it stays the name; a mark after it |
| `options` | Options and groups (`title`, or `label` for a group with no heading) |
| Option `label`, `accessibleName`, `icon` | The name seen, what a code stands for, an icon before it |
| Option `detail`, `textValue` | Text at the row's end, read as its description; the text for typeahead |
| Option `unavailable`, `disabled` | In reach, with why it cannot be chosen; skipped |
| `value`, `onChange`, `placeholder` | The chosen value or `null`; called with an option that can be chosen; the empty field (copy) |
| `hint`, `error`, `errorLabel` | The message under the field, and the error's prefix (copy) |
| `disabled` | The whole field cannot be used |

```tsx
<Select label="Module" value={module} onChange={setModule}
  options={[{ value: 'all', label: 'All modules', detail: '37 goals' },
    { title: 'Modules', options: [{ value: 'braking', label: 'Braking', unavailable: 'No goals' }] }]} />
```

## Records

- `decisions/0056`: a toggletip after a select's label, outside its name (#96).
- `decisions/0032`: a select for one value from a longer list, with options that say why they cannot be chosen (#33).
- #213 an option named by its label alone; #152 Escape heard from the moment a tooltip is drawn.
