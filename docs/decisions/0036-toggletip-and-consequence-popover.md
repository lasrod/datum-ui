# 0036 — A toggletip, for what someone asks to read, and a consequence popover, for what they are told

**Status:** accepted, 6 December 2026. Answers issue #44. Builds on [0009](0009-overlays.md),
[0030](0030-anchored-tooltip-and-defined-terms.md) and [0033](0033-notice.md). The design, with the task
model and every option, is [designs/toggletip-and-consequence.md](../designs/toggletip-and-consequence.md).

## Context

Assurance Forge is removing standing explanatory text, hints under fields and notes beside controls,
because people found it overwhelming. The text moves to one of two places: behind a small mark, read when
someone wants it, or into one line at the moment of action, beside the control just used, saying what the
action did or is about to do.

DATUM had neither. A `Tooltip` opens on hover and focus and may hold nothing interactive; a `Popover`
needs its own button and moves focus in; a `Dialog` stops the work; a `Notice` is for what the person did
not do, at a corner.

## Decision

1. **`Toggletip`**: a 16px mark after a label's last word (Lucide `circle-help`, or `triangle-alert` for
   `variant="warning"`), a button whose text is in a surface below it. `label` names it ("More information"
   by default; give one per instance where several share a view, "More information: Snap to grid"), `link`
   adds one link or link-like button after the text, `warningLabel` localises a warning's default name,
   and `warningLead` its lead, which the product writes whole ("Warning:", "注意：").
2. **`ConsequencePopover`**, controlled and always mounted: `open`, `anchor` (an element, a ref or a
   rectangle in client pixels), `message`, `onClose`. **Informing** (the default) says what was done, with
   `undo` (`{ onUndo, label, shortcut }`); **confirming** (`mode="confirm"`) asks first, with
   `confirmLabel`, `cancelLabel`, `onConfirm`, `onCancel` and `risky`. One at a time: a new one replaces the
   one before.
3. **Undo by keyboard (D1).** Informing takes no focus. F6 moves focus to Undo and F6 again returns it,
   through the helper `Notice` now uses too (`useF6Route`); while both are open the one that opened last
   answers. Ctrl+Z stays the application's own; `shortcut` only describes Undo. The message is announced
   politely.
4. **The next interaction (D2)** closes an informing popover: a pointer press anywhere but on it, any key
   but a modifier alone or F6, a wheel, a scroll of what holds its anchor, the window losing focus. Escape
   closes it too. It never times out. The listener (`useNextInteraction`) is shared with
   `useAnchoredTooltip`, whose own set it keeps. A toggletip closes on a press outside it, Escape, focus
   leaving it, and a scroll of what holds its mark; not on a key or a window blur. A scroll counts only if
   it is the person's: one in the two frames after the popover opened, or after focus moved, is the page
   answering that input (`focus()` scrolling a field into view) and does not close it. Tab and Shift+Tab
   from Undo go back to where F6 came from, as F6 does, and close it: it is a moment, not a place in the
   page's order, so Tab never cycles in it.
5. **Announced from a region that was there (D3).** The mark is a disclosure button (`aria-expanded`,
   `aria-controls`); its content is a polite live region in the page, empty, from the first render, filled
   when it opens and emptied when it closes. Focus stays on the mark. The informing popover's message is
   the same kind of region, kept a few seconds after it closes (`CONSEQUENCE_CLEAR_DELAY`, 5 s), hidden,
   so a fast key does not cut the announcement off, and then emptied, so a later read of the page does not
   meet a stale line; its buttons are outside it. A confirming popover has no live region: its message
   names the dialog, and focus moving there reads it. In plain HTML a closed `popover` is not rendered, so
   not in the accessibility tree: each region is a visually hidden paragraph beside its popover, always
   there, which the page gives the same text. An Undo is said where the product says its own Undo: the
   Studio's polite region.
6. **The mark (D4)**: bare, `text.secondary`, with a hit area of a list row (24/32/48px) centred on the
   glyph and outside the layout, so a label's line never grows. Hover draws `surface.hover` and open
   `surface.pressed` on a chip 4px round the glyph, at the control radius; the focus ring goes round the
   chip. The glyph is 8px after the text, so the chip is 4px and the ring 2px clear of it; the layout sees
   only those 8px and the glyph (`flex: none`), so nothing wraps for the hit area. A hit area never takes a
   neighbour's: in a property label it is no wider than the glyph and the 8px column gap either side. After
   a `<label>` (a checkbox's, a field's), which is a target of its own, it starts at the text's end with the
   glyph 8px in, rather than centred on the glyph. Over a control, on a field's label line and in a property
   label when a narrow panel stacks the row, it is 24px tall, ending above the control, and the chip is 2px
   round the glyph with the focus ring drawn on the chip's inner edge: a field's label line is 16px with the
   control 4px under it, and a 4px chip with the ring outside it reached 0.9px and 2.9px into the input, and
   in forced colours the open outline merged with the field's boundary. The control stays where it is
   without a mark, so fields side by side stay level. A stacked property row keeps its label directly over
   its value: the owner preferred that spacing to a 4px gap, from screenshots of both. There the 24px hit
   area is hung from the line's top, so it is exactly the 4px row gap above (the least at any density) and
   the 20px line, and ends where the value starts; the glyph is centred on the line and the chip is 1px
   round it, ending 1px above the value.
