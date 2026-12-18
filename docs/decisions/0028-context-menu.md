# 0028 — A context menu, opened at a point, with items that say why they cannot be chosen

**Status:** accepted, 21 November 2026. Answers issue #24. Builds on [0009](0009-overlays.md) and
[0025](0025-menu-bar.md).

## Context

Assurance Forge draws its diagram on a canvas. Right-clicking a node, or the empty canvas, should list
every kind of element that can be added there, and grey out the kinds that cannot, each with the reason:
"A Solution is a leaf: nothing goes under it." The backlog listed a context menu on the outliner and the
viewport, and noted that React Aria has no trigger for one.

A canvas has no element per node, so the menu cannot hang from the element under the pointer: only the
product knows what is there. A keyboard user opens a context menu with the context-menu key or
Shift+F10, and the menu should then appear at what has focus, which on a canvas is a node only the
product can place. A `MenuItem`'s `note` was already shown on the item, but it was part of the item's
name, so a screen reader read "Save Nothing has changed" as one name.

React Aria 1.22 has a context-menu mode on `MenuTrigger`, but it wraps the element it belongs to as a
pressable trigger, adds press handlers to it, and opens a keyboard menu at the element's centre, not at a
point the product chooses.

## Decision

1. **`ContextMenu`**, controlled: `open`, `position` (a point in client pixels), `onOpenChange`,
   `openedBy` (`pointer` or `keyboard`), `label` and `onAction`. Its children are the menu's parts,
   `MenuItem`, `MenuSection`, `MenuSeparator` and `Submenu`, so it looks and behaves as every DATUM menu:
   arrow keys, typeahead, Enter or Space chooses, Escape closes, focus returns to where it was. It is
   React Aria's `Menu` in a `Popover`, placed from the point through `getTargetRect`; React Aria needs a
   trigger element, so a hidden button that names the menu stands in for one. Opened from the keyboard
   it starts on its first item; opened by the pointer it starts on the menu, as a menu opened by a click
   does.
2. **`useContextMenu`** owns the pointer and keyboard handling. Its `triggerProps` (`onContextMenu`,
   `onKeyDown`) go on the element the menu belongs to, any element, a canvas included. A `contextmenu`
   event (right click, Ctrl+click, a long press where the platform sends one) opens it at the event's
   `clientX` and `clientY`; the context-menu key or Shift+F10 at `keyboardPosition(element)`, which by
   default is below the start of the element's active descendant or focused child. `onOpen` is asked
   first, with the point, the source, the element and the event's target, so the product can hit-test
   its canvas and select what is there, or return `false` and leave the browser its own menu. Before it
   opens, the element takes focus if it can, so Escape returns there. A `contextmenu` event that a
   platform sends after the key is taken as the key, and does not move the menu.
3. **Where it opens.** Below and after the point, at no offset, as a platform's menu does. Near the end
   edge it opens back from the point rather than sliding under the pointer, where a button's release
   could choose an item; near the bottom it opens above. It stays 12px inside the viewport, as React
   Aria keeps every overlay, and a point outside the viewport is brought into it.
4. **What closes it**: a click outside, Escape and a choice, as any menu; a secondary press outside, so
   a right click elsewhere opens a menu there instead; a scroll of what holds the element it was opened on, the page's or a
   container's (first any scroll outside it; see the note below); a wheel outside it, which may pan a canvas without scrolling anything; and a window
   blur. The browser's own menu never opens over it.
5. **A reason is a description.** `MenuItem`'s `note` is now the item's accessible description, and its
   shortcut too: the name is the label alone. This changes every menu, not only the context menu, and
   is what React Aria's label, description and keyboard slots are for. The note stays a line under the
   name, in `text.secondary` at metadata size, on a disabled item as well, since a reason is content.
6. **`unavailable` for an item the person should hear about.** A `disabled` item is skipped by the
   arrow keys, so a keyboard or screen reader user never meets its reason. The context menu's "Add" items
   that a node cannot take are `unavailable` with a `note`: in reach, described, and choosing one does
   nothing. `disabled` with a `note` still shows and describes the reason, for an item that is truly out
   of reach.
7. **No new token, class or look.** It is the menu surface of [0009](0009-overlays.md). The only style
   change is a fix this work found: in forced colours a focused unavailable item lost its outline, so
   focus vanished on it. It now keeps the `Highlight` outline other items have.

## Not chosen

- **React Aria's `MenuTrigger trigger="contextMenu"`.** It makes the element a pressable trigger, which a
  canvas with its own drag and selection does not want, and its keyboard menu opens at the element's
  centre, not at the selected node.
- **An uncontrolled component that wraps its element** (`<ContextMenu target={<canvas/>}>`). The product
  must decide what the menu is about before it opens, from the point, so it holds the state anyway.
