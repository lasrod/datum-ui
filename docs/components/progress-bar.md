# Progress bar

How far a long operation has got, with its value always in text as well as a fill. For the stages of an operation,
use steps; for a state with no amount, a status; in a status-bar button, the button's own bare track.

## Anatomy

- `.datum-progress`: the `role="progressbar"`, named by its label, with `aria-valuenow`, `-min`, `-max` and
  `-valuetext`.
- `.datum-progress-label`: what is in progress, always seen.
- `.datum-progress-value`: the value as text; a hidden `.datum-progress-value-sizer` in it keeps the room of its
  longest text.
- `.datum-progress-track` with `.datum-progress-fill` in it, its width `--datum-progress`.
- `.datum-progress-detail`: a second line, the step, a file or what failed, linked by `aria-describedby`.

## States

What a progress bar shows and says is the contract's [Progress](../component-contract.md#progress) section; inline
on a status bar, [Status bar](../component-contract.md#status-bar) too. Its states:

- **Determinate:** the fill to the value, the value as a percentage or `valueLabel` ("2 of 5").
- **Indeterminate** (`data-indeterminate`): a third of the track travels along it, and the value text says
  "Loading" or the product's words. With reduced motion it stops, as an even dimmed fill.
- **Failed** (`data-tone="error"`): the fill stays where it stopped in `status.error`, with a detail that starts
  with a text prefix.
- **Inline** (`data-inline`): label, track and value on one row, the track a 1px rail with the fill on it, and no
  detail (`decisions/0037`).
- **Forced colours:** the track outlined in `CanvasText`, the fill `Highlight`.

The Progress bar block on the Components page shows started, partway, complete, steps as the value, indeterminate,
failed and inline bars; Inline progress on the frame shows the inline form on the status bar's frame. The geodata
viewer screen has one in its status bar, and the Studio start-up panel (a screen and a composition) a block one.

## Keyboard

None: a progress bar takes no focus. Where focus is while it runs is the product's.

## Assistive technology

- **Role and name:** a progressbar named by its label, with its value text ("45%", "2 of 5").
- **Description:** the detail, and "Loading" while indeterminate, since a progressbar's children are not read.
- **Changes:** the bar itself says nothing as it moves; a step or a failure is the product's to say in a polite
  region ([Progress](../component-contract.md#progress)).
- **Checked so far:** in jsdom, the value and value label, the linked detail, no value while indeterminate, and the
  sizer hidden from assistive technology (`ProgressBar.test.tsx`). In Chromium, `interact.mjs` measures the reserved
  value's width and the rail on the frame, and axe runs on the Components page. No real screen reader has heard it
  ([screen-reader-passes.md](../screen-reader-passes.md)).

## Plain HTML

```html
<div class="datum-progress" role="progressbar" aria-labelledby="p-label"
  aria-valuenow="45" aria-valuemin="0" aria-valuemax="100" aria-valuetext="45%" aria-describedby="p-detail">
  <span class="datum-progress-label" id="p-label">Loading road network</span>
  <span class="datum-progress-value">45%</span>
  <span class="datum-progress-track"><span class="datum-progress-fill" style="--datum-progress: 45%"></span></span>
  <span class="datum-progress-detail" id="p-detail">Step 2 of 5</span>
</div>
```

The recipe, with the indeterminate, failed, inline and reserved forms, is the header of
`packages/css/src/components/progress-bar/progress-bar.css`; `packages/css/examples/vanilla.html` has an inline
one with a sizer.

## React

`ProgressBar`, from `@assurance-forge/datum-react`:

| Prop | What it changes |
| --- | --- |
| `label` | What is in progress, and the bar's name |
| `value`, `minValue`, `maxValue` | The fill and the value; 0 to 100 by default |
| `valueLabel`, `longestValueLabel` | The value's text, read too; the longest text, whose room is kept |
| `indeterminate`, `indeterminateLabel` | No measurable value; its words, "Loading" by default (copy) |
| `detail` | The second line, and the description |
| `tone` | `error`: failed |
| `inline` | One row, for a status bar or a table cell; no detail |

```tsx
<ProgressBar label="Loading road network" value={45} detail="Step 3 of 5 · road_0412.xodr" />
<ProgressBar inline label="Tiles" value={182} maxValue={240} valueLabel="182 of 240" longestValueLabel="240 of 240" />
```

## Records

- `decisions/0037`: inline progress is a rail on the frame, and a value keeps the room of its longest text (#49,
  #52).
- Open: the `blue` palette's chart series 1 beside a progress bar (`decisions/0063`), and NVDA and VoiceOver on
  progress (`docs/backlog.md`).
