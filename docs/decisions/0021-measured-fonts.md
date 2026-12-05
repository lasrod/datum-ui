# 0021 — Measured faces, for text laid out outside the browser

**Status:** accepted, 17 November 2026. Answers issue #9. The owner chose the interface's order
(point 2) from the diagram specimen, over Plex Sans JP alone.

## Context

Assurance Forge draws its GSN diagram on a canvas from geometry computed in Rust. Rust measures and
wraps each node's text, so the canvas and the SVG export share one layout. Its spike of 15 November
2026 matched `rustybuzz` to the browser's `measureText` to 0.000 px, provided both used the same font
file.

`@assurance-forge/datum-fonts` ([0020](0020-fonts.md)) cannot be that file. It ships each face as woff2 slices by
`unicode-range`, which a shaper does not read. Kerning is lost between characters that fall in
different slices, and the browser, not the layout, chooses which slices load.

Measured on 17 November 2026: IBM Plex Sans JP is not Plex Sans with Japanese added. Every one of its
191 Latin-1 advances differs from Plex Sans's, about 4.7% wider ("a" is 248 units against 236), and
its line metrics differ too (ascent and descent 1060/−440 against 1025/−275). The interface's stack
names Plex Sans first, so interface Latin is Plex Sans.

## Decision

1. **Whole faces, under families of their own.** `measured/` holds complete TrueType files of Plex
   Sans and Plex Sans JP at 400 and 600, the regular and semibold a diagram uses. `measured.css`
   declares them as `DATUM Measured Sans` and `DATUM Measured Sans JP`, so nothing in the interface
   changes, and a canvas can be told to draw with exactly the bytes the layout read. They are a
   separate import, so a bundle that does not ask for them gains nothing. 400 and 600 are a list in
   the build, not derived from the weight tokens, because a weight here costs 5.7 MB.
2. **The interface's order: Plex Sans, then Plex Sans JP.** A character comes from the first face
   whose character map has it, which is what the browser does with the same stack. Diagram Latin is
   then the interface's Latin, beside the same name in a panel. The layout code must do the same per
   character, and kerning applies within a run from one face, never across a change of face.
3. **IBM's own builds, pinned exactly.** fontsource has no whole files. `@ibm/plex-sans` 1.1.0 and
   `@ibm/plex-sans-jp` 3.0.0 carry complete faces as WOFF 1, which is zlib around the original tables.
   The build decodes them, checks every table against the checksum IBM recorded, and recomputes the
   file checksum for the new layout, so each `.ttf` is IBM's TrueType, table for table. The versions
   are exact, not ranges: a layout measured with one build must be drawn with the same build, so a
   new build is a release that says so. Their install scripts, which run a telemetry client, are
   blocked with `pnpm.ignoredBuiltDependencies`; pnpm 10 blocks them by default as well.
4. **TrueType, not subset or optimised.** As the issue asks. Each Japanese weight is 5.7 MB, which
   the product loads once and hands to both the shaper and the canvas (`integration.md`, Fonts).
5. **`font-display: block`.** A canvas never redraws itself when a face arrives, so it must wait for
   `document.fonts.load()` in any case. `block` keeps a page that uses these families in HTML from
   flashing a fallback whose widths the layout never saw.

## Not chosen

- **Plex Sans JP alone.** One file per weight, kerning across every pair, and no per-character choice
  for the layout to copy. But its Latin is 4.7% wider than the interface's, and taller in line metrics,
  so a name in the diagram would not match the same name in a panel beside it.
- **Converting fontsource's woff2 slices back to one file.** The slices are subsets, so merging them
  rebuilds a face that was never shipped, and loses the kerning between slices that this is for.
- **Downloading the files in the build.** `pnpm fonts --check` would then need the network, and the
  lockfile's integrity hash would no longer pin the bytes.

## Consequences

- The fonts tarball grows from 4.7 MB to 11.9 MB, and the repository by the same.
- `release:verify` loads both families from the unpacked tarball and checks that a canvas measures
  Latin with the measured Plex Sans and Japanese with the measured Plex Sans JP, telling the two
  apart by the 4.7% difference.
- The interface's Plex Sans comes from fontsource 5.x and the measured one from IBM 1.1.0. They are
  the same design: measured in Chromium at 100px on three Latin lines, widths are identical at 400
  and differ by at most 0.2px in 2,476px at 600. That is close enough to look the same, and not the
  same bytes, so a layout must use the measured families only, which their own names make easy.
