# Property grid

Labels and values in shared label, value and unit columns, so values and units line up down a panel. Its rows hold
read-only values, quantities and other controls. For a list of objects to choose from, use a list or a table.

## Anatomy

- `.datum-property-grid`: a `<dl>`, a grid of three columns: label, value, unit.
- `.datum-property-row`: a `<div>` on the grid's columns (subgrid), with a `<dt>` label and a `<dd>` value.
- A read-only value is `dd.datum-quantity` with `.datum-quantity-value` and `.datum-quantity-unit`
  ([quantity](quantity.md)); an empty value is a dash, with words for assistive technology.
- `data-values="text"` on the grid: the values are words, start-aligned across value and unit.
- A control in the value cell, such as a field or a segmented control, spans value and unit.

## States

None of its own. The label column has one width (`--datum-property-label-width`, 7rem by default), so separate grids
in a panel line up, and grows only for a word too long for it; the unit column has a shared minimum of four
characters. In a container narrower than 19.5rem a label stacks over its value; with
`data-narrow="beside"` on the grid it stays beside it, for controls known to be short (#361). The rules are in
[Geometry](../component-contract.md#geometry) and [Quantities](../component-contract.md#quantities).

The Property grid block on the Components page has an identifier, quantities with units, a negative value, a
missing value and an editable quantity in one grid; the Subject, commit and reference and Panel and section blocks
show grids in panels.

## Keyboard

None: the fields in it carry their own keys.

## Assistive technology

- **Role:** a description list: each `<dt>` names the `<dd>` after it. An empty value reads its `missingLabel`
  ("No value" by default).
- **Checked so far:** in jsdom, a missing value announced (`List.test.tsx`), a row's rest props, and quantity rows
  in a grid with a word for every state and a toggletip in the label cell (`Quantity.test.tsx`). In Chromium, the browser checks of the Studio find a narrow panel's labels
  stacked over their values in Japanese with the units in one column, and measure a quantity's coordinates in a grid
  in every state; axe runs on the Components page. No real screen reader has heard it
  ([screen-reader-passes.md](../screen-reader-passes.md)).

## Plain HTML

```html
<dl class="datum-property-grid">
  <div class="datum-property-row">
    <dt>Speed</dt>
    <dd class="datum-quantity">
      <span class="datum-quantity-value">42.0</span>
      <span class="datum-quantity-unit">km/h</span>
    </dd>
  </div>
</dl>
```

The recipe is the header of `packages/css/src/components/property-grid/property-grid.css`;
`packages/css/examples/vanilla.html` has one in a panel.

## React

`PropertyGrid` and `PropertyRow`, from `@assurance-forge/datum-react`:

| Prop | What it changes |
| --- | --- |
| `PropertyRow` `label`, `value`, `unit` | The label, a read-only value and its unit; no value is a dash |
| `PropertyRow` `mono` | Monospace, for an identifier or a code |
| `PropertyRow` `missingLabel` | What an empty value says; pass the translation |
| `PropertyRow` `children` | A control instead of the read-only value |
| `PropertyGrid` `data-values="text"` | Passed through: the values are words |
| `PropertyGrid` `data-narrow="beside"` | Passed through: a narrow panel keeps the values beside their labels |

```tsx
<PropertyGrid>
  <PropertyRow label="Road" value="road_0412" mono />
  <PropertyRow label="s" value="1 204.375" unit="m" />
  <QuantityRow label="Speed" def={{ unit: 'km/h', displayDecimals: 1 }} value={42.3} />
</PropertyGrid>
```

A `QuantityRow` is a `PropertyRow` with a quantity in it ([quantity](quantity.md)), and a `SegmentedRow` one with a
segmented control, named by the row's label ([segmented control](segmented-control.md)).

## Records

- `decisions/0016`: regular labels, and one label column so grids line up.
- #214 an identifier in mono.
