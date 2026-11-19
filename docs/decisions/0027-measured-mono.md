# 0027 — A measured Plex Mono, for diagram identifiers

**Status:** accepted, 19 November 2026. Answers issue #17. Builds on
[0021](0021-measured-fonts.md) and [0023](0023-diagram-canvas.md).

## Context

[0023](0023-diagram-canvas.md) point 2 sets a diagram node's identifier in Plex Mono at metadata size.
[0021](0021-measured-fonts.md) ships whole faces for text laid out outside the browser, but only Plex
Sans and Plex Sans JP. Assurance Forge lays out every node's text in Rust, the identifier included: it
sizes the node and decides whether the identifier fits. With no whole Plex Mono file it drew
identifiers in `DATUM Measured Sans`, which departs from 0023. The workbench's own specimen drew them
with the interface's `font.family.mono`, woff2 slices a layout cannot read.

## Decision

1. **`DATUM Measured Mono`, at 400 only.** `measured/IBMPlexMono-Regular.ttf` is a whole TrueType
   file, declared in `measured.css` under a family of its own, as the other measured faces are.
   Monospace is only ever regular in DATUM ([0020](0020-fonts.md)), so there is no 600.
2. **`@ibm/plex-mono` 1.1.0, pinned exactly**, built as 0021 point 3 describes: decoded from IBM's
   WOFF 1, every table checked against the checksum IBM recorded. 1.1.0 is the release beside the
   `@ibm/plex-sans` 1.1.0 the measured Plex Sans comes from. Its install script is blocked with the
   others.
3. **The identifier's stack is `'DATUM Measured Mono', 'DATUM Measured Sans', 'DATUM Measured Sans
   JP'`.** Plex Mono has no kana or kanji. The interface's monospace stack ends in the system's faces,
   which a layout cannot measure, so a character Plex Mono lacks comes from the measured faces after
   it, by the rule of 0021 point 2: the first face whose character map has it.

## Not chosen

- **`@ibm/plex-mono` 2.5.0**, the newest. Measured on 19 November 2026 it has 1,207 glyphs against
  1,125, and the same metrics: every advance is 600 units in 1,000, ascent 1025, descent −275. So
  either measures the same for a character both have. 1.1.0 keeps the measured faces on one IBM
  release; moving them is one change for all three, in a release that says so.
- **A 600 weight.** Nothing in DATUM sets monospace in semibold.
- **Deriving the identifier's width from the character count.** It is right for Plex Mono's own
  glyphs and wrong for a character that falls through to another face.

## Consequences

- The fonts tarball grows by 0.16 MB.
- Plex Mono's line metrics are Plex Sans's (1025/−275), so an identifier and a name at one size share
  a baseline.
- `release:verify` loads the family from the unpacked tarball and checks that a canvas measures five
  characters at 100px as 300px, and that an identifier with a kanji in it measures as its Plex Mono
  characters plus the measured Plex Sans JP's kanji.
- The workbench's diagram specimen draws identifiers with it.
- Assurance Forge removes its workaround. Not used in a product yet.
