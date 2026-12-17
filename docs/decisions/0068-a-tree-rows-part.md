# 0068: A tree row's part, and a diagram's connector as a part of its node

Status: accepted (2026-12-17). Issue #257. The owner chose the look (B, an elbow into the row) from screenshots of
five options; the behaviour is the issue's, settled with Assurance Forge (its #1291), and the API below is the
component engineer's.

## Context

Assurance Forge's Argument Navigator is a `Tree` of the argument's rows, and its diagram canvas is a `role="tree"` of
the same rows (0023, point 7). On the canvas, Alt+↑ moves from the active node to the line that places it under its
parent, and Alt+↓ back; the line is then the active item, named, ringed, and answers Delete and the context menu. The
Navigator needs the same route, because where `aria-activedescendant` on a canvas is weak (VoiceOver with WebKit, NVDA
with Firefox) a tree with real DOM focus is the way to a line. `Tree` had no way to select a part of a row, and the
contract said "one item per node" and gave a connector no keyboard route and no ring.

## Decision

1. **A row can carry one part.** `TreeNode.part = { label }`, the part's accessible name, in the product's words
   ("Supported by line, Goal G1 to Strategy S1"). A root's part is ignored: it has no parent to be placed under.
2. **Keys.** Alt+↑ from a row to its part, selecting it; Alt+↓ back to the row, selecting it. A root, a row with no
   part, and Alt+↑ on the part itself do nothing. ↑/↓/←/→/Home/End and typing act from the part as from its row, so ↓
   still counts rows; Space and Enter select the part. A pointer never reaches it: a click on the row selects the row.
   Alt+↑ is "up to the parent" in Windows Explorer; Shift+arrows stay for a range, Ctrl+↑/↓ are macOS's, Alt+←/→ the
   browser's history, and a key with a modifier is not a single-character key (WCAG 2.1.4).
3. **The part takes the row's place.** The row's element is replaced by one that stands for the part: the same
   `aria-level`, `aria-posinset` and `aria-setsize` (so the count of rows does not change), `aria-label` from
   `part.label`, the row's `aria-expanded` kept (← and → act on the row's branch from it, and its chevron stays drawn),
   and `data-part="active"`. It is a new element, focused, because a screen reader announces a focus move and may not
   announce a renamed element; when the focused one goes for the other, the focus follows it, never to `<body>`. It
   stays in the row's place while the focus is on it or has left the tree, as into a context menu opened on it, so
   Escape finds it again; focus on another row makes it the row again.
4. **Selection.** `selectedPart` with `selected` says the part is selected, not the row; `onSelect(value, part)` says
   which a key or click chose. With the part selected the row is not `aria-selected`. The element standing for the
   part is `aria-selected` for the part. A row whose part is selected while the focus is on another row is the row,
   `aria-selected="false"`, with `data-part="selected"`. A product selects the part from a command, such as **Select
   Line**, through `selectedPart`; with the focus on that row the focus moves to the part. Controlled selection keeps
   one source of truth: a separate imperative `focusPart` was not needed.
5. **What a key or a menu is for.** `treeTarget(target, source)` returns `{ value, part }` for the element a key's or a
   context menu's event came from: the product's Delete handler and `useContextMenu`'s `onOpen` name the line when it
   has the focus. A pointer gives the row (`source: 'pointer'`), because the part has no pointer route. The Tree adds
   no Delete or menu callbacks of its own: rows never had them, and the element already says which it is.
6. **The look (B).** A 1px `selection.indicator` elbow, drawn in the row's own indent: from the row's top under the
   parent's chevron (7px into the parent's mark column), down to the row's middle and across to the row's mark,
   stopping 2px into a branch's column, short of its chevron, and 12px into a leaf's empty column. No surface: the row's
   text stays `text.primary`, and the line is what is selected. Focused, a 2px `focus.ring` round the indent step and
   the mark column, 32px by the row's height, the elbow inside it and its vertical entering through the ring's top
   edge. The row's own selection edge, surface and ring are not drawn for its part. In forced colours the elbow is 2px
   `Highlight`, as a selection is, and the ring `CanvasText`, as a focused selection's is, so the two differ. A context
   menu open for a part that is not selected outlines its box 1px in `line.control` (0065).
7. **Plain HTML.** A `.datum-tree-part` span inside the row's toggle, which is already `aria-hidden`, positioned from
   the toggle: one indent step back and two wide, the row tall. Nothing is measured, so it works with
   `content-visibility: auto` and in a windowed tree, and it stays inside the row's paint containment. Without React the
   page swaps the row's element for one with the part's attributes, as React does.

## Not chosen

- **0, nothing:** a selected line looked like no selection, and a focused one like the row.
- **A, a 1px segment in the parent's guide column:** the quietest, but easy to miss, and its shape does not say "the
  line into this row".
- **C, the list's selection on the indent step:** familiar, but a small tinted block that sits beside the row's own
  edge at level 2.
- **D, the whole route as the canvas draws it,** from the parent's mark across the rows between: truest to the
  canvas, but it crosses other rows and needs measuring and drawing outside the row, which a long or windowed tree
  cannot afford.
- **Renaming the row's element in place** (one element, a changed `aria-label`): a screen reader may not announce it.
- **A separate `data-part="focused"`:** focus is `:focus-visible` and selection `aria-selected`, the real states, as
  every other ring and edge in the list family reads them.
- **The row's words in the part's name.** axe reports `label-content-name-mismatch` (WCAG 2.5.3) on the element
  standing for the part, because the row's words are inside it. They are where the part is, not its label: the part's
  only visible form is the elbow, it has no pointer route, and its name is the product's, as the issue asks. The browser
  check accepts that one finding on that one element and nothing else. Speech input is not checked.

## The diagram canvas (contract)

The same issue records in the contract's Diagram canvas section and Keyboard table what Assurance Forge has built,
with Assurance Forge's audit's corrections: a connector is reached as a part of the node it leads to (Alt+↑ and Alt+↓);
its item replaces the node's at the same level and position while active, an exception to one item per node; its ring
is a 2px `focus.ring` band 3px clear of each side along its whole route, drawn beneath the diagram, its ends hidden
under the nodes it joins, `CanvasText` in forced colours; a node's ring is 3px outside the outermost mark the product
draws round the node, and beneath the connectors, so arrowheads stay whole; with an item active its ring replaces the
container's, else the container's stays. 0023 is amended. The workbench's `DiagramCanvas` does not draw a connector
ring or take Alt+↑: its demonstration's Outline does, and its Details say the diagram draws no selected line.

## Consequences

- A product gives a node a `part` and keeps `selectedPart`; an `onSelect` that takes one argument keeps working, and
  selects a part only if it reads the second.
- The Components page shows the part in a state matrix (row selected, line selected, line, row after Alt+↓; leaf and
  branch; levels 2 and 3) and a demo with a context menu, Delete and Select Line; the Diagram workspace's Outline has a
  line on every row below the root. `tree.checks.mjs` measures the elbow and the ring at compact and touch and in
  forced colours, and walks the keys; the vanilla example draws a selected part from plain markup.
- Not checked: a real screen reader on the swap of elements, speech input, Firefox and Safari, Windows High Contrast
  itself (Chromium's emulation only), right to left (logical properties only, not looked at), and an arrowhead wider
  than the canvas band's inner gap, and rings not snapped to device pixels (#142), both open in `docs/backlog.md`.
