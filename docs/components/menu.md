# Menu

Commands and options in a popup, opened from a button (the WAI-ARIA menu button). For moving to a page, use a link;
for choosing a form value, a select; for a few modes, a segmented control.

## Anatomy

- `.datum-popover[data-kind="menu"]`: the surface, a popover (`popover.css`), at most 24rem wide.
- `.datum-menu`: the `role="menu"`, named by `aria-label`.
- `.datum-menu-item`: each `role="menuitem"`, `menuitemcheckbox` or `menuitemradio`; with `aria-haspopup="menu"`
  it opens a submenu, another `.datum-popover[data-kind="menu"]` beside it. Where it fits on neither side, as at 320px, it
  goes under the item, over the menu, wholly in the window. `data-opens="start"` on the item turns its mark, where the
  submenu had to open back.
- Inside an item, in order: an icon (`<svg>`, first), `.datum-menu-item-label` with the name, then a
  mnemonic's `.datum-menu-mnemonic` (drawn as "(O)" from `data-key`, after the whole name, `decisions/0073`), and an optional
  `.datum-menu-item-note` under it (drawn from `data-text`, its words a visually hidden description, #315),
  `.datum-menu-shortcut` (a `<kbd>` drawn from `data-keys`), and
  `.datum-menu-item-help` (`toggletip.css`).
- `.datum-menu-heading`, `.datum-menu-separator`, and `.datum-menu-section` or `role="group"` for a group of items.
- A polite `role="status"` region after the menu, in its popover, and the `.datum-tooltip` beside the menu where an
  unavailable item's reason or an item's help shows.

## States

Rest, hover, pressed, focus and unavailable are the contract's [States](../component-contract.md#states); what a
menu item adds is in [Overlays](../component-contract.md#overlays). Its own:

- **Hover and focus:** `surface.hover`; a focus ring inside the item after a key.
- **Pressed:** `surface.pressed`.
- **Checked** (`aria-checked="true"`): a check or radio mark in a column every item of the menu keeps.
- **Submenu open** (`aria-expanded="true"`): the item keeps `surface.hover`, so the path to the submenu shows.
- **Danger** (`data-tone="error"`): `status.error`, with the wording to say so too.
- **Unavailable** (`aria-disabled="true"`, focusable) and **disabled** (no `tabindex`, skipped): `text.disabled`, no
  hover surface.
- **With a note:** two lines, at least a control tall, the icon, shortcut and marks on the label's first line (#281).
- **With an icon on any item:** every label leaves the icon's room (`decisions/0064`).
- **Forced colours:** a `Highlight` outline on the hovered, focused and open item, `GrayText` on an unavailable one,
  which keeps its outline when focused.

The Menu block on the Components page has the item's matrix (default, hover, pressed, focus, disabled, for a plain,
checked, radio, danger, submenu, help and noted item), menus with icons, notes and an address, and a menu and a
submenu with an unavailable item's reason beside them.

## Keyboard

The WAI-ARIA menu button pattern. The trigger is the one Tab stop; the contract's
[Keyboard](../component-contract.md#keyboard) table has the row.

| Key | Does |
| --- | --- |
| Enter, Space, ↓ (trigger) | Opens the menu, with the focus in it |
| ↑ ↓, a letter | Move between items, skipping disabled ones; typeahead |
| An item's mnemonic | The next item that has it, by the physical key under any layout or input method, skipping disabled ones; runs nothing (#333) |
| Enter, Space | Chooses; on an unavailable item shows its reason beside the menu and keeps it open |
| → or Enter on a submenu's item, ← | Open the submenu on its first item; return to the item |
| Escape | Closes a reason or help that shows, then the submenu, then the menu; focus returns to the trigger |
| Tab, Shift+Tab | Run nothing: close the menu and its submenus, and move on from the trigger (#273) |

A mnemonic is matched by `event.code` (`KeyO` for "O"), so 開く is reached by O. It comes before typeahead, only for the
keys an item of the open menu has; a key with Ctrl, Alt or Meta, or during an input method's composition, is not one.
Pressed again, it cycles through the items that share it, and an unavailable item is reached, as the arrows reach it.
It runs nothing: a label that starts with its letter draws no mark, so a key that ran it would look like typeahead and
act (`decisions/0073`).

A trigger that is unavailable or loading opens nothing, by pointer or key, and keeps the focus (#225); one that
becomes so while its menu is open closes it, and the focus goes back to it (#245).

## Assistive technology

- **Role and name:** a menu named by `label`; the trigger has `aria-haspopup` and `aria-expanded`.
- **Items:** named by their label alone (`aria-labelledby` where there is more in them). A note, an unavailable
  item's reason, a help text and a shortcut's words are the description. A shortcut is also `aria-keyshortcuts`.
  A mnemonic's "(O)" is `aria-hidden` and not text in the item, and has no `aria-keyshortcuts`: the key works only
  while the menu is open.
- **States:** `aria-checked` on checkable items, `aria-disabled` on an unavailable one, `aria-expanded` on a
  submenu's item.
- **Live region:** choosing an unavailable item says its reason in the menu's own polite region, as a new element.
- **Checked so far:** in jsdom, the keys, the choice, checkable items, the trigger's attributes, a submenu, an
  unavailable item, help, shortcuts, mnemonics and Tab (`Menu.test.tsx`, `mnemonic.test.ts`, `MenuTab.test.tsx`,
  `TooltipName.test.tsx`, and the trigger's #225 tests in `datum.test.tsx`). In Chromium, WebKit and Firefox, an item's
  mnemonic in the Japanese Diagram workspace's menu bar moves to it and runs nothing (`menu-bar.checks.mjs`). In Chromium, the browser checks open, move, return focus, open a
  submenu level with its item, find the shortcut and a note not in the name with axe's `label-content-name-mismatch`
  (#241, #315), and
  measure notes, icons and the address note; the plain-HTML menu in `vanilla.html` opens on its first item; axe
  runs on the Components page. No real screen reader has heard it
  ([screen-reader-passes.md](../screen-reader-passes.md)).

## Plain HTML

```html
<button type="button" class="datum-button" popovertarget="m" aria-haspopup="menu" aria-expanded="false">View</button>
<div class="datum-popover" popover id="m" data-kind="menu">
  <div class="datum-menu" role="menu" aria-label="View">
    <div class="datum-menu-item" role="menuitem" tabindex="-1">Reset layout</div>
    <hr class="datum-menu-separator">
    <div class="datum-menu-item" role="menuitemcheckbox" aria-checked="true" tabindex="-1">Show grid</div>
  </div>
</div>
```

The keys and `aria-expanded` are the page's. The markup for shortcuts, submenus, notes and an unavailable item's
reason is the header of `packages/css/src/components/menu/menu.css`; `packages/css/examples/vanilla.html` has
working menus with their script.

## React

`Menu`, `MenuItem`, `MenuSection`, `MenuSeparator` and `Submenu`, from `@assurance-forge/datum-react`:

| Prop | What it changes |
| --- | --- |
| `Menu` `label`, `trigger`, `tooltip` | The menu's name; the button that opens it; a name tooltip for an icon-only trigger |
| `Menu` `placement` | Where it opens; `bottom end` from a trigger at a region's end (`decisions/0066`) |
| `Menu` `onAction`, `onOpenChange` | Every item's id with where the menu came from; opening and closing |
| `MenuItem` `icon`, `shortcut`, `keyshortcuts` | An icon before the label; the shortcut drawn and described; its ARIA form |
| `MenuItem` `mnemonic`, `Submenu` `mnemonic` | A letter that moves to the item by its physical key; drawn as 開く(O) where the label does not start with it |
| `MenuItem` `danger`, `disabled`, `unavailable`, `reason` | Destructive; skipped; in reach, with why it cannot be chosen now |
| `MenuItem` `note`, `noteMono` | Standing text under the name, and its description; mono and breaking anywhere. Words in another language go in an element with their `lang` |
| `MenuItem` `help`, `helpVariant`, `warningLead` | A mark and a text beside the menu (`decisions/0036`) |
| `MenuSection` `title`, `label`, `selection`, `selected` | A group, its heading, and checkbox or radio items |
| `Submenu` `label`, `icon`, `disabled` | The item that opens a further menu, which it names |

```tsx
<Menu label="Actions" onAction={run} trigger={<Button>Actions</Button>}>
  <MenuItem id="duplicate" shortcut="Ctrl+D">Duplicate</MenuItem>
  <MenuItem id="paste" unavailable reason="The clipboard is empty">Paste</MenuItem>
  <Submenu id="move" label="Move to"><MenuItem id="front">Front</MenuItem></Submenu>
  <MenuSeparator />
  <MenuItem id="delete" danger>Delete…</MenuItem>
</Menu>
```

## Records

- `decisions/0073`: an item's mnemonic, a key that moves to it (#333).
- `decisions/0070`: a menu button draws Select's chevron at its end.
- `decisions/0066`: a menu from a trigger at a region's end places its end on the trigger's.
- `decisions/0064`: once any item has an icon, every label shares one start (#248).
- `decisions/0048`: an item with a second line is laid out as a list item's (#281).
- `decisions/0038`: an unavailable item says why, beside the menu; one tip open at a time.
- `decisions/0036`: an item's help, a toggletip's text for a menu.
- `decisions/0028`: unavailable items in reach, with their reason.
- `decisions/0025`: submenus and unavailable items.
- `decisions/0009`: the overlays and their one surface.
- #273 Tab leaves an open menu; #268 a tooltip that repeats its trigger's name; #245 and #225 a trigger that cannot
  act; #241 a shortcut not in the name; #215 an item that changes while its menu is open; #123 an address note.
