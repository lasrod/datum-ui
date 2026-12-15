# 0063: Palettes, so each product has its own colours

Status: accepted (2026-12-14). Issue #82. The owner chose the colours from screenshots.

## Context

DATUM had one set of colours: moss in light and lime in dark, on greys with a faint olive tint. Simulation Studio keeps
it. Assurance Forge's shield and website are blue on navy and bluish greys, and its diagram has bluish greys too, so
the moss panels around it did not belong.

The first proposal changed the accent alone. Measured in OKLCH, the light greys are not neutral: they are at hue 106 to
121, beside the moss accent at 127. Blue (264) on them is blue on olive. Radix Colors, the one system found that names
pairs, puts an olive grey with lime and a slate grey with blue
([composing a palette](https://www.radix-ui.com/colors/docs/palette-composition/composing-a-palette)); it also says that a
pure grey goes with anything.

## Decision

1. **A palette is a named set of colours, chosen once by the product** on its outermost root: `data-datum-palette="blue"`,
   or `palette="blue"` on `DatumRoot`. Without one it is `moss`, which has not changed. It is not a preference: light,
   dark and density are the person's, the palette is the product's. It is named by its colour, as two products may share
   one.
2. **A palette gives the accent, the selected surface, the greys (surfaces, lines and text) and the information colour,**
   for both themes. It gives nothing else: success, warning, error and the chart series mean the same in every product.
   The token build refuses a palette that leaves one out or adds one.
3. **`blue` is derived, not picked by eye.** The accent in light, `#1F4FC4`, is the website's. Each grey keeps the
   lightness of the moss palette's, so contrast and hierarchy carry over, at the website's hue, 257. The light surfaces have
   half the moss greys' chroma, as the website's do: at the same chroma a blue grey looks tinted where an olive one does
   not.
4. **Information is neutral in `blue`** (`text.secondary`). A blue one would look like selected text. The glyph and the
   word carry it, as they always have.
5. **The whole contrast report runs for every palette,** 92 pairs in each theme, so nobody has to reason about which pairs
   a colour touches.
6. **It replaces the colours the roles point at, not the roles.** So a palette is one block of CSS, and works in light, in
   dark, and where the theme follows the system. No component knows of it.

Every role that had the accent follows it: the leading action, selection, focus, links, progress and the mark. A green ring
or edge in a blue product would look like "valid".

## Also found

In the light theme moss is close to `status.success`: 4.6 apart (OKLab distance × 100), where the blue is 23.7. Status is
always a shape and a word as well, so moss stays, but a selected item in it can look approved. In a tool for safety
cases that is one more reason for blue.

## Rejected

- **The accent alone, on the olive greys:** the two do not belong together, and a product's bluish diagram or
  website sits beside them.
- **A muted blue** (`#234E96`): further from Assurance Forge's own, and hard to tell from the other in dark.
- **Free custom properties a product may set:** the report cannot check a value it has never seen. A new palette is a token
  file, a reason here and a passing report.

## Consequences

- Products look less alike than with one set of greys. Type, geometry, layout, the state language and the status colours
  are shared.
- **Chart series 1 is also blue:** 10.9 from the accent in light and 19.8 in dark. `0005` asks for 15 between
  series, which an accent is not, but look at it before a product in `blue` has charts (`backlog.md`).
- `themes` in `tokens.ts` is still the default palette; `palettes` has them all. `datum_imgui.h` has the default only.
- In plain HTML a root inside another needs its own `data-datum-palette`, as it needs its own theme. `DatumRoot` passes it on.
- Tried on the workbench's screens. Not yet in Assurance Forge.