7. **Hover (D5)**: the pointer resting on the mark for 300 ms opens it, at once within 300 ms of one
   closing, and it stays while the pointer is on the mark or its text, closing 200 ms after it leaves both.
   A click, Enter or Space opens and pins it; a click on a hover-opened one pins it rather than closing it.
   Focus alone does not open it, so Tab through a panel stays quiet. A touch hover does nothing.
8. **A warning is more than a colour (D6)**: its own shape, `status.warning` on the glyph, and text that
   starts with a medium-weight lead, "Warning:" by default. The product writes the whole lead, punctuation
   and all, since it is not the same in every language ("注意："); it is kept on a line with the first word
   (a no-break space after a Latin lead, a word joiner after full-width punctuation). A menu item's help
   tooltip starts the same way. Forced colours keep the shape and the word.
9. **After a menu command (D7)**, the anchor is the menu's trigger, or the context menu's point, since the
   item has gone. `onAction` on `Menu`, `MenuBarMenu` and `ContextMenu` now receives it as its second
   argument (`MenuAnchor`), and `MenuItem`'s own `onAction` as its first.
10. **In a menu item (D8)**: `help` on `MenuItem` puts a 16px mark at the item's end, not focusable; its
    text is the item's description, and shows in a tooltip beside the menu while the item is focused or
    hovered, after 300 ms. No link: a menu holds commands. A menu with a mark on any item keeps its column
    on every item, as the check column is kept, so shortcuts and labels line up. Where neither side of the
    menu has room for the tooltip (about 12rem), as at 320px, it goes below the menu, or above where that
    does not fit: never across the menu, which hid the item it explains. Not leaving it out there: the
    description carries the text for assistive technology, but a sighted person would lose it.
11. **Confirming (D9)** uses the action's own verb and Cancel; it starts on the action, or on Cancel when
    `risky`. It is a non-modal dialog named by its message: Tab stays between its two buttons, and focus
    returns to the control, or to the menu's trigger. Escape, a press outside, a click outside that comes
    without a press (from a script or an assistive technology), and focus moving outside, except to another
    surface F6 reaches, are Cancel: a question is never left open behind a dialog it did not open.
12. **When the anchor scrolls (D10)**, confirming follows it, held at the edge of the region it scrolled out
    of, and never closes for a scroll, a resize or a layout change. A toggletip and an informing popover
    close on a scroll instead.
13. **Place and layout (D11)**: below the anchor, start-aligned, 4px clear, above where it does not fit. The
    message and its buttons share one row and wrap to two when the message does not fit beside them; the
    buttons stay at the end, the action last; Undo is a ghost button. 8px inside the boundary, and the
    message 4px more, so its text is 12px in, as a notice's is, and a focused button's ring stays inside.
14. **Names (D12)**: "More information" and "Warning" by default, and `label` per instance.
15. **The toggletip's text and caret (D13).** The owner chose option D from screenshots: the metadata type,
    12/16, at a tooltip's padding (4px 8px), and a caret pointing at the mark. The caret is an 8px square
    turned 45°, in `surface.panel` with a `line.control` boundary on its two outer sides; its centre is on the
    inner edge of the surface's boundary, so it covers that line between its sides, and the half inside the
    surface is clipped. Its tip is about 2px clear of the chip and points at the glyph's centre; it flips with
    the surface, and its centre stays at least the overlay radius plus half its width from a corner. No new
    token. In forced colours it keeps its shape, in Canvas and CanvasText. Both depart from the design note's
    recommendation (control type, 14/20, and no caret).
16. **Plain HTML (D14)**: the classes, the native `popover` attribute (`auto` for a toggletip, which brings
    light dismiss, Escape, one at a time and Tab into its text from the mark; `manual` for informing), a
    non-modal `<dialog>` opened with `show()` for confirming, and CSS anchor positioning. The page fills the
    regions and adds hover, the next interaction and the keys; `vanilla.html` has a script that does.
17. **Hosts.** `Checkbox` and `Field` take a `toggletip` node: after the checkbox's `<label>`, never inside it,
    which would join its name; beside a field's label. A `PropertyRow`'s `label` takes it as a node. A
    field's `hint` stays for an instruction needed to fill the field (WCAG 3.3.2).

### Why a caret, when 0009 has none

