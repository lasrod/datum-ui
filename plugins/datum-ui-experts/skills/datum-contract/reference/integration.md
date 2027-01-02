<!-- Copied from datum-ui/docs by scripts/sync-plugin-reference.mjs. Edit the original. -->

# Integrating DATUM into a product

DATUM is meant for Simulation Studio, the Simulation Studio geodata viewer, the Structured
Translation Lab, and Assurance Forge. Their technology differs. This
document records what each one can use, and the limits that places on DATUM itself.

## What each product can consume

Surveyed 30 October 2026 from each product's source.

| Product | UI technology today | Can use | Cannot use |
| --- | --- | --- | --- |
| **Simulation Studio** | React 19, Vite 6, plain CSS per feature with its own token file, a Babylon.js viewport, Ladle stories | tokens (CSS + TS), `@assurance-forge/datum-css`, `@assurance-forge/datum-charts`, `@assurance-forge/datum-react` | — |
| **Geodata viewer** | One static HTML page and its vanilla JS, emitted by a Python pipeline; no bundler, no framework | tokens CSS, `@assurance-forge/datum-css` via the single bundled file `packages/css/dist/datum-ui.css`, charts via the ES module `packages/charts/dist/datum-charts.js`, quantities via `packages/quantity/dist/datum-quantity.js`, TS tokens as resolved values | `@assurance-forge/datum-react` (no React, no build step) |
| **Structured Translation Lab** | Next.js 15, React 19, a single `globals.css` | tokens, `@assurance-forge/datum-css`, `@assurance-forge/datum-quantity`, `@assurance-forge/datum-charts`, `@assurance-forge/datum-react` | — |
| **Assurance Forge, desktop** ([lasrod/assurance-forge](https://github.com/lasrod/assurance-forge)) | Since 15 November 2026: a React interface in a Tauri window (a system WebView). Before that, C++ with Dear ImGui | tokens, `@assurance-forge/datum-css`, `@assurance-forge/datum-react`; `Tree` for its argument navigation | — |

## Which palette

Set once, on the product's outermost root: `<DatumRoot app palette="blue">`, or `data-datum-palette="blue"` in HTML
(`decisions/0063`). Not a preference, and not mixed in one product.

| Product | Palette |
| --- | --- |
| Simulation Studio, the geodata viewer, the Structured Translation Lab | `moss`, the default: set nothing |
| Assurance Forge | `blue` |

In plain HTML each `data-datum` root takes the attribute, as it does the theme. With `DatumRoot`, roots inside and overlays take
it from the outermost. A surface that reads `tokens.ts` takes `palettes.blue` where it took `themes`.

## What this means for DATUM — the limitations we accept

1. **The CSS is the product; React is a convenience.** Every component has to work as plain
   HTML plus `@assurance-forge/datum-css`, because the geodata viewer has no framework. The React package
   adds markup, ARIA and keyboard behaviour only, never a design decision that the CSS cannot
   express. Behaviour the vanilla viewer needs (roving focus, for example) has to be written
   once more there, or provided later as small framework-free helpers.
2. **No runtime CSS-in-JS and no utility-class framework.** Neither works in a static page
   or in ImGui. Tokens are CSS custom properties, also generated as a TS module and a C++
   header from the same source.
3. **React 19 is the floor** for `@assurance-forge/datum-react`, because all three React consumers are
   already on it.
4. **Canvas and WebGL surfaces** with an element in the page (the Babylon viewport, map
   renderers, Assurance Forge's diagram) read resolved values from the custom properties on that
   element, with `watchCanvasStyle` from `@assurance-forge/datum-charts`, which also says when to draw again.
   That way they follow the region's theme, palette, density and forced colours as the HTML around them
   does. `@assurance-forge/datum-tokens` values are for surfaces with no element: ImGui, a worker, a file export.
5. **ImGui gets a style, not components.** `datum_imgui.h` maps semantic roles onto
   `ImGuiStyle`. ImGui has no focus-visible/hover distinction, per-control radius, logical
   properties or forced-colours mode. Assurance Forge desktop will feel related, not
   identical. That is accepted; the web version is where full DATUM applies.
6. **Headless behaviour library: React Aria Components**, inside `@assurance-forge/datum-react` only
   (`decisions/0003-headless-library.md`). Simple controls stay native elements. It is
   React-only. The vanilla viewer gets the same overlay styles through the native `popover`
   attribute and `<dialog>`, which bring dismissal and focus return; menu arrow keys, splitter
   dragging and moving a workspace's views between tiers are its own to add. Quantities are the exception to "React only": they need complex
   behaviour everywhere, so that one is framework-free (`decisions/0011-quantities.md`).
7. **Charts are framework-free.** `@assurance-forge/datum-charts` draws live time series on canvas and
   reads its colours from the DATUM custom properties, so every web product, including the
   vanilla viewer, gets the same plots (`decisions/0006-time-series-charts.md`). ImGui
   keeps its own `PlotLines`, coloured from the header.

## Content your product did not write

A case's statements, a file's names or a server's answer may hold anything. What DATUM does about it, and what stays
yours:

- **In React, give it as text or as a child.** It is shown as text, never as HTML.
- **Never spread such a record into a component's props.** An unknown prop goes to the element, `dangerouslySetInnerHTML`
  and event handlers among them. Name each prop you pass.
- **In plain HTML, escape it yourself,** in text and in attributes.
- **Check a link's scheme in plain HTML.** Escaping does not help: `javascript:` holds nothing to escape. Allow `http:`,
  `https:` and what else you need, and leave the link out otherwise. In React, `Toggletip`, `DownloadLink` and
  `ExternalLink` do this; for a link of your own, use `safeHref`.
- **If you widen `ExternalLink`'s `schemes`,** what the new scheme can start is yours to judge.

The [threat model](threat-model.md#content-from-outside) says what is defended and what is not.

## How to adopt, step by step

These steps apply to any web product.

1. **Depend on a release.** Packages are versioned as one and published to npm under the
   `@assurance-forge` scope, with provenance, from a tagged release (`decisions/0013-distribution.md`,
   `decisions/0035-npm-scope.md`). Depend on the exact version, so the lockfile pins every package:

   ```json
   { "dependencies": { "@assurance-forge/datum-react": "0.6.10", "@assurance-forge/datum-css": "0.6.10" } }
   ```

   A build not yet published, such as one tried before its tag, is a release folder
   from `pnpm release:pack`. Copy it into the product, for example `vendor/datum-ui/`, with its
   `manifest.json`, and depend on the six tarballs with `file:` specs:

   ```json
   {
     "dependencies": { "@assurance-forge/datum-react": "file:vendor/datum-ui/assurance-forge-datum-react-0.6.10.tgz" },
     "pnpm": { "overrides": { "@assurance-forge/datum-tokens": "file:vendor/datum-ui/assurance-forge-datum-tokens-0.6.10.tgz" } }
   }
   ```

   A tarball's own dependencies name exact versions, which the registry may not have yet. npm resolves
   them from the top level if all six are listed. pnpm needs an override for each of the six, at the
   workspace root. Either way no TypeScript transpile is needed, and nothing resolves back to this
   repository.

   `@assurance-forge/datum-react` depends on exact versions of `react-aria` and `react-aria-components`
   (see its `package.json`). A product that uses React Aria itself should depend on the same two
   versions: a different one installs a second copy, which shares no context or focus state with
   DATUM's, so a modal from one copy does not make the other's overlays inert.
2. **Fix the cascade before importing anything.** DATUM's styles sit in
   `@layer datum.tokens, datum.base, datum.components`. CSS outside any layer beats every
   layer, regardless of specificity, so a product's global element rules, such as Simulation
   Studio's own `button { … }` rule, would override DATUM buttons.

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

   Import `@assurance-forge/datum-css/bundle.css` if the product has no CSS `@import` resolver, or the plain
   `@assurance-forge/datum-css` if it does. Both resolve under `noUncheckedSideEffectImports`.

   Load the faces from `@assurance-forge/datum-fonts`, once, beside the styles: `import '@assurance-forge/datum-fonts'`, or
   `<link rel="stylesheet" href="…/fonts/dist/datum-fonts.css">` without a bundler. Remove any
   `@fontsource` imports the product had (see **Fonts** below).
3. **Enable one region.** Put `data-datum` (or `<DatumRoot>`) on the region being migrated,
   with `data-datum-theme`, `data-datum-density` and the product's `data-datum-palette`. Nothing outside it changes.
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

`@assurance-forge/datum-fonts` holds exactly the faces DATUM's styles use, so every product ships the same ones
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
subsets, and the browser chooses which subsets load. `@assurance-forge/datum-fonts/measured.css` declares the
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
import url from '@assurance-forge/datum-fonts/measured/IBMPlexSansJP-Regular.ttf?url'; // a bundler's URL import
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
browser and in a desktop shell alike; bind the shortcuts its items show yourself, and F10 to focus the bar's
current title: a lone Alt and Alt+letter are not reliable in a browser ([menu bar](components/menu-bar.md)). Give a
Japanese title or item a `mnemonic`, the English label's first letter, so it can be reached by a key
(`decisions/0073-a-menu-mnemonic.md`). A dock that shows two
panels at once, one above the other, is `arrangement: 'stacked'` (`decisions/0024-stacked-dock-views.md`).
A View menu that checks and toggles panels reads each view's `shown` from `onMeasure` and calls
`ref.showView` and `ref.hideView` (`decisions/0026-workspace-view-placement.md`): do not copy the tier
rule, or what `hidden` means, into the product.

A `Tree` or `Table` of thousands of rows renders only the rows in view by itself, past 200 rows
(`decisions/0043-windowed-tree-and-table.md`). Assurance Forge's Case Explorer and registers need no change
to get it: they sit in a dock body, which is the bounded scroller it needs; keep `nodes` and `rows` stable
between renders, as before. Where the product reveals a node selected elsewhere, such as on the diagram,
call `ref.scrollToRow(value)` on the tree (and open the branches above it first, as the Studio does): a row
that is not rendered cannot be found in the DOM to scroll to, and `selected` alone does not scroll. Tests
that counted every row in the DOM, or looked a far row up by role, see only the rows in view. Find in page
(Ctrl+F) and a screen reader's browse mode reach only the rendered rows, too; keys in the tree or grid
reach every row. A register read as a document, where find in page must reach every row, takes
`windowFrom={Infinity}`.

A context menu on a canvas or a tree is `ContextMenu` with `useContextMenu`
(`decisions/0028-context-menu.md`). Spread `triggerProps` on the element, calling them from its own
`onKeyDown` first if it has one; in `onOpen`, hit-test the point and select what is there; give
`keyboardPosition` the selected node's point in client pixels; render the menu beside the element, not
inside it. Items the target cannot take are `unavailable` with a `reason` that says why.

A choice that must not be made for the person, as Assurance Forge's Use pattern… asks of each optional
element, is a `SegmentedControl` with `value={null}`, `required`, and `aria-describedby` pointing at the
element's statement (`decisions/0040-segmented-box-and-no-value.md`). Drop the `''` passed through the
generic. Give each question still open an `error` after Apply, in the product's language with its
`errorLabel`, and move focus to the first. A page without React writes the fieldset with
`role="radiogroup"` and those attributes, and the message under the control, as `segmented-control.css` shows.
Every segmented control now draws its own box: remove any box a product drew round one.

A form value from a list longer than a segmented control holds is `Select`
(`decisions/0032-select.md`), not a styled `<select>`, whose popup ignores the theme. Give an option that
cannot be chosen now its reason in `unavailable`; put a count in `detail`; group options in sections to set
one apart, as "All modules" is. A page without React writes the `.datum-select` markup and a native popover
(`vanilla.html`), and adds the keys itself.

Something that happened which the person did not do, such as an agent's filing, is a `Notice`
(`decisions/0033-notice.md`), with the stand-in's API: `open`, the message, `actions` and `onDismiss`. Mount
it with the frame and switch `open`, so its live region is in the page before its text, and merge several
filings into one message. Close it in its actions. Drop the stand-in's hand-written shadow: the notice draws its
own from `shadow.floating`. It rises clear of a keyboard-focused control it covers (#54), so a command at the
foot of a panel, such as "Propose a change…", needs no padding or reserved band from the product. A page
without React keeps the `.datum-notice` element in the page, toggles `data-open`, fills
`.datum-notice-message`, adds F6 and Escape itself, and sets `--datum-notice-lift` from its own script, as
`vanilla.html` does.

A standing state in the status bar that opens its panel is a `StatusBarButton`
(`decisions/0037-status-bar-button-inline-progress-and-message.md`): `tone` puts the glyph inside the
target, `progress` gives a track and a count that is part of the button's name, `aria-expanded` says
whether its panel is open, and `unavailable` keeps it focusable, with `reason` to say why.
Write the condition in the label: the tone is not announced. Do not put a `ProgressBar` inside a button.
What just happened, with Undo, is a `StatusBarMessage` in place of `StatusBarSpacer`: mount it with the
bar and change its text, so the live region is in the page first; pass the action only while it applies,
and replace the message when you withdraw it. When something went wrong, give it a `tone`
(`decisions/0058-a-messages-tone-and-one-place-to-say-it.md`). Give each message a `messageKey` if the
same words can come twice. Announce a changed count there, or in your own polite region, on the person's action or at a
milestone, not on every tick. A page without React writes the markup in the headers of `status-bar.css`, `status-bar-button.css` and `status-bar-message.css`, as
`vanilla.html` does: it keeps the `role="status"` element empty, with no white space in it and with
`tabindex="-1"`, says a message by replacing that element's child with a new element, sets or
removes `data-tone` on the `role="status"` element with each message, and, when it removes the action while the action has focus, first calls `.focus()` on the message text.

A control that cannot be used now says why through `reason`
(`decisions/0038-unavailable-controls-say-why.md`): on `Button` and `StatusBarButton` beside `unavailable`,
on `Checkbox` with its new `unavailable`, and on an unavailable `MenuItem`. To move a product over:

- A native `title` on an unavailable button becomes `reason`, and the `title` goes. Pass it always: it
  does nothing while the button is available.
- A `Tooltip` wrapped round an unavailable button to say why goes, and its text becomes `reason`. Round an
  icon-only button keep the `Tooltip` for the name: it stands down while its direct child is unavailable
  with a reason, and the reason shows in its place. A button wrapped in something else inside the
  `Tooltip` is not seen, and both would open.
- A disabled checkbox that will become available becomes `unavailable` with a `reason`. It keeps its Tab
  stop; `onChange` is not called while it is unavailable, and its click does not reach a handler on an
  ancestor.
- An unavailable menu item's `note` becomes `reason`. Keep `note` on a `disabled` item, and for text that
  should stand in the menu. `onAction` still never gets an unavailable item.
- The reason is the control's `aria-describedby`, joined to any you pass, so drop a polite status that was
  linked only to say why. A button with a reason renders two visually hidden elements after itself.
- An `unavailable` `Button`, `StatusBarButton` or `Checkbox` with neither `reason` nor `aria-describedby`
  writes a console warning in development. `WorkspaceSizes` takes `copy.smallest` and `copy.largest`
  for its buttons at their limit, with English defaults.
- A `Segmented` unavailable segment's reason now waits 300 ms on hover and is no longer a
  `role="tooltip"` in the accessibility tree: it is the radio's description. A test that found it by
  role finds the description instead.

Write a reason as the condition that would make the control available ("Connect a runtime first",
"Nothing to undo"), in the product's language. A page without React writes the markup in `button.css`,
`field.css`, `checkbox.css` and `menu.css`, with one `.datum-tooltip` (`tooltip.css`) in a `popover="manual"` for the page, and does the
timing, the pin, the Escape order and the one-open rule itself, as `vanilla.html` does; give a menu item
`aria-labelledby` on its label, so the hidden reason inside it is not part of its name.

Standing explanatory text, a hint under a field or a note beside a control, moves to one of two places
(`decisions/0036-toggletip-and-consequence-popover.md`). What someone asks to read goes behind a
`Toggletip` after the label: in a `PropertyRow`'s `label` node, in the `toggletip` of a `Checkbox`,
`Field`, `Select`, `Section` or `Dialog`, in a column of a `Table` where each row has one (not in a `ListBox`, whose
options hold no controls), or as a `MenuItem`'s `help`. An instruction needed to fill a field stays its `hint`. What an action also did
is a `ConsequencePopover` beside the control, mounted with the view and switched by `open`: informing with
`undo`, whose `onUndo` calls the product's own undo, or confirming with `mode="confirm"` before a command
that is easy to reverse. After a menu command, anchor it to the second argument `onAction` now receives.
Keep Ctrl+Z on the product's undo stack: the popover's `shortcut` only describes it, and say an Undo from
the popover where the product says its own. The popover stays inside its anchor's region, across and down, found from
DATUM's own blocks (a `Workspace`'s docks and centre, a `Panel`); mark a region of the product's own with
`data-datum-region`, or the window bounds it. A control near its region's foot asks above itself, inside
the region; only a region too short for the popover lets it cross into the next. Localise a warning's whole lead with `warningLead`
("注意："). A page without React uses the markup in `toggletip.css` and `consequence-popover.css`, the native
`popover` attribute and a non-modal `<dialog>`, with each live region a visually hidden paragraph beside
its popover, since a closed popover is not in the accessibility tree, and adds hover, the next interaction
and F6 itself (`vanilla.html`).

Prose is `Field` with `multiline` (`decisions/0042-multiline-field.md`): a label, a `toggletip`, a `hint`
and a box that grows from `rows` lines to `maxRows`, then scrolls, with no resize grip. A product's own
label | field grid takes `FieldLabel` as its label cell, with the property grid's label column and 8px gap;
its line lands on the field's first line, and its mark's hit area stays in the label column. Assurance
Forge can drop its `FieldLabelRow` stand-in for `FieldLabel`, or for `.datum-field-label-row` where the
label is not a `<label>`, and drop any CSS of its own that placed the row or its mark. A page without React
writes the markup in `field.css`: a `<textarea class="datum-input">` in a `.datum-field`, and the same
number in its `rows` attribute and `--datum-textarea-rows` when it is not 3. A browser without
`field-sizing` (before Chrome 123, Safari 26.2, Firefox 152) keeps `rows` lines and scrolls.

A product whose field labels are larger than the metadata size sets `--datum-field-label-size` and
`--datum-field-label-line-height` on a region that holds them, not a font on `.datum-field-label`: the label row and
every `FieldAction` read the same pair, so a text action is never smaller than the labels round it (#288). Assurance
Forge, with its labels at control size, sets them to `var(--datum-type-control-size)` and
`var(--datum-type-control-line-height)` and drops its own label font rule. Its "Add a description" after its list of
descriptions is a `FieldAction` after the list, as `decisions/0066` says since #288: described by the list's heading,
one group gap after the last description, with more space after it than before, and unavailable with its reason, not
hidden, where the list cannot grow.

A product with docks around a main surface uses `Workspace` (`decisions/0022-workspace.md`), not its
own grid of `Panel`, `Splitter` and `Rail`. Keep the layout in the product's store, where it persists
it, and pass it in as `layout` with `onLayoutChange`; give each dock its views, and host
`WorkspaceSizes` in the product's View menu or a dialog. Simulation Studio's dock layout maps
to it directly with `bottomSpan="full"`; the decision lists what changes on the way (sizes in rem with a
centre minimum, DATUM's splitter, named rails, focus moves, no store inside). Assurance Forge can start on
it. A page without React uses `.datum-workspace` and adds dragging and keys itself. Host the Workspace
in a block between the product's bars that is a size container (`container-type: size`) and scrolls
(`overflow: auto`): short and narrow, under 40rem tall, the dock below then takes its content's height,
the surface what is left down to its minimum, and that block scrolls (`decisions/0022`, item 7). Without
the size container that rule never applies, and the workspace's minimums overflow whatever holds it.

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

Import `@assurance-forge/datum-css` from the root layout, after the layer declaration. `@assurance-forge/datum-react` carries
`"use client"`, so server components can import from it directly, and `transpilePackages` is no longer
needed. Everything in it runs as a client component. A value that must stay on the server can use
`.datum-quantity` markup with `formatQuantity` from `@assurance-forge/datum-quantity`.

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