- **The reason only in a tooltip.** A disabled item takes no hover in a menu, and a tooltip is never the
  only route to something essential ([0009](0009-overlays.md)).
- **Shifting the menu along the edge, React Aria's default.** It puts the menu under the pointer.

## Consequences

- Every menu's items with a `note` or a `shortcut` have a shorter name, with the note and the shortcut
  as their description. Tests that found an item by a name including its note match the label alone.
- Plain HTML gets the look from the menu classes, with the note's id in the item's `aria-describedby`
  (`overlay.css`). Placing it at the pointer, the keys and dismissal are the page's.
- The workbench's live diagram (Components) and the Diagram workspace composition have a context menu on
  their canvas, over plain fixture rules for what each kind of node takes, which are not a notation's;
  adding has nothing behind it, and the status line says so. The Components page shows two whole menus
  in place.
- Render `ContextMenu` beside the element, not inside it: React sends events from a portal up its own
  tree, so the menu's keys would reach the element's handlers. The hook ignores them; the element's own
  handlers would not.
- **Added by #281.** A note is the item's description, not part of its name, so axe's experimental
  `label-content-name-mismatch` reports an item with one: it counts the note's visible text in the item's visible
  name, which is then not in the name. WCAG 2.5.3 still holds: the visible label is the name, and the name
  starts with it. The note is not a label but a line about the item, as a list item's second line is
  ([0048](0048-list-second-line-and-groups.md)); putting it in the name would read it at every arrow press and
  make a voice command say it. No code change. An audit that enables axe's experimental rules will report it, and
  can disregard it for a menu item with a note. *Changed by #315*: the note is drawn from `data-text`, as a shortcut
  is (#241, [0025](0025-menu-bar.md)), and its words are a visually hidden description, so axe no longer reports the
  item. A `Select` option's reason and detail are drawn the same way. A `ListBox` item's second line is not: it is on
  the page, where drawn words could not be found in page or copied.
- **Also added by #281.** An item with a note is laid out as a list item with a second line
  ([0048](0048-list-second-line-and-groups.md)): 4px block padding, at least a control tall (32, 40 or 48px by
  density), so the focus ring, inset 2px, clears the note's descenders by 2px, and its icon, check mark, shortcut,
  help mark and submenu mark on the label's first line, as an option's icon is in a list. It was 36px with DATUM's
  type, its ring over the note, and its icon centred on both lines.
- Not checked: a real screen reader (only Chromium's accessibility tree and the roles in tests), Firefox
  and Safari, a touch device, and iOS, which sends no `contextmenu` event for a long press, so there a
  product needs its own long-press handling.

## Changed after 0.4.0-rc.3: which scrolls close it (#48)

At first any scroll outside the menu closed it. In Assurance Forge a right click on a canvas node selects
it, the Argument Navigator then scrolls that node's row into view, and that scroll, in another panel,
closed the menu that had just opened. A scroll closes the menu because what it was opened on has moved,
and a scroll of a container that does not hold that element moves nothing under the menu.

`ContextMenu` now takes `anchor`, the element it was opened on, which `useContextMenu` fills with the
event's target (`openAt` takes one as its third argument). Only a scroll of an element that contains the
anchor closes the menu, and not one in the two frames after it opened, which is the page's answer to the
opening input: the rule `Toggletip` and `ConsequencePopover` already follow through `useNextInteraction`
(`decisions/0036`). Without an anchor, or once it has left the page, any scroll outside the menu closes
it, as before. A wheel outside it still closes it wherever it is: it may pan a canvas without scrolling
anything.

## Changed after 0.4.0-rc.3: where an unavailable item's reason shows (#47)

Items 5 and 6 put an unavailable item's reason in its `note`, a line under its name. A context menu of
kinds a node cannot take grew by a line for each. An unavailable item now takes `reason`
([0038](0038-unavailable-controls-say-why.md)): still its description, hidden, and shown beside the
menu when the item is chosen or rested on, with the menu kept open. `note` stays as standing text, for
a `disabled` item and where the words should stand. "The reason only in a tooltip" was not chosen
here because a disabled item takes no hover and a tooltip was the only route; a reason is now the
item's description as well, is said on a press, and opens from the keyboard.

## Changed after 0.4.3: the row it is open for is marked (#252)

Opened on a list or tree row that was not selected, the menu showed nothing on the row, so "this" in its commands had
no visible subject. `useContextMenu` now sets `data-context-target` on the row it was opened for while the menu is open:
the option or tree item under the pointer, or for Shift+F10 and the Menu key the one with the focus or the active
descendant. It removes it when the menu closes, opens on another row, or the hook's component goes. Where there is no
such row, as on a canvas, nothing is set, and `openAt` sets nothing. list.css draws the mark
([0065](0065-the-row-a-context-menu-is-for.md)).
