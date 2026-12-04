# DATUM UI

A shared design language for Simulation Studio, its geodata viewer, the Structured
Translation Lab and, later, Assurance Forge on the web. This repository is where UI elements
are designed, tested in combination, and proven before they go into those products.

It also ships **reusable UI expert agents**, as a Claude Code plugin any project can install.

## What is here

```
packages/tokens     Design tokens (DTCG-style JSON) → CSS variables, TS values, ImGui header, contrast report
packages/css        Component styles as plain, layered CSS — works with or without a framework
packages/fonts      The IBM Plex faces and weights the styles use: woff2 files and one stylesheet
packages/quantity   Framework-free quantity rules: parsing, stepping, bounds, drafts, plus a bundled ES module
packages/charts     Framework-free canvas time-series charts (live telemetry), plus a bundled ES module
packages/react      React 19 components: markup, ARIA and keyboard over the CSS (React Aria Components inside)
apps/workbench      Every component in every state, compositions, and product screen mock-ups
plugins/datum-ui-experts   UI expert subagents + the DATUM design contract skill
docs/               Design spec, component contract, integration guide, research, decisions, designs, backlog
```

## Run it

Requires Node 22+, pnpm 10 and Python 3.9+.

```sh
pnpm install
pnpm dev            # workbench at http://localhost:5180
pnpm check          # tokens, CSS bundle, plugin copies, typecheck, tests
pnpm accept         # interaction, vanilla consumer, axe and visual comparison in a real browser
pnpm release:pack   # versioned tarballs and a manifest, in release/<version>/
pnpm release:verify # install them outside the repository: Vite, Next.js, no build step
```

The workbench's top bar switches between dark, light and both themes side by side; 32, 40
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

To screenshot pages and run axe-core with the dev server running:

```sh
node apps/workbench/scripts/shoot.mjs --out ./screens --pages components,screen-studio --themes dark,light --locale ja
node apps/workbench/scripts/shoot.mjs --out ./screens/stress --pages screen-studio --query 'fixture=stress&view=specimen'
```

To drive the specimens in a real browser (keyboard entry, selection, editing, playback, layout
at sizes, forced colours):

```sh
node apps/workbench/scripts/interact.mjs
```

## Change the design

- **Colours, spacing, type:** edit `packages/tokens/tokens/*.tokens.json`, then run
  `pnpm tokens`. The build validates aliases and types and checks 154 contrast pairs. It
  fails if any pair falls below its requirement.
- **Component styles:** edit `packages/css/src/*.css`, then run `pnpm css:bundle` to
  rebuild the single file for framework-free consumers.
- **Quantity rules and charts:** edit `packages/quantity/src` or `packages/charts/src`, then run
  `pnpm charts:bundle`, which rebuilds both ES modules.
- **Design docs** used by the agents: edit `docs/`, then run `pnpm plugin:sync`.
- **After a visual change,** look at it, then run `pnpm accept --update`. A comparison detects
  change; a reviewer decides whether it is right.

## Use the UI agents in any project

The repository is a Claude Code plugin marketplace. Register it once, then install the
plugin where you want the agents:

```sh
claude plugin marketplace add C:/development/datum-ui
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

## Status

Release candidate 0.4.0-rc.1, built on the DATUM v0.1.0 starter. Components so far include
quantities, the progress bar, steps, live time-series charts, overlays, a menu bar, a context menu, a select, a table, resizable panels,
a workspace of docks and a tree, and the fonts ship as their own package. Behaviour for complex widgets comes from React Aria
Components, except quantities, which are framework-free (`docs/decisions/0011-quantities.md`);
icons are Lucide. See `CHANGELOG.md` for what changed and how to migrate, `docs/backlog.md` for
known gaps and `docs/integration.md` for what each product can use. Evidence for each piece of work
is in `docs/designs/` and in the pull request that merged it.
