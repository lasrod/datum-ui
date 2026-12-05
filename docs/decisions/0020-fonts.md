# 0020 — Fonts as a package, and real semibold

**Status:** accepted, 15 November 2026

Answers issue #6. The owner chose both points below from a recommendation and side-by-side
captures of the Studio inspector, in English and Japanese, in both themes.

## Context

DATUM's styles name IBM Plex Sans, IBM Plex Sans JP and IBM Plex Mono and left loading them to each
product. The workbench imported them from `@fontsource`, and a product that copied it shipped about
490 files and 8 MB, most of it the Japanese face twice, as woff2 and woff, with a 410 kB stylesheet.
For an offline desktop application all of it sits inside the executable.

Surveying what the styles use turned up a defect. The font-weight tokens are 400, 500 and 600, and
since [0018](0018-surface-stack.md) every region's type anchor is semibold. No one loaded a 600 face,
so the browser drew each anchor as a synthetic bold of the 500 face. 0018's anchors were judged on
that faux bold. The "Error:" prefix of a field message used the browser's `bold`, 700, which had the
same problem.

## Decision

1. **A package, `@assurance-forge/datum-fonts`.** It holds the faces at exactly the weights the styles use: Plex
   Sans and Plex Sans JP at the font-weight tokens (400, 500, 600), and Plex Mono at 400. Nothing is
   italic. `pnpm fonts` builds `dist/` from fontsource's packages and reads the weights from the
   tokens, so a new weight token brings its face. `dist/` is committed, like the other generated
   files, and `--check` fails if it is stale. Each family's OFL licence ships beside the stylesheet.
2. **woff2 only.** Every WebView and browser the products target reads it.
3. **Keep the unicode-range subsets.** Measured locally (`integration.md`, Fonts), subsets render
   Japanese in about half the time of one complete file per face, because only the slices a page uses
   are decoded, and they are smaller on disk. One file per face would save the 311 kB stylesheet and
   a short load when unseen kanji first appear. Neither outweighs the first render.
4. **Real SemiBold for the anchors.** The token stays 600 and now has a face. It is lighter and
   crisper than the faux bold the owner saw in 0018, and it renders the same on every platform. The
   owner chose it over a real Bold 700, which would have been closer to that earlier look.
5. **No weight without a face.** A style uses only the weight tokens. The field message's `<strong>`
   takes the semibold token.

The result is 392 woff2 files, 4.7 MB, and one 318 kB stylesheet.

## Not chosen

- IBM's own `@ibm/plex-*` packages: their complete files are larger, and they run a telemetry script
  on install.
- A variable Plex Sans: one file for every weight, but 262 kB against 196 kB for the three static
  faces, and there is no variable Plex Sans JP.
- Subsetting Japanese to common kanji: it would make names with rarer kanji fall back to a system
  face. That is a product's call, if size ever matters more than coverage.
