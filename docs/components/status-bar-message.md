# Status-bar message

What just happened, in the status bar's flexible middle, with at most one action such as Undo. News with something
to review is a notice; a state that stands is a [status](status.md) or a [status-bar button](status-bar-button.md).

## Anatomy

- `.datum-statusbar-message`: the slot, in place of `.datum-statusbar-spacer`; empty, it is the spacer.
- `.datum-statusbar-message-text`: `role="status"`, `tabindex="-1"`, in the page from the start; each message is a
  new element in it. With `data-tone` (`warning`, `error`) the status shape sits 4px before the words.
- The action: a [status-bar button](status-bar-button.md) after the text, outside the live region.

## States

- **Empty:** no text and no action; it takes no room of its own.
- **Message:** `text.primary`, above the standing states beside it; a long one takes a row of its own and wraps
  there, never cut, in 24px lines.
- **With a tone:** the status shape and colour, which only repeat the words (`decisions/0058`).
- **With an action:** the action stays whole, on the message's last line.
- **Focus:** the message text takes a ring when focus moves to it, after its action went.

The rules are the contract's [Status bar](../component-contract.md#status-bar). The Status-bar message block on the
Components page has it empty, with a message, with an action, with the action focused, with each tone, with news while
an edit can still be undone, and long, at full width, at 520px and at 320px in Japanese.

## Keyboard

The contract's [Keyboard](../component-contract.md#keyboard) table has the row.

| Key | Does |
| --- | --- |
| Tab | Reaches the action after the message, when there is one |
| Enter, Space on the action | Runs it; when the action goes while focused, the focus moves to the message that replaced it |

An empty message takes no focus: with nothing to move to, where the focus goes is the product's.

## Assistive technology

- **Live region:** `role="status"`, polite, in the page before its first text. A new element each time, so the same
  words twice are said twice (`messageKey`). The action is outside it. While a modal dialog is open, the region
  stays in the accessibility tree and the action stays behind the modal (#131). The message the focus moves to after
  its action went is said by the focus, so the region is quiet for it (`aria-live="off"`) until the next message, and
  it is not said twice.
- **Tone:** the shape and colour are not in the accessibility tree; the words say what went wrong.
- **Checked so far:** in jsdom, the region from the start, empty, with no action; the message in it and the action
  outside; replacing the message and moving the focus when the focused action goes, and leaving it when it is
  elsewhere or the message is empty; the tone with a message and none with news; the action kept, with its focus,
  when news arrives; a new element for a new key; the region quiet for the message focus moves to, and live for the next; the region and its action while a modal dialog is open
  (`StatusBarMessage.test.tsx`). In Chromium, the browser checks find the empty region first, the message and Undo
  after a status-bar button's action, the focus on the message after Undo, a long message wrapped and not cut, and
  the tone's shape on the first line (the status-bar section of `interact.mjs`); the plain-HTML region in
  `vanilla.html` is in the accessibility tree, empty, before anything is said; axe runs on the Components page. No
  real screen reader has heard it ([screen-reader-passes.md](../screen-reader-passes.md)).

## Plain HTML

```html
<span class="datum-statusbar-message">
  <span class="datum-statusbar-message-text" role="status" tabindex="-1"><span>Moved G3 under S1</span></span>
  <button type="button" class="datum-statusbar-button"><span class="datum-statusbar-button-label">Undo</span></button>
</span>
```

The page keeps the region empty at first, with no white space in it, says a message by replacing its child, sets or
removes `data-tone` with each message, and calls `.focus()` on the text before it removes a focused action, setting
`aria-live="off"` on the region before it puts that message in, and taking it off before the next. The
recipe is the header of `packages/css/src/components/status-bar-message/status-bar-message.css`;
`packages/css/examples/vanilla.html` has one with its script.

## React

`StatusBarMessage`, from `@assurance-forge/datum-react`:

| Prop | What it changes |
| --- | --- |
| `children` | The message; empty or left out, there is nothing to say |
| `messageKey` | Which message it is: a new key makes the same words a new element, said again |
| `tone` | `warning` or `error`: the status shape and colour |
| `action` | At most one status-bar button after it: `label` and a status-bar button's props |

```tsx
<StatusBarMessage messageKey={key} action={canUndo ? { label: 'Undo', onClick: undo } : undefined}>
  {message}
</StatusBarMessage>
```

Keep it mounted with the bar, and replace the message when you withdraw the action ("Undone").

## Records

- `decisions/0058`: a message's tone, news while an action still stands, and one place to say it.
- `decisions/0037`: the message slot and its one action.
- #139 news while an action still applies; #131 said while a modal dialog is open; #98 a tone.
