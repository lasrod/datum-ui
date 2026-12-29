# Context menu

The commands for what is under the pointer, or for what has the focus, in a menu opened at a point rather than from a
button. For commands opened from a button, use a menu; for the application's commands, a menu bar.

## Anatomy

- The same parts as a [menu](menu.md): `.datum-popover[data-kind="menu"]`, `.datum-menu` and its items, placed at a
  point with `position: fixed`.
- `data-context-target` on the list option or tree item it is open for, while it is open (`decisions/0065`), which
  `list.css` and `tree.css` outline when the row is not the selected one.

## States

A [menu](menu.md)'s, in [Overlays](../component-contract.md#overlays). Items a node cannot take are unavailable, with
their reason, so a menu of refusals is no taller or wider than one of none. Near an edge it opens back from the point,
and it stays inside the viewport.

The Context menu block on the Components page draws two whole menus in place, with a chosen unavailable item's reason
beside each; the live one is on the Diagram canvas block and the Diagram workspace composition.

## Keyboard

The element it belongs to keeps its own Tab stop; the menu has the WAI-ARIA menu's keys. The contract's
[Keyboard](../component-contract.md#keyboard) table has the row.

| Key | Does |
| --- | --- |
| Context-menu key, Shift+F10 | Opens it at the point the product gives, such as the selected node, on its first item |
| Right click, Ctrl+click | Opens it at the pointer, on the menu |
| ↑ ↓, a letter, Enter, → ← | As in a [menu](menu.md) |
| Escape | Closes it; focus returns to the element it belongs to |
| Tab | Closes it and moves on from the element it was opened on (#273) |

A click outside it, a wheel, a window blur and a scroll of what holds the element it was opened on close it; another
container's scroll does not, nor one the opening caused (#48).

## Assistive technology

- **Role and name:** a menu named by `label`, after what it is about ("Goal G3"); its items as a menu's.
- **The row it is for:** marked for sight only, so name the menu after the row, and its destructive items too.
- **Checked so far:** in jsdom, opening by pointer and by key, the keys, choosing, an unavailable item's reason, a
  submenu, what closes it and what does not, the theme it carries, and the row it marks (`ContextMenu.test.tsx`), and
  Tab out of it (`MenuTab.test.tsx`). In Chromium, the browser checks open it on the diagram at the pointer and from
  the keyboard, near the edges, in the light theme and in forced colours, and check what closes it; axe runs on the
  Components page. No real screen reader has heard it ([screen-reader-passes.md](../screen-reader-passes.md)).

## Plain HTML

```html
<div class="datum-popover" popover="manual" id="cm" data-kind="menu"
     style="position: fixed; inset: auto; left: 240px; top: 180px">
  <div class="datum-menu" role="menu" aria-label="Goal G3">
    <div class="datum-menu-item" role="menuitem" tabindex="-1">Add Strategy</div>
  </div>
</div>
```

Placing it at the pointer, keeping it in the viewport, its keys, and closing it are the page's. The recipe is in the
header of `packages/css/src/components/menu/menu.css`; `packages/css/examples/overlays.html` is a
working page, and `vanilla-overlays.mjs` checks it in a browser.

## Who does what

| | React | Plain HTML |
| --- | --- | --- |
| A name that says which row or node it is for | the page | the page |
| Another route to every command, for touch and for who does not know of the menu | the page | the page |
| Why a command is unavailable | the page gives the reason | the page gives and shows it |
| Right click, Shift+F10 and the context-menu key | `useContextMenu` | the page |
| Place, keys, closing and the focus back | the component | the page |
| The mark on the row it is for | the component | the page |

## React

`ContextMenu` and `useContextMenu`, from `@assurance-forge/datum-react`:

| Prop | What it changes |
| --- | --- |
| `label` | The menu's name |
| `open`, `position`, `onOpenChange`, `anchor`, `openedBy` | From `useContextMenu`'s `menuProps`: where it is and what closes it |
| `onAction` | Every item's id, and the point as a rectangle, to anchor a consequence |
| `useContextMenu` `keyboardPosition`, `onOpen` | Where the key opens it; what it is about, or to leave it closed |

```tsx
const { triggerProps, menuProps } = useContextMenu({ onOpen: ({ target }) => select(target) });
<div {...triggerProps} tabIndex={0}>…</div>
<ContextMenu label="Goal G3" {...menuProps} onAction={run}>
  <MenuItem id="add-strategy">Add Strategy</MenuItem>
  <MenuItem id="add-solution" unavailable reason="A Goal is supported by strategies or goals">Add Solution</MenuItem>
</ContextMenu>
```

Render it beside the element, not inside it, so the menu's keys do not reach the element.

## Records

- `decisions/0065`: the row a context menu is for (#252).
- `decisions/0038`: an unavailable item says why, beside the menu.
- `decisions/0028`: a context menu, opened at a point, with items that say why they cannot be chosen.
- #273 Tab leaves it; #48 a scroll elsewhere leaves it open.
