# Datum draft v0.2.0 — validation record

> **v0.2.0 changes (30 Oct 2026).** Added the semantic roles `surface.hover`,
> `surface.pressed` and `text.disabled`, with their palette values. Hover and pressed join
> the surfaces every text, control-boundary, focus and status pair is checked against. The
> build now covers 76 foundation tokens, 24 semantic tokens per theme, and **114 contrast
> pairs, all passing**. The tightest pair is `line.control` on `surface.pressed` in the light
> theme, at 3.06:1 against a 3:1 requirement. `text.disabled` is deliberately not
> contrast-checked: inactive controls are exempt under WCAG 1.4.3. Added Japanese font
> fallbacks, and the generated outputs `tokens.ts` and `datum_imgui.h`. The figures below
> are the original v0.1.0 record and remain valid for the pairs they list.
>
> **Chart and progress roles (31 Oct 2026).** Added `data.series-1..3` with their own
> palette colours, and `progress.fill` / `progress.track`, which alias existing palette
> values (`docs/decisions/0005-data-series-palette.md`). The build now covers 82 foundation
> tokens, 27 semantic tokens per theme, and **154 contrast pairs, all passing**. The new
> pairs are each series and the progress fill at 3:1 against canvas, panel, raised and
> hover, and the progress fill and error fill against the track. The tightest new pair is
> dark `data.series-2` on `surface.hover`, at 3.45:1. Separation between series (colour
> vision deficiency and normal vision, every pair) was checked with the dataviz palette
> validator, not by this build.

> **Palettes (14 Dec 2026).** Added the `blue` palette (`docs/decisions/0063-palettes.md`). The report runs in full for
> each palette: 92 pairs in each theme, **368 in all, all passing**. The blue's tightest pair is `line.control` on
> `surface.pressed` in the light theme, at 3.06:1 against 3:1, as moss's is. A palette that gives a status or a chart colour, or leaves out
> one it must give, fails the build.

This starter contains token sources, generated CSS custom properties, and a
small deterministic Python generator. It is not a complete component library.
The checks below establish only their stated scope.

## Reproduce the checks

From this package directory, with Python 3.9 or later:

```sh
python3 scripts/build.py
python3 scripts/build.py --check
```

The first command validates the sources and writes `dist/datum.css` and
`dist/contrast-report.json`. The second command validates the sources and checks
that both generated files match the committed files byte for byte. It writes
nothing. The build uses only the Python standard library and has no network or
package-installation requirement.

## Checks performed

- Parsed all three token source files; duplicate JSON keys are rejected.
- Validated the supported types actually used here: opaque 8-bit sRGB colors,
  nonnegative dimensions in `px` or `rem`, font-family values, numeric font
  weights, durations, and cubic-bezier coordinates.
- Resolved every alias with checks for missing references, cycles, and matching
  declared types.
- Confirmed that both themes expose the same semantic paths and types.
- Checked for collisions when paths become namespaced CSS variable names.
- Built 70 foundation tokens and 21 semantic tokens per theme.
- Verified deterministic generated files with `--check`.
- Independently exercised rejection of a missing alias, an alias cycle, and an
  alias type mismatch.
- Calculated all 78 explicitly listed foreground/background contrast pairs.

This is a focused validator for this package's supported subset of DTCG-style
tokens. It does not claim full conformance to the Design Tokens Format Module.
For example, it intentionally does not implement every color space, composite
token type, reference form, or extension mechanism in that specification.

## Measured color results

All 78 specified pairs pass their respective thresholds. Pass/fail uses the
unrounded ratio. The report displays six decimal places; the summary below
rounds only for readability.

| Theme | Tested purpose | Lowest measured ratio | Pair at that minimum | Required ratio |
| --- | --- | ---: | --- | ---: |
| Light | Ordinary text | 5.175:1 | `status.error` on `selection.surface` | 4.5:1 |
| Dark | Ordinary text | 6.225:1 | `status.error` on `selection.surface` | 4.5:1 |
| Light | Meaningful control or state indicator | 3.173:1 | `line.control` on `selection.surface` | 3:1 |
| Dark | Meaningful control or state indicator | 3.132:1 | `line.control` on `selection.surface` | 3:1 |

For each theme, the tested pairs are:

- Primary, secondary, and link text on canvas, panel, raised, and selected
  surfaces: 4.5:1.
- Primary action text on the primary action color: 4.5:1.
- Selected text on the selected surface: 4.5:1.
- Control boundary and focus colors on canvas, panel, raised, and selected
  surfaces: 3:1.
- Selection indicator on the selected surface: 3:1.
- Success, warning, error, and information text on canvas, panel, raised, and
  selected surfaces: 4.5:1.

The calculations use the WCAG relative-luminance and contrast-ratio formulas for
opaque sRGB. All source colors are exactly representable as 8-bit sRGB, so the
CSS hexadecimal output does not silently alter the colors being measured.

## Limits and implementation work still required

Passing these pairs is not a full accessibility audit or a WCAG conformance
claim. A consuming product must still implement and review actual components,
all interactive states, focus geometry, keyboard behavior, readable labels,
text enlargement, long translations, touch use, responsive layout, and actual
foreground/background combinations.

`line.divider` is a low-emphasis decorative separator. It is not validated as the
sole boundary of a control. Use `line.control` when the boundary is required to
recognize an interactive element. A token name does not itself determine which
accessibility criterion applies to a particular use.

Data-series colors are validated for charts as a set of three (decision 0005): each at
3:1 against the chart surfaces here, and as distinguishable pairs by the dataviz
validator. Charts must still label every series in text and never use a series color
for text.
The status colors were validated for text on the listed surfaces; they have not
been approved as filled buttons with arbitrary text colors.

The focus color has been measured against the listed surfaces only. A component
placing focus next to the primary action fill, an image, or a different colored
surface needs a suitable offset or another correctly measured treatment.

Font files are neither bundled nor loaded. The preferred IBM Plex fonts need
to be provided by the consuming application; otherwise the declared system
fallbacks are used. Font metrics, optical alignment, rasterization, and layout
must be reviewed in the intended environment.

The density tokens are minimum heights, not fixed-height rules. Their existence
does not demonstrate that a control's effective target, padding, label, or
layout is correct. Reduced-motion handling must also be implemented by the
consumer; duration tokens alone do not provide that behavior.

No claims about the uploaded application's existing contrast or accessibility
were inferred from its screenshot.

## Reference specifications

- [Design Tokens Format Module 2025.10](https://www.designtokens.org/tr/2025.10/format/)
  — typed values and aliases. This is a Community Group specification, not a W3C
  Recommendation.
- [WCAG 2.2: Contrast (Minimum)](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html)
  — ordinary text contrast and calculation background.
- [WCAG 2.2: Non-text Contrast](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html)
  — contrast for required control and state information.
- [WCAG 2.2: Target Size (Minimum)](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum)
  — target size and exceptions; the system's proposed 32/40/48 px sizes are
  design choices, not a restatement of this criterion.
- [WCAG 2.2: Resize Text](https://www.w3.org/WAI/WCAG22/Understanding/resize-text.html)
  — preservation of content and functionality during text enlargement.
