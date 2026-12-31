# Status-bar button

A standing state in the status bar that opens the panel or popover holding it, with an optional count. A state
that only says is a [status](status.md); what just happened is the [status-bar message](status-bar-message.md).

## Anatomy

- `.datum-statusbar-button`: a native `<button>`, at least 24 by 24px, in the bar's type. A label that wraps takes a 24px
  row for each line, with the tone's shape on the first (#382).
- `data-tone` (`warning`, `error`, `success`): the status glyph inside the target, as the first 8px of its content (`error`: 10px);
  neutral draws none.
- `.datum-statusbar-button-label`: the label, the state in words, underlined.
- With a count: a `.datum-progress-track` rail (`progress-bar.css`), hidden from assistive technology, then
  `.datum-statusbar-button-count`, which holds the count and, unseen, `.datum-statusbar-button-sizer` with its
  longest text.
- When unavailable with a reason: a description, a polite region and a tooltip after the button, as an
  [unavailable button](unavailable-with-a-reason.md)'s.

## States

The contract's [Status bar](../component-contract.md#status-bar) section has each look; the states it follows are
[States](../component-contract.md#states). In short:

- **Rest:** a 1px `line.control` line under the label only.
- **Hover, pressed:** the line takes the text's colour; the surfaces barely differ from the frame.
- **Focus:** the ring, inside the target.
- **Open** (`aria-expanded="true"`): the selection family's 1px edge on the block end, on `surface.hover`, in place
  of the line; focused, the edge shows just inside the ring.
- **Unavailable** (`aria-disabled="true"`): `text.disabled` for the words, glyph and fill, `line.divider` for the
  rail and the line; it stays in the Tab order.
- **Forced colours:** the glyph in `ButtonText`, the open edge in `Highlight`, an unavailable one in `GrayText`.

The Status-bar button block on the Components page has every tone and count in default, hover, pressed, focus,
open, open and hovered, open and focused, and unavailable, and a working bar whose count changes.

## Keyboard

A native button; the contract's [Keyboard](../component-contract.md#keyboard) table has the row.

| Key | Does |
| --- | --- |
| Tab | Reaches it, one stop each |
| Enter, Space | Open its panel or popover; unavailable, says why and does nothing else |
| Escape (in its popover) | Closes the popover; the focus returns to the button |

## Assistive technology

- **Role and name:** `button`, named by its label and, with `progress`, the count: "Review R2 3 of 5 checked". The
  glyph and its colour are not in the accessibility tree, so the label says the condition.
- **States:** `aria-expanded` when it opens something; `aria-disabled` when unavailable, with the reason as its
  description.
- **A changed count** is not announced by the button: say it in the bar's message, on the person's action or at a
  milestone.
- **Checked so far:** in jsdom, the name, the tone as an attribute with no glyph element, the count in the name with
  the track and the reserved text hidden, the fill's bounds, button props passed through, an unavailable press and
  `aria-expanded` with a popover and focus back on Escape (`StatusBarButton.test.tsx`). In Chromium, the browser
  checks measure the same width at every count, the line and edge in each state, 24px at touch density and the
  unavailable rail, open the popover with Enter and close it with Escape (the status-bar section of
  `interact.mjs`); in `vanilla.html` the plain-HTML button's count is in its name with the track hidden and no role, and it is
  expanded while its popover is open and takes the focus back;
  axe runs on the Components page. No real screen reader has heard it
  ([screen-reader-passes.md](../screen-reader-passes.md)).

## Plain HTML

```html
<button type="button" class="datum-statusbar-button" data-tone="warning" aria-expanded="false">
  <span class="datum-statusbar-button-label">Review R3 stalled: agent quiet 4 min</span>
</button>
```

The recipe, with a count, is the header of `packages/css/src/components/status-bar-button/status-bar-button.css`;
`packages/css/examples/vanilla.html` has two in its status bar, with their popovers.

## React

`StatusBarButton`, from `@assurance-forge/datum-react`; its other props go to the `<button>`:

| Prop | What it changes |
| --- | --- |
| `children` | The label: the condition in words |
| `tone` | `warning`, `error`, `success` or `neutral`: the glyph and its colour |
| `progress` | `value`, `max`, `valueLabel` and `longestValueLabel`: the rail and the count, part of the name |
| `unavailable`, `reason` | In reach but inert, and why (`decisions/0038`) |

```tsx
<Popover label="Review R2" placement="top start"
  trigger={<StatusBarButton progress={{ value: 3, max: 5, valueLabel: '3 of 5 checked', longestValueLabel: '5 of 5 checked' }}>Review R2</StatusBarButton>}>
  …
</Popover>
```

## Records

- `decisions/0038`: an unavailable status-bar button says why; its tip opens above the bar.
- `decisions/0037`: the status-bar button and its inline progress.
- #47 an unavailable status-bar button.
