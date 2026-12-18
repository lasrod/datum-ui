# Checkbox

An option that is on or off, set independently of the others. For one choice among a few, use a segmented control;
for a command, a button, or a toggle button with `pressed`; for an option in a menu, a menu item with a check.

## Anatomy

- `.datum-checkbox`: the `<label>` round the box and its text, so a press anywhere on the row sets it.
- The native `<input type="checkbox">`, its first child: the box, with the mark drawn by its `::before`.
- A `<span>` with the label's text: the checkbox's name.
- `.datum-checkbox-group`: where it has a toggletip, a wrapper round the `<label>` and the mark after it, which
  stays outside the `<label>` (`toggletip.css`).
- When unavailable, the reason's description, polite region and tooltip, after the `<label>`, never inside it
  (`decisions/0038`).

## States

Rest, hover, focus and disabled are the contract's [States](../component-contract.md#states), and what a
field's label and its mark do is under [Fields](../component-contract.md#fields). Its own:

- **Checked** (`:checked`): the box in the primary action's fill, with the mark.
- **Mixed** (`:indeterminate`): the same fill, with a bar for a mark.
- **Unavailable** (`aria-disabled="true"`): it looks as a disabled one does, keeps its mark and its Tab stop, and its
  box's border stays visible; it says why (see [Unavailable, with a reason](unavailable-with-a-reason.md)).
- **Forced colours:** the mark in the system's text colour, and a disabled or unavailable one's box and mark in
  `GrayText`.

The Checkbox block on the Components page shows unchecked, checked and mixed in each state; the "Unavailable,
with a reason" block shows an unavailable one, and Toggletip one with a mark.

## Keyboard

The native checkbox:

| Key | Does |
| --- | --- |
| Tab | Reaches the box |
| Space | Sets or clears it |

An unavailable one keeps its Tab stop; Space and a press only say why, and the box stays as it was, mixed
included.

## Assistive technology

- **Role and name:** checkbox, named by the label's text. A toggletip's mark is beside the `<label>`, so it is
  not part of the name.
- **State:** checked, not checked, or mixed (`indeterminate`); `aria-disabled` when unavailable.
- **Description:** an unavailable one's reason, which a press also puts in a polite region.
- **Checked so far:** the unavailable checkbox's name, description and region in jsdom, and its keys in Chromium
  in the browser checks; axe runs on the Components page. No real screen reader has heard it
  ([screen-reader-passes.md](../screen-reader-passes.md)).

## Plain HTML

```html
<label class="datum-checkbox"><input type="checkbox" checked><span>Snap to grid</span></label>
```

Set a mixed one's `indeterminate` from script. The recipe, with an unavailable one and its reason, is the header
of `packages/css/src/components/checkbox/checkbox.css`; `packages/css/examples/vanilla.html` has the layer
checkboxes of a map, one of them unavailable.

## React

`Checkbox`, from `@assurance-forge/datum-react`:

| Prop | What it changes |
| --- | --- |
| `label` | The text after the box, and its name |
| `indeterminate` | Mixed |
| `toggletip` | A `Toggletip` after the label, outside it |
| `unavailable`, `reason` | Focusable but unavailable, and why |

```tsx
<Checkbox label="Show lanes" defaultChecked />
<Checkbox label="Snap to grid" unavailable reason="Snapping needs a validated map" />
```

An unavailable `Checkbox` with no `reason` and no description warns in development.

## Records

- `decisions/0038`: an unavailable control says why; for a checkbox, the press is cancelled on its label.
- No decision of its own: its look follows the contract's states.
