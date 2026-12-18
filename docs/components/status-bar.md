# Status bar

The window's or a region's bottom edge: standing states, what just happened, and plain items such as an
attribution. Something to act on goes in a notice or a panel instead; a state that opens its panel is a
[status-bar button](status-bar-button.md) in the bar.

## Anatomy

- `.datum-statusbar`: a `<footer>`, on the frame, with no rule; its items 16px apart, in secondary metadata type.
- Its items: a [status](status.md), [status-bar buttons](status-bar-button.md), the
  [status-bar message](status-bar-message.md) and plain spans.
- `.datum-statusbar-spacer`: the flexible middle when the bar has no message slot; the message takes its place.

## States

The bar has none of its own. Every item is at least 24px with its content centred, a row is 24px at every density,
and whole items wrap, so a wrapped bar is a multiple of 24px. A notice rests above the bar by
`--datum-statusbar-block-size`, which `StatusBar` sets on its parent. The rules, with the measured heights, are the
contract's [Status bar](../component-contract.md#status-bar).

The "Toolbar and status bar" block on the Components page has a bar with two statuses, a spacer and an
attribution; the Status-bar button and Status-bar message blocks show bars with every kind of item, at 520px and
320px in Japanese.

## Keyboard

The bar takes no focus: its buttons and its message's action have theirs.

## Assistive technology

- **Role:** a `<footer>`, with no role of DATUM's; its items carry their own roles and names.
- **Checked so far:** in jsdom, `StatusBar` tells its parent how tall it is, keeps it current and takes it back
  when it goes (`StatusBar.test.tsx`). In Chromium, the browser checks find a wrapped bar, and every item in it, a
  multiple of 24px with nothing outside it, at 1024px at touch density and at 320px (the status-bar section of
  `interact.mjs`); the plain-HTML bar in `vanilla.html` is 24px on the bottom edge, with the overlays 12px clear of
  it; axe runs on the Components page. No real screen reader has heard it
  ([screen-reader-passes.md](../screen-reader-passes.md)).

## Plain HTML

```html
<footer class="datum-statusbar">
  <span class="datum-status" data-tone="success">Saved</span>
  <span class="datum-statusbar-spacer" aria-hidden="true"></span>
  <span>Attribution</span>
</footer>
```

A page without React sets `--datum-statusbar-block-size` on the bar's parent when the bar wraps. The recipe is the
header of `packages/css/src/components/status-bar/status-bar.css`; `packages/css/examples/vanilla.html` has a bar
with buttons and a message.

## React

`StatusBar` and `StatusBarSpacer`, from `@assurance-forge/datum-react`. `StatusBar` takes a `<footer>`'s props
and a `ref`; nothing else changes what it draws.

```tsx
<StatusBar>
  <Status tone="success">Connected</Status>
  <StatusBarMessage messageKey={key}>{message}</StatusBarMessage>
  <span>SACM 2.3</span>
</StatusBar>
```

## Records

- `decisions/0037`: the status bar's button, its inline progress, and the message slot.
- `decisions/0018`: the status bar sits on the frame.
- #72 a notice rests above a wrapped bar.
