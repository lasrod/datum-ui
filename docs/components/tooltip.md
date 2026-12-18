# Tooltip

Names or explains a control, in plain text, on hover and on keyboard focus. Never the only route to something
essential, and never anything to press: for that use a popover; for what someone asks to read beside a label, a
toggletip; for a target with no element, such as a term on a canvas, an [anchored tooltip](anchored-tooltip.md).

## Anatomy

- `.datum-tooltip`: the surface every overlay shares, in the metadata type, at most 20rem wide, with
  `role="tooltip"`. An unavailable control's reason, an anchored tooltip and a select's cut value are drawn on it
  too.

## States

It is shown or not; it has no state of its own. Its timing and dismissal are in
[Overlays](../component-contract.md#overlays): it opens 600 ms after the pointer rests, and on keyboard focus, and it
stays while the pointer is on it, closing 200 ms after it leaves. Around an unavailable `Button` with a `reason`
it stays closed, and the reason shows in its place (`decisions/0038`).

The Tooltip block on the Components page has two live tooltips, one on an unavailable button, and a static one that
wraps.

## Keyboard

It takes no focus: its trigger has the Tab stop. The contract's [Keyboard](../component-contract.md#keyboard) table
has the row.

| Key | Does |
| --- | --- |
| Tab to the trigger | Shows it |
| Escape | Dismisses it; the focus stays on the trigger |

## Assistive technology

- **Role:** `tooltip`. It describes its trigger (`aria-describedby`), unless it says only the trigger's name, as an
  icon-only button's does; then it does not, so the name is read once (#268).
- **Checked so far:** in jsdom, it appears on keyboard focus, describes the control and goes on Escape
  (`Tooltip.test.tsx`), and a tooltip that repeats its trigger's name does not describe it (`TooltipName.test.tsx`).
  In Chromium, the browser checks show it on a Studio button's keyboard focus and dismiss it with Escape; axe runs on
  the Components page. No real screen reader has heard it ([screen-reader-passes.md](../screen-reader-passes.md)).

## Plain HTML

```html
<button type="button" class="datum-button" data-variant="ghost" aria-label="Undo" aria-describedby="undo-tip">…</button>
<div class="datum-tooltip" popover="manual" role="tooltip" id="undo-tip">Undo, Ctrl+Z</div>
```

A native popover is placed by the page, with anchor positioning or `left` and `top`; showing it, its timing and
Escape are the page's. The recipe is the header of `packages/css/src/components/tooltip/tooltip.css`;
`packages/css/examples/vanilla.html` has one, as an unavailable control's reason (`#reason-tip`).

## React

`Tooltip`, from `@assurance-forge/datum-react`:

| Prop | What it changes |
| --- | --- |
| `text` | What it says, plain text only |
| `children` | One focusable element, usually a DATUM `Button` |
| `placement` | Where it opens; below by default |

```tsx
<Tooltip text="Undo"><Button variant="ghost" iconOnly icon={<RotateCcw />} aria-label="Undo" /></Tooltip>
```

A `Menu` with an icon-only trigger takes its `tooltip` prop instead.

## Records

- `decisions/0038`: an unavailable control's reason takes the name tooltip's place.
- `decisions/0030`: a tooltip anchored at a rectangle, for a target with no element.
- `decisions/0009`: the overlays and their one surface.
- #268 a tooltip that repeats its trigger's name does not describe it.
