<!-- Copied from datum-ui/docs by scripts/sync-plugin-reference.mjs. Edit the original. -->

# Component contract

Every DATUM component meets these rules. The `ui-component-engineer` agent builds to them;
`ui-design-reviewer` and `ui-accessibility-auditor` check against them.

## Layers

| Layer | Package | Holds | Rule |
| --- | --- | --- | --- |
| Tokens | `@datum-ui/tokens` | DTCG-style JSON → CSS variables, TS values, ImGui header, contrast report | Edit `tokens/*.tokens.json`, run `pnpm tokens`. Never edit `dist/` by hand. |
| Styles | `@datum-ui/css` | `.datum-*` classes in `@layer datum.components` | Must work as plain HTML. No framework assumptions. |
| Behaviour | `@datum-ui/react` | Markup, ARIA, keyboard | No styling decisions. Copy is a prop. |
| Proof | `apps/workbench` | State matrices, compositions, product screens | Every component appears in a matrix and in at least one composition. |

## States

Each interactive component documents, styles and shows in the workbench:

- **default**
- **hover**: `surface.hover`; never the only way to discover something.
- **focus-visible**: a 2px `focus.ring` outline. It sits inside dense containers (toolbar,
  tabs, segmented, list) and outside free-standing controls, so it is never drawn on top of
  the primary-action fill.
- **pressed**: `surface.pressed`.
- **disabled**: `text.disabled` and `line.divider`. Use `aria-disabled` when the control must
  stay focusable to explain itself.
- where applicable:
  - **selected** (selection family, below)
  - **invalid** (`aria-invalid`, `status.error` boundary, a text-prefixed message)
  - **loading** (`aria-busy`, a spinner, clicks ignored)

Selected, focused, hovered and disabled must look different from each other.

## Families and their active edge

| Family | Members | Selected treatment |
| --- | --- | --- |
| Horizontal selection | segmented, tabs, toggle buttons | `selection.surface` + 2px `selection.indicator` on the **block-end** edge + `selection.text` |
| Vertical collections | list, outliner, tree | `selection.surface` + 2px indicator on the **inline-start** edge |

In forced-colours mode, every selected state adds a `Highlight` outline, because backgrounds
and box-shadows are removed.

## Geometry

- Minimum heights come from density: `--datum-control-height` is 32 (compact), 40
  (comfortable) or 48 (touch). These are minimums: text may grow a control. Never set a
  fixed `height`.
- Radius: 0 for structure (panel, toolbar, dock, status bar), 2px for controls, 4px for
  overlays.
- Use logical properties only (`inline-size`, `padding-inline`, `inset-inline-start`).
- One 1px rule between neighbours. A group owns the rule between its children
  (`label + label`).

## Keyboard

Prefer native elements: `<button>`, `<input type=radio>` for exclusive modes, `<details>`
for disclosure, `<input type=checkbox>`. Composite widgets follow the WAI-ARIA APG:

| Widget | Tab stops | Keys |
| --- | --- | --- |
| Toolbar | one for its buttons | ←/→, Home/End (mirrored in RTL) |
| Tabs | one | ←/→ move and select (automatic activation), Home/End; disabled skipped |
| Segmented | one per group (native radios) | arrows (native) |
| ListBox | one | ↑/↓ move and select, Home/End |
| Section | one per header | Enter/Space (native `<details>`) |

## Quantities

- Use tabular digits (`.datum-num`), right-aligned.
- Units go in a stable column (`PropertyGrid`) or inside the field boundary (`Field unit`).
  A unit is announced through `aria-describedby`, not hidden.
- Read-only display uses U+2212 for minus, thin-space digit grouping, and fixed decimals per
  measurement. Editable inputs keep ASCII `-` so values parse.
- Live values reserve their width (`min-inline-size` in `ch`) and are not `aria-live` per
  frame.
- A missing value is an explicit dash, announced as "No value".

## Copy and localisation

UI copy in components is a prop with an English default (for example, `Field errorLabel`).
Labels may wrap. They never truncate silently, and words never break in the middle. Test
with the workbench's 日本語 and Long copy.
