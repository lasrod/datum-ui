# Menu bar

The application's commands, grouped under titles that stay in view, drawn in the page so it is the same in a browser
and a desktop shell (the WAI-ARIA menu bar). For the commands of one object or region, use a menu or a context menu.

## Anatomy

- `.datum-menubar`: the `role="menubar"`, named by `aria-label`. It draws no surface: it sits on the frame.
- `.datum-menubar-item`: each title, a `<button role="menuitem" aria-haspopup="menu">`, a menu row's height.
- Each title's menu: a [menu](menu.md) in a `.datum-popover[data-kind="menu"]`, below the title.

## States

Rest, hover, pressed and focus are the contract's [States](../component-contract.md#states); what the bar adds is in
[Overlays](../component-contract.md#overlays). Its own:

- **Hover:** `surface.hover`, a mark inside the bar, 4px clear of its edges.
- **Open** (`aria-expanded="true"`) and **pressed:** `surface.pressed` and no edge: an open title is not a selection.
- **Focus:** a ring inside the title after a key; none when focus returns after a pointer (`data-quiet-focus`).
- **Wrapped:** titles that do not fit go onto another row; nothing scrolls.
- **Forced colours:** an open title has a `Highlight` outline.

The Menu bar block on the Components page has a working bar and a title's matrix: default, hover, pressed, focus and
open.

## Keyboard

The WAI-ARIA menu bar pattern: one Tab stop for the titles, the last focused. The contract's
[Keyboard](../component-contract.md#keyboard) table has the row.

| Key | Does |
| --- | --- |
| ← → | Move between titles, wrapping; mirrored right to left |
| Home, End, a letter | The first or last title; the next title that starts with the letter |
| Enter, Space, ↓ | Open the title's menu on its first item; ↑ on its last |
| ← → in an open menu | Open the neighbouring menu on its first item, from a submenu too |
| Escape | Closes the menu; focus returns to the title of the menu that was open, unless a command moved it |
| Tab | Closes the menu and leaves the bar (#273) |

With one menu open, pointing at another title opens that one; a tap on another title opens it at once.

## Assistive technology

- **Role and name:** a menu bar named by `label`; each title a `menuitem` with `aria-haspopup` and `aria-expanded`,
  named by its text, which also names its menu.
- **Menus:** as a [menu](menu.md)'s, unavailable items and their reasons included.
- **Checked so far:** in jsdom, the bar's role, Tab stop, keys, opening and closing, submenus, checkable items,
  unavailable items, a dialog a command opened, and the menu's `onOpenChange` (`MenuBar.test.tsx`), and Tab out of
  a menu (`MenuTab.test.tsx`). In Chromium, the browser checks run the bar by keyboard and pointer on the
  Components page, axe finds a shortcut not counted in an item's name, and axe runs on the Components page. No real
  screen reader has heard it ([screen-reader-passes.md](../screen-reader-passes.md)).

## Plain HTML

```html
<div class="datum-menubar" role="menubar" aria-label="Application">
  <button type="button" class="datum-menubar-item" role="menuitem" aria-haspopup="menu"
          aria-expanded="false" tabindex="0" popovertarget="file-menu">File</button>
  <button type="button" class="datum-menubar-item" role="menuitem" aria-haspopup="menu"
          aria-expanded="false" tabindex="-1" popovertarget="edit-menu">Edit</button>
</div>
```

The keys, the one `tabindex="0"` and `aria-expanded` are the page's. The recipe is the header of
`packages/css/src/components/menu-bar/menu-bar.css`; `packages/css/examples/workspace.html` has a bar with its menus.

## React

`MenuBar` and `MenuBarMenu`, from `@assurance-forge/datum-react`:

| Prop | What it changes |
| --- | --- |
| `MenuBar` `label` | The bar's name |
| `MenuBarMenu` `id`, `label` | The title, which names its menu |
| `MenuBarMenu` `onAction` | Every item's id, and the title, to anchor a consequence |
| `MenuBarMenu` `onOpenChange` | Its menu opened or closed, to ask what an item's availability needs (#215) |

A menu's items are `MenuItem`, `MenuSection`, `MenuSeparator` and `Submenu`, as in a [menu](menu.md).

```tsx
<MenuBar label="Application">
  <MenuBarMenu id="file" label="File" onAction={run}>
    <MenuItem id="open" shortcut="Ctrl+O">Open…</MenuItem>
    <MenuItem id="save" unavailable reason="Nothing has changed">Save</MenuItem>
  </MenuBarMenu>
</MenuBar>
```

## Records

- `decisions/0025`: a menu bar, submenus, and unavailable menu items.
- #273 Tab leaves the bar from an open menu; #215 an item whose availability is asked as its menu opens.
