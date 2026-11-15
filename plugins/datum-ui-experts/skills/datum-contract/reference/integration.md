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
4. **WebGL and canvas surfaces** (the Babylon viewport, map renderers) read resolved colours
   from `@datum-ui/tokens`, not from CSS. They must re-read on a theme change.
5. **ImGui gets a style, not components.** `datum_imgui.h` maps semantic roles onto
   `ImGuiStyle`. ImGui has no focus-visible/hover distinction, per-control radius, logical
   properties or forced-colours mode. Assurance Forge desktop will feel related, not
   identical. That is accepted; the web version is where full DATUM applies.
6. **Headless behaviour library: React Aria Components**, inside `@datum-ui/react` only
   (`decisions/0003-headless-library.md`). Simple controls stay native elements. It is
   React-only. The vanilla viewer gets the same overlay styles through the native `popover`
   attribute and `<dialog>`, which bring dismissal and focus return; menu arrow keys and splitter
   dragging are its own to add. Quantities are the exception to "React only": they need complex
   behaviour everywhere, so that one is framework-free (`decisions/0011-quantities.md`).
7. **Charts are framework-free.** `@datum-ui/charts` draws live time series on canvas and
   reads its colours from the DATUM custom properties, so every web product, including the
   vanilla viewer, gets the same plots (`decisions/0006-time-series-charts.md`). ImGui
   keeps its own `PlotLines`, coloured from the header.

## How to adopt, step by step

These steps apply to any web product.

1. **Depend on the release artifacts.** Packages are versioned as one and are local tarballs
   for now (`decisions/0013-distribution.md`). Copy a release folder into the product, for example
   `vendor/datum-ui/`, with its `manifest.json`, and depend on the five tarballs with `file:` specs.

   ```json
   {
     "dependencies": { "@datum-ui/react": "file:vendor/datum-ui/datum-ui-react-0.3.0-rc.1.tgz" },
     "pnpm": { "overrides": { "@datum-ui/tokens": "file:vendor/datum-ui/datum-ui-tokens-0.3.0-rc.1.tgz" } }
   }
   ```

   A tarball's own dependencies name versions no registry has. npm resolves them from the top level
   if all five are listed. pnpm needs an override for each of the five, at the workspace root. No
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
