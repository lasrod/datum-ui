# DATUM UI

[![OpenSSF Scorecard](https://api.scorecard.dev/projects/github.com/lasrod/datum-ui/badge)](https://scorecard.dev/viewer/?uri=github.com/lasrod/datum-ui)
[![OpenSSF Best Practices](https://www.bestpractices.dev/projects/19157/badge)](https://www.bestpractices.dev/projects/19157)

DATUM is the design system of [Assurance Forge](https://github.com/lasrod/assurance-forge): its
tokens, styles, components, charts and fonts, and the UI expert agents that work to its rules. Its
author's other tools (Simulation Studio, its geodata viewer and the Structured Translation Lab)
use it too, and their screens appear here as specimens. This repository is where UI elements are
designed, tested in combination, and proven before they go into those products.

DATUM is open source under the [Apache License 2.0](#licence), so any product may use it. It is
designed for the products above: their needs decide what is built and what changes.

## What is here

```
packages/tokens     Design tokens (DTCG-style JSON) → CSS variables, TS values, ImGui header, contrast report
packages/css        Component styles as plain, layered CSS — works with or without a framework
packages/fonts      The IBM Plex faces and weights the styles use: woff2 files and one stylesheet
packages/quantity   Framework-free quantity rules: parsing, stepping, bounds, drafts, plus a bundled ES module
packages/charts     Framework-free canvas time-series charts (live telemetry), plus a bundled ES module
packages/react      React 19 components: markup, ARIA and keyboard over the CSS (React Aria Components inside)
api/                The public API of each published TypeScript package, generated; a change shows in review
apps/workbench      Every component in every state, compositions, and product screen mock-ups
plugins/datum-ui-experts   UI expert subagents + the DATUM design contract skill
docs/               Design spec, component contract, integration guide, decisions, designs, backlog;
                    docs/README.md is the map
```

## Packages

Versioned as one, on npm under `@assurance-forge` (`docs/decisions/0013`). Version 0.6.10.

| Package | What it is |
| --- | --- |
| `datum-tokens` | Design tokens (DTCG-style JSON) as CSS variables, TypeScript values and an ImGui header, with a contrast report |
| `datum-css` | Component styles as plain, layered CSS: every component works as plain HTML with it alone |
| `datum-react` | React 19 components: markup, ARIA and keyboard over the CSS, with React Aria Components inside |
| `datum-quantity` | Framework-free quantity rules: parsing, stepping, bounds and drafts, and a bundled ES module |
| `datum-charts` | Framework-free canvas time-series charts for live telemetry, and a bundled ES module |
| `datum-fonts` | The IBM Plex faces and weights the styles use |

How far each component is proven, draft, candidate or stable, and what it lacks, is in
[docs/component-status.md](docs/component-status.md). What changed in each release, and how to migrate, is in
[CHANGELOG.md](CHANGELOG.md). What DATUM does and does not claim for a safety tool is in
[docs/safety-tools.md](docs/safety-tools.md).

## Install

```sh
pnpm add @assurance-forge/datum-react @assurance-forge/datum-css   # React
pnpm add @assurance-forge/datum-css                                 # plain HTML
```

[docs/integration.md](docs/integration.md) says which package each kind of product can use, and how to adopt it.

## Build and check

Requires Node 22+, pnpm 10 and Python 3.9+.

```sh
pnpm install
pnpm dev            # the workbench: every component in every state, at http://localhost:5180
pnpm check          # types, tests, lint, docs and generated-file checks
pnpm accept         # interaction, plain-HTML consumer, axe and visual comparison in a real browser
                    # (--engine firefox or webkit: the same in that engine, without visual comparison)
```

[docs/development.md](docs/development.md) covers the workbench, changing the design and the UI agents.
[docs/README.md](docs/README.md) is the map of the documentation.

## Licence

Copyright 2026 Jesper Brännström. DATUM is under the [Apache License 2.0](LICENSE), the
`datum-ui-experts` plugin included. You may use, modify and redistribute it in any product,
commercial or not, on the licence's conditions: among them, pass on the licence, keep the notices
and mark the files you changed. It gives no right to the names DATUM or Assurance Forge beyond
saying where the work comes from.

Versions up to 0.6.7 were published under the DATUM Licence 1.0, and their packages still carry it
([decision 0098](docs/decisions/0098-apache-2-0.md)).

Assurance Forge itself is MIT-licensed; the DATUM inside it keeps this licence. The IBM Plex fonts
in `@assurance-forge/datum-fonts` are under the SIL Open Font License 1.1; see
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). Issues are welcome, outside pull requests are not
taken ([CONTRIBUTING.md](CONTRIBUTING.md)), and vulnerabilities are reported privately
([SECURITY.md](SECURITY.md)). Who decides is in [GOVERNANCE.md](GOVERNANCE.md), and what comes next in
[docs/roadmap.md](docs/roadmap.md).
