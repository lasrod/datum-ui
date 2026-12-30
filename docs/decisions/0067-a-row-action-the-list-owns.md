# 0067: A row action the list owns

Status: accepted (2026-12-17). Issue #253, for Assurance Forge's Problems panel (lasrod/assurance-forge#1329). The
owner chose B from screenshots of four options drawn by the interaction designer.

## Context

A `ListBox` row sometimes needs one action of its own: the Problems panel offers **Hide problems like this** on a
problem. A context menu (decisions/0065) gives it to a mouse and to Shift+F10, but nothing on the screen says it is
there, and a touch screen has no right click. A button inside `role="option"` fails axe's `nested-interactive`: an
option is read as one name, so a control inside it is lost to a screen reader and takes keys the list expects (#177).
APG says a listbox is not for items that hold controls.

## Decision

1. **The list owns one row action, outside every option.** With `rowAction`, `ListBox` puts the list in a
   `.datum-list-frame` and a `<button class="datum-list-row-action">` after it: next in the Tab order after the list,
   placed absolutely on the selected row, 4px in from its end. The options stay plain APG options. The button opens a
   menu (`Menu`, `placement="bottom end"`, as 0066's rule for a trigger at a region's end).
2. **It is on the selected row,** and follows it: ListBox places it from the rows as drawn, again on every render, on a
   scroll of a list that scrolls in its own box, and on a resize of the frame, the list or any row (a wrap, a font
   loading, a redraw). It is hidden (`hidden`) while no row is selected and while the selected row is scrolled out of
   the list, unless its menu is open, which is anchored to it; if it had the focus then, the focus goes back to the
   list's Tab stop, never to nothing. So does a focus whose button goes: a command that removes its row, unselects it,
   or selects the pointer's row. A selected row that is unavailable has no action, as an unavailable row under the
   pointer has none. When the selection moves while the selected row's menu is open, that menu closes, so no command
   acts on, and no mark stays on, a row it was not opened for. Shift+Tab goes back to the list.
3. **Every row keeps its room.** With a row action every row's end padding is the hit area plus 8px, so no label
   reflows as the action moves, and the meta ends 4px before it. The button is in the page, hidden, while nothing is
   selected, so the room is there from the start.
4. **Drawn as the field's action (0066):** Lucide's ellipsis at 16px in `text.secondary` at rest, `text.primary` on
   hover, focus and open; a chip 2px round the glyph (`optical-offset-2`), the hover and pressed surfaces on it, the
   pressed chip while the menu is open; the focus ring on the chip's inner edge. Its hit area is one list row square,
   24, 32 or 48px by density. In forced colours as 0066: the glyph in `ButtonText`, no chip fill, a 1px boundary while
   open, the 2px `Highlight` ring for focus. The properties are the field's names and tokens; the glyph is copied, as
   each component's glyph is.
5. **Where the pointer can hover, a second one on the row under it** (`data-hover`, `tabindex="-1"`), named for that
   row. A press on it opens that row's menu **without selecting it**, so the selection, and what other views show of
   it, does not move. None on the selected row, which has its own, nor on an unavailable row. Not under a touch
   screen's pointer: React shows it only when `(hover: hover) and (pointer: fine)` matches and the pointer is not a
   touch, and the CSS hides it under `(hover: none), (pointer: coarse), (pointer: none)` for a page without React. While
   the pointer is on it the row has `data-hover`, so it keeps its hover surface; when the rows scroll under a pointer at
   rest, the row under it is found again. As its menu closes, the focus that
   comes back to it goes on to the list's Tab stop, since it is not a Tab stop and goes with the pointer.
6. **The row a menu is open for has `data-context-target`** (0065) while it is open: the outline on a row that is not
   selected, nothing more on the selected one.
7. **The name is made from the row's label:** "Actions for Sn1: Evidence is stale", the menu named the same. The words
   are copy, `actionLabel`, with an English default, as on `FieldMenu`; `label` gives the whole name, for a label that
   is not text. Without either and with a label that is not text, a development warning says so.
8. **Shift+F10 and the context menu on a row still work.** A product's `useContextMenu` on what holds the list is
   unchanged; the frame is inside it.
9. **The meta keeps its words in every script.** A long Japanese name squeezed its meta 「コンテキスト」 to a character a
   line, since 0019 lets the meta shrink first to its longest word, and Japanese has no spaces. `word-break: keep-all`
   on `.datum-list-item-meta`: the name wraps first, as in English, and a meta of several words still wraps between
   them (0019's reason, a narrow row, is kept).

### The React API

```ts
rowAction?: {
  children: (item: ListItem<V>) => ReactNode;                     // the menu's items for a row
  onAction?: (id: string, value: V, anchor: MenuAnchor | null) => void;
  actionLabel?: (name: string) => string;                          // copy: "Actions for " + name
  label?: (item: ListItem<V>) => string;                           // the whole name, where the label is not text
};
```

One prop, on a selection `ListBox` only. The menu's items are a function of the row, so one menu serves the selected
row and the pointer's, and the items can name or scope their row ("Delete Pedestrian 3", 0065.7). `onAction` gets the
row's value with the item's id, so a product needs no state of its own to know which row the command came from; an
item's own `onAction` still works. The naming props are `FieldMenu`'s, so a product learns one way. An action list
(`onAction` on the list, 0047) has no selected row to hold the button, and its rows already open something, so the
type refuses `rowAction` there. `Menu` gained `onOpenChange`, which the list needs to mark the row; it is public, for a
product that marks what a menu is for.

### A (?) inside an option

A `Toggletip` inside an option is a control inside an option: the same `nested-interactive` failure, and #177's keys.
It cannot stay. What it says goes into the row's menu, as an item that opens the explanation (a menu item's `help`,
or a command that shows it), or into the selected row's details, where the full text of a problem already is. A list
whose every row is asked about is a `Table` with a `Toggletip` column (decisions/0056). No workbench composition puts
a control inside an option; only `List.test.tsx` does, to keep #177's keys working for a product that has not moved.

## Changed on 2026-12-31 (#422)

An accessibility audit of Assurance Forge found three faults in it.

- **Closing a menu gave the focus to the list's Tab stop,** which could be another row, out of view (5). Now the row
  whose menu it was takes the focus and the Tab stop, and is brought into view. If it has gone, the list's Tab stop does.
- **Shift+F10 on a row that is not selected said nothing of its menu** (8). Now that key and the context-menu key open
  the row's own menu, and the list keeps the key from a `useContextMenu` round it. Where `when` is false it does not.
  The right click stays the product's.
- **The "⋯" was 24px on a touch screen at compact** (4). Under a coarse pointer it is now at least 48px wide and as high
  as its row up to 48px. A row of one line keeps its height, so there it is 24px high at compact: the touch density
  gives 48px.

## Rejected

- **A. Nothing more than the context menu:** no visible route, none on touch.
- **C. A grid with a "⋯" cell on every row:** a new component, a grid's semantics for a list, and six marks where one
  is needed.
- **D. A toolbar under the list acting on the selection:** robust, but away from the row, and a row of height in a
  short dock.
- **The action on the focused row rather than the selected one:** the focus leaves the list to reach it, so the row it
  was on is no longer shown as focused.
- **CSS anchor positioning** in place of measuring: not in every browser the products support yet.

## Consequences

- Assurance Forge gives its Problems list `rowAction` with **Hide problems like this**, and moves the (?) out of the
  option, into the menu or the details.
- `className` stays on the list; a product that sized the list as a flex child sizes the frame's parent instead, or
  the frame through `.datum-list-frame`.
- The workbench shows the states in a matrix (flat and grouped), the real list scrolling in its own box, and the
  Diagram workspace's Problems list.
- Not checked: a real screen reader, Firefox, Safari, a real touch screen (Chromium's emulation only), right to left
  (the button is placed with a logical inset and should mirror), and a windowed list (ListBox is not windowed).
