# Document block

A long text to read, such as a licence, as it was given. For a command, a configuration or a table drawn with spaces,
use a [Code block](code-block.md), whose lines never wrap; for text to edit, a field with `multiline`.

## Anatomy

- `.datum-field`: the block and its label, as a field holds a control.
- `.datum-field-label`: the label above it, a `<span>`; `.datum-visually-hidden` in its place where it is hidden.
- `.datum-document-block`: the box, a `role="group"` named by the label, one Tab stop, with the text's `lang` and `dir`,
  and `translate="no"`.

## States

Rest and focus are the contract's [States](../component-contract.md#states); the rules are its
[Document block](../component-contract.md#document-block) section. Its own:

- **Fits:** as tall as its text.
- **Scrolls:** past 16 lines, or `maxRows`, and never taller than 60% of the window; a thin scrollbar, its thumb in
  `line.control`.
- **Whole** (`data-whole`): no limit, and no Tab stop.

It has no hover, pressed, selected or disabled state. The Document block block on the Components page shows a text that
fits, one that scrolls, Japanese, six lines and no limit; the diagram workspace's About dialog has one in each row.

## Keyboard

No APG pattern: a scrolled region that takes the focus, so the keyboard can scroll it (WCAG 2.1.1).

| Key | Does |
| --- | --- |
| Tab | Reaches the box, then goes on |
| ↑ ↓, PageUp, PageDown, Home, End | Scroll it, the browser's own |

## Assistive technology

- **Role and name:** a group named by its label, hidden or not; the text is read as given, in its own language.
- **Checked so far:** in jsdom, the role, name, text, language, direction, `translate` and the Tab stop
  (`DocumentBlock.test.tsx`). In Chromium, Firefox and WebKit, the browser checks (`document-block.checks.mjs`) find that
  nothing scrolls sideways at 320px, count its lines, and scroll it with the arrow keys; axe runs on the Components page. No
  real screen reader has heard it ([screen-reader-passes.md](../screen-reader-passes.md)).

## Plain HTML

```html
<div class="datum-field">
  <span class="datum-field-label" id="l-label">Licence text</span>
  <div class="datum-document-block" role="group" tabindex="0" aria-labelledby="l-label" lang="en" dir="ltr"
    translate="no">…</div>
</div>
```

`--datum-document-max-rows` on the box changes its 16 lines. The recipe is the header of
`packages/css/src/components/document-block/document-block.css`; `packages/css/examples/vanilla.html` has one.

## React

`DocumentBlock`, from `@assurance-forge/datum-react`:

| Prop | What it changes |
| --- | --- |
| `label`, `hideLabel` | The block's name, above it; hidden, it stays the name |
| `language`, `dir` | The text's own language and direction (`ltr`) |
| `maxRows` | How many lines before it scrolls (16); `null` for no limit |
| `children` | The text, a string with its line breaks |

```tsx
<DocumentBlock label="Licence of zlib" language="en">{text}</DocumentBlock>
```

## Records

- `decisions/0079`: a document to read (#339).
