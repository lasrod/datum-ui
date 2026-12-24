# Menu bar

The application's commands, grouped under titles that stay in view, drawn in the page so it is the same in a browser
and a desktop shell (the WAI-ARIA menu bar). For the commands of one object or region, use a menu or a context menu.

## Anatomy

- `.datum-menubar`: the `role="menubar"`, named by `aria-label`. It draws no surface: it sits on the frame.
- `.datum-menubar-item`: each title, a `<button role="menuitem" aria-haspopup="menu">`, a menu row's height.
- `.datum-menu-mnemonic`: a title's mnemonic, drawn as "(F)" from its `data-key` after a title that does not start with
  it, as ファイル(F) (`decisions/0073`).
- `.datum-menubar-row`, `.datum-menubar-end`: with something at the bar's end, the row that holds both, and the region
  beside the menu bar: a `.datum-statusbar-button`, a `.datum-meta` (`decisions/0080`).
- Each title's menu: a [menu](menu.md) in a `.datum-popover[data-kind="menu"]`, below the title.

## States

Rest, hover, pressed and focus are the contract's [States](../component-contract.md#states); what the bar adds is in
[Overlays](../component-contract.md#overlays). Its own:

- **Hover:** `surface.hover`, a mark inside the bar, 4px clear of its edges.
- **Open** (`aria-expanded="true"`) and **pressed:** `surface.pressed` and no edge: an open title is not a selection.
- **Focus:** a ring inside the title after a key; none when focus returns after a pointer (`data-quiet-focus`).
- **Wrapped:** titles that do not fit go onto another row; nothing scrolls.
- **With an end:** its words on the titles' baseline, in `text.secondary`; where both do not fit it drops whole under the
  titles.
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
| A title's mnemonic | The next title that has it, by the physical key under any layout or input method; opens nothing (#333) |
| Enter, Space, ↓ | Open the title's menu on its first item; ↑ on its last |
| ← → in an open menu | Open the neighbouring menu on its first item, from a submenu too |
| Escape | Closes the menu; focus returns to the title of the menu that was open, unless a command moved it |
| Tab | Closes the menu and leaves the bar (#273), for the first control at its end where there is one |

With one menu open, pointing at another title opens that one; a tap on another title opens it at once.

A mnemonic is matched by `event.code` (`KeyF` for "F"), so a Japanese title that typeahead cannot reach is reached by
its letter. It comes before typeahead, only for its own keys; a key with Ctrl, Alt or Meta, or during an input
method's composition, is not one. Pressed again, it cycles through the titles that share it. In an open menu, an
item's mnemonic moves to the item as a [menu](menu.md)'s does.

### Reaching the bar: F10, not Alt

The bar is one Tab stop, and the application binds **F10** to focus the bar's current title, the one last focused
(the first, before any has been): the key Windows and GNOME give the menu bar. The bar does not bind it, because
F10 is the page's: bind it on the document, call `focus()` on `.datum-menubar-item[tabindex="0"]`, and
`preventDefault()` so the browser does nothing more. From there, a title's mnemonic, Enter and an item's mnemonic
reach a command: F10, F, Enter, O, Enter for ファイル(F) and 開く(O).

A lone Alt and Alt+letter are not reliable in a browser: browsers take Alt+F and Alt+E for their own menus, and a lone
Alt can move the focus to the browser's own menu instead of the page's. The bar uses neither (`decisions/0025`, `decisions/0073`).

## Assistive technology

- **Role and name:** a menu bar named by `label`; each title a `menuitem` with `aria-haspopup` and `aria-expanded`,
  named by its text, which also names its menu. A mnemonic's "(F)" is `aria-hidden` and not text in the title, so the
  name is the title alone; it has no `aria-keyshortcuts`, as the key works only while the bar has the focus.
- **Menus:** as a [menu](menu.md)'s, unavailable items and their reasons included.
- **Checked so far:** in jsdom, the bar's role, Tab stop, keys, opening and closing, submenus, checkable items,
  unavailable items, a dialog a command opened, the menu's `onOpenChange` and mnemonics (`MenuBar.test.tsx`,
  `mnemonic.test.ts`), and Tab out of a menu (`MenuTab.test.tsx`). In Chromium, the browser checks run the bar by
  keyboard and pointer on the Components page, axe finds a shortcut not counted in an item's name, and axe runs on the
  Components page. In Chromium, WebKit and Firefox, a check reaches ファイル(F) and 開く(O) by their mnemonics in the
  Japanese Diagram workspace. In all three, checks measure the end's height and baseline, and Tab to it. No real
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

A title with a mnemonic has it in `data-mnemonic`, and draws it after a title that does not start with it:

```html
<button type="button" class="datum-menubar-item" role="menuitem" aria-haspopup="menu" aria-expanded="false"
        tabindex="0" popovertarget="file-menu" data-mnemonic="F">ファイル<span class="datum-menu-mnemonic"
        data-key="F" aria-hidden="true"></span></button>
```

The keys, mnemonics included, the one `tabindex="0"` and `aria-expanded` are the page's. The recipe is the header of
`packages/css/src/components/menu-bar/menu-bar.css`; `packages/css/examples/workspace.html` has a bar with its menus.

## React

`MenuBar` and `MenuBarMenu`, from `@assurance-forge/datum-react`:

| Prop | What it changes |
| --- | --- |
| `MenuBar` `label` | The bar's name |
| `MenuBar` `end` | What stands at its end, outside the menu bar: a `StatusBarButton`, a `.datum-meta` |
| `MenuBarMenu` `id`, `label` | The title, which names its menu |
| `MenuBarMenu` `mnemonic` | A letter that moves to the title by its physical key; drawn as ファイル(F) where the title does not start with it |
| `MenuBarMenu` `onAction` | Every item's id, and the title, to anchor a consequence |
| `MenuBarMenu` `onOpenChange` | Its menu opened or closed, to ask what an item's availability needs (#215) |

A menu's items are `MenuItem`, `MenuSection`, `MenuSeparator` and `Submenu`, as in a [menu](menu.md).

```tsx
<MenuBar label="アプリケーション">
  <MenuBarMenu id="file" label="ファイル" mnemonic="F" onAction={run}>
    <MenuItem id="open" mnemonic="O" shortcut="Ctrl+O">開く…</MenuItem>
    <MenuItem id="save" mnemonic="S" unavailable reason="変更はありません">保存</MenuItem>
  </MenuBarMenu>
</MenuBar>
```

## Records

- `decisions/0080`: what stands at its end (#337).
- `decisions/0073`: a mnemonic on a title or an item, and F10 rather than Alt (#333).
- `decisions/0025`: a menu bar, submenus, and unavailable menu items.
- #273 Tab leaves the bar from an open menu; #215 an item whose availability is asked as its menu opens.
