# Popover

Anchored, non-modal content that can hold controls, opened from a button: focus moves in, and Escape or a click
outside closes it. For commands, use a menu; for plain text that names a control, a tooltip; for work that must stop
for a decision, a dialog.

## Anatomy

- `.datum-popover`: the surface every overlay shares (`surface.panel`, a `line.control` boundary, the overlay
  radius, no shadow), at most 24rem wide and the window's height less 8px each side, scrolling beyond that. A menu
  and a select's list are drawn on it too, with a `data-kind`.
- `.datum-popover-content`: a `role="dialog"` named by `aria-label`, its parts 8px apart with 12px padding.
- Its first `<p>`: the description, where there is one.

## States

Open or closed; it has no state of its own. What it holds keeps its own states. Japanese in its paragraphs breaks
between phrases (#205), as the contract's [Overlays](../component-contract.md#overlays) says. Its trigger is not a menu
button, so it draws no chevron (`decisions/0070`).

The Popover block on the Components page has two live popovers, one with a description, and a static one in Japanese.

## Keyboard

| Key | Does |
| --- | --- |
| Enter, Space (trigger) | Opens it, with the focus inside |
| Tab | Moves inside it |
| Escape | Closes it; the focus returns to the trigger |

A trigger that is unavailable or loading opens nothing, by pointer or key (#225). The contract's
[Keyboard](../component-contract.md#keyboard) table has the row.

## Assistive technology

- **Role and name:** a non-modal `dialog` named by `label`.
- **Description:** its `description`, drawn as the first paragraph, read as the focus moves in; without one it has
  none (`decisions/0053`, #205).
- **Checked so far:** in jsdom, focus moves in and returns on Escape, the trigger has no menu popup, and the
  description (`Popover.test.tsx`); a trigger that cannot act opens nothing (`datum.test.tsx`); a status-bar button
  is expanded while its popover is open (`StatusBar.test.tsx`). In Chromium, a browser check finds a popover's
  paragraphs breaking between phrases in Japanese and as before in English (#205), and axe runs on the Components
  page. No real screen reader has heard it
  ([screen-reader-passes.md](../screen-reader-passes.md)).

## Plain HTML

```html
<button type="button" class="datum-button" popovertarget="offline-detail">2 sources offline</button>
<div class="datum-popover" popover id="offline-detail" role="dialog" aria-label="Sources offline" aria-describedby="offline-why">
  <div class="datum-popover-content"><p id="offline-why">Night lights did not answer.</p></div>
</div>
```

The native popover brings Escape and the focus's return. The recipe is the header of
`packages/css/src/components/popover/popover.css`; `packages/css/examples/vanilla.html` has popovers from its status
bar.

## React

`Popover`, from `@assurance-forge/datum-react`:

| Prop | What it changes |
| --- | --- |
| `label` | The content's name |
| `trigger` | The button that opens it |
| `placement` | Where it opens; `bottom start` by default |
| `description` | A sentence or two, drawn first, and its description |
| `children` | The content, or a function that receives `close` |

```tsx
<Popover label="Read-only" trigger={<Button>Read-only</Button>}
  description="Another window has this case open, so changes here are not kept.">
  {(close) => <Button onClick={close}>Close</Button>}
</Popover>
```

## Records

- `decisions/0070`: a popover's trigger is not a menu button and draws no chevron.
- `decisions/0053`: what describes a dialog, and a popover on the same terms (#205).
- `decisions/0009`: the overlays and their one surface.
- #225 a trigger that cannot act opens nothing.
