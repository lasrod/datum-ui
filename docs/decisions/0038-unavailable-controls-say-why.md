# 0038 — An unavailable control says why, and one tip is open at a time

**Status:** accepted, 7 December 2026. Answers items 1, 2 and 4 of issue #47 (item 3 is
[0037](0037-status-bar-button-inline-progress-and-message.md)). Builds on [0009](0009-overlays.md),
[0028](0028-context-menu.md), [0030](0030-anchored-tooltip-and-defined-terms.md) and
[0036](0036-toggletip-and-consequence-popover.md).

## Context

A control that exists but cannot act now is `unavailable`: it keeps its place in the Tab order, and a
press does nothing. The contract said it "says why", and left how to each screen. Three stand-ins had
grown:

- A native `title` on the button ("Nothing to undo"). A keyboard user never sees one, a touch user never
  gets one, and its timing and look are the browser's.
- A `Tooltip` wrapped round the button by hand. It opens on hover and focus, but a tap focuses the button
  and opens nothing, and nothing is said on a press.
- A menu item's `note`, a line under its name. A context menu of seven kinds of element that a node
  cannot take grew by seven lines, and the reasons outweighed the commands.

A checkbox had no unavailable state at all, only `disabled`, which leaves the Tab order and cannot say
anything. And a toggletip, a segment's reason and a menu item's help each kept their own open state, so
two explanations could stand open at once.

The owner chose each of the four directions below from an interaction designer's options, shot from the
running workbench.

## Decision

1. **A button's reason is a tip under it.** `reason` on `Button` and `StatusBarButton`, beside
   `unavailable`. It shows on the tooltip surface of [0009](0009-overlays.md), centred under the control,
   4px clear, and 8px while the control shows its focus ring, with no caret, above where it does not
   fit.
   - The pointer resting on the control 300 ms opens it, at once within 300 ms of another closing. It
     stays while the pointer is on the control or the text, and closes 200 ms after it leaves both.
     These are the toggletip's times, and the two share their warmth.
   - Keyboard focus (`:focus-visible`) opens it. See "Why focus opens a reason" below.
   - A click, Enter, Space or a tap opens and pins it, and does nothing else. A press on the reason's
     own text, to select it or by touch to keep it, does not close it.
   - A control that becomes unavailable while it has keyboard focus, as Undo does when Enter uses up
     the last step, opens its reason and says it in the polite region: nothing arrived, so nothing
     would be read.
   - It closes on Escape, when focus leaves, on a press outside, on a wheel, and on a scroll of what
     holds the control. The first Escape is the reason's and goes no further: in a dialog it closes the
     reason and the dialog stays.
   - For assistive technology the reason is the control's description, in an element that is always in
     the page and visually hidden, so arriving reads name, role, unavailable, reason. A description is
     not read again on a press, so a press also puts the reason, as a new element, in one polite
     `role="status"` region that is mounted empty with the control. The visible surface is
     `aria-hidden`: it repeats what the description has.
   - On an icon-only button the reason takes the name tooltip's place while the button is unavailable.
     The name stays in `aria-label`, and the name tooltip is back when the button is available. The
     two wait differently, on purpose: a name tooltip opens after 600 ms, the tooltip's time, because
     the pointer crosses a toolbar on its way elsewhere and a name should not flash at each button; a
     reason opens after 300 ms, the toggletip's time, because resting on a control that looks dead is
     already a question. So the same button answers sooner while it is unavailable.
2. **A checkbox can be unavailable.** `unavailable` and `reason` on `Checkbox`: `aria-disabled` on the
   native input. It looks as a disabled one but for its box's border (see "Contrast" below), and keeps its Tab stop, its focus ring and its
   mark. A click or Space is cancelled, so the box stays as it was, mixed included. The whole row is the
   target, the cursor is the unavailable button's, and the reason shows under the row, by the same rules
   as a button's. Enter does nothing on a native checkbox, available or not, and does nothing here.
