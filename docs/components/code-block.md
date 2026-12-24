# Code block

A command or a configuration to read and copy, not to edit. For one value among others, use a read-only field with
`mono`; for text to edit, a field with `multiline`; for a long text to read, such as a licence, a
[Document block](document-block.md).

## Anatomy

- `.datum-field`: the block and its label, as a field holds a control.
- `.datum-field-label`: the label above it, a `<span>`; `.datum-visually-hidden` in its place where it is hidden.
- `pre.datum-code-block`: the box, a `role="group"` named by the label, one Tab stop, `dir="ltr"` and
  `translate="no"`.
- `code`: the text, as given, as wide as its longest line.
- Under it, the product's own: a `.datum-action-row` with a Copy `.datum-button` and a `.datum-action-result` beside
  it (`decisions/0060`).

## States

Rest and focus are the contract's [States](../component-contract.md#states); what a code block holds and does is
its [Code block](../component-contract.md#code-block) section, and Copy's result is under
[Overlays](../component-contract.md#overlays). Its own:

- **Fits:** no scrollbar; one line is one control tall.
- **Goes on:** a thin scrollbar under the text, its thumb in `line.control`; the box never widens what holds it.
- **Focus:** the focus ring on the box, whether it scrolls or not.

It has no hover, pressed, selected or disabled state. The Code block block on the Components page shows a text
that fits, one that goes on, several lines and a Japanese path, at rest and focused, and one with its Copy; the
diagram workspace composition's "Connect an agent…" dialog has two, each with its Copy.

## Keyboard

No APG pattern: a scrolled region that takes the focus, so the keyboard can scroll it (WCAG 2.1.1).

| Key | Does |
| --- | --- |
| Tab | Reaches the box, then goes on to Copy |
| ← → | Scroll it sideways, the browser's own |

Nothing in it is edited or selected by key; focus stays on the box.

## Assistive technology

- **Role and name:** a group named by its label, hidden or not; the text is read as given, from the left.
- **Copy:** the product's button, named for which block where there are several; its result is said in its polite
  region.
- **Checked so far:** in jsdom, the role, name, text, direction, `translate` and the one Tab stop
  (`CodeBlock.test.tsx`). In Chromium, the browser checks (`code-block.checks.mjs`) measure its height and face,
  scroll it with the arrow keys, find that it never widens what holds it, in a dialog at 320px in Japanese too, and
  read what Copy puts on the clipboard; axe runs on the Components page. No real screen reader has heard it
  ([screen-reader-passes.md](../screen-reader-passes.md)).

## Plain HTML

```html
<div class="datum-field">
  <span class="datum-field-label" id="c-label">Command for Claude Code</span>
  <pre class="datum-code-block" role="group" tabindex="0" aria-labelledby="c-label" dir="ltr" translate="no"><code
    >claude mcp add …</code></pre>
</div>
<div class="datum-action-row">
  <button type="button" class="datum-button" aria-label="Copy command for Claude Code">Copy</button>
  <span class="datum-action-result" role="status"></span>
</div>
```

The page copies its own string, not the text shown. The recipe is the header of
`packages/css/src/components/code-block/code-block.css`; `packages/css/examples/vanilla.html` has one.

## React

`CodeBlock`, from `@assurance-forge/datum-react`. Copy is the product's `Button`, under it:

| Prop | What it changes |
| --- | --- |
| `label`, `hideLabel` | The block's name, above it; hidden, it stays the name |
| `children` | The code, a string with its line breaks |

```tsx
<CodeBlock label="Command for Claude Code">{command}</CodeBlock>
<div className="datum-action-row">
  <Button onClick={() => copy(command)}>Copy</Button>
</div>
```

## Records

- `decisions/0061`: a read-only code block (#160).
- `decisions/0060`: Copy's result, beside its button.
