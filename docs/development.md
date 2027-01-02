# Working on DATUM

How to run the workbench, check a change, change the design and use the UI agents. For what DATUM is and how to
install it, see the [README](../README.md); for the rules every change meets, [component-contract.md](component-contract.md).

## Run it

Requires Node 22+, pnpm 10 and Python 3.9+.

```sh
pnpm install
pnpm --filter @assurance-forge/datum-workbench exec playwright install  # the browsers pnpm accept drives
pnpm dev            # workbench at http://localhost:5180
pnpm check          # types, tests, lint, docs, CSS lint, and the generated files and plugin copies
pnpm coverage       # how much of the shipped packages the unit tests run, against a floor
pnpm accept         # interaction, vanilla consumer, axe and visual comparison in a real browser (Chromium)
pnpm accept --engine firefox  # the same in Firefox, or webkit, without the visual comparison
pnpm accept --part 1/3        # a third of it, as each machine in CI runs (decisions/0090)
pnpm release:pack   # versioned tarballs and a manifest, in release/<version>/
pnpm release:verify # install them outside the repository: Vite, Next.js, no build step, and product layouts in Chromium
```

The workbench's top bar switches between dark, light and both themes side by side; the moss and blue palettes; 32, 40
and 48px densities; and English or Japanese copy. These settings live in the URL, so a view
can be shared. Both themes sit side by side while two useful previews fit, and stack when
they do not. On a product screen, **Fixture** picks its state, and **Specimen only** removes
the workbench chrome. Pages:

- **Foundations**: semantic colour roles, the tightest contrast pairs, type, spacing,
  geometry.
- **Components**: state matrices (default / hover / pressed / focus / disabled, plus
  selected, invalid and loading).
- **Compositions**: playback strip, camera modes, inspector, live telemetry.
- **Screens**: Simulation Studio, geodata viewer and Translation tool specimens built only
  from DATUM parts. Each responds to the width it has. The Studio and Translation specimens
  run on a small demonstration state, so selection, editing and validation work: its values
  and limits are fixture data. Telemetry is mock data, and the Studio's viewport is a schematic
  standing in for a renderer. This repository holds UI, not simulation logic.