3. **A menu item's reason shows beside the menu.** `reason` on `MenuItem`. It is the item's
   description, hidden, so the menu keeps its size. It shows on the tooltip surface beside the menu
   level that holds the item, level with the item, where `help`'s text goes and with its fallbacks: on
   the side a submenu opens, the other side where that has no room, under or above the menu where
   neither has. It shows at once on a click, Enter or Space, with the menu kept open, and after the item
   has had focus or the pointer for 300 ms. There is no mark on the item.
   - An arrow key or typeahead moves on and closes it.
   - The first Escape closes the reason and keeps the menu, whether a choice or rest opened it; the next
     Escape closes the submenu or the menu. It is the rule a `help` text already had
     ([0030](0030-anchored-tooltip-and-defined-terms.md) item 2), and what WCAG 1.4.13 asks: content
     that hover or focus brought can be dismissed without moving either.
   - Its side comes from the direction of the item itself, so a page with only `dir="rtl"` has it on
     the side its submenus open. It is anchored to the whole width of its menu: where the preferred
     side has no room it goes to the menu's other side, never onto the menu. On a row taller than one
     line of the tip, as at touch density, its first line is centred on the row. `help` shares all
     of this.
   - A choice says the reason in a polite status region that is inside the menu's popover, after the
     `role="menu"` element, mounted empty with the menu.
   - It is the same in `Menu`, `MenuBarMenu`, `ContextMenu` and submenus. `onAction` never receives an
     unavailable item.
   - `note` stays, as standing text on an item: for a `disabled` item, which the arrow keys skip, and
     where the words should stand. `help` on an available item is unchanged. On an unavailable item a
     `reason` takes the place of `help`, and its mark is not drawn.
4. **One open at a time.** A toggletip, an unavailable control's reason, a segment's reason and a menu
   item's help or reason share one record of what is open: opening one closes the other. Nothing is
   exported. A consequence popover is not one of them: it says what an action did, and stays until the
   next thing the person does.
5. **A segment's reason is the same tip.** `Segmented`'s unavailable segment showed its reason on a
   tooltip of its own: at once on hover, read as a `role="tooltip"`, under the segment. It now uses the
   mechanism of item 1, so a segment and the button beside it behave alike: the pointer waits 300 ms
   and shares the warmth, Escape is heard before anything else and goes no further (a dialog that
   holds the group stays open), the visible surface is `aria-hidden` with the reason as the radio's
   description, and a press says it in a polite region. An arrow key in a radio group clicks the
   radio it moves to: that is arriving, so it opens the reason and says nothing. The tip stands 4px
   (8px with the focus ring) clear of the group's block end, not the segment's, which is 1px shorter: it is level with the
   reason of a button beside the group.

## Why focus opens a reason, and not a toggletip

[0036](0036-toggletip-and-consequence-popover.md) keeps a toggletip closed on focus, so that Tab through a
panel stays quiet: a panel can hold a mark on every row, and each holds something a person may ask for.
An unavailable control is an exception in the panel, not a row of it. A sighted keyboard user who
arrives on it sees a control that looks dead, and the reason is the only thing that says it is not
broken. `Segmented`'s unavailable segment and `Tooltip` already open on focus for the same reason: the
text belongs to the control that has focus, and without it the control is unexplained.

## Not chosen

- **The native `title`.** It was the stand-in. A keyboard user and a touch user never get it.
- **A start-aligned surface**, as the anchored tooltip of [0030](0030-anchored-tooltip-and-defined-terms.md)
  is. That one explains a rectangle in a canvas, and starts where the reading starts. A reason belongs to
  one small control, and centred it reads as that control's.
- **The toggletip's caret.** [0036](0036-toggletip-and-consequence-popover.md) gives a toggletip a caret
  because a panel can hold many small marks, each much narrower than its surface, and the caret says
  which mark it belongs to; a surface centred under a whole control does not need one.
- **The inline note**, the line under a menu item's name. It grows the menu by a line for each
  unavailable item. It stays as `note`, for a disabled item and for standing text.
- **An exported hook for the one-open rule.** A product's own overlay could join it, but nothing asks
  for that yet, and an exported record is a contract to keep.

## Consequences

- `Button`, `StatusBarButton`: `reason`. `Checkbox`: `unavailable`, `reason`. `MenuItem`: `reason`. A
  `reason` does nothing while the control is available, so it can be passed always.
- `Button` and `StatusBarButton` with a reason render two visually hidden elements after the button:
  the description and the polite region. They are siblings of the button, never inside it, where they
  would join its name. A layout that counts a toolbar's children sees them; they take no room.
- `Tooltip`, and `Menu`'s `tooltip`, stand down while their direct child is unavailable with a reason,
  so a product keeps one `Tooltip` round an icon-only button and passes `reason` to the button.
- `help` keeps its Escape rule: the first Escape closes its tooltip and the next the menu, as before.
  What changes for it is placement only, shared with a reason: the side follows `dir`, the flip is to
  the menu's other side, and the text is centred on a tall row. `AnchoredTooltip`'s `placement` gains
  `right top` and `left top`, which name the side outright: React Aria takes `end` from its locale,
  which a page with only `dir="rtl"` does not set.
