# Unavailable, with a reason

A control that cannot act now but will be able to, which keeps its Tab stop and says why. For a control that
cannot become available here, use `disabled`, which is out of reach and says nothing.

## Anatomy

It is not an element of its own: a state of a button, a status-bar button, a checkbox, a segment, a choice field,
a field's action or a menu item, with three parts after the control, never inside it or its `<label>`. A table row
takes it too, with the table's own tooltip and a `hidden` description ([table.md](table.md), `decisions/0071`):

- The control, with `aria-disabled="true"` and `aria-describedby` naming the reason.
- `.datum-visually-hidden` with the reason: the control's description, in the page from the start.
- `.datum-visually-hidden` with `role="status"`: a polite region, empty until a press.
- `.datum-tooltip[data-reason]`: the tooltip surface, hidden from assistive technology. A menu item's shows
  beside the menu instead.

## States

The look is the contract's disabled ([States](../component-contract.md#states)), except that an unavailable
button and checkbox keep a border that can be seen; a checkbox keeps its mark. When the reason shows, and what
closes it, is in [Overlays](../component-contract.md#overlays); the rule to use it rather than `disabled` is in
[Editing](../component-contract.md#editing). Its own states:

- **Closed**: the reason is only the description.
- **Open**: on the tooltip surface after the pointer rests 300 ms, or on keyboard focus.
- **Pinned**: after a click, Enter, Space or a tap, which does nothing else; the reason is also said in the region.

One tip is open at a time, toggletips included. The "Unavailable, with a reason" block on the Components page
shows buttons, a status-bar button and a checkbox in each state, with a disabled one last; Menu and Context menu
show the menu item.

## Keyboard

The control's own keys, with the press cancelled:

| Key | Does |
| --- | --- |
| Tab | Reaches the control, and opens the reason |
| Enter, Space | Pins the reason and says it in the region; nothing else happens |
| Escape | Closes the reason and goes no further, so a dialog or menu that holds the control stays open |

Focus stays on the control throughout. In a menu, an arrow key moves on and closes the reason, and the next
Escape closes the menu. A control that becomes unavailable while it has keyboard focus opens its reason and says
it (#288).

## Assistive technology

- **Role and name:** the control's own; the reason is not part of the name.
- **State:** `aria-disabled`, so it is read as unavailable.
- **Description:** the reason, so arriving by Tab reads name, role, unavailable, reason.
- **Live region:** a press puts the reason in the polite region as a new element, since a description is not
  read again; closing empties it. The tooltip surface is hidden from assistive technology.
- **Checked so far:** Chromium's accessibility tree (button, checkbox and menu item), axe and jsdom only. No real
  screen reader has heard it; what to listen for is in [screen-reader-passes.md](../screen-reader-passes.md).

## Plain HTML

```html
<button class="datum-button" aria-disabled="true" aria-describedby="run-why">Run on device</button>
<span class="datum-visually-hidden" id="run-why">Connect a runtime first</span>
<span class="datum-visually-hidden" role="status"></span>
<div class="datum-tooltip" popover="manual" aria-hidden="true">Connect a runtime first</div>
```

The page cancels the press, fills the region and places the surface; one surface serves the page. The recipe is
the header of `packages/css/src/components/button/button.css`, a menu item's is in `packages/css/src/components/menu/menu.css`,
and `packages/css/examples/vanilla.html` has a button and a checkbox with a script that does this
(`#reason-tip`).

## React

No export of its own: the components that can be unavailable take it as props.

| Component | Props |
| --- | --- |
| `Button`, `StatusBarButton`, `Checkbox`, `ChoiceField`, `FieldAction`, `MenuItem` | `unavailable`, `reason` |
| A `SegmentedControl` option | `unavailable`, whose value is the reason |
| A `Table` row | `unavailable` on the table, a function of the row that gives its reason |

```tsx
<Button unavailable={!canUndo} reason="Nothing to undo">Undo</Button>
```

An unavailable `Button`, `StatusBarButton` or `Checkbox` with no `reason` and no description warns in development.

## Records

- `decisions/0038`: an unavailable control says why, and one tip is open at a time.
- #288: a control that becomes unavailable under focus says nothing if focus has moved on.
- #152: Escape is heard from the moment the reason is drawn.