No page scrolls sideways, from a 320px window up. An example wider than its room scrolls by itself: `Block`
(`apps/workbench/src/lib/specimen.tsx`) finds it, and makes it a named group and a Tab stop (#382).

The page list has an index of the page's examples under it: type to find one by its name or group, then Enter or a click
opens it. The address then names it, as in `#page=components&example=table`, with the theme, density, copy, direction
and fixture as they were, so it can be sent, reloaded and left with Back. The name is the block's `id`, which stays when
its title changes; `pnpm registry` refuses two blocks with one `id`. In a check or a screenshot, find an example by it:
`--query example=table --crop '[data-example-id=table]'` (#383).

"Example only", in the bar once an example is open, shows it by itself in a window of a chosen size: a phone's, a low one,
or all the room (#397, `decisions/0092`). The window is a frame, so a dialog and a media query see that size. Its address
opens the same example again: `#page=compositions&view=example&example=long-dialog&window=phone&state=refused`.
`centre-header` and `long-dialog` also have settings of their own and code to copy; give another example its settings in
`apps/workbench/src/lib/exampleSettings.ts`. A setting an example does not have is as if it were not in the address.

The Components page draws all its examples at once, so the browser's Find and every check see them. Measured on
2026-12-27 from a production build (Chromium on one Windows desktop, 1600 by 1000, median of nine loads), it first
painted after 1.06 s, against 0.99 s without the index, with 11,677 elements. Rendering is not deferred: measure again
before that is proposed.

To screenshot pages and run axe-core with the dev server running:

```sh
node apps/workbench/scripts/shoot.mjs --out ./screens --pages components,screen-studio --themes dark,light --locale ja
node apps/workbench/scripts/shoot.mjs --out ./screens/stress --pages screen-studio --query 'fixture=stress&view=specimen'
node apps/workbench/scripts/shoot.mjs --out ./screens/rtl --pages components --dir rtl --engine firefox
node apps/workbench/scripts/shoot.mjs --out ./screens/forced --pages components --forced-colors active
node apps/workbench/scripts/shoot.mjs --out ./screens/phone --pages compositions --example long-dialog,centre-header --width 390 --height 844
```

`--example` draws those examples alone, one image each, so one far down a page is not cut by WebKit's limit on an image's
height. Their settings go in `--query`, as in `--query 'state=focus&content=long'`.

`--engine` is `chromium` (the default), `firefox` or `webkit`. `--dir rtl` lays the page out right to left, as `dir=rtl`
in the workbench's address does; there is no switch for it in the bar, as the copy has no right-to-left language.
`--forced-colors active` emulates forced colours, which WebKit matches but does not apply.

To drive the specimens in a real browser (keyboard entry, selection, editing, playback, layout
at sizes, forced colours):

```sh
node apps/workbench/scripts/interact.mjs [--engine firefox]
```

Every check runs in the engine given, Chromium by default. One only Chromium can make (a CDP trace of a task's
length, Chromium's own accessibility tree) prints `skip` with why in the others, and so do the checks of forced
colours in WebKit. A defect known in one engine and not fixed yet is listed in the script's `KNOWN`, with why.

## When tests run

`pnpm check` and `pnpm accept` run before a change is proposed. CI runs them again on every pull request and every push to
master, with `pnpm coverage`, and the browser checks in Firefox and WebKit too. What must pass to merge and to release is in
[releasing.md](releasing.md).

Some unit tests are property tests (`*.property.test.ts`): fast-check makes the input, and a failure prints the smallest case
that shows it. Add that case by name to the unit tests before the fix. They cover the number grammar and the addresses a
link may open, where a product's outside content arrives.

## Change the design

- **Colours, spacing, type:** edit `packages/tokens/tokens/*.tokens.json`, then run
  `pnpm tokens`. The build validates aliases and types and checks 154 contrast pairs. It
  fails if any pair falls below its requirement.
- **Component styles:** edit `packages/css/src/components/<name>/<name>.css` (or `base.css`), then run `pnpm css:bundle` to
  rebuild the single file for framework-free consumers.
- **Quantity rules and charts:** edit `packages/quantity/src` or `packages/charts/src`, then run
  `pnpm charts:bundle`, which rebuilds both ES modules.
- **Design docs** used by the agents: edit `docs/`, then run `pnpm plugin:sync`.
- **A component added, or its evidence changed:** edit its row in `docs/components.json`, then run
  `pnpm registry`, which checks the row and rewrites `docs/component-status.md`, and `pnpm plugin:sync`.
- **What a package exports changed, or a token:** run `pnpm api`, which rewrites `api/*.api.md`, the public
  API of each published TypeScript package. Read the change: it is what a product's code sees.
- **After a visual change,** look at it, then run `pnpm accept --update`. A comparison detects
  change; a reviewer decides whether it is right.

## Use the UI agents

The repository is a Claude Code plugin marketplace whose agents work on DATUM and on Assurance
Forge's interface. Register it once, then install the plugin:

```sh
claude plugin marketplace add lasrod/datum-ui              # or the path of a local clone
claude plugin install datum-ui-experts@datum-ui            # every project (user scope)
# or, inside one project only:
claude plugin install datum-ui-experts@datum-ui --scope project
```

| Agent | Use it to |
| --- | --- |
| `datum-ui-experts:ui-interaction-designer` | design a workflow or layout, and prove it as a workbench composition |
| `datum-ui-experts:ui-component-engineer` | build or fix a component in this repository, with all states, tests and a matrix |
| `datum-ui-experts:ui-integration-engineer` | bring DATUM into a product one region at a time, without changing behaviour |
| `datum-ui-experts:ui-design-reviewer` | review screens or diffs against the design contract (read-only) |
| `datum-ui-experts:ui-accessibility-auditor` | audit against WCAG 2.2 AA with axe and real keyboard testing (read-only) |

The skill `datum-ui-experts:datum-contract` carries the design rules the agents work to.
