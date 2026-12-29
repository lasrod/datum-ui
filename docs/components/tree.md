# Tree

A single-selection outliner whose branches open and close (the WAI-ARIA tree), such as a diagram's elements under
their parents. For a flat list, use a list; for items with several columns, a table.

## Anatomy

- `.datum-list.datum-tree`: the `role="tree"`, named by `aria-label`. Its rows are list rows (`list.css`).
- `.datum-list-item`: each `role="treeitem"`, flat siblings in visible order, with `aria-level`, `aria-setsize` and
  `aria-posinset`, indented by `--datum-level`.
- Inside a row, in order: `.datum-tree-toggle`, the disclosure mark of a branch and only space on a leaf, hidden from
  assistive technology; an icon; `.datum-list-item-label`; `.datum-list-item-meta`, under the
  label where it does not fit beside it, unless it has `data-short`, for up to four characters (`decisions/0087`).
- `.datum-tree-part`: inside the toggle of a row that carries a part, such as the line into it (`decisions/0068`).
- `.datum-list-spacer`: in a long tree, one for each run of rows not rendered.

## States

Selection, focus and the list family's edge are the contract's [States](../component-contract.md#states) and
[Families and their active edge](../component-contract.md#families-and-their-active-edge); rendering only the rows in
view is [Long lists](../component-contract.md#long-lists), and a row's part is the line of
[Diagram canvas](../component-contract.md#diagram-canvas). Its own:

- **Open and closed** (`aria-expanded` on a branch): the mark turns; a leaf has no `aria-expanded`.
- **Selected** (`aria-selected="true"`): the list's selected surface and edge.
- **Part selected** (`data-part="selected"`): the row stands for itself and is not selected; the elbow is drawn.
- **Part active** (`data-part="active"`): the row's element stands for its part, named by it; the elbow, and the part's
  ring on focus.
- **Context target** (`data-context-target`): the row a context menu is open for, as on a list.
- **Forced colours and right to left:** the elbow, checked in the browser checks.

The Tree block on the Components page shows the rows' matrix, a long tree with the stress fixture, and a row's part;
the Diagram workspace composition outlines its diagram with it.

## Keyboard

The APG tree, one Tab stop; selection follows the focus.

| Key | Does |
| --- | --- |
| ↑ ↓ | Move and select |
| → | Opens a branch, or moves to its first child |
| ← | Closes a branch, or moves to the parent |
| Home, End | The first and the last row, also when not rendered |
| `*` | Opens every sibling |
| A letter | Moves to the row whose name starts with what is typed |
| Enter, Space | Select the focused row; Enter still goes on, for the product's own action |
| Alt+↑, Alt+↓ | From a row to its part, selected, and back (`decisions/0068`) |
| Shift+F10, the context-menu key | Open a [context menu](context-menu.md) for the row or the part, if there is one |

A click on the mark, or a double click on a branch, toggles it without selecting. When a branch closes over the
focused row, the focus goes to the branch; when new data removes it, to its parent, else the nearest row that remains.
In a long tree the focused row and the Tab stop stay rendered, and an arrow key goes on from the focused row.

## Assistive technology

- **Role and name:** a tree named by `label`; each row a treeitem named by its content, with its level, position and
  set size.
- **States:** `aria-expanded` on a branch, `aria-selected` on the selected row.
- **The part:** a new element in the row's place, named by `part.label` ("Supported by line, Strategy S1 to Goal G3"),
  so moving to it is announced as a focus change; the branch's `aria-expanded` stays on it. axe's
  `label-content-name-mismatch` on it is accepted, not solved.
- **Long trees:** past `windowFrom` rows, find in page and a screen reader's browse mode reach only the rendered rows;
  focus mode, in the tree, reaches every row.
- **Checked so far:** in jsdom, the keys, the mark, the Tab stop, the part and `treeTarget` (`Tree.test.tsx`), and
  windowing (`windowing.test.tsx`). In Chromium, `tree.checks.mjs` checks the keys, the mark's 24px target, a tree of
  5,010 rows within a 50 ms task budget, the part with its context menu and Delete, forced colours and right to left,
  and the context target; axe runs on the tree with its part focused and on the Components page. No real screen reader
  has heard it ([screen-reader-passes.md](../screen-reader-passes.md)). Open in `docs/backlog.md`: NVDA, JAWS and
  VoiceOver on the long tree and the part; WebKit and Firefox; the selected edge right to left, which `list.css` does
  not mirror yet; multiple selection, drag and drop and renaming in the row.

## Plain HTML

```html
<ul class="datum-list datum-tree" role="tree" aria-label="Argument">
  <li class="datum-list-item" role="treeitem" aria-level="1" aria-setsize="1" aria-posinset="1"
      aria-expanded="true" aria-selected="false" tabindex="0">
    <span class="datum-tree-toggle" aria-hidden="true"></span>
    <span class="datum-list-item-label">G1 System is acceptably safe</span>
    <span class="datum-list-item-meta" data-short>goal</span>
  </li>
</ul>
```

Keys and expansion are the page's, after the APG tree pattern, and so is the swap to and from a part. The part's
markup is in the header of `packages/css/src/components/tree/tree.css`; `packages/css/examples/vanilla.html` has a
tree with a part.

## React

`Tree` and `treeTarget`, from `@assurance-forge/datum-react`:

| Prop | What it changes |
| --- | --- |
| `label` | The tree's name |
| `nodes` | Each with `value`, `label`, `textValue` for typeahead, `icon`, `meta`, `children` and `part` |
| `selected`, `selectedPart`, `onSelect` | The selected row, or its part; a key or a click selects one |
| `expanded`, `onExpandedChange` | The open branches, kept by the product |
| `windowFrom` | Past this many visible rows (200), only those in view are rendered; `Infinity` renders every row |
| `ref` | `scrollToRow(value)`, for a selection made elsewhere, such as on a diagram |

`treeTarget(element, source)` says which row, or part, a Delete key or a context menu is for.

```tsx
<Tree label="Argument" nodes={nodes} selected={selected} onSelect={(value, part) => select(value, part)}
  expanded={open} onExpandedChange={setOpen} />
```

## Records

- `decisions/0068`: a tree row's part, and a diagram's connector as a part of its node (#257).
- `decisions/0065`: the row a context menu is for (#252).
- `decisions/0043`: Tree and Table render only the rows in view (#40).
- `decisions/0019`: the tree (#5).
