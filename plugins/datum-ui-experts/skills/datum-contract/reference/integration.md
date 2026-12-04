<!-- Copied from datum-ui/docs by scripts/sync-plugin-reference.mjs. Edit the original. -->

# Integrating DATUM into a product

DATUM is meant for Simulation Studio, the Simulation Studio geodata viewer, the Structured
Translation Lab, and Assurance Forge. Their technology differs. This
document records what each one can use, and the limits that places on DATUM itself.

## What each product can consume

Surveyed 30 October 2026 from the repositories under `C:\development`.

| Product | UI technology today | Can use | Cannot use |
| --- | --- | --- | --- |
| **Simulation Studio** (`simulation-studio/apps/web`) | React 19, Vite 6, Zustand, plain CSS per feature (`shell/tokens.css` + ~5,200 lines of feature CSS), Babylon.js viewport, Ladle stories | tokens (CSS + TS), `@datum-ui/css`, `@datum-ui/charts`, `@datum-ui/react` | — |
| **Geodata viewer** (`simulation-studio-geodata/src/simstudio_geodata/publish/viewer.{html,js}`) | One static HTML page plus ~15,000 lines of vanilla JS, emitted by a Python pipeline; no bundler, no framework | tokens CSS, `@datum-ui/css` via the single bundled file `packages/css/dist/datum-ui.css`, charts via the ES module `packages/charts/dist/datum-charts.js`, quantities via `packages/quantity/dist/datum-quantity.js`, TS tokens as resolved values | `@datum-ui/react` (no React, no build step) |
| **Structured Translation Lab** (`structured-translation-lab/apps/web`) | Next.js 15, React 19, a single `globals.css` | tokens, `@datum-ui/css`, `@datum-ui/quantity`, `@datum-ui/charts`, `@datum-ui/react` | — |
| **Assurance Forge, desktop** (`assurance-forge`) | Since 15 November 2026: a React interface in a Tauri window (a system WebView). Before that, C++ with Dear ImGui | tokens, `@datum-ui/css`, `@datum-ui/react`; `Tree` for its argument navigation | — |

## What this means for DATUM — the limitations we accept

1. **The CSS is the product; React is a convenience.** Every component has to work as plain
   HTML plus `@datum-ui/css`, because the geodata viewer has no framework. The React package
   adds markup, ARIA and keyboard behaviour only, never a design decision that the CSS cannot
   express. Behaviour the vanilla viewer needs (roving focus, for example) has to be written
   once more there, or provided later as small framework-free helpers.
2. **No runtime CSS-in-JS and no utility-class framework.** Neither works in a static page
   or in ImGui. Tokens are CSS custom properties, also generated as a TS module and a C++
   header from the same source.
3. **React 19 is the floor** for `@datum-ui/react`, because all three React consumers are
   already on it.
