# Status

A state in words with a shape, so it never rests on colour alone: "Saved", "2 warnings". It takes no focus. A state
that opens its panel is a [status-bar button](status-bar-button.md); what just happened in the status bar is its
[message](status-bar-message.md). The same element says what a button in a dialog did, beside it.

## Anatomy

- `.datum-status`: the words, after a glyph drawn by the CSS on its first line, in secondary text.
- `data-tone`: `success` (a circle), `warning` (a triangle), `error` (a circle with a cross
  cut out, `decisions/0097`), `info` (a bar); none is
  neutral (a square). Each but neutral takes its status colour.
- `.datum-action-row` and `.datum-action-result`: a button's row and its result beside it, a polite `role="status"`
  region in the page from the start; in a dialog's actions the result comes first, then the buttons in their row
  (`decisions/0060`).

## States

None of its own beyond its tone. A status that wraps keeps its glyph on its first line (#155); in Japanese it breaks
between phrases. In forced colours the glyph is `CanvasText`. The brand accent never means healthy. The contract
names where a status goes: [Status bar](../component-contract.md#status-bar) and, for a dialog's result,
[Overlays](../component-contract.md#overlays).

The Status block on the Components page has every tone, and every tone wrapped, in English and in Japanese; the
Dialog block has results beside a button and in a dialog's actions.

## Keyboard

None: it takes no focus.

## Assistive technology

- **Role and name:** none of its own; the words are read where they are. The glyph is not in the accessibility
  tree, so the words say the state.
- **A result beside a button:** the `.datum-action-result` region is polite and in the page from the start, empty;
  the same result twice is a new element in it (a new `key` on the `Status`).
- **Checked so far:** no unit test of its own; it is rendered in the tests of the components that hold it. In
  Chromium, the browser checks find the glyph on the first line of a wrapped status in every tone, and no line wider
  than its room, at compact and touch density; and a dialog's result region there from the start, a result of one
  line that moves nothing, the same result twice as a new element, and a long one wrapped inside the dialog
  (`status.checks.mjs`); axe runs on the Components page. No real screen reader has heard it
  ([screen-reader-passes.md](../screen-reader-passes.md)).

## Plain HTML

```html
<span class="datum-status" data-tone="warning">2 warnings</span>

<div class="datum-action-row">
  <button type="button" class="datum-button">Copy code</button>
  <span class="datum-action-result" role="status"><span class="datum-status" data-tone="success">Pairing code copied.</span></span>
</div>
```

The recipe is the header of `packages/css/src/components/status/status.css`, and the action row's comment in it;
`packages/css/examples/vanilla.html` has both.

## React

`Status`, from `@assurance-forge/datum-react`; its other props go to the `<span>`:

| Prop | What it changes |
| --- | --- |
| `tone` | `neutral`, `success`, `warning`, `error` or `info`: the glyph and its colour |

```tsx
<Status tone="success">Map validated</Status>
```

`Tone`, the type of `tone`, is exported too. A result beside a button is a `Status` in a `.datum-action-result` the
product renders.

## Records

- `decisions/0060`: a result said in a dialog, beside its button.
- #155 a wrapped status keeps its glyph on its first line; #126 Japanese breaks between phrases.