0009 gave every overlay one surface, without a pointer, because a menu or a popover sits against the
control that opened it. The owner chose the caret from screenshots. What it adds: a menu's trigger is as
wide as the menu's start, but a toggletip's mark is 16px, after a label's last word, in a column of labels
that may each have one, and the surface beside it is much wider; the caret says which mark it belongs to.
It is drawn from the surface's own fill and boundary and adds no colour. The consequence popover, below a
whole control and start-aligned to it, has none.

## Not chosen

- **Re-using `Popover` for the toggletip**: it moves focus in on open, which a hover cannot do, and a
  focused surface is read instead of the label.
- **React Aria's `Popover` for either.** It mounts its content when it opens, so a live region inside it is
  added with its text and usually not announced, and it closes when its trigger scrolls. Both use React
  Aria's `useOverlayPosition` in a portal that is always there. That needs `react-aria` as a direct
  dependency, at the version `react-aria-components` pins.
- **Moving focus into the informing popover**, or an `alertdialog`: it interrupts what the person was doing,
  which is what the issue asks it not to do.
- **A timeout** for an informing popover: it would take Undo away from someone reading slowly (WCAG 2.2.1).
- **Opening a toggletip on focus**, as a tooltip does: Tab through a panel of marks would open each.
- **A ghost icon button as the mark** (D4 B): it grows a property row and reads as a command.
- **A 12px glyph with a 24px hit area at every density** (D4 C): a 1.5 stroke under 1px, and a smaller
  target at touch than DATUM promises.
- **Control type for the toggletip's text** (D13, the note's recommendation), and **no caret**: see 15.
- **`bindToggletip` and `showConsequence`** as a framework-free package (D14 B): a third behaviour package
  for behaviour the viewer may not need.
- **Clipping a property label's overflow** to keep the hit area off the value: Chrome applies
  `overflow-clip-margin` only when both axes clip, which cut the chip and the ring at the label's edge.
- **A shadow**: both are opened by the person, beside what they did (0009); a notice keeps the only one.
- **Stacking consequences**: one at a time, as a notice is.

## Consequences

- `Toggletip`, `TOGGLETIP_DELAY`, `ConsequencePopover`, `CONSEQUENCE_CLEAR_DELAY` and their types, and `MenuAnchor`, from
  `@assurance-forge/datum-react`; `.datum-toggletip`, `-content`, `-text`, `-link`, `-caret`,
  `.datum-menu-item-help`, `.datum-checkbox-group`, `.datum-field-label-row` and `.datum-consequence`,
  `-message`, `-actions` from `@assurance-forge/datum-css`.
- `onAction` on `Menu`, `MenuBarMenu` and `ContextMenu` has a second argument. Code that ignores it is
  unchanged.
- `Notice`'s F6 is a shared helper, and a consequence popover takes F6 first while both are open.
- `useAnchoredTooltip` takes `warmth` (a shared warm clock) and `isInside`, and `AnchoredTooltip` takes
  `'end top'` placement and a `lead`.
- datum-css ships three Lucide paths as masks, the table's sort arrow among them, with Lucide's ISC notice
  in a comment the bundle keeps (`THIRD_PARTY_NOTICES.md`).
- The workbench shows both on the Components page as state matrices and live, with a property panel, a
  checkbox, a field, a menu with a help mark and a confirming command, a context menu and a dialog. In the
  Simulation Studio the start position's paragraph about s, t and heading is gone: each label has a mark
  instead, and unticking Show hidden entities while a hidden one is selected says beside the checkbox that
  the selection went, with Undo.
- `interact.mjs` and `vanilla.mjs` check the keys, focus, dismissal, hover timing, placement, the flip, the
  caret's alignment, the hit areas and F6 into Undo; after the design review and the accessibility audit,
  also the checkbox mark's 8px at every density, the hit areas over a control and in a stacked row, Tab
  from Undo, a click and focus leaving a question, a scroll the opening caused, the menu's help column and
  its tooltip at 320px, Undo said in a polite region, and in plain HTML the regions in the accessibility
  tree before their text and the example menu's keys.
- Observed in review and kept (D11 as chosen): in Japanese at touch density the Studio's informing message
  is long enough that Undo wraps to a second row of its own, nearly empty. That is the wrap D11 chose
  (message first, buttons at the end), not a fault of this case.
- The Studio's observed s, t and heading carry the same marks as the start position, since the numbers
  mean the same.
- Not checked: a real screen reader's announcements (only that each region is in the page, empty, before
  its text), right to left in a browser (the caret's side follows React Aria's locale, as `Select` does, and
  the workbench has no right-to-left locale), Firefox and Safari, a Tauri window's F6, touch and a pen, and
  how often a consequence popover covers what the person clicks next, and whether 5 s is long enough for a
  slow speech rate to finish a long message before its region empties (removing text does not stop speech
  already queued in NVDA or VoiceOver, which is what the delay relies on). The menu help's tooltip is hidden
  from assistive technology while the menu is open, since React Aria's menus hide what is outside them; the
  item's description carries the same text.
