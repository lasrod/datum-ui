# Toolbar

A row of commands for a region, in groups: one Tab stop for its buttons, arrow keys between them. For the
application's commands under titles, use a menu bar; for a choice among modes, a segmented control inside it.

## Anatomy

- `.datum-toolbar`: `role="toolbar"`, named by `aria-label`. It heads a block, on the block's surface; with
  `data-frame` it sits on the frame instead, as the project bar does (`decisions/0018`).
- `.datum-toolbar-group`: buttons and other controls 4px apart. Groups are separated by 12px of
  space, never a rule.
- `.datum-toolbar-label`: a group's label, in secondary metadata type. A group with one is a `role="group"`
  named by it (`aria-labelledby`); a group with no name has no role.
- `.datum-toolbar-spacer`: takes the room between groups, so the groups after it sit at the end.

## States

The toolbar has no state of its own: its buttons have theirs ([States](../component-contract.md#states)). When
the groups do not fit, whole groups wrap onto another row; it never hides a control behind a scroll
([Keyboard](../component-contract.md#keyboard), last paragraphs). Its geometry, the frame's 12px inset and no rule,
is in [Geometry](../component-contract.md#geometry).

The "Toolbar and status bar" block on the Components page has a toolbar with a labelled group, an unavailable
button, a pressed toggle and a primary button after a spacer.

## Keyboard

The WAI-ARIA toolbar pattern; the contract's [Keyboard](../component-contract.md#keyboard) table has the row.

| Key | Does |
| --- | --- |
| Tab | Reaches one button: the last one focused, else the first available, from the first Tab, before any arrow key |
| ← → | Move between its available buttons, mirrored right to left |
| Home, End | The first and the last button |

Only enabled `.datum-button`s are in the roving set. Other controls in it, such as a segmented control or a field,
keep their own keys and their own Tab stop.

## Assistive technology

- **Role and name:** `toolbar`, named by `label`; a named group (`aria-label`, or `aria-labelledby` its
  `.datum-toolbar-label`) a `group`, said as focus enters it; an unnamed group no role, as it would say only "group".
- **Checked so far:** in jsdom, one Tab stop from the start, arrow keys, the first available button, a tooltip
  wrapper that sets `tabindex`, returning to the last focused button and a button enabled after mount
  (`Toolbar.test.tsx`), and a group's role only with a name. In Chromium, the browser checks find one Tab stop in the Studio's project bar before any
  arrow key, move with an arrow and leave with Tab (`toolbar.checks.mjs`); axe runs on the Components page. No real
  screen reader has heard it ([screen-reader-passes.md](../screen-reader-passes.md)).

## Who does what

Where a rule has failed in use, the issue shows how.

| Rule | React | Plain HTML | Failed in | Held by |
| --- | --- | --- | --- | --- |
| The toolbar's name | the page, `label` | the page | | its type: `label` is required |
| A group's name, where it means something | the page | the page | | "makes a named group a group", `Toolbar.test.tsx` |
| One Tab stop, from the first Tab | the component | the page | | "is not fooled by a tooltip wrapper", `Toolbar.test.tsx`; `toolbar.checks.mjs` |
| Arrows, Home and End | the component | the page | | "keeps a single tab stop for its buttons", `Toolbar.test.tsx` |
| Keys of a field or a segmented control in it | that control | that control | | `toolbar.checks.mjs` |
| Which command is where, and what wraps | the page | the page | the Studio's playback strip, two rows at 1024px ([backlog.md](../backlog.md)) | |

## Plain HTML

```html
<div class="datum-toolbar" role="toolbar" aria-label="Scenario">
  <div class="datum-toolbar-group" role="group" aria-labelledby="playback-label">
    <span class="datum-toolbar-label" id="playback-label">Playback</span>
    <button type="button" class="datum-button" tabindex="0">Play</button>
    <button type="button" class="datum-button" tabindex="-1">Stop</button>
  </div>
  <div class="datum-toolbar-spacer"></div>
  <div class="datum-toolbar-group">…</div>
</div>
```

The roving Tab stop and the arrow keys are the page's. The recipe is the header of
`packages/css/src/components/toolbar/toolbar.css`; `packages/css/examples/workspace.html` has one.

## React

`Toolbar`, `ToolbarGroup` and `ToolbarSpacer`, from `@assurance-forge/datum-react`:

| Prop | What it changes |
| --- | --- |
| `Toolbar` `label` | Its name, required: a page usually has several toolbars |
| `Toolbar` `data-frame` | Passed through: it sits on the frame, not on a block |

```tsx
<Toolbar label="Scenario">
  <ToolbarGroup>
    <Button variant="ghost" iconOnly icon={<Play />} aria-label="Play" />
    <Button variant="ghost" iconOnly icon={<Pause />} aria-label="Pause" unavailable reason="Nothing is playing" />
  </ToolbarGroup>
  <ToolbarSpacer />
  <ToolbarGroup><Button variant="primary">Run</Button></ToolbarGroup>
</Toolbar>
```

## Records

- `decisions/0018`: a toolbar heads a block, or sits on the frame with `data-frame`.
- `decisions/0007`: toolbar groups are separated by space, and toolbars wrap instead of scrolling.
- `decisions/0001`: a page without React supplies the composite keys itself.
