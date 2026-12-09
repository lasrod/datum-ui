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
13. **Place and layout (D11)**: below the anchor, start-aligned, 4px clear, above where it does not fit
    (bounded across by the anchor's region since #53, and down since D16: see the changes below). The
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

## Changed after 0.4.0-rc.4: a consequence popover stays inside its anchor's region (#53)

Assurance Forge put a "Cancel review" confirm on a control at the end of the diagram's bar. Placed
start-aligned and bounded only by the window (React Aria's `useOverlayPosition`, 12px from the window's
sides), it crossed into the next dock and covered Element Properties. The same happens in the workbench's
Diagram workspace, where it covered the Details dock, and to a control at the end of a 14rem dock, where
the window pushed it back over the diagram. The owner saw three options, shot from the running workspace
at 1480px in both places: the end of the diagram's bar, and the end of the 14rem Details dock.

- **A. As before**: start-aligned, bounded by the window. Covers the Details dock in the first case, and
  spills out of the dock over the diagram in the second.
- **B. Shift inside the anchor's region.** It moves back until its end is 8px inside the region; in a
  region narrower than itself it narrows to the region and wraps, the message onto three lines and the
  buttons one above the other. Inside in both cases, but tall in the narrow one. Chosen: the owner
  preferred wrapping tall when narrow to spilling out.
- **C. Flip to end-aligned** with the anchor. The same as B in the first case, where the anchor is flush
  with the region's end; in the second it still reaches back over the diagram.

**D15. Now.** A consequence popover, confirming and informing, is bounded across by its anchor's
**region**: the nearest ancestor of the anchor that is a block of panel on the frame (design spec §2),
that is the nearest of `[data-datum-region]`, `.datum-workspace-stack-view`, `.datum-workspace-dock`,
`.datum-workspace-centre` and `.datum-panel` (`CONSEQUENCE_REGION` in `ConsequencePopover.tsx`). A product whose regions are not
DATUM's marks its own with `data-datum-region`. With no region, the window bounds it, as before. For a
rectangle anchor, such as a context menu's point, the region is the one under the rectangle's centre; when
the anchor has gone, the one holding where focus went.

- It stays 8px inside the region, the gap between two regions on the frame, and 12px inside the window as
  before. A region partly scrolled out of view bounds it by the part that can be seen.
- Start-aligned below its anchor where that fits; otherwise it moves back inside the region.
- When the region is narrower than its own width, it narrows to the region (`--datum-consequence-room`,
  which `max-inline-size` takes) and wraps: the message onto more lines, then the buttons one above the
  other, at the end, the action last. It is never narrower than its widest button, so only a region
  narrower than that lets it cross the region's edge, starting at the region's start.
- Down, nothing changed then: 4px below, above where it does not fit below in the window and there is more
  room above (bounded down by the region too since D16, below). Confirming follows its anchor through
  scrolls and layout changes, held at the edge of the region the anchor scrolled out of (D10); informing
  still closes on a scroll.

**Informing too.** The harm is the same, an Undo covering the next dock, and one rule is easier to predict
and to document; an informing message is usually shorter, so it moves less often.

**Mechanism.** React Aria's `boundaryElement` was checked in react-aria 3.53.1 (`calculatePosition`): it
does shift the overlay across to stay inside the boundary, but it does not narrow it (an overlay wider than
the boundary is start-aligned and overflows the end), and it also bounds the block axis: the flip measures
room inside the boundary, and the boundary's foot sets a `max-height` that a popover with visible overflow
spills out of. A region such as a panel can be short. So `ConsequencePopover` no longer uses
`useOverlayPosition`: it finds the region, sets `--datum-consequence-room` to the span it may take, measures
itself and places itself, `position: fixed`, each frame while open, writing only when something moved. The
flip and the window's 12px are as React Aria had them. The open popover is `inline-size: max-content` with
`min-inline-size: min-content`, so where it is put does not size it. Start follows the anchor's own
direction, as the menus' does.

**Plain HTML.** `vanilla.html` does it with CSS anchor positioning: the panel is named (`anchor-name`), the
popover's insets run from its control's start to 8px inside the panel's end, and a `@position-try` fallback
puts it 8px inside the panel at both ends, end-aligned and at its own width up to that span, so it narrows;
`flip-block` and both together follow. The recipe is in `consequence.css`'s header. A script that places
it instead sets `--datum-consequence-room`.

**What it costs.** In a narrow region a question is tall: three lines and two stacked buttons in a 14rem
dock, covering more of that dock's own content. A popover from a control at a region's end no longer starts
under it, so the eye travels back to its start.

- Checked: unit tests of the bounds and the placement (start, moved back, wider than its region, right to
  left, the flip) and of the region lookup for a dock, a panel and a marked region. In Chromium
  (`interact.mjs`): on the Components page's specimen, at compact and at touch in Japanese, the confirm at a
  region's end edge ends 8px inside it, 4px under its control, and the one in a 14rem region is no wider than
  the region less 16px, with both buttons inside it and hit by a press at their centre, each landing where
  the specimen draws it; it still starts on the action, keeps Tab between the two, and answers Escape with
  Cancel, returning focus. In the Diagram workspace at 1600 and 1024px, Cancel review asks inside the
  diagram, 8px from its end and clear of Details, follows its control through a resize, and Enter answers it
  and returns focus. In `vanilla.html` (`vanilla.mjs`), both popovers are inside the panel, 8px from its
  ends. Both themes, compact and touch, English and Japanese, at 1600, 1024 and 720px. The Components page's
  Consequence popover block has visual baselines, dark compact English and light touch Japanese.
- Not checked: the block axis against the region, which the owner then chose (D16, below). Right to left
  in a browser, Firefox and Safari, and a toggletip, which keeps React Aria's window bound.

## Changed after 0.4.0-rc.5: the region bounds it down as well as across (#53)

D15 left the block axis to the window, so a control in a centre's bar just above a bottom dock still
opened its question over that dock whenever the window had room below. The owner was asked whether the
region should bound it down too, and on 9 December 2026 chose yes, with the rule recommended to them.

**D16. Now.** Down, a consequence popover, confirming and informing, is placed in three steps, 4px from its
control:

1. **Below the control, inside the region**, 8px clear of the region's top and foot and 12px inside the
   window, where it fits: as before.
2. **Else above the control, inside the region.** The control in a centre's bar above a bottom dock asks
   above itself, over the centre, not over the dock.
3. **Else, where neither side fits inside the region** (a region too short for it, or one mostly scrolled
   out of the window), **the window decides, as it did before**: below where it fits in the window, else
   above, else the side with more room. It may then cross the region's top or foot: a question that cannot
   be read is worse than one over the neighbouring region.

The region is D15's, found the same way; one taller than the window, or partly out of it, bounds it by the
part in the window, 12px in. Across, nothing changed: start-aligned, moved back inside, narrowed and
wrapped in a narrow region. D10 is unchanged: a confirming popover follows its control through a scroll,
a resize or a layout change, and is placed by these steps each frame.

**Details chosen without the owner, behaviour only.**

- **It keeps the side it is on while that side still fits at the same step.** A control that moves while a
  question is open, scrolled or resized, would otherwise flip it to and fro each time it crossed the point
  where both sides fit. The rule's order is kept between steps: inside the region always wins over keeping
  its side, so a question above in the window goes back inside the region as soon as either side fits
  there. And a side is kept only at the step that chose it: the script records the step with the side, and
  a side the region chose is not carried into the window step, which starts below as step 3 says. Without
  that, a question above its control inside the region, whose region then shrank too short for either
  side, stayed above in the window and crossed the region's top over the bar or dock above it, though
  below fitted.
- **What counts as another anchor** is the anchor the product passes, not where it resolves: another
  element, another ref object, or a point where an element was (or the reverse). Opening, it is below where
  that fits, and so it is for another anchor given while it is open: the side it kept was the old anchor's.
  A point is the same anchor while it moves, though the product passes a new object each render, as a
  canvas pans or a menu's point follows its content; a ref is the same anchor while its element remounts,
  as a virtualised Tree or Table row does (#91), and while the script falls back to where focus went. A
  reset on the resolved place, as first written, put each of those below again every frame and flipped
  them across the point where both sides fit, which keeping its side is meant to prevent. A threshold on how
  far a point jumped was not chosen: no distance tells a pan from a new point reliably. A product that
  asks a new question at a new point closes the old one and opens again, and so starts below. Keeping its
  side is the React component's promise only: in plain HTML the browser chooses among the fallbacks, and
  may keep the position that last fitted or go back below (see Plain HTML).
- **An anchor held at a region's edge** (D10: a confirming popover's control scrolled out of its region is
  a line on the edge it left) is nearer that edge than the region's 8px, so 4px from it would never be
  inside the region and the window would always decide, regardless of the region's other edge. Inside the
  region it is held 8px in instead, so the first two steps still apply: below a line at the region's top,
  above a line at its foot, rather than over the dock beyond it. In the window step it is 4px from the
  anchor, as before. D10's line is on the edge of the region it scrolled out of, the scrolling ancestor
  that clips it, so only an anchor within the region's 8px of the bounds is held. The bounds are also
  capped at the window's 12px, and on a page that scrolls the document nothing clips the anchor to the
  window: an anchor further out, scrolled 300px above the window's top, say, is placed 4px from it, out
  of view with it, as before D16, not held at the window's top 300px from its control.
- **The window step is as it was** (the owner's "as today"), rather than, say, the side of the region with
  more room: in a short region, which side it crosses is the same as before D16, and a product that relied
  on it does not change.
- **Informing too**, as D15 decided for the horizontal: one rule is easier to predict and to document.

**Plain HTML.** `vanilla.html` adds the region's foot to the first position's bottom inset (8px inside the
panel's foot, never nearer than 12px to the window's), and `align-self: start`, which `flip-block` turns
into `end`, so the flipped popover sits against its control, 8px inside the panel's top. The rule needed
it before too: flipped without it, the popover went to the top of the space above its control, and no
check had flipped one. Then two window fallbacks, below and flipped, with only the window's 12px. What CSS
alone cannot do as the script does, said in `consequence.css`'s header and the example: in its window
fallbacks the popover ends 8px inside the region's end rather than starting under its control, because
Chromium 149 tried no more than five fallbacks (a sixth was never used, even where it alone fitted), and
keeping start-aligned window positions as well would make seven; and where nothing fits, the browser keeps
the first position rather than taking the side with more room; and while the control moves, the browser
may keep the position that last fitted or go back below where that fits again. The same Chromium did each
on different machines (above on the author's, below in CI), so plain HTML does not keep its side
dependably, and the check asks only that it is inside the region, 4px clear, on either side.

**What it costs.** A question from a control near its region's foot now covers the region's own content
above the control, the work the person is in, rather than the neighbouring dock. In a region too short for
it, it still crosses into the next region, as before.

- Checked: unit tests of the three steps, keeping its side, keeping it only at the step that chose it,
  starting below again for a new anchor while open, keeping its side while a point moves and while a ref's
  element remounts, an anchor beyond the window's top and foot on a page that scrolls the document (not
  held), a region taller than the window, a control partly outside its region (crossing its foot, crossing
  its top), held at the edge it scrolled out of (8px inside the region at its top and at its foot, and the
  window deciding when even that does not fit), and right to left giving the same vertical place. In Chromium (`interact.mjs`): the Components page's
  specimen gains two cases, a control in a bar at a region's foot above a bottom dock, which asks above
  itself inside the region though the window has room below, and a region no taller than its header, where
  the window decides, below, across the region's foot; each lands where the specimen draws it, at compact
  in English and at touch in Japanese. With the first region shrunk under the open question, too short
  for it on either side while the window has room on both, it goes below in the window rather than keeping
  the side the region chose, and returns above inside the region when it is tall enough again. Scrolled
  with the question open, the first follows its control above it, and scrolled until little of the region is in view it goes below in the window. In the Diagram
  workspace, Cancel review asks inside the diagram and clear of Problems below it, also with Problems at its
  largest, and in a window too short under it the window decides, above, across the diagram's top. In plain
  HTML (`vanilla.mjs`, with a test style moving the panel): above its control inside the panel at the
  panel's foot, below in the window in a panel no taller than its header, above in the window when that
  panel is at the window's foot, and inside the panel, 4px clear of its control on either side, when its
  control moves to where below fits again. Both themes, compact and touch, English and Japanese, at
  1600 and 1024px, and at 720 and 400px: the Components and Compositions pages keep a minimum width (about
  1110px and 920px) and scroll across below it, so at 720 and 400px the specimen is as at 1024px, and in the
  Diagram workspace at 400px, whose centre is then partly out of the window, the question narrows to the
  part in the window, 12px in, wraps, and stays under Cancel review inside the diagram. The block's visual baselines, dark compact English and light touch Japanese, are now
  shot in a 1600 by 2200 window, since the two new cases make it taller than 1600px.
- Not in a composition: no screen in the workbench has a consequence in a centre's bar above a bottom dock
  (the Diagram's Cancel review is in the centre's top bar, and the Studio's playback strip asks nothing), so
  the case the backlog named is shown by the specimen, built from the same panels, rather than by a screen.
  Adding a consequence to a screen for it is a composition's decision, not this rule's.
- Not checked: right to left, Firefox and Safari, as before; a real person's reading of a question that moved
  above its control.

## Changed after 0.4.0-rc.5: focus never goes back behind a modal (#94)

On the Components page's help demo, a click that comes without a press (as a screen reader's or voice
control's activation sends) on Export settings, while Wall 3 › Detach from template is asking, is Cancel
(D9), as meant, and opens the Export settings modal `Dialog`. In Chromium 159 focus then stayed on the
page's body, 3 runs of 3, still there after 1 s: Escape reached nothing, the modal stayed open and the rest
of the page was inert, so a keyboard or screen-reader user was stranded. In Chromium 149 focus went into
the dialog 96 ms after the click.

**Why.** Two faults, found by recording each `focus()` and `blur()` call with its caller, `focusin` and
`focusout`, the page's `inert`, and each `transitionrun`, `transitionend` and `transitioncancel`:

1. **React Aria 3.53.1 waited for a transition that had ended.** For a modal opened without a press (its
   "virtual" input), `useDialog` focuses it only after every CSS transition in the page has ended
   (`runAfterTransition`). It hears `transitioncancel` once per element, then stops listening. Opening the
   Wall 3 menu by a click makes the page inert while Wall 3's pressed colours are changing, and Chromium 159
   cancels each of the five transitions (background and four border colours) with its own
   `transitioncancel`; 149 does not cancel them. React Aria heard one and kept Wall 3 as transitioning for
   good, so every later modal opened without a press waited forever, with or without a question: the menu,
   Rename, and then a click without a press on Export settings strands focus the same way. React Aria
   3.54.0 listens for every `transitioncancel`. **Fix:** `react-aria` 3.54.0 and `react-aria-components`
   1.23.0, the version that pins it, both exact: a range on `react-aria-components` would let a consumer
   resolve a later one that pins another `react-aria`, and two copies split React Aria's focus state.
2. **The question sent focus back to its control as the modal opened.** The cancelled question's focus
   return ran in the same update that mounted the modal, and focused Wall 3; the modal makes the page
   inert only once it has finished entering, and Chromium 159 then moves focus from the now inert Wall 3 to
   the body. With the first fault fixed the modal still takes focus, but focus went behind it first: had
   React Aria not then focused the modal itself, it would have been left on the body. **Fix**, below.

**D17. Now.** Focus going back as a DATUM overlay closes never goes where the person can no longer reach,
and the browser decides that wherever it can:

- An element that is inert is passed over, and so is one the browser would not focus: focus is sent, and
  if it did not arrive (behind a native `<dialog>` opened with `showModal()`, say) the next place is tried.
- One guess is kept, for the race #94 found. React Aria makes the rest of the page inert only once its
  modal has entered, so in the update that opens a DATUM `Dialog` nothing is inert yet. `Dialog` marks
  its overlay `data-datum-modal`, and while one is open and not closing (`data-exiting`), an element
  outside it and before it in the page is behind it, wherever the portals are (at the body, or in a
  container a product names with React Aria's `UNSAFE_PortalProvider`). A popover or menu opened from
  the dialog, or a dialog opened over it, is portaled after it and is above it; a native modal `<dialog>`
  is in the top layer and above it wherever it is in the page; and what React Aria keeps above a modal
  (`data-react-aria-top-layer`), as a toggletip or consequence popover in the dialog's content is, is not
  behind it, though React places its portal before the dialog's when both mount in the same update.

A confirming popover closing takes the first of these that takes focus: the element that had focus as
it opened (a control in a popover that stays open keeps it), where the person was working then (for a
menu's command, its trigger), its control, and `returnFocus`; if none does, focus is left where it is. So
one cancelled by the click that opened a modal leaves focus to the modal. Tab from an informing popover's
Undo takes the first that takes focus the same way, and the shared `focusBack`, so F6 back and a closing
notice or informing popover, and a toggletip closing with focus in its text, follow the same rule. Where
the person was working (`workingFocus`) counts a dialog as work, DATUM's or a product's own: a control in
it focused last is where they were, so a question asked from a dialog's button, its anchor cleared by the
product as it closes, returns focus to that button, not to the page behind the dialog. Where the person
was working is known only while a component that asks is mounted; when the first mounts again it starts
from where focus is then, not from an element focused before. In a dialog, Tab from Undo is not passed
on to the dialog's focus containment, which would move on one place from where it put focus.

**Escape in that modal is the modal's.** An informing popover is not closed by a click without a press
(D2), so it stays open when such a click opens a modal over its control, and its Escape, the first one
pressed, was its own: the person in the modal needed two. Now, when focus is in a modal (DATUM's
`Dialog`, a native modal `<dialog>`, or one that says `aria-modal="true"`) that does not hold the
popover's control, it closes on that Escape and lets it go on to the modal, which closes too. Its control
is its element, or for one anchored at a point, what was under the point when it opened or last moved,
passing over a menu or notice on top, since a modal opened later covers the point with its scrim. Informing only: a question asked from inside a dialog has
its control in the dialog, and a control that is inert for another reason, a region loading, say, keeps
the Escape the popover's own, as before. Behaviour only, chosen without the owner.

**Other overlays**, checked in Chromium 159 with both fixes: a menu's (React Aria's) own focus return
when one of its items opens a modal, by pointer, by a click without a press and by Enter (the Studio's
View › Panel sizes…), a pinned toggletip with focus on its link, and an informing popover with and
without focus on Undo, each followed by a click without a press on Export settings: focus is in the modal
each time and Escape closes it. React Aria's popovers and menus restore focus only while it is on the body
or inside them; in these flows none sent focus behind the modal. DATUM's did.

- Checked: unit tests (that focus never goes to an inert element or one outside an open modal, to one
  inside it it does; a question cancelled by a click without a press that opened a `Dialog` never focuses
  its control, and the dialog has focus and closes on Escape; its control made inert is passed over for
  `returnFocus`, and with everything inert focus is left where it is; a notice whose View opened a modal
  does not send focus back; one Escape closes an informing popover and the modal over its control). Each
  failed before the change. After two rounds of code review: a question asked from a control in a
  dialog opened from a dialog, or in a popover opened from a dialog, returns focus to that control; one
  asked from a menu in a product's own modal returns it to the menu's trigger; a native modal dialog
  earlier in the page than a DATUM dialog is not behind it; an element the browser does not focus is not
  counted as focused, and the next one is tried; an informing popover keeps its Escape when its region is
  inert without a modal; Tab from Undo passes over an inert control; and one Escape closes an informing
  popover anchored at a point and the modal opened over it. After a third: with the dialog portaled
  into a container inside the app, the page is behind it; something kept above a modal and portaled
  before it is not; a focus that arrived inside a shadow root counts; where the person was working starts
  again from where focus is when the first component that asks mounts; an informing popover at a point
  that moved, first under a notice, still lets one Escape close it and the modal; and in a Dialog, Tab
  from Undo goes back to the checkbox that showed it, not the control after it. Each of those tests failed
  before its fix.
  The first review's model, the last open modal in the page counting as the one on top, missed a native
  modal (in the top layer wherever it is) and a popover opened from a dialog: the browser now decides. In Chromium 149 and 159 (Playwright 1.61.1 and 1.65.2), 3 runs each: focus is
  in the dialog 76 ms (159) and 92 ms (149) after the click, never on Wall 3, and Escape closes it.
  `interact.mjs` waits for focus to be in the dialog before Escape, rather than 100 ms, checks that focus
  is never left on the body while it is open (React Aria blurs and refocuses the dialog after 500 ms, for
  VoiceOver, which can leave it there for a frame), and that Escape closes it and an informing popover with
  it. The whole of `interact.mjs` now passes in Chromium 159 too, where #88's run stopped at this check.
- Not checked: Firefox and Safari, a real screen reader's activation (a script's `click()` stands for
  it), and a product's own React Aria modal, unmarked, in the update that opens it, which a closing overlay
  cannot tell from the page until it has made the page inert. Where focus goes when the Export settings dialog closes
  is React Aria's: the element that had focus as it opened, the question's button, has gone, so it is the
  body (as before, in both versions); see the backlog.
