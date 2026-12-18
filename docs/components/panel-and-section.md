# Panel and section

A panel is a docked region: a header with its title and actions, a body that scrolls and a footer that stays. A
section is a collapsible group inside it; parts that do not collapse have a subheading instead. For views that take
turns in one place, use tabs; for docking and resizing panels, the workspace.

## Anatomy

- `.datum-panel`: a `<section>` named by its title (`aria-labelledby`), a block of `surface.panel` with the structural
  radius.
- `.datum-panel-header`: `.datum-panel-title`, a heading at prose size, or a [subject](subject-commit-and-reference.md)
  with its kind; then `.datum-panel-actions`. No rule under it.
- `.datum-panel-body`: scrolls, and is an inline-size container, so what is in it can follow the panel's width.
- `.datum-panel-footer`: optional, never scrolls, with a rule above it.
- `.datum-section`: a native `<details>` with `summary.datum-section-header`; or, when its title has a toggletip,
  `.datum-section-header-row` holding a `h3.datum-section-title` with an empty `button.datum-section-header`, and
  `.datum-section-header-text` with the title and the mark over it (`decisions/0041`). Then `.datum-section-body`.
- `.datum-subheading`: a heading between parts that do not collapse, at a section header's size and weight; after
  the first, a rule with space above it (`decisions/0059`).

## States

The panel has none of its own. A section header has rest, hover (`surface.hover`), focus (the ring inside it), open
and closed (the drawn chevron turns, mirrored right to left, #300), as the contract's
[States](../component-contract.md#states) give them. Closed, the body is `hidden="until-found"`. The mark beside a
title keeps its own states; hovering it does not light the header. A later section owns the rule between two. The
type anchors and the frame's 12px inset are in [Geometry](../component-contract.md#geometry); the rest is the
contract's [Panels](../component-contract.md#panels).

The Panel and section block on the Components page has a section in default, hover and focus; a section with a mark
in every state of its header and its mark, with a long title; two panels with sections, a footer and a long subject;
and subheadings.

## Keyboard

A section follows the WAI-ARIA APG accordion; the contract's [Keyboard](../component-contract.md#keyboard) table
has the row. A panel takes no focus of its own.

| Key | Does |
| --- | --- |
| Tab | The section header, then its mark, then the body |
| Enter, Space on the header | Close or open it |
| Enter, Space on the mark | Open the mark's text; never toggles the section |

The browser's find in page opens a closed section that holds what it found.

## Assistive technology

- **Panel:** a `region` named by its title, a heading at `level` (2 by default).
- **Section:** a heading, one level below the panel's or the outer section's, holding a button named by the title
  alone, with `aria-expanded` and `aria-controls`; the mark is outside both and named by its own label.
- **A section's title** is heard as the label of that button, so it is a noun phrase, never an imperative
  ([Panels](../component-contract.md#panels), #304).
- **Checked so far:** in jsdom, the heading and its button named by the title alone; toggling by click, Enter and
  Space with the body hidden until found; find in page opening it; the mark that never toggles and the Tab order;
  a controlled section; the level from the panel or section it is in (`Section.test.tsx`). In Chromium, the browser
  checks read the name, `expanded` and the level 3 heading from Chromium's own accessibility tree; the Tab order,
  the keys, a press on the title or the row's end, the mark's hit area after the title, hover, the chevron right to
  left, the title where a summary puts it at compact and touch density, the mark after the last word of a wrapped
  Japanese title; and subheadings' rules and space, in a page, a dialog and a `<section>`
  (`panel-and-section.checks.mjs`). In `vanilla.html` the plain-HTML section is a level 3 heading holding a button
  named by its title, its mark opens without closing it, and Tab goes on from a closed one. axe runs on the Components
  page. No real screen reader has heard it ([screen-reader-passes.md](../screen-reader-passes.md)).

## Plain HTML

```html
<section class="datum-panel" aria-labelledby="insp-title">
  <header class="datum-panel-header">
    <h2 id="insp-title" class="datum-panel-title">Inspector</h2>
  </header>
  <div class="datum-panel-body">
    <details class="datum-section" open>
      <summary class="datum-section-header">Lane</summary>
      <div class="datum-section-body">…</div>
    </details>
  </div>
</section>
```

The button form of a section, which a title with a toggletip needs, and a subheading are in the header and the
comments of `packages/css/src/components/panel-and-section/panel-and-section.css`; the page toggles the button form
itself. `packages/css/examples/vanilla.html` has both forms, with their script, and subheadings;
`packages/css/examples/workspace.html` has panels in a workspace.

## React

`Panel` and `Section`, from `@assurance-forge/datum-react`:

| Prop | What it changes |
| --- | --- |
| `Panel` `title`, `actions`, `footer` | The heading, the header's actions, the footer that stays |
| `Panel` `level` | The title's heading level, 2 to 4, so the panel fits the page's outline |
| `Panel` `bodyClassName` | A class on the body |
| `Section` `title`, `toggletip` | The heading's text; a `Toggletip` after its last word, beside the heading |
| `Section` `defaultOpen`, `open`, `onOpenChange` | Open at first; or open as the product keeps it, and told of a press or a find |
| `Section` `level` | The heading's level; one below the panel's or the outer section's by default |

```tsx
<Panel title={<Subject name="Ego vehicle" kind="Vehicle" />} footer={<CommitBar … />}>
  <Section title="Requested behaviour" toggletip={<Toggletip label="More information: Requested behaviour">…</Toggletip>}>
    …
  </Section>
</Panel>
```

A subheading has no component: it is the class on the page's own heading.

## Records

- `decisions/0059`: subheadings between parts that do not collapse.
- `decisions/0041`: a section is a heading and a disclosure button, so its title can have a toggletip.
- `decisions/0018`: blocks on a frame, and one type anchor per region.
- #300 a right-to-left section's chevron; #162 subheadings; #56 a toggletip after a section's title.
