# Splitter and rail

Resizing a docked panel on its seam, and what stays of a panel when it closes. For docks around a centre surface,
use the Workspace, which draws both; compose these yourself only where there is no workspace.

## Anatomy

- `.datum-splitter`: a `role="separator"` on the seam between two regions, with `data-orientation` `vertical`
  (between columns) or `horizontal` (between rows). Its hit area is centred on the 8px gap; the composition places
  it.
- `::after` on it: the grip, short and always visible. `::before`: the whole line, drawn on hover and while
  dragging.
- `.datum-rail`: a `role="group"` named by its label, at the closed panel's edge, on the panel's surface.
- `.datum-button[data-variant="ghost"]` in the rail, one per closed panel or view, with `aria-expanded="false"`; in
  a vertical rail its label is turned.

## States

Where the seam is, how big its hit area is and the route that needs no dragging are the contract's
[Panels](../component-contract.md#panels). Its own:

- **Rest:** the grip in `line.control`.
- **Hover:** the whole line in `line.control`.
- **Focus** (`:focus-visible`): the focus ring inside the hit area.
- **Dragging** (`data-dragging`, or `:active`): the line and grip in the focus ring's colour.
- **Letting go closes** (`data-closing`): past 3 rem beyond the minimum the line is dashed, so the result shows
  before the pointer is let go.
- **Density:** the hit area is 8px at compact and 24px at touch (`--datum-splitter-hit`).
- **Forced colours:** the grip in `CanvasText`; hover and dragging in `Highlight`.

The Splitter and rail block on the Components page has a live splitter, the matrix (default, hover, focus, dragging,
letting go closes) in both orientations, and a vertical and a horizontal rail. Every dock of the Workspace uses both.

## Keyboard

The WAI-ARIA window splitter pattern: one Tab stop on the line.

| Key | Does |
| --- | --- |
| ← →, or ↑ ↓ for a horizontal one | Resize by 1 rem; the arrow towards the panel enlarges it, mirrored right to left |
| Shift with an arrow | Resizes by 4 rem |
| Home, End | Go to the minimum and the maximum |
| Enter | Closes the panel, where it can close |

A double-click resets the size. A rail's buttons are buttons. Where focus goes when a panel closes or opens is the
composition's; the Workspace's is in the contract's [Workspace](../component-contract.md#workspace).

## Assistive technology

- **Role and name:** a separator named by `label` ("Resize outliner"), with `aria-orientation`, `aria-valuenow`,
  `aria-valuemin` and `aria-valuemax` in whole rem, `aria-valuetext` such as "14 rem" (`valueText`, copy), and `aria-controls` where
  the panel has an id. A `hint` shows in a tooltip on hover and focus.
- **The rail:** a group named by its label; each button is named by its view's label alone, and `aria-expanded`
  says that it is closed (#100).
- **Checked so far:** in jsdom, the separator's attributes, the arrow keys with Shift and the limits, the arrow
  towards a panel on the far side, Enter, and the rail as a named group (`SplitterAndRail.test.tsx`). In Chromium,
  `interact.mjs` resizes with an arrow key, closes with Enter and reopens from the rail, and closes by dragging past
  the minimum, in the workbench's workspace; axe runs on the Components page. No real screen reader has heard it
  ([screen-reader-passes.md](../screen-reader-passes.md)).

## Plain HTML

```html
<div class="datum-splitter" role="separator" tabindex="0" data-orientation="vertical"
     aria-orientation="vertical" aria-label="Resize outliner"
     aria-valuenow="14" aria-valuemin="11" aria-valuemax="32"></div>

<div class="datum-rail" role="group" aria-label="Panels" data-orientation="vertical">
  <button class="datum-button" data-variant="ghost" aria-expanded="false">Outliner</button>
</div>
```

Dragging, the keys and the values are the page's. The recipe is the header of
`packages/css/src/components/splitter-and-rail/splitter-and-rail.css`; `packages/css/examples/workspace.html` has
splitters and rails in a workspace.

## React

`Splitter` and `Rail`, from `@assurance-forge/datum-react`:

| Prop | What it changes |
| --- | --- |
| `Splitter` `label`, `orientation` | Its name; between columns or between rows |
| `Splitter` `value`, `min`, `max`, `onChange` | The panel's size and limits, in rem, and every change |
| `Splitter` `grow` | `forward` (the panel is before the line, the default) or `backward` |
| `Splitter` `onCollapse` | Closes the panel on Enter, or a drag well past its minimum; without it neither closes |
| `Splitter` `onReset` | Back to the default size, on a double-click |
| `Splitter` `controls`, `hint` | The panel's id; how to use it, in a tooltip (copy) |
| `Rail` `label`, `orientation` | The group's name; `vertical` (default) turns its labels |

```tsx
<Splitter label="Resize outliner" orientation="vertical" value={size} min={11} max={32}
  onChange={setSize} onCollapse={close} onReset={() => setSize(14)} />
<Rail label="Panels"><Button variant="ghost" aria-expanded={false} onClick={open}>Outliner</Button></Rail>
```

## Records

- `decisions/0018`: blocks on a frame; the seam is the 8px gap between two.
- `decisions/0010`: resizable panels and rails.
- #100: a closed dock's button is named by its label alone.
