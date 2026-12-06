# Toggletip and consequence popover

The design for issue #44, as it was before anything was built. It states the task model, the behaviour
that follows from the contract, and the decisions the contract does not settle, each with options for the
owner. What was chosen and built, and where it departs from this note, is in
[decisions/0036](../decisions/0036-toggletip-and-consequence-popover.md).

## The problem

Assurance Forge is removing standing explanatory text: hints under fields, notes beside controls,
paragraphs in panels. People found it overwhelming. The information moves to one of two places:

- **behind a small icon**, read when someone wants it (a toggletip), or
- **into one line at the moment of action**, anchored to the control just used (a consequence
  popover), saying what the action did or is about to do.

DATUM has neither. `Tooltip` opens on hover and focus only and may hold nothing interactive;
`Popover` needs its own trigger button and moves focus in; `Dialog` stops the work; `Notice` is for
things the person did not do, at a corner, not beside a control.

## Task model

### Who does what

An engineer working through a property panel, a list of options or a menu, often by keyboard, often
fast. They meet a setting whose meaning or side effect is not obvious from its label. Two moments:

1. **Before acting, wanting to know.** "What does Snap to grid snap to?" They ask, read a sentence,
   and go on. Most people, most of the time, do not ask: the text was removed because it was in the
   way. → **Toggletip.**
2. **Acting, and the action does more than its label says.** Turning off "Show hidden nodes" also
   drops them from the export; choosing "Detach from template" in a menu breaks a link. → **Consequence
   popover**:
   - *informing*: it is done and can be undone. The line says what happened, with Undo beside it;
   - *confirming*: it waits. The line says what will happen, with the action and Cancel.

The product decides per action which mode, or neither. DATUM gives the two behaviours and the rules
for choosing between them; it holds no list of actions.

### Which overlay, for what

| The person needs | Use | Not |
| --- | --- | --- |
| The name of an icon-only control | `Tooltip` (hover, focus) | a toggletip: the name is not optional reading |
| A definition of a term drawn on a canvas | `AnchoredTooltip`, and the same text in a panel | |
| Background they may want: what a setting means, why it exists, where the rule comes from | **Toggletip** `info` | a Field `hint` or a standing note |
| A standing condition worth knowing before acting: this value overrides the template's, this layer is not exported | **Toggletip** `warning` | colour alone, or a status line nobody asked for |
| Something without which they cannot fill the field correctly: format, unit, allowed range, a required pattern | the field's own `hint`, or its error message (WCAG 3.3.2) | a toggletip: hiding an instruction makes a wrong entry likely |
| Why a control or item cannot act now | `unavailable` with its reason (contract, Panels and Overlays) | a toggletip beside it |
| The side effect of their own action, which they can undo, shown where they are looking | **Consequence popover, informing** | a dialog: nothing needs to stop |
| A side effect that should not happen without a second thought, but is not destructive and irreversible | **Consequence popover, confirming** | a modal dialog for one line |
| A destructive, irreversible action | `Dialog role="alertdialog"` (contract) | a popover: clicking away must not answer it |
| An ordinary result of their own action that needs no attention: Saved | the status bar and the product's polite region | a popover over the work |
| Something that happened which they did not do | `Notice` | a popover anchored to an unrelated control |

### States

**Toggletip trigger:** rest, hover, focus-visible, open (`aria-expanded="true"`, pressed surface),
pressed, forced colours. Never disabled: a toggletip beside a disabled control still opens, since it
may be the reason someone looks. Variants `info` and `warning`.

**Toggletip content:** closed; open by hover (transient, closes when the pointer leaves); open by click
or key (pinned, closes on Escape, a press outside, the trigger again, or focus leaving it). Holds one
or two sentences and at most one link.

**Consequence popover:** closed (its live region is in the page, empty); informing (message, optional
Undo); confirming (message, confirm action, Cancel); confirming a risky action (starts on Cancel).
After it closes, the product's result ("Undone") is said in the product's polite region. Anchor:
attached, re-attached (the control was replaced), or fallen back (the control went away).

## Behaviour the contract already settles

These follow from the contract, WCAG 2.2 and the APG; they are the spec, not choices.

