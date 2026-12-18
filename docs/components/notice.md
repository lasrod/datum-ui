# Notice

Something happened that the person did not do, with one or two things to do about it, such as an agent's proposal
to review. For the result of the person's own action, use the status bar, or a consequence popover when it is a side
effect they can undo or should confirm; for a decision that must stop the work, a dialog.

## Anatomy

- `.datum-notice`: the notice, fixed at the window's end corner above the status bar, or with `data-contained` at
  its nearest positioned ancestor's. In the page from the start; open, it is a `role="region"` named by its label.
- `.datum-notice-message`: the message, a polite `role="status"` region, empty while the notice is closed.
- `.datum-notice-actions`: one or two `.datum-button`s after the message, outside the live region; at most one is
  primary.

## States

Its surface and shadow, and when to use it, are the contract's [Overlays](../component-contract.md#overlays). Its
own:

- **Closed** (no `data-open`): only the empty live region; no surface, and the pointer passes through.
- **Open** (`data-open`): an overlay's surface with `shadow.floating`, the one overlay with a shadow
  (`decisions/0033`). Forced colours drop the shadow and keep the boundary.
- **Risen** (`data-lift`, `--datum-notice-lift`): clear of a control that keyboard focus reached and that it covers
  at rest, as the contract's Overlays section says (#54). `data-lift` is a hook for tests and products; DATUM does
  not style it.
- **Above a wrapped status bar:** it rests 8px above the bar however many rows it has, from
  `--datum-statusbar-block-size` (#72).

The Notice block on the Components page has a live notice, a matrix with two actions, one action, a long message and
focus on an action, and the notice at rest and risen over a control. The Diagram workspace on the Compositions page
has one above its status bar.

## Keyboard

No APG pattern covers it; it takes no focus when it arrives, so typing goes on.

| Key | Does |
| --- | --- |
| F6 | Moves focus to its first action; F6 again returns to where focus came from |
| Tab, Shift+Tab | Move between its actions |
| Enter, Space | Run an action; the product closes the notice in the one that dismisses, and focus goes back |
| Escape, with focus inside | Dismisses it; focus returns to where it came from |

Escape with focus elsewhere and F6 while it is closed are left alone. A consequence popover open at the same time
takes F6 first (`decisions/0036`). F6 back at a 360px width brings the control it returns to into view (#74).

## Assistive technology

- **Role and name:** open, a region named by `label` ("Notice" by default); closed, no landmark.
- **Live region:** the message is a polite region in the page before its text, so the text is announced alone; the
  actions are outside it.
- **Checked so far:** in jsdom, the empty region while closed, the text put into it, no focus taken, F6, Escape, an
  action and every rule of the rise (`Notice.test.tsx`). In Chromium, the browser checks (`notice.checks.mjs`) find
  the empty region before it opens, type on as it arrives, place it 8px in at its host's corner and above a status
  bar of one row and of two, move in and back with F6, dismiss with Escape, and rise clear of Tab focus in the
  Diagram workspace; axe runs on the Components page. No real screen reader has heard it
  ([screen-reader-passes.md](../screen-reader-passes.md)).
- **Open** (`docs/backlog.md`): NVDA and VoiceOver on the announcement, F6 in a browser window and in a desktop shell,
  Firefox and WebKit; its shadow over a 3D viewport and in dark; F6 among the workspace's other regions.

## Plain HTML

```html
<div class="datum-notice" role="region" aria-label="Notice" data-open>
  <div class="datum-notice-message" role="status">Route checker proposed P1 for you to review.</div>
  <div class="datum-notice-actions">
    <button type="button" class="datum-button">Not now</button>
    <button type="button" class="datum-button" data-variant="primary">View</button>
  </div>
</div>
```

Keep the element and its empty region in the page from the start, and fill the message as it opens. F6, Escape, focus
return, `--datum-statusbar-block-size` and `--datum-notice-lift` are the page's. The recipe is the header of
`packages/css/src/components/notice/notice.css`; `packages/css/examples/vanilla.html` has a notice with the script
that does this.

## React

`Notice`, from `@assurance-forge/datum-react`:

| Prop | What it changes |
| --- | --- |
| `open` | Shows it; keep it mounted and switch this, so its live region is there before its text |
| `children` | The message, said in the live region |
| `actions` | One or two `{ label, onClick, primary }`; one of them should dismiss |
| `onDismiss` | Escape with focus inside; the product sets `open` to false |
| `label` | The region's name (copy, "Notice" by default) |
| `contained` | At the end corner of its nearest positioned ancestor, not the window's |

```tsx
<Notice open={open} onDismiss={close}
  actions={[{ label: 'Not now', onClick: close }, { label: 'View', primary: true, onClick: view }]}>
  Route checker proposed P1 for you to review. View it now?
</Notice>
```

## Records

- `decisions/0033`: a notice, for something the person did not do, with one or two things to do about it (#31).
- #74: F6 back brings the control into view at a narrow width. #72: it rests above a status bar that wraps. #54: it
  rises clear of keyboard focus (WCAG 2.4.11).
