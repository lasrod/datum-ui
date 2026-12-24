# Disclosure list

A list where each item unfolds, such as the licence of each component a product uses. For a part of a page or panel that
can be put away, use a [Section](panel-and-section.md); for a list whose items run something, a [List](list.md) with
`onAction`.

## Anatomy

- `ul.datum-disclosure-list`: the list, with a name. Its rows reach 8px past the text around it on each side, so what
  holds it needs at least 8px of inline padding.
- `details.datum-disclosure`: an item, in an `<li>`.
- `summary.datum-disclosure-header`: its row, with a drawn chevron. Nothing interactive goes in it.
- `.datum-disclosure-label`, `.datum-disclosure-meta`: its name, and what it carries, at the row's end.
- `.datum-disclosure-body`: what it opens, as wide as the row's text.

## States

Rest, hover and focus are the contract's [States](../component-contract.md#states). Its own:

- **Closed:** the chevron points to the inline end.
- **Open:** the chevron points down, and the body is under the row.
- **Narrow:** the meta wraps first, between its words, then the name.

It has no selected or disabled state. The Disclosure list block on the Components page shows each, a list under a
`Section`'s title and a narrow one; the diagram workspace's About dialog has 80 under a filter.

## Keyboard

The WAI-ARIA APG disclosure, by the browser's own `<details>`.

| Key | Does |
| --- | --- |
| Tab | Goes to the next row, or into an open one |
| Enter, Space | Opens or closes the row |

## Assistive technology

- **Role and name:** a list named by its label, and in it each row, named by its label and then its meta, collapsed or
  expanded. A row is no heading.
- **Checked so far:** in jsdom, the list's name, a row's words, both kinds of state and what find in page does
  (`DisclosureList.test.tsx`). In Chromium, Firefox and WebKit, the browser checks (`disclosure-list.checks.mjs`) measure a
  row at two densities and right to left, open and close it by key, and go through the About dialog; axe runs on
  the Components page. No real screen reader has heard it ([screen-reader-passes.md](../screen-reader-passes.md)).

## Plain HTML

```html
<ul class="datum-disclosure-list" role="list" aria-label="Components">
  <li><details class="datum-disclosure">
    <summary class="datum-disclosure-header"><span class="datum-disclosure-label">abseil-cpp</span>
      <span class="datum-disclosure-meta">Apache-2.0</span></summary>
    <div class="datum-disclosure-body">…</div>
  </details></li>
</ul>
```

It needs no script. The recipe is the header of `packages/css/src/components/disclosure-list/disclosure-list.css`;
`packages/css/examples/vanilla.html` has one.

## React

`DisclosureList` and `Disclosure`, from `@assurance-forge/datum-react`:

| Prop | What it changes |
| --- | --- |
| `DisclosureList` `label` | The list's name |
| `label`, `meta` | A row's name, and what it carries |
| `defaultOpen` | Open at first |
| `open`, `onOpenChange` | Whether it is open, where the product keeps the state |
| `children` | What it opens |

```tsx
<DisclosureList label="Components">
  <Disclosure label="zlib" meta="Zlib">
    <DocumentBlock label="Licence of zlib" hideLabel language="en">{text}</DocumentBlock>
  </Disclosure>
</DisclosureList>
```

## Records

- `decisions/0078`: a list whose items unfold (#339).
