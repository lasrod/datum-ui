# Quantity

A value with its unit, read-only or editable, on one geometry, so digits and units line up in every state. For
text, use a field; for a value chosen from a few, a segmented control or a select.

## Anatomy

- `.datum-quantity`: the box, one element for read-only and editable, with `data-editable` when it can be edited.
  In a property grid it is the row's `<dd>` and sits on the grid's tracks.
- `.datum-quantity-value`: a read-only value; `data-empty` for a missing one, drawn as a dash.
- `.datum-quantity-input`: an editable value, the `<input>` with `role="spinbutton"`.
- `.datum-quantity-unit`: the unit, in its own column, and the input's description. None with `data-unitless`.
- `.datum-quantity-cell`: an editable value with its label row above and its message below.
- `.datum-field-message`: the hint or the text-prefixed problem, under the control.

## States

The value's states (value, missing, unavailable, mixed, and while editing empty and invalid) are in the
contract's [Quantities](../component-contract.md#quantities) table, and draft and commit under
[Editing](../component-contract.md#editing). Rest, hover, focus and disabled are the contract's
[States](../component-contract.md#states). Its own:

- **Pending** (`data-state="pending"`): a draft not yet applied, with a dashed boundary.
- **Mixed** (`data-state="mixed"`): a selection set disagrees, and the text says so.
- **Invalid** (`aria-invalid` on the input): the error boundary and a text-prefixed message.
- **Unitless** (`data-unitless`): a count, with no unit column (`decisions/0054`).
- **Text** (`{ state: 'text', text }`): text the owner accepts, such as a parameter reference, shown as written
  (`decisions/0017`).

No state moves a digit. The Quantity and "Quantity, a count" blocks on the Components page show the states in a
matrix; the Studio's inspector shows it in a property grid.

## Keyboard

A text input with the spinbutton keys, from `@assurance-forge/datum-quantity`, after the APG spinbutton pattern:

| Key | Does |
| --- | --- |
| ↑, ↓ | Step by the quantity's step, from the stored digits |
| Shift+↑, Shift+↓, Page Up, Page Down | Ten steps |
| Alt+↑, Alt+↓ | A tenth of a step; a whole quantity steps by one |
| Enter | Pending: applies the object's drafts. Immediate: commits this field |
| Escape | Puts back the text at focus and goes no further, so a dialog stays open. A second press bubbles |

Focus stays on the field after Enter and Escape. Nothing rewrites the text while the field has focus. The full
table is in [Quantities](../component-contract.md#quantities).

## Assistive technology

- **Role:** spinbutton, named by its label. A mark after the label sits beside the `<label>`, not in it, so the
  name is the label's text (#242).
- **Value:** `aria-valuenow` when the text is a valid value, `aria-valuemin` and `aria-valuemax` unless it wraps,
  `aria-required` when the definition says so.
- **Description:** the unit, "Not applied" for a draft, and any problem.
- **Live region:** a problem that appears or changes while the field has focus is also said once in a polite
  `role="status"` region, in the page from the start (#251).
- **Read-only:** a missing value is announced as "No value".
- **Checked so far:** Chromium's accessibility tree, axe and jsdom only. No real screen reader has heard it
  ([screen-reader-passes.md](../screen-reader-passes.md)). The numeric keypad has not been checked on a device.

## Plain HTML

```html
<dl class="datum-property-grid">
  <div class="datum-property-row">
    <dt>Observed speed</dt>
    <dd class="datum-quantity">
      <span class="datum-quantity-value">42.3</span>
      <span class="datum-quantity-unit">km/h</span>
    </dd>
  </div>
</dl>
```

The editable form, the label row with a mark and a unitless count are in the header of
`packages/css/src/components/quantity/quantity.css`. Behaviour without React is `bindQuantityInput` from
`datum-quantity.js`; `packages/css/examples/vanilla.html` uses both.

## React

`QuantityField` and `QuantityRow`, from `@assurance-forge/datum-react`. The definition is a `QuantityDef` from
`@assurance-forge/datum-quantity`.

| Prop | What it changes |
| --- | --- |
| `def` | Unit, display decimals, bounds, wrap, step, `integer`, `required` |
| `value` | The stored value: a number, `null` for missing, or a `QuantityValue` for unavailable, mixed or text |
| `draft`, `onDraftChange`, `onEnter` | Pending mode: the owner holds the draft |
| `onCommit`, `commitSteps` | Immediate mode; return a reason to refuse an entry |
| `acceptText` | Text the grammar refuses and the owner accepts |
| `error` | The owner's refusal, arriving later |
| `hint`, `toggletip`, `hideLabel` | Under the control; a mark after the label; the label kept only as the name |
| `describeProblem`, `errorLabel`, `pendingLabel`, `mixedLabel`, `unavailableLabel`, `missingLabel` | Copy, passed translated |

`QuantityRow` is the read-only value on a property grid's tracks, with `label`, `toggletip`, `def`, `value` and the
same state words.

```tsx
<QuantityField label="Lane width" def={{ unit: 'm', displayDecimals: 2, min: 2, max: 5, step: 0.1 }}
  value={3.5} onCommit={(value) => save(value)} />
```

## Records

- `decisions/0054`: whole quantities, and quantities with no unit (#171, #172).
- `decisions/0017`: fields an owner governs.
- `decisions/0016`: regular control labels, and a grid in one direction.
- `decisions/0011`: one quantity, read-only or editable.
- #242: a mark after a quantity's label. #251: a problem that comes under focus is said.
