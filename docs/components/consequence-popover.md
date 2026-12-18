# Consequence popover

One line at the moment of action, anchored to the control just used: what the action also did, with Undo, or a
question before one that is easy to reverse or redo. For an ordinary result, use the status bar; for something the
person did not do, a notice; for a destructive, irreversible action, an `alertdialog`.

## Anatomy

- `.datum-consequence`: the surface, on an overlay's surface without a shadow, with `data-mode` `inform` or
  `confirm`. Informing, a `role="group"`; confirming, a non-modal dialog. Either is named by its message.
- `.datum-consequence-message`: the one line, what the action did or will do.
- `.datum-consequence-actions`: Undo (a ghost button, with the undo shortcut as its description), or Cancel and the
  action's own verb, at the end.
- Informing, a polite `role="status"` region beside it, in the page and empty from the start.

## States

When to use it, where it goes, what closes it and where focus returns are the contract's
[Overlays](../component-contract.md#overlays). Its own:

- **Informing** (`mode="inform"`, the default): it is done; it takes no focus, and closes at the next interaction.
- **Confirming** (`mode="confirm"`): it waits, with focus on the action, or on Cancel when `risky`.
- **Wrapping:** the message and its buttons share a row, and wrap to two lines where they do not fit.
- **In a narrow region:** it narrows to its region, 8px in, wrapping the message and then the buttons
  (`--datum-consequence-room` in plain HTML).
- **Below or above** its control, inside its region, and in the window only where the region is too short.
- **Forced colours:** a `CanvasText` boundary on `Canvas`.

The Consequence popover block on the Components page has the matrix (informing, with Undo focused, wrapping, with no
undo; confirming, risky; at a region's end, in a 14rem region, in a bar above a bottom dock, in a region too short)
and live ones. The Diagram workspace on the Compositions page asks before Cancel review.

## Keyboard

Informing follows no APG pattern; confirming is a non-modal dialog.

| Key | Does |
| --- | --- |
| F6 (informing) | Moves focus to Undo, and again back to where it came from; it stays open |
| Tab, Shift+Tab from Undo | Go back to where F6 came from, and close it |
| Any other key (informing) | Closes it; a modifier alone, F6 and a key repeat do not |
| Tab, Shift+Tab (confirming) | Stay between its two buttons |
| Enter, Space | Press the button that has focus |
| Escape | Closes informing, going no further; is Cancel when confirming, and focus returns to the control |

Focus returns before an answer reaches the product (`decisions/0057`); where the control and the anchor have gone,
`returnFocus` names where it goes (#53). Opened together with a notice, it takes F6 first.

## Assistive technology

- **Role and name:** informing, a group; confirming, a dialog. Each is named by its message (`aria-labelledby`).
- **Description:** Undo is described by the application's undo shortcut where it is given.
- **Live region:** informing, the message is said in a polite region that was in the page before it; Undo is outside
  it. The message leaves the region a few seconds after it closes (`CONSEQUENCE_CLEAR_DELAY`, 5000 ms). Confirming,
  the focus moving to its action reads the dialog's name.
- **Checked so far:** in jsdom, both modes' roles, names, region and focus, every way it closes, F6 before a notice,
  a question followed by a dialog (#102), `returnFocus`, one at a time, and the placement rules
  (`ConsequencePopover.test.tsx`). In Chromium, the browser checks (`consequence-popover.checks.mjs`) open both modes
  under their control, follow F6, Tab and Escape, undo with focus returning, follow a scroll, and place it inside its
  region in the specimen and the Diagram workspace; axe runs on the Components page. No real screen reader has heard
  it ([screen-reader-passes.md](../screen-reader-passes.md)).
- **Open** (`docs/backlog.md`): NVDA, JAWS and VoiceOver on each mode, and a checkbox's state followed by an informing
  message; right to left in a browser; Firefox, Safari and a Tauri window's F6; in plain HTML, the browser's own
  fallbacks where nothing fits and while the control moves.

## Plain HTML

```html
<div class="datum-consequence" popover="manual" data-mode="inform" role="group" aria-labelledby="c-msg" data-open>
  <p class="datum-consequence-message" id="c-msg">Hidden nodes are no longer exported.</p>
  <div class="datum-consequence-actions">
    <button type="button" class="datum-button" data-variant="ghost" aria-describedby="c-key">Undo</button>
    <span class="datum-visually-hidden" id="c-key">Ctrl+Z</span>
  </div>
</div>
<p class="datum-visually-hidden" role="status"></p>
```

Confirming is a `<dialog class="datum-consequence" data-mode="confirm">` opened with `show()`. The page places it,
with CSS anchor positioning where the browser has it, fills the region, and does the keys, closing and focus return.
Both recipes and the anchor-positioning rules are the header of
`packages/css/src/components/consequence-popover/consequence-popover.css`; `packages/css/examples/vanilla.html` has
both with their script.

## React

`ConsequencePopover`, from `@assurance-forge/datum-react`:

| Prop | What it changes |
| --- | --- |
| `open` | Shows it; keep it mounted and switch this, so its live region is there before its text |
| `anchor` | The control it belongs to: an element, a stable ref, or a rectangle in client pixels |
| `message` | The one line, said and naming it |
| `onClose` | Every way it closes; the product sets `open` to false |
| `returnFocus` | Where focus goes when the control and the anchor have gone |
| `mode` | `inform` (default) or `confirm` |
| `undo` | Informing: `{ onUndo, label, shortcut }`; "Undo" by default, the shortcut its description (copy) |
| `confirmLabel`, `cancelLabel` | Confirming: the action's verb, and Cancel's words, "Cancel" by default (copy) |
| `onConfirm`, `onCancel`, `risky` | Confirming: the answers; start on Cancel |

```tsx
<ConsequencePopover open={open} anchor={checkboxRef} onClose={close}
  message="Hidden nodes are no longer exported." undo={{ onUndo: undo, shortcut: 'Ctrl+Z' }} />
```

## Records

- `decisions/0058`: say a consequence once, here or in the status bar (#99).
- `decisions/0057`: focus moves on before what a question starts (#102).
- `decisions/0036`: a consequence popover, for what someone is told; inside its region (D15, D16, #53).
- #184: above first where below would cover the control that now has focus.
