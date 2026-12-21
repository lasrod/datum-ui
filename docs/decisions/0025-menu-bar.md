# 0025 — A menu bar, submenus, and unavailable menu items

**Status:** accepted for the behaviour, 18 November 2026. Answers issue #18, which sets the pattern and
its parts. How an open title looks (point 3) is the engineer's choice and awaits the owner. Builds on
[0003](0003-headless-library.md) and [0009](0009-overlays.md).

## Context

Assurance Forge's interface follows its C++ application, which has a menu bar: File, Edit and View,
with submenus (Export, and Appearance leading to Theme and Language) and items that show and hide
panels. It runs in a browser and in a Tauri window, so the bar is drawn in the page and not by the
platform. DATUM had `Menu`, `MenuItem`, `MenuSection` and `MenuSeparator`, and the backlog listed a menu
bar and submenus as missing. A disabled menu item was skipped by the arrow keys, so a keyboard or
screen reader user never met the reason it gave.

## Decision

1. **`MenuBar` and `MenuBarMenu`** in `@assurance-forge/datum-react`, on `.datum-menubar` and `.datum-menubar-item`
   in `@assurance-forge/datum-css`: the WAI-ARIA menubar pattern. Each `MenuBarMenu` is a title (`role="menuitem"`
   with `aria-haspopup` and `aria-expanded`) and the menu it opens, built from the existing menu parts.
   One Tab stop for the bar, which returns to the title last focused. ← and → move between titles and
   wrap, Home and End jump, and a letter moves to the next title starting with it. Enter, Space or ↓
   opens a menu on its first item, and ↑ on its last. In an open menu ← and → open the neighbouring
   menu on its first item, unless the item under focus uses the key for a submenu. Escape closes the
   menu and returns to its title, which after ← or → is not the title focus left. Focus returns only
   when it has nowhere else to be: a command that opened a dialog keeps it there. With one menu open,
   pointing at another title opens that one, and a tap on it does in one step. A title that lies under
   the open menu, as one can when the titles wrap to a second row, is not pointed at.
2. **`Submenu`**: an item that opens a further menu beside it. → or Enter opens it on its first item,
   ← or Escape returns to the item, hovering opens it, and the pointer may cross to it diagonally (React
   Aria's `SubmenuTrigger`). The item draws the tree's closed-branch chevron at its end, from
   `aria-haspopup` alone, and keeps the hover surface while its submenu is open. A submenu shares its
   parent's boundary rather than doubling it, with its first item level with the item that opened it.
   Its items report to the same `onAction` as the menu's own. It works in a `Menu` as in a menu bar.
3. **The bar sits on the frame and draws no surface.** Titles are regular weight in `text.primary`, a
   menu row's height (24, 32 or 48px by density) and 4px clear of the bar's edges, so the hover and open
   surface is a mark inside the bar and not a block filling it, as the owner asked on seeing the first
   version. Their text is on the frame's 12px inset; they wrap rather than scroll.
   Hover is `surface.hover`; open is `surface.pressed`, with no edge, because an open title is not a
   selection. In forced colours an open title, and an item whose submenu is open, take a `Highlight`
   outline.
4. **`MenuItem unavailable`**, as `Button` has: `aria-disabled`, still in the arrow-key order, so its
   `note` is read, and choosing it does nothing and leaves the menu open. `disabled` stays for an item
   that cannot become available here, and is still skipped. An unavailable item is not for an option in
   a `MenuSection` with `selection`, where choosing it would still change the selection.
5. **Checkable items and radio groups** are `MenuSection` with `selection`, as before: `menuitemcheckbox`
   and `menuitemradio` with `aria-checked`, and a mark in a reserved column. They work in submenus.
   **A shortcut** is `MenuItem shortcut`, text only: binding the key is the application's.
6. **An open menu is modal to assistive technology**, as `Menu` already is: the rest of the page,
   including the bar, is hidden from it until the menu closes. ← and → announce the neighbouring menu by
   its name, which is its title.

## Not chosen

- **A native menu in the desktop shell, and this bar only in the browser.** Two bars would drift, and
  the issue asks for one interface in both.
- **Composing the bar from `Toolbar`, `Button` and `Menu`**, as Assurance Forge does until this lands.
  A toolbar's arrow keys stop at an open menu, there are no submenus, and the roles are a toolbar's.
- **Alt and access keys** (Alt+F opens File). A browser and a desktop shell both claim Alt already, and
  an access key needs an underlined letter in every language. The bar is one Tab stop and a letter
  moves between titles.
- **An edge on the open title**, as tabs and segments have. That is the selection family's mark, and a
  bar beside tabs would then show two things selected.
- **A filled or accent title when open.** The accent means selected, or the one action that leads.

## Consequences

- `Menu`'s `onAction` now also reports items in its submenus, and never an unavailable item. Otherwise
  it reports what it did.
- Plain HTML gets the look from `.datum-menubar`, `.datum-menubar-item`, `aria-haspopup` and
  `aria-expanded` (`overlay.css`, `packages/css/examples/workspace.html`); the keys and moving between
  menus are the page's, as a menu's arrow keys already were.
- The Diagram workspace composition has a File, Edit and View bar whose Panels items are the
  workspace's layout. Its other commands have nothing behind them, and its status bar says so.
- Not checked: a real screen reader (only Chromium's accessibility tree and the roles in tests), touch
  on a device, Firefox and Safari, and right-to-left beyond the mirrored arrow keys in `nextIndex`.
- **Added by #333.** A title, an item and a submenu's item can have a mnemonic: one letter that moves the focus to
  it by the physical key, alongside typeahead, drawn as ファイル(F) after a label that does not start with it
  ([0073](0073-a-menu-mnemonic.md)). It takes no Alt: the reason access keys were not chosen still holds.
- **Added by #241.** A shortcut is a hint, not part of its item's label (WCAG 2.5.3's understanding says so of
  keyboard shortcuts), so the item's name stays the label alone. axe 4.14 still counted the shortcut's visible
  characters in the item's visible name and reported `label-content-name-mismatch` (serious) on every item with
  one, in every product. `aria-hidden` on the `<kbd>` does not change that: axe counts what is seen. So the
  `<kbd>` draws its text from `data-keys` with CSS, its characters are not text in the item, and the same text,
  visually hidden, is the item's description. Its ARIA form ("Control+Z") is the item's `aria-keyshortcuts`,
  read from `shortcut`, or given by `keyshortcuts` where the text is localised. Putting the shortcut in the name
  was not chosen: a voice command says the label, and the contract keeps names to it.