4. **Canvas and WebGL surfaces** with an element in the page (the Babylon viewport, map
   renderers, Assurance Forge's diagram) read resolved values from the custom properties on that
   element, with `watchCanvasStyle` from `@datum-ui/charts`, which also says when to draw again.
   That way they follow the region's theme, density and forced colours as the HTML around them
   does. `@datum-ui/tokens` values are for surfaces with no element: ImGui, a worker, a file export.
5. **ImGui gets a style, not components.** `datum_imgui.h` maps semantic roles onto
   `ImGuiStyle`. ImGui has no focus-visible/hover distinction, per-control radius, logical
   properties or forced-colours mode. Assurance Forge desktop will feel related, not
   identical. That is accepted; the web version is where full DATUM applies.
6. **Headless behaviour library: React Aria Components**, inside `@datum-ui/react` only
   (`decisions/0003-headless-library.md`). Simple controls stay native elements. It is
   React-only. The vanilla viewer gets the same overlay styles through the native `popover`
   attribute and `<dialog>`, which bring dismissal and focus return; menu arrow keys, splitter
   dragging and moving a workspace's views between tiers are its own to add. Quantities are the exception to "React only": they need complex
   behaviour everywhere, so that one is framework-free (`decisions/0011-quantities.md`).
7. **Charts are framework-free.** `@datum-ui/charts` draws live time series on canvas and
   reads its colours from the DATUM custom properties, so every web product, including the
   vanilla viewer, gets the same plots (`decisions/0006-time-series-charts.md`). ImGui
   keeps its own `PlotLines`, coloured from the header.

## How to adopt, step by step

These steps apply to any web product.

1. **Depend on the release artifacts.** Packages are versioned as one and are local tarballs
   for now (`decisions/0013-distribution.md`). Copy a release folder into the product, for example
   `vendor/datum-ui/`, with its `manifest.json`, and depend on the six tarballs with `file:` specs.

   ```json
   {
     "dependencies": { "@datum-ui/react": "file:vendor/datum-ui/datum-ui-react-0.4.0-rc.1.tgz" },
     "pnpm": { "overrides": { "@datum-ui/tokens": "file:vendor/datum-ui/datum-ui-tokens-0.4.0-rc.1.tgz" } }
   }
   ```

   A tarball's own dependencies name versions no registry has. npm resolves them from the top level
   if all six are listed. pnpm needs an override for each of the six, at the workspace root. No
   TypeScript transpile is needed, and nothing resolves back to this repository.
2. **Fix the cascade before importing anything.** DATUM's styles sit in
   `@layer datum.tokens, datum.base, datum.components`. CSS outside any layer beats every
   layer, regardless of specificity, so a product's global element rules, such as Simulation
   Studio's `button { … }` in `shell/tokens.css`, would override DATUM buttons.

   Keep those rules unlayered, and scope them out of DATUM regions. `:where()` adds no
   specificity, so everything outside a region keeps exactly its order and weight:

   ```css
   /* was: button { … } */
   button:where(:not([data-datum] *)) { … }
   ```

   Do not move legacy rules into an earlier `@layer legacy`, as this guide used to say. That is
   not neutral: a layered `button:hover` then loses to an unlayered feature rule that sets the same
   property on a class, so hover, `:focus-visible` and `:disabled` change outside the region. The
   pilot saw a hovered row go from blue to near-black. Prove neutrality by comparing computed
   styles outside the region, in hover and focus states, not only at rest.

   Import `@datum-ui/css/bundle.css` if the product has no CSS `@import` resolver, or the plain
   `@datum-ui/css` if it does. Both resolve under `noUncheckedSideEffectImports`.

   Load the faces from `@datum-ui/fonts`, once, beside the styles: `import '@datum-ui/fonts'`, or
   `<link rel="stylesheet" href="…/fonts/dist/datum-fonts.css">` without a bundler. Remove any
   `@fontsource` imports the product had (see **Fonts** below).
3. **Enable one region.** Put `data-datum` (or `<DatumRoot>`) on the region being migrated,
   with `data-datum-theme` and `data-datum-density`. Nothing outside it changes.
4. **Alias legacy variables.** Inside the region, point the product's old variables at DATUM
   roles in one block (`--panel: var(--datum-surface-panel)` and so on). The application's own
   background is `--datum-surface-frame`; panels are blocks on it, 8px apart. Untouched feature
   CSS then follows the new palette.
5. **Replace markup component by component.** Keep `data-testid`, agent/MCP bridge hooks
   and the selectors that tests rely on.
6. **Verify.** Run the product's own suites, take before/after screenshots in both themes,
   and do a keyboard pass. The `datum-ui-experts:ui-integration-engineer` agent follows
   exactly this recipe.

### Fonts

`@datum-ui/fonts` holds exactly the faces DATUM's styles use, so every product ships the same ones
(`decisions/0020-fonts.md`):

| Family | Weights | Why |
| --- | --- | --- |
| IBM Plex Sans | 400, 500, 600 | The three font-weight tokens: labels, readings and the primary action, type anchors |
| IBM Plex Sans JP | 400, 500, 600 | The same roles in Japanese: the UI stack falls through to it for kana and kanji |
| IBM Plex Mono | 400 | Identifiers, coordinates and references; monospace is never medium or bold |

Nothing is italic. Every face is woff2 only: every WebView and browser the products target reads
it, and fontsource's own stylesheets also name a woff fallback, which a bundler copies too. The
package is 392 files, 4.7 MB, almost all Japanese, and one 318 kB stylesheet. Measured on 15 November
2026, the same faces imported from `@fontsource` as the workbench did were about 490 files and 8 MB,
because of the woff copies, and they lacked the 600 faces.

The Japanese faces stay in unicode-range subsets, even offline. Measured in Chromium from a local
server, median of five, with 400, 500 and 600 and the workbench's 326 Japanese characters:

| | Files at start | Fonts ready | A name with new kanji | Stylesheet |
| --- | --- | --- | --- | --- |
| unicode-range subsets | 71 | 224 ms | 6 more files | 311 kB |
| One complete file per face (IBM's own) | 3 | 439 ms | none | 0.5 kB |

A page decodes only the slices its text uses, so it renders sooner, and the subsets are smaller on
disk too (about 1.4 MB against 2.3 MB per Japanese weight). The cost is the stylesheet and a short
load when unseen kanji first appear. A product needs none of IBM's `@ibm/plex-*` packages: they run
a telemetry script on install. DATUM builds the measured faces below from them, with that script
blocked (`pnpm.ignoredBuiltDependencies`).

#### Measured faces, for text laid out outside the browser

A canvas that draws text whose layout was computed elsewhere, such as Assurance Forge's diagram
shaped in Rust, needs the exact file the canvas draws with, whole and as OpenType. The subsets
above cannot serve: a shaper does not read woff2, kerning is lost between characters in different
subsets, and the browser chooses which subsets load. `@datum-ui/fonts/measured.css` declares the
whole faces under families of their own, so the interface's faces are untouched
(`decisions/0021-measured-fonts.md`):

| Family | Weights | File | Size |
| --- | --- | --- | --- |
| DATUM Measured Sans | 400, 600 | `measured/IBMPlexSans-Regular.ttf`, `-SemiBold.ttf` | 0.2 MB each |
| DATUM Measured Sans JP | 400, 600 | `measured/IBMPlexSansJP-Regular.ttf`, `-SemiBold.ttf` | 5.7 MB each |
| DATUM Measured Mono | 400 | `measured/IBMPlexMono-Regular.ttf` | 0.16 MB |

For a name or a statement, name the two sans families, in this order:
`'DATUM Measured Sans', 'DATUM Measured Sans JP'`. The order is
the interface's: Latin comes from Plex Sans, and anything Plex Sans lacks, kana and kanji,
from Plex Sans JP. Plex Sans JP has Latin of its own, about 5% wider, so a layout must make the same
choice per character: **a character comes from the first face whose character map has it.** Lay out
a run of characters from one face at a time; kerning applies within a run, never across a change of
face. The browser does the same with this stack.

A diagram node's identifier is set in the monospace face (`decisions/0027-measured-mono.md`):
`'DATUM Measured Mono', 'DATUM Measured Sans', 'DATUM Measured Sans JP'`, by the same rule. Plex Mono
has no kana or kanji, and the interface's monospace stack ends in system faces a layout cannot
measure, so the other two measured families follow it. There is no 600: monospace is only regular.

Load each file once and hand the same bytes to both sides:

```js
import url from '@datum-ui/fonts/measured/IBMPlexSansJP-Regular.ttf?url'; // a bundler's URL import
const bytes = await (await fetch(url)).arrayBuffer();
layout.addFont(new Uint8Array(bytes));                                    // the shaper's copy
const face = new FontFace('DATUM Measured Sans JP', bytes, { weight: '400' });
document.fonts.add(await face.load());                                    // the canvas's copy
```

Or import `measured.css` and let the browser fetch the same URLs, which then come from its cache.
Either way, wait for `document.fonts.load()` before the first draw, because a canvas does not redraw
when a face arrives. The faces are IBM's own builds, pinned to `@ibm/plex-sans` 1.1.0,
`@ibm/plex-sans-jp` 3.0.0 and `@ibm/plex-mono` 1.1.0, and they change only in a release that says so: a layout measured with
one build must be drawn with the same build. Their OFL licences are beside them in `measured/`.

A weight with no face is not an error: the browser draws a synthetic bold from the nearest face,
which looks heavier and differs by platform. Until this package, every DATUM type anchor was drawn
that way, because no product loaded 600. Use only the weight tokens.

### Docks

A product with a menu bar uses `MenuBar` (`decisions/0025-menu-bar.md`), drawn in the page in a
browser and in a desktop shell alike; bind the shortcuts its items show yourself. A dock that shows two
panels at once, one above the other, is `arrangement: 'stacked'` (`decisions/0024-stacked-dock-views.md`).
A View menu that checks and toggles panels reads each view's `shown` from `onMeasure` and calls
`ref.showView` and `ref.hideView` (`decisions/0026-workspace-view-placement.md`): do not copy the tier
rule, or what `hidden` means, into the product.

A context menu on a canvas or a tree is `ContextMenu` with `useContextMenu`
(`decisions/0028-context-menu.md`). Spread `triggerProps` on the element, calling them from its own
`onKeyDown` first if it has one; in `onOpen`, hit-test the point and select what is there; give
`keyboardPosition` the selected node's point in client pixels; render the menu beside the element, not
inside it. Items the target cannot take are `unavailable` with a `note` that says why.

A form value from a list longer than a segmented control holds is `Select`
(`decisions/0032-select.md`), not a styled `<select>`, whose popup ignores the theme. Give an option that
cannot be chosen now its reason in `unavailable`; put a count in `detail`; group options in sections to set
one apart, as "All modules" is. A page without React writes the `.datum-select` markup and a native popover
(`vanilla.html`), and adds the keys itself.

Something that happened which the person did not do, such as an agent's filing, is a `Notice`
(`decisions/0033-notice.md`), with the stand-in's API: `open`, the message, `actions` and `onDismiss`. Mount
it with the frame and switch `open`, so its live region is in the page before its text, and merge several
filings into one message. Close it in its actions. Drop the stand-in's hand-written shadow: the notice draws its
own from `shadow.floating`. A page without React keeps the `.datum-notice` element
in the page, toggles `data-open`, fills `.datum-notice-message`, and adds F6 and Escape itself.

A product with docks around a main surface uses `Workspace` (`decisions/0022-workspace.md`), not its
own grid of `Panel`, `Splitter` and `Rail`. Keep the layout in the product's store, where it persists
it, and pass it in as `layout` with `onLayoutChange`; give each dock its views, and host
`WorkspaceSizes` in the product's View menu or a dialog. Simulation Studio's `shell/DockLayout.tsx` maps
to it directly with `bottomSpan="full"`; the decision lists what changes on the way (sizes in rem with a
centre minimum, DATUM's splitter, named rails, focus moves, no store inside). Assurance Forge can start on
it. A page without React uses `.datum-workspace` and adds dragging and keys itself.

### Geodata viewer specifics

Copy or serve `packages/css/dist/datum-ui.css` beside `viewer.html` and add
`<link rel="stylesheet" href="datum-ui.css">`. Unpacked from a release, the three files are at
`package/dist/` in the css, charts and quantity tarballs. Put `data-datum` on the overlay containers,
not the map canvas. Overlays over map imagery must use opaque surfaces: contrast has only
been measured against DATUM surfaces. `packages/css/examples/vanilla.html` shows the markup.

For live plots, import `createTimeSeriesChart` from `datum-charts.js` (served next to the
page) and give it a `.datum-chart-plot` element inside a `.datum-chart` frame. The same
example shows a frame-time chart; it must be served over http, because browsers do not load
ES modules from `file://`.

For a quantity, write the `.datum-quantity` markup and give the input the rules with
`bindQuantityInput(input, { def, value, message, onCommit })` from `datum-quantity.js`. The example
does this for the camera altitude; `apps/workbench/scripts/vanilla.mjs` drives it in a browser.

### Next.js specifics

Import `@datum-ui/css` from the root layout, after the layer declaration. `@datum-ui/react` carries
`"use client"`, so server components can import from it directly, and `transpilePackages` is no longer
needed. Everything in it runs as a client component. A value that must stay on the server can use
`.datum-quantity` markup with `formatQuantity` from `@datum-ui/quantity`.

### ImGui specifics

Written for Assurance Forge's earlier Dear ImGui build. No product uses it since that application moved
to React in a Tauri window; the header is still generated, for any C++ tool that needs it.

```cpp
#include "datum_imgui.h"
datum::ApplyImGuiStyle(ImGui::GetStyle(), dark ? datum::Theme::Dark : datum::Theme::Light);
```

Load IBM Plex Sans (and Plex Sans JP for Japanese) through ImGui's font atlas. The header
does not handle fonts. The header was compile-checked with clang++ against Assurance
Forge's `imgui.h` (1.92.9b); it has not yet been reviewed in the running app.
