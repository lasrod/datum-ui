# Steps

The stages of a long operation, such as a start-up, an import or an export, each with its state as a shape and a
word. It is a list, not a wizard: for moving between pages of a task, use tabs or the product's own navigation; for
how far one stage has got, a progress bar beside it.

## Anatomy

- `ol.datum-steps`: the list, `role="list"` (Safari drops a list's role with `list-style: none`), named by
  `aria-label`.
- `li.datum-step`: each stage, with its state in `data-state`.
- `.datum-step-name`: the stage's name, which takes the room and may wrap.
- `.datum-status`: the state's shape and word, in a column every step shares (see Status).

## States

What steps show is the contract's [Progress](../component-contract.md#progress) section; each state's shape and
colour are a status's (`.datum-status` with its `data-tone`). A step's states:

| `data-state` | Status tone | Word (English default) | Text |
| --- | --- | --- | --- |
| `done` | success | Done | secondary |
| `current` | info | In progress | primary, `aria-current="step"` |
| `waiting` | neutral | Waiting | secondary |
| `failed` | error | Failed | primary, `aria-current="step"` |
| `skipped` | neutral | Not run (an earlier step failed) | secondary |

A step has no hover, focus, pressed or selected state. The Steps block on the Components page shows a list
running, failed and complete; the Studio start-up panel (a screen and a composition) uses it under its progress bar.

## Keyboard

None: a list of states, which takes no focus.

## Assistive technology

- **Role and name:** a list named by its `aria-label`; each item is the step's name, then its state's word.
- **Current:** the current or failed step has `aria-current="step"`.
- **Changes:** the list says nothing as a state changes; a step's change is the product's to say in a polite region
  ([Progress](../component-contract.md#progress)).
- **Checked so far:** in jsdom, `aria-current` and a word for each state (`Steps.test.tsx`); axe runs on the
  Components page in Chromium. No browser check measures it, and no real screen reader has heard it
  ([screen-reader-passes.md](../screen-reader-passes.md)).

## Plain HTML

```html
<ol class="datum-steps" role="list" aria-label="Import">
  <li class="datum-step" data-state="done">
    <span class="datum-step-name">Read file</span>
    <span class="datum-status" data-tone="success">Done</span>
  </li>
  <li class="datum-step" data-state="current" aria-current="step">
    <span class="datum-step-name">Validate geometry</span>
    <span class="datum-status" data-tone="info">In progress</span>
  </li>
</ol>
```

The recipe is the header of `packages/css/src/components/steps/steps.css`. `packages/css/examples/vanilla.html`
has no steps yet.

## React

`Steps`, from `@assurance-forge/datum-react`, with the type `StepState`:

| Prop | What it changes |
| --- | --- |
| `steps` | Each stage's `label` and `state` |
| `stateLabels` | The word for each state (copy), English by default |
| `aria-label` | The list's name |

```tsx
<Steps aria-label="Import" steps={[{ label: 'Read file', state: 'done' }, { label: 'Write map', state: 'current' }]} />
```

## Records

No decision of its own: it follows the contract's [Progress](../component-contract.md#progress) and the status's
shape plus word.