### Both

- **One overlay surface** (0009): `surface.panel`, `line.control` boundary, overlay radius, **no
  shadow**: both are anchored and opened by what the person did, which is the case 0009 covers and the
  case 0033 excludes from `shadow.floating`.
- **Through the overlay root** (`useOverlayRoot`), so theme, density and language travel with them.
- **Placed by React Aria**, as every DATUM overlay, from an element or a rectangle (`getTargetRect`,
  as `ContextMenu` and `AnchoredTooltip` do). Below the anchor, start-aligned to it, 4px clear; above
  where it does not fit; kept 12px inside the viewport; mirrored in RTL. Rendered in a portal, so a
  dock's `overflow` never clips them.
- **One at a time per kind.** Opening a toggletip closes another; a new consequence replaces the last.
  No stacking (the issue rules it out).
- **Escape** closes the innermost open one only and goes no further (0030: the first Escape is the
  overlay's). Inside a `Dialog`, it closes the toggletip or popover, not the dialog.
- **A press outside closes it and still reaches its target.** These are non-modal: no underlay, nothing
  hidden from assistive technology, so the click that closes a popover also ticks the next checkbox.
- **Forced colours:** boundary in `CanvasText`, trigger glyph in `ButtonText`, focus in `Highlight`.
- **Reduced motion:** no transition needed; none is planned.
- **Copy is props with English defaults**; the text wraps, never truncates, `line-break: strict` and
  `word-break: keep-all` for Japanese, at most about 20rem wide.

### Toggletip

- **A real `<button type="button">`** with its own accessible name, defaulting to "More information"
  (`info`) or "Warning" (`warning`), and `aria-expanded`. A disclosure in the APG's sense, so it is a
  Tab stop wherever it sits.
- **Opens on click, Enter and Space** and pins open. **Opens on hover** where the pointer can hover
  (pointer events, `pointerType !== 'touch'`), after a delay (decision D5). A click on a toggletip that
  hover opened **pins it; it does not close it** — the commonest toggletip bug. A second click closes.
- **WCAG 1.4.13**: hover-opened content stays while the pointer is on the trigger or the content, and
  closes 200 ms after it leaves both (`TOOLTIP_CLOSE_DELAY`), bridging the 4px gap; Escape closes it
  without moving focus or the pointer; it does not time out.
- **Keyboard focus alone does not open it.** Tabbing through a property grid must not open every
  toggletip in turn: that would bring back the overload the issue removes. This is a deliberate
  exception to "use a Tooltip on icon-only controls", since its name is spoken and the (?) glyph is the
  convention for asking; record it in the decision.
- **Stays while focused**: open, it closes when focus leaves both the trigger and its content, on
  Escape (focus stays on the trigger), on a press outside, and on the trigger again.
- **A link** inside it is reached by Tab from the open trigger, and Tab past it continues after the
  trigger. The native `popover` attribute gives this order to a popover opened by its invoker; a portal
  does not, so the React version moves focus itself. Following the link closes the toggletip.
- **Hit area and the row.** The glyph sits on the label's line and never grows the row (decision D4).
- **Touch:** a tap opens and pins it; a tap outside or on the trigger closes it.
- **In its hosts**: in a `PropertyRow` it is in the `dt`, after the label text, joined to the last word
  so it never wraps alone; in a `Checkbox` it is after the `<label>`, never inside it (a button inside
  a label would join the checkbox's name: "Snap to grid More information"); in a `Field`, after the
  label; in a `Dialog`, anywhere in its body, and Escape closes it before the dialog; in a menu item,
  see decision D8.
- **Scrolled dock:** a scroll or wheel in any ancestor closes it, as `ContextMenu` and `AnchoredTooltip`
  close (the anchor moved, the person moved on). It is a click away again.

### Consequence popover

- **Anchored to the control just used.** If that control is gone, or was replaced (a remount at a tier
  change, a menu that closed), it anchors where focus went, which the contract already requires to be
  "what replaced it" (decision D7 for menus).
- **Opened by the product** after it has acted (informing) or before it acts (confirming); it is
  controlled, like `ContextMenu` and `Notice`.
- **The input that caused it does not close it**: the release of the press, the `keyup` of Space or
  Enter, the `click` that follows a `pointerup`, and key repeat are ignored. Only input that starts after
  it opened counts (decision D2 says which).
- **Informing.** Takes no focus. The message is a polite live region (`role="status"`) that is in the
  page, empty, before its text arrives (as `Notice`, 0033: a region added with its text is usually not
  announced). Undo is outside the region, so the announcement is the message alone. When it closes,
  the text is kept, hidden, until the next message, so a fast keystroke does not cut the announcement
  off. Does not time out (WCAG 2.2.1; 0033). Closes on the next interaction (D2) or Escape. Undo calls
  the product, closes the popover, and the product says "Undone" in its own region (contract, Editing).
- **Confirming.** A non-modal dialog (`role="dialog"`, named by its message). Focus moves to the
  starting button (D9) and returns to the anchor, or what replaced it, when it closes. Tab and Shift+Tab
  stay between its two buttons. Escape and a press outside are Cancel. A scroll, a resize or a tier
  change never closes it: an open question outlives a layout change (contract, Panels). It follows its
  anchor, and while the anchor is scrolled out of its dock it stays at the dock's visible edge (D10).
- **Placement and covering:** see D11. Whatever it covers, focus is never hidden by it (WCAG 2.4.11):
  a key that moves focus closes an informing popover before focus lands, and a confirming one holds
  focus.

## Decisions the contract does not settle

| # | Decision | Recommended | Needs screenshots |
| --- | --- | --- | --- |
| D1 | How a keyboard or screen-reader user reaches Undo | Focus stays; F6 moves to Undo as for `Notice`; Ctrl+Z works anyway | no |
| D2 | What counts as "the next interaction" | Any press, key, wheel or scroll, and window blur, except on the popover, F6, modifiers alone | no |
| D3 | How toggletip content is announced | Disclosure state plus a live region, focus stays on the button | no |
| D4 | Trigger look and size at 32/40/48 | Bare 16px glyph, hit area of a list row (24/32/48), control radius on hover | **yes** |
| D5 | Hover-open delay | 300 ms, warm 300 ms, close 200 ms | no |
| D6 | How warning differs from info | Shape, plus `status.warning` on the glyph, plus "Warning:" leading the text | **yes** |
| D7 | Anchor when a menu item disappears | The menu's trigger, or the context menu's point | no |
| D8 | A toggletip in a menu item | A mark on the item; the text is its description, shown beside the menu while focused or hovered | **yes** |
| D9 | Confirming: labels and starting button | Verb labels; start on the action, on Cancel when the product marks it risky | no |
| D10 | Confirming popover when its anchor scrolls away | Follow, and hold at the dock's visible edge | no |
| D11 | Where the consequence popover sits, and its layout | Below, start-aligned; message and Undo on one row, wrapping | **yes** |
| D12 | Toggletip naming in a busy panel | Default name, and a full name per instance where several share a view | no |
| D13 | Toggletip text size and a caret | Control type (14/20); no caret | **yes** |
| D14 | Plain HTML | Markup, CSS and a script in `vanilla.html`; no new package | no |

### D1 — Reaching Undo by keyboard and screen reader

The informing popover closes on the next interaction, and its message arrives where focus is not.

- **A. Focus stays; Ctrl+Z is the route.** Undo in the popover is for the pointer; the keyboard uses
  the application's undo. The message says the shortcut ("Undo: Ctrl+Z"). *Basis:* Gmail's "Undo" with
  its `z` shortcut; WCAG 2.1.1 is met when the function is keyboard-operable, and 4.1.3 by the live
  region. *Risk:* in a text field Ctrl+Z undoes typing, not the action; assumes every informing action
  is on the product's undo stack; the Undo button itself cannot be reached by key, which reviewers will
  flag.
- **B. Focus stays; F6 moves to Undo, as `Notice` does (recommended).** F6 from anywhere moves focus to
  Undo, F6 or Escape returns it, and Ctrl+Z still works because it is the application's undo. *Basis:*
  0033 already made F6 DATUM's route to a non-modal surface that arrives without focus; APG's F6 as
  the key between regions; WCAG 4.1.3, 2.1.1. *Risk:* F6 is not discoverable; it must be excluded from
  D2; while a `Notice` is also open, the popover takes F6 first. *Applied:* the shared F6 handling of
  `Notice` becomes one helper; the Undo button's description is its shortcut, as a menu item's is.
- **C. Undo is the next Tab stop.** The popover goes into the focus order right after the control, as a
  native popover follows its invoker. *Basis:* HTML popover focus navigation; Pickering's toggletip
  places content after its button. *Risk:* Tab is then not "the next interaction"; the order changes
  for a moment; no order exists when the anchor was a menu item.
- **D. Focus moves to Undo.** *Basis:* the confirming mode, and Spectrum's dialog-in-a-popover. *Risk:*
  the next Space a fast user presses, meant for the next checkbox, undoes the action. Not recommended.

### D2 — What "the next interaction" is

- **A. Anything that is not on the popover (recommended):** a pointer press outside it, a key other than
  a modifier alone or F6, a wheel, a scroll of any ancestor of the anchor, a window blur. Pointer
  movement and hover are not interactions. Escape closes it too, and goes no further. *Basis:*
  `useAnchoredTooltip` closes on exactly this set (0030), and `ContextMenu` on most of it (0028), so
  DATUM stays consistent; WCAG 2.4.11, since the key that moves focus closes it first. *Risk:* a person
  reading slowly and pressing Tab loses the popover (the region has already spoken, and Ctrl+Z remains).
- **B. Only the next change to the document**, and a press outside. Keys that only move focus keep it.
  *Basis:* a snackbar stays until replaced. *Risk:* it lingers beside a control focus has left, covers
  what is under it, and needs the product to report every change.
- **C. A timeout** (a snackbar's few seconds). *Basis:* Material's snackbar. *Risk:* WCAG 2.2.1 for
  content with an action; 0033 rejected it for the same reason. Not recommended.
- **D. Focus leaving the anchor.** *Risk:* there is no anchor focus when a menu closed, and a pointer
  user's focus does not move on a click outside a focusable control.

### D3 — How toggletip content is announced

The issue allows a live region or `aria-describedby`.

- **A. Disclosure plus live region; focus stays on the button (recommended).** The button has
  `aria-expanded`; opening fills a polite `role="status"` region that was in the page empty; reopening
  clears and refills it so it is said again. *Basis:* Pickering, Inclusive Components "Tooltips &
  Toggletips" (live region, focus stays); APG Disclosure for `aria-expanded`; `Notice`'s region (0033).
  *Risk:* live regions vary across screen readers (not checked on a real one); the text is not in the
  accessibility tree while closed, so browse mode does not meet it, which is the point.
- **B. The text is the button's description, always** (`aria-describedby` on hidden content). *Basis:*
  how `MenuItem`'s note (0028) and an unavailable segment's reason are given today. *Risk:* every Tab
  through a panel reads every hint, which for screen-reader users is the overload the issue removes for
  everyone else; a link in it is flattened into text.
- **C. A dialog in a popover; focus moves in.** *Basis:* Adobe Spectrum `ContextualHelp` (a heading,
  text and an optional link in a popover, focus moved in); Carbon's toggletip holds interactive content
  and opens on click. *Risk:* hover cannot move focus, so hover and click behave differently; in a menu
  it closes the menu; a heavier stop for one sentence.

### D4 — The trigger's look and size beside a label

- **A. A bare 16px glyph, hit area of a list row (recommended).** Lucide `circle-help` at
  `icon-size-small` in `text.secondary`; a square hit area of `--datum-list-row-height` (24px compact,
  32px comfortable, 48px touch) centred on it, outside the layout so the label's 20px line does not
  grow; `surface.hover` and the control radius on hover; `surface.pressed` while open; the focus ring
  around the hit area. *Basis:* Carbon's toggletip and Spectrum's quiet help button are bare glyphs;
  WCAG 2.5.8 needs 24×24 or spacing; DATUM's density rule (size, not meaning). *Risk:* at touch the
  48px area can overlap the value column; the hit area must stop at the column gap (contract: a hit area
  never takes a neighbour's).
- **B. A ghost icon-only `Button`** at control height (32/40/48). *Basis:* the existing icon-button.
  *Risk:* grows a property row and a checkbox line; reads as a command, not a question.
- **C. A 12px glyph, 24px hit area at every density.** Quietest. *Risk:* a 1.5 stroke at 12px is under
  1px, near the limit of WCAG 1.4.11; touch gets a 24px target where DATUM promises 48.

Screenshots: A, B and C beside a property label, a checkbox and a field label, at 32, 40 and 48, both
themes, flipped on the same pixels.

### D5 — Hover-open delay

- **A. 300 ms, warm 300 ms, close 200 ms (recommended).** *Basis:* the owner's trial for
  Assurance Forge's terms chose 300 ms (0030); the glyph is a deliberate small target, so a resting
  pointer means intent. *Risk:* opens on a pointer crossing slowly.
- **B. 600 ms**, `Tooltip`'s. *Basis:* consistency with every tooltip. *Risk:* slow for something that
  was asked for.
- **C. No delay.** *Risk:* flickers as the pointer crosses a panel of them.
- Click only, as Carbon, Spectrum and Pickering do, is not offered: the issue requires hover.

### D6 — Warning versus info, without relying on colour

- **A. Shape, `status.warning` on the glyph, and "Warning:" leading the text (recommended).**
  Lucide `triangle-alert` for warning, `circle-help` for info; info stays `text.secondary`; the
  popover's text starts with a localisable, medium-weight "Warning:" as a field's error starts with
  its label. *Basis:* contract rule 5 (status is shape and text); `Field`'s `errorLabel`; WCAG 1.4.1.
  *Risk:* a coloured glyph in a quiet panel draws the eye; that is its job, and it should be rare.
- **B. Shape alone, both glyphs in `text.secondary`.** Quietest. *Risk:* a warning that looks like a
  help mark is passed by.
- **C. As A, and the popover has the warning glyph before its text.** *Risk:* repeats the trigger.

Screenshots: A and B in one panel with an info and a warning toggletip, both themes, forced colours.

### D7 — The anchor when the control was a menu item

Choosing an item closes its menu, and the item goes with it (0028).

- **A. The menu's trigger, or the context menu's point (recommended).** That is where focus returns
  when a menu closes, so focus, the popover and the announcement agree. For a `ContextMenu` the product
  passes the rectangle at the point it gave the menu, as it does for `AnchoredTooltip`. A confirming
  popover from a menu returns focus to the trigger. *Basis:* the contract's focus rule (move to what
  replaced the control); 0028's focus return. *Risk:* from a menu bar title the line is far from the item
  that was chosen; the message must name the action ("Detached from template").
- **B. Keep the menu open for that item** and anchor beside it. *Risk:* a menu that stays open after a
  command breaks the menu pattern; focus cannot move into a confirming popover without closing the menu.
- **C. The item's last rectangle**, kept from before the menu closed. *Risk:* points at nothing.
- **D. No popover from menus**: the status bar instead. *Risk:* loses Undo beside the action, which is
  what the issue asks for.

### D8 — A toggletip in a menu item

A menu item is a `menuitem`; a button inside it is nested interaction, and the APG menu has no stop for
it. The issue lists MenuItem among the hosts.

- **A. A mark on the item, not a button (recommended).** A 16px (?) or warning glyph at the item's end;
  its text is the item's accessible description, read after the name, as `note` is now; while the item
  is focused, or hovered for D5's delay, the text shows in a tooltip beside the menu, on the side a
  submenu would open. No link: a route to a guideline is an item of its own. *Basis:* APG Menu;
  0028's description slot; `Tooltip`'s role. *Risk:* the description is read on every visit to the
  item; it shares the end of the item with a shortcut and a submenu chevron.
- **B. Keep `note`** (the line under the name). *Risk:* standing text, which the issue removes.
- **C. A focusable button inside the item**, reached by →. *Risk:* → opens submenus; breaks the APG
  menu; nothing announces it. Not recommended.

Screenshots: A and B in an open menu, with a shortcut and a submenu item in the same menu.

### D9 — Confirming: labels and the starting button

- **A. Verb labels; start on the action unless the product marks it risky, then on Cancel
  (recommended).** "Turn off" and Cancel, not OK. *Basis:* the contract's scoped labels ("Stop
  scenario"); its alertdialog starts on the safe choice; APG Alert Dialog. *Risk:* the product must set
  `risky` deliberately.
- **B. OK and Cancel, as the issue words it, always starting on Cancel.** *Risk:* "OK" says nothing a
  screen-reader user can act on out of context; starting on Cancel makes every routine confirmation two
  keys.

### D10 — The confirming popover when its anchor scrolls away

- **A. Follow the anchor, held at the dock's visible edge while the anchor is out of view
  (recommended).** *Basis:* an open question outlives a layout change (contract, Panels). *Risk:* a
  little placement code beyond React Aria's.
- **B. Close it, as Cancel.** *Basis:* `ContextMenu` closes on scroll. *Risk:* a waiting action is
  dropped by a wheel the person did not mean as an answer.
- **C. Stay where it opened.** *Risk:* points at whatever scrolled under it.

### D11 — Where the consequence popover sits, and its layout

- **A. Below, start-aligned; message and Undo on one row, wrapping to two (recommended).** Undo is a
  ghost button at the row's end; confirming puts its two buttons at the end as a dialog does, the action
  last. *Basis:* every DATUM anchored overlay opens below (0028, 0030); a snackbar's one-row layout.
  *Risk:* in a list of checkboxes it covers the next one; a click there closes it and goes through
  (spec above), but the person sees the next row only after the popover closes.
- **B. At the end side of the anchor**, centred on its row, flipping below. *Risk:* covers whatever is
  beside it; in a narrow dock it flips almost always.
- **C. As A, with the actions on a row of their own.** *Risk:* two lines for one; heavier than the line
  it replaces.

Screenshots: A, B and C on a checkbox in a list, in a narrow dock, English and Japanese.

### D12 — The toggletip's name in a busy panel

- **A. A default name, and a full name per instance where several share a view (recommended).** The
  product writes it whole, since word order differs by language ("More information: Snap to grid",
  「グリッドにスナップ」の詳細). *Basis:* WCAG 2.4.6; a screen reader's list of buttons. *Risk:* a
  product forgets, and the list reads "More information" ten times.
- **B. The component builds the name from a `subject` prop.** *Risk:* builds English word order into
  every language.

### D13 — Toggletip text size, and a caret

- **Text: control type, 14/20 (recommended)**, against metadata, 12/16, as a tooltip has. It is the text
  that used to stand on the panel, read on purpose.
- **Caret: none (recommended)**, against a small pointer to the trigger, as Carbon's and Spectrum's
  have. 0009 has one surface without one; start-aligned 4px below its trigger is attached enough.

Screenshots: one toggletip open in both sizes, and with and without a caret, flipped on the same pixels.

### D14 — Plain HTML

- **A. Markup, CSS and a script in `vanilla.html` (recommended).** The trigger and content classes, the
  native `popover` attribute (`auto` for a toggletip, which brings light dismiss, Escape and the
  invoker's focus order; `manual` for an informing popover the page closes on the next interaction; a
  non-modal `<dialog>` for confirming), and CSS anchor positioning where the browser has it, placed by the
  page otherwise. *Basis:* how `Notice` and `ContextMenu` reach the viewer (0028, 0033). *Risk:* hover
  timing and the next-interaction rule are written again in the viewer.
- **B. A framework-free `bindToggletip` and `showConsequence`**, as `bindQuantityInput` is. *Risk:* a
  third behaviour package; the contract keeps those for behaviour every product needs.

## Components and exports

The component engineer settles the API; this is what the behaviour needs.

- **`Toggletip`**: `variant` (`info` | `warning`), `label` (the name, D12), `children` (the text),
  `link` (`{ label, href }` or `{ label, onPress }`), `placement`. Classes `.datum-toggletip` (the
  trigger) and `.datum-toggletip-content`, `data-variant`.
- **`ConsequencePopover`**, controlled and kept mounted so its region is in the page: `open`,
  `mode` (`inform` | `confirm`), `anchor` (an element, a ref, or a rectangle), `message`; informing
  `undo` (`{ label, onUndo, shortcut }`); confirming `confirmLabel`, `cancelLabel`, `onConfirm`,
  `onCancel`, `risky`; `onClose`. Class `.datum-consequence`, `data-mode`.
- **Shared**: the hover timing in `useAnchoredTooltip`, used for a hover-opened toggletip with its delay;
  `Notice`'s F6 handling as one helper both use; the next-interaction listener as one helper, shared with
  `useAnchoredTooltip`'s dismissal.
- **Workbench**: both on the Components page as state matrices (every state above, both variants, three
  densities), and in a composition: a property panel in a scrolled dock with toggletips on a row, a
  checkbox and a field; a menu with a help mark; a checkbox whose change informs with Undo; a menu command
  that confirms; one toggletip inside a `Dialog`. Demonstration actions have nothing behind them, and the
  composition says so.

### Changes to existing components

- **`Checkbox`**: a slot after its `<label>`, for a toggletip, since a button may not sit inside it.
- **`Field`**: a slot beside the label. `hint` stays, for instructions needed to fill the field.
- **`PropertyRow`**: nothing structural (`label` takes a node); CSS keeps the glyph with the last word
  and its hit area inside the label column.
- **`MenuItem`**: a `help` prop (D8 A), the description slot `note` uses, and the mark at the item's end.
- **`Menu`, `MenuBarMenu`**: a way for the product to name the trigger as the anchor after a command
  (D7). `ContextMenu` needs nothing: the product has the point.
- **`quietFocusReturn`**: include the toggletip trigger in the elements whose returned focus ring is
  quiet after a pointer closes an overlay.
- **Contract**: rows for Toggletip and Consequence popover in the keyboard table; Overlays gains both;
  "Use a Tooltip on icon-only controls" names the toggletip exception; the Notice paragraph's "for the
  result of the person's own action, use the status bar" gains "or a consequence popover, when it is a
  side effect they can undo or should confirm". A decision record (0036) after the owner chooses.

## Assumptions not validated

- That every informing action is on Assurance Forge's undo stack, and Ctrl+Z reaches it from where
  focus is (D1). If not, Undo in the popover is the only route, and D1 B becomes necessary, not a choice.
- That screen-reader users also want less read to them (D3 A). Nobody has asked them.
- That a live region filled while a checkbox announces its own state is spoken after it, in NVDA, JAWS
  and VoiceOver. Not checked on a real screen reader; `Notice` has the same gap.
- That people find information behind a 16px glyph. Moving text behind an icon is known to reduce how
  often it is read; whether that matters is Assurance Forge's to judge in use.
- That the native popover's invoker focus order, and CSS anchor positioning, behave the same in
  WebView2, WKWebView and the geodata viewer's browsers (D14).
- That F6 reaches the page in a Tauri window (0033 left this open too).
- That one line holds the message in Japanese at a narrow dock width.
- Touch, a pen and a touch-capable laptop with a mouse: designed, not tried.
- How often a consequence popover covers what the person clicks next (D11). Watch for it in use.

## Not chosen, across decisions

- **One component with both jobs** (a "popover that explains"): a toggletip is asked for and a
  consequence is told; their focus, dismissal and announcement differ.
- **Re-using `Popover` for the toggletip**: it moves focus in on open, which hover cannot do.
- **A shadow**: both are anchored and opened by the person (0009, 0033).
- **Stacking several consequences**: the issue rules it out, and `Notice` merges rather than stacks.

## Sources

- WCAG 2.2: 1.4.1, 1.4.11, 1.4.13, 2.1.1, 2.2.1, 2.4.6, 2.4.11, 2.5.8, 3.3.2, 4.1.3.
- WAI-ARIA APG: Disclosure, Tooltip, Menu Button, Dialog (Modal) and Alert Dialog patterns.
- HTML: the `popover` attribute (light dismiss, invoker focus order).
- Heydon Pickering, Inclusive Components, "Tooltips & Toggletips".
- Adobe Spectrum, `ContextualHelp`; Carbon Design System, Toggletip; Material Design, Snackbar.
- Not cited, because I could not confirm their current guidance: GitHub Primer and Atlassian.
