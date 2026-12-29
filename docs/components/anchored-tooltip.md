# Anchored tooltip

A tooltip at a rectangle rather than at an element, for a target with no DOM node, such as a term drawn on a
canvas. For a control in the DOM, use `Tooltip`; for something the person opens on purpose, a toggletip.

## Anatomy

- `.datum-tooltip` with `role="tooltip"`: `Tooltip`'s surface, through the overlay root, about 20rem wide and
  wrapping. Plain text, with an optional lead such as "Warning:".
- An empty, fixed element at the rectangle, hidden and taking no pointer, that the tooltip is placed from.
- The rectangle itself is the product's: on a diagram canvas, the term's whole box, every line of it.

## States

It has no interactive states of its own: it is never focusable. It is closed, waiting to open, or open, with the
timing in [Overlays](../component-contract.md#overlays), and placed below the rectangle, start-aligned, 4px clear,
above where it does not fit. How a term with a definition is drawn on a canvas, rest and under the pointer, is in
[Diagram canvas](../component-contract.md#diagram-canvas). It has no block of its own on the Components page: the
Diagram canvas block shows it on the defined terms, and so does the Diagram workspace composition.

## Keyboard

| Key | Does |
| --- | --- |
| Escape | Dismisses it wherever focus is, without moving focus, and goes no further |
| Any other key but a modifier | Closes it |

It opens only from the pointer, since its target is not focusable. The same text is in a panel for the keyboard
and touch: on the diagram, the selected node's details list its terms with their definitions.

## Assistive technology

- **Role:** tooltip, never focusable.
- **Never the only route:** a screen reader meets the definitions in the panel, not in the tooltip.
- **Checked so far:** jsdom and Chromium in the browser checks only. No real screen reader has heard it
  ([screen-reader-passes.md](../screen-reader-passes.md)).

## Plain HTML

`packages/css/examples/overlays.html` is a working page, with a term drawn on a canvas, and `vanilla-overlays.mjs`
checks it in a browser. The surface is `.datum-tooltip` from
`packages/css/src/components/tooltip/tooltip.css`, which a page without React shows as a native `popover="manual"` and places
itself.

## Who does what

| | React | Plain HTML |
| --- | --- | --- |
| The same text somewhere a key and a reader reach | the page | the page |
| Which rectangle the pointer is on | the page | the page |
| When it opens and closes | `useAnchoredTooltip` | the page |
| Place, inside the window | the component | the page |
| Escape, with the focus left where it is | the component | the page |

## React

`AnchoredTooltip` and `useAnchoredTooltip`, from `@assurance-forge/datum-react`.

| Prop | What it changes |
| --- | --- |
| `text`, `lead` | What it says; empty text opens nothing |
| `open`, `onOpenChange` | Controlled; `onOpenChange(false)` on Escape |
| `anchorRect` | The rectangle, in client pixels; a `DOMRect` is one |
| `placement` | `bottom start` by default; `right top` and `left top` name a side for a right-to-left page |

`useAnchoredTooltip({ delay, closeDelay, warm, warmth, isInside })` gives the timing: the product reports its hit
test with `hover({ id, rect })` or `hover(null)` and spreads `tooltipProps` onto the tooltip. `TOOLTIP_WARM` is
the warm time.

```tsx
const tip = useAnchoredTooltip({ delay: 300 });
// on pointer move: tip.hover(term ? { id: term.id, rect: term.rect } : null)
<AnchoredTooltip text={tip.target ? definitionOf(tip.target.id) : ''} {...tip.tooltipProps} />
```

## Records

- `decisions/0030`: a tooltip anchored at a rectangle, and how text with a definition is marked on a canvas
  (#27).
- #222: Escape is heard on the window, before the hook's own key listener.
- #152: Escape is heard from the moment it is drawn.
