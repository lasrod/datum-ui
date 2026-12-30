# Button

A command the person runs now. For a choice among options, use a segmented control, tabs or a select. A toggle
that stays on is a button with `pressed`.

## Anatomy

- `.datum-button`: the `<button>`, with `data-variant` (`primary`, `ghost`, `danger`; none is secondary).
- An icon, before the label. `data-icon-only` when the icon is the whole button.
- The label: the button's accessible name. On one line, unless `data-wrap` lets it break.
- After the label, a menu button's chevron, drawn by the CSS from `aria-haspopup` (`decisions/0070`).
- During loading, a spinner in the label's place, in the same width (`decisions/0062`).
- When unavailable, a description, a polite region and a tooltip, all after the button, never inside it
  (`decisions/0038`).

## States

Rest, hover, pressed, focus and disabled, as the contract's [States](../component-contract.md#states) give them.
The contract's [Emphasis](../component-contract.md#emphasis) section covers the variants: at most one primary
per task group. Its own states:

- **Toggle on** (`aria-pressed="true"`): the selected look, not the action fill.
- **Loading** (`aria-busy`): the spinner after 300 ms, in the same width; clicks are ignored.
- **Unavailable** (`aria-disabled`): it keeps its Tab stop, and says why on hover, focus and a press.
- **Pressed**, primary: well past hover, the same way, darker in light and paler in dark (`decisions/0088`).
- **Wrapped** (`data-wrap`): for text the product does not write, such as a chosen module's name. It breaks between
  words, or inside one that is too long, and the button grows in height, never past what holds it. One line is as high
  as any button. Beside other buttons in a row it gives way first, down to a few letters, so a row of them needs
  `flex-wrap`. In plain HTML, text with an element in it, such as a `<mark>`, goes in one `<span>`. Write other labels
  short instead.
- **Menu open** (`aria-expanded="true"` on a menu button): the pressed surface. The chevron does not turn.

The Button block on the Components page shows every state in a matrix.

## Keyboard

The native `<button>`: Enter and Space press it, and Tab reaches it. An unavailable button keeps its Tab stop,
and a press only says why. Escape closes an open reason first, before anything that holds the button. A menu
button follows the APG menu button pattern (Enter, Space or ↓ opens the menu; see Menu).

## Assistive technology

- **Role:** button. Its name is the label, or `aria-label` when it is icon-only (required).
- **States:** `aria-pressed` for a toggle, `aria-busy` while loading, `aria-disabled` when unavailable. A menu
  button has `aria-haspopup` and `aria-expanded`.
- **Unavailable:** the reason is its description, so Tab reads its name, role, unavailable, then the reason. A
  press puts the reason in a polite region.
- **Checked so far:** Chromium's accessibility tree, axe and jsdom only. No real screen reader has heard it.

## Plain HTML

```html
<button class="datum-button">Apply</button>
<button class="datum-button" data-variant="primary">Run</button>
<button class="datum-button" aria-pressed="true">Snap</button>
<button class="datum-button" aria-haspopup="menu" aria-expanded="false">Repair</button>
```

The full recipe, with loading and an unavailable button's reason, is the header of
`packages/css/src/components/button/button.css`; `packages/css/examples/vanilla.html` uses it.

## React

`Button`, from `@assurance-forge/datum-react`:

| Prop | What it changes |
| --- | --- |
| `variant` | `secondary` (default), `primary`, `ghost`, `danger` |
| `icon`, `iconOnly` | An icon before the label; with `iconOnly`, `aria-label` is required |
| `wrap` | The label may take more lines |
| `pressed` | A toggle's state |
| `loading` | Busy: ignores clicks, the spinner after 300 ms |
| `unavailable`, `reason` | Focusable but unavailable, and why |

```tsx
<Button variant="primary" onClick={run}>Run</Button>
<Button unavailable reason="Nothing to undo">Undo</Button>
```

## Records

- `wrap` came with Assurance Forge's filters (#422).
- `decisions/0070`: a menu button's chevron at its end (#281).
- `decisions/0062`: a loading button keeps its width.
- `decisions/0038`: an unavailable control says why.
- `decisions/0007`: emphasis and separators.