- **In a `Dialog`, a fix this work found.** React Aria makes everything outside a modal inert, and a
  tooltip is rendered outside it. So in a dialog the pointer could not reach a `Tooltip`'s text, which
  closed as the pointer left its trigger (measured: inert, gone 800 ms after the pointer moved onto
  it). `Tooltip`, `Menu`'s `tooltip` and the reason tip now carry `data-react-aria-top-layer`, as
  `Toggletip` and `ConsequencePopover` already did, and stay while the pointer is on them
  (WCAG 1.4.13). `Toggletip` was checked in a dialog and was already right. `AnchoredTooltip` is left
  as it was: beside an open menu that attribute would put a menu item's tip in the accessibility
  tree, where it repeats the item's description. A term on a canvas inside a dialog is open.
- **An unavailable control with no reason warns in development.** `Button`, `StatusBarButton` and
  `Checkbox` write one console warning when `unavailable` has neither `reason` nor `aria-describedby`.
  Nothing is written in a production build. `WorkspaceSizes` was such a control: its smaller and larger
  buttons now say "Already at its smallest" and "Already at its largest" (`copy.smallest`,
  `copy.largest`).
- **Contrast of the unavailable look: the boundary can be seen, the owner's choice.** The border of an
  unavailable button and of an unavailable checkbox's box is `text.disabled`, where a disabled one's is
  `line.divider`: 3.78:1 on the panel surface in the dark theme and 3.67:1 in the light, where it was
  1.64:1 and 1.43:1. So a control that takes focus and answers a press has an edge that meets the 3:1
  of WCAG 1.4.11, and an unavailable control can be told from a disabled one. A ghost button has no
  border, available or not. The label and the mark stay `text.disabled`, 3.78:1 and 3.67:1, which
  relies on the exemption WCAG 1.4.3 gives an inactive component; that exemption is arguable for a
  control that takes focus. The alternative that met 4.5:1, the label in `text.secondary`, was shot
  beside this and not chosen: the control then looks available. No new token.
- An unavailable checkbox's click is cancelled on its label, before React sees it: React reads a
  checkbox's change from the click, and would report a change that the browser then takes back. So a
  click on an unavailable checkbox does not reach a handler on an ancestor.
- CSS: `.datum-checkbox > input[aria-disabled="true"]` has every rule `:disabled` has. `.datum-tooltip`
  with the `popover` attribute takes off the browser's own centring, so a page without React can use
  it as a native popover. No new token, colour or class.
- **Forced colours, a fix this work found.** A disabled checkbox that was checked or mixed drew an empty
  box: its mark's disabled colour is not a system colour, so it was forced to the box's own. The mark
  and the border are now `GrayText`, for disabled and unavailable alike.
- Plain HTML: the markup is in `button.css`, `field.css` and `overlay.css`, and `vanilla.html` has an
  unavailable button, checkbox and menu item, with one tooltip in a manual popover and a script that
  does the timing, the pin, the Escape order and the one-open rule. In plain HTML an item's hidden
  reason is inside the item, so the item needs `aria-labelledby` on its label, or its name would
  include the reason. The page's tooltip is no wider than the window less 24px, and the script holds it
  12px inside the window where its control is partly outside, as the example's panel is at 320px. The
  script tests for the popover API and for anchor positioning: without the first it shows the tip with
  `hidden`, without the second it places it itself. The reason is the control's description either way.
- The workbench's stand-ins are replaced: the native titles and hand-wrapped tooltips on the Studio's
  Save, Undo and Redo and its object-actions button, the Translation screen's Save, the diagram's
  Recenter, the away-goal dialog's Add, the Translation screen's Approve, and a panel footer's Revert
  and Apply; the diagram's context menu and menu bar pass `reason` where they passed `note`. One `note` stays as an example, on the Studio's disabled Delete. `CommitBar`'s
  "No changes" stays: it is the state of the whole bar, not one button's reason.
- **`Select`'s unavailable option keeps its line.** A line under an option's name that is its
  description ([0032](0032-select.md)). This is deliberate, and was the owner's choice with the rest:
  the menu item's reason moved, the option's did not.
- **Clear of the focus ring, the owner's choice.** At 4px the tip's edge met the 2px focus ring of a
  free-standing button (the ring is offset 2px and 2px wide). Focus always opens a reason, so that was
  how a keyboard user saw every one. While the control shows its ring the reason is 8px clear, 4px
  from the ring; opened by the pointer it is 4px, as before. This is the reason tip's rule alone:
  `Tooltip` and the menus stay at 4px, and changing them is a separate decision. A checkbox's reason is centred under its
  row, and a reason longer than the row reaches before the row's start: in a narrow panel at the
  window's start edge it is held 12px inside the window, and is no longer centred.
- Not checked: a real screen reader (only Chromium's accessibility tree, and the roles and
  descriptions in tests), Firefox and Safari, a touch device (a tap is a click in the tests), and
  Windows' own contrast themes (forced colours were emulated in Chromium).
