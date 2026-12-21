# 0073: A menu-bar title and a menu item can have a mnemonic, a key that moves to it

Status: accepted (2026-12-21). Issue #333. The owner set the design in the issue: the prop, matching by `event.code`,
the "(F)" drawn after a label that does not start with its letter, and what the menu bar's page says about F10 and
Alt. The engineer chose the behaviours that do not show (points 3 to 6).

## Context

A menu bar's title typeahead and a menu's item typeahead match a label's first character
([0025](0025-menu-bar.md)). A Japanese label (ファイル, 編集, 要素) starts with a character no key types while focus
is on a title or an item, so a Japanese user cannot reach it by typing: they lose a path an English user has. The
arrow keys still reach everything, so nothing is blocked. Assurance Forge's menu bar plan (lasrod/assurance-forge#1453)
adds Element, Review and Help menus with Japanese titles.

[0025](0025-menu-bar.md) did not choose Alt and access keys: a browser and a desktop shell both claim Alt. That still
holds; a mnemonic here works only while the bar or a menu has the focus, with no modifier.

## Decision

1. **`mnemonic` on `MenuBarMenu`, `MenuItem` and `Submenu`:** one Latin letter or digit. Anything else is ignored.
   In plain HTML it is the title's or the item's `data-mnemonic`.
2. **Matched by the physical key, `event.code`** (`KeyF` for "F", `Digit1` for "1"), so it is the same key under any
   keyboard layout, and with an input method switched on: focus on a title or an item is not in an editable field, so
   no composition starts there.
3. **It moves the focus and runs nothing,** as typeahead does. On a title it opens no menu (the WAI-ARIA menu bar's
   typeahead moves focus only); in a menu it runs no command, and Enter runs it. A Windows access key runs a unique
   item at once, but here a label that starts with its letter draws no mark, so the same key would look like
   typeahead and act, one key from a destructive command.
4. **The next one that has it,** after the focused title or item, from the start again after the last: pressed again,
   the key cycles through every title or item that shares it, as typeahead cycles. A disabled item is skipped, as the
   arrow keys skip it; an unavailable item is reached, so its reason is read. A submenu's own items answer only while
   the focus is in the submenu.
5. **Before typeahead, and only for its own keys.** A key that is a mnemonic of a title in the bar, or of an item in
   the open menu, goes to the mnemonic; any other key goes to first-character typeahead, unchanged.
6. **Not a mnemonic:** a key with Ctrl, Alt or Meta (Shift is allowed, as typeahead allows it), and a key during an
   input method's composition (`isComposing`, or `keyCode` 229).
7. **Drawn after a label that does not start with it,** as Windows does in Japanese: ファイル(F). It follows the whole
   label, an ellipsis too (開く…(O), where Windows writes 開く(O)…): a mark inside the label's element puts an element
   boundary in the name, which jsdom's name computation, and so a product's tests, read as a space ("開く …"). A label that
   starts with the letter, in any case, after NFKC (so "Ｆｉｌｅ" counts), draws nothing more. The mark is a
   `.datum-menu-mnemonic` that draws "(F)" from its `data-key`, in the label's colour, with no underline and never
   broken from its parentheses.
8. **Not part of the name.** The mark is `aria-hidden` and its characters are not text in the element, so a checker
   counts only the label in the visible name, as with a shortcut (#241). No `aria-keyshortcuts`: the key works only
   while the bar or the menu has the focus, as typeahead does, and the attribute says a key that works from the page.

## Rejected

- **Running the item, as Windows does with a unique access key.** See point 3. A product that wants it can still bind
  its own keys.
- **Opening the title's menu.** The WAI-ARIA menu bar's typeahead moves focus only, and Enter or ↓ opens it.
- **An underlined letter.** The issue does not ask for one, and in a Japanese label there is no Latin letter for it to
  sit under. So in an English label whose first letter is its mnemonic nothing tells it from typeahead, which is why
  the key only moves (point 3).
- **Matching by `event.key`.** It is a different character under another layout, and "Process" with an input method.
- **The mark before a closing ellipsis, 開く(O)…,** as Windows writes it. See point 7: it would change the name a
  product's jsdom tests compute. The owner may still prefer it; it is in the backlog.
- **Alt+letter, and a lone Alt to reach the bar.** Browsers take Alt+F and Alt+E for their own menus, and a lone Alt
  can move the focus to the browser's own menu instead of the page's. The application binds F10 to the bar instead (see the menu bar's page).

## Consequences

- `MenuItem`, `Submenu` and `MenuBarMenu` have a new optional prop; the API report changes.
- A `ContextMenu` gets the same keys, as its items are `MenuItem`s.
- Plain HTML gets the mark from `.datum-menu-mnemonic` and `data-key`; the keys are the page's, as typeahead is.
- Checked in jsdom (`mnemonic.test.ts`, `Menu.test.tsx`, `MenuBar.test.tsx`) and in Chromium, WebKit and Firefox
  through Playwright (`menu-bar.checks.mjs`). Not checked: a real input method on a real keyboard, and a screen reader.
