# Third-party material

DATUM's own work is under the [Apache License 2.0](LICENSE). The material below belongs to others and
keeps its own licence, which DATUM's does not change.

## Shipped in DATUM's packages

| Material | Where | Owner | Licence |
| --- | --- | --- | --- |
| IBM Plex Sans, IBM Plex Sans JP, IBM Plex Mono (woff2 via fontsource, and whole TrueType faces) | `packages/fonts/dist` | IBM Corp. | [SIL Open Font License 1.1](https://openfontlicense.org); full texts in `packages/fonts/dist/LICENSE-*.txt` |
| Lucide icon paths: `circle-help` and `triangle-alert` (the toggletip and menu help marks), `arrow-up` (a table's sort arrow), drawn as CSS masks | `packages/css/src/components/toggletip/toggletip.css`, `packages/css/src/components/table/table.css`, and so `packages/css/dist/datum-ui.css` | Lucide Contributors; portions Cole Bemis (Feather) | [ISC](https://lucide.dev/license); the notice is in a comment in `toggletip.css`, which the bundle keeps |

`@assurance-forge/datum-fonts` as a whole is published under the SIL Open Font License 1.1, as its
`package.json` says.

## Installed alongside DATUM, not bundled

`@assurance-forge/datum-react` declares these as dependencies. A consumer's package manager installs them, each
under its own licence; DATUM's built files do not contain them.

| Package | Licence |
| --- | --- |
| `react-aria-components` and its `react-aria`, `react-stately`, `@internationalized/*`, `@react-types/shared` | Apache-2.0 |
| `@swc/helpers` | Apache-2.0 |
| `react`, `react-dom` (peer dependencies) | MIT |
| `clsx`, `aria-hidden`, `client-only`, `use-sync-external-store`, `scheduler` | MIT |
| `tslib` | 0BSD |

## Used only by the workbench and tooling in this repository

| Package | Licence | Use |
| --- | --- | --- |
| `lucide-react` | ISC | Icons in the workbench specimens (`docs/decisions/0004-icons.md`) |
| Vite, Vitest, Playwright, axe-core, esbuild, Stylelint, TypeScript, jsdom and their dependencies | Each its own; see `pnpm licenses list` | Development, tests and builds. Not shipped. |

`pnpm licenses list --prod` gives the current list for any package.
