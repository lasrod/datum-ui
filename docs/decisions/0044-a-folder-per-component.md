# 0044 — A folder per component, in each package

**Status:** accepted, 10 December 2026. Answers issue #60 (trust plan 3), with the owner's decisions of
that day. Uses the registry of #59 (`docs/components.json`) as its map.

## Context

One UI element was spread over up to eight places, joined only by its name: a CSS file that often held
several components (`layout.css`, 660 lines), a React file that often held several (`Overlay.tsx`, 15
exports; `Layout.tsx`, 15), a catch-all test (`datum.test.tsx`), one 1,500-line page of state matrices
(`Components.tsx`) and one 2,600-line script of browser checks (`interact.mjs`). To review, change or trust
one component, a person had to find its parts in each.

GOV.UK Frontend keeps everything about a component in one folder and builds its package from those
folders. Carbon keeps a folder per component in each package, one styles source and thin wrappers, which
is DATUM's layering already (`0001`).

## Decision

**A folder per component in each package**, named once, in kebab case, the same as the component's row in
the registry:

| Part | Where |
| --- | --- |
| Styles | `packages/css/src/components/<name>/<name>.css` |
| React wrapper and its unit tests | `packages/react/src/components/<name>/<Name>.tsx`, `<Name>.test.tsx` |
| State matrix (the block on the Components page) | `apps/workbench/src/components/<name>/<Name>Specimen.tsx`, rendered by `pages/Components.tsx` |
| Browser checks | `apps/workbench/src/components/<name>/<name>.checks.mjs`, a default export that `scripts/interact.mjs` calls with its helpers (`open`, `hash`, `check`, …), in the order it ran before |

The registry joins the folders: its row names each file, and `pnpm registry` fails if one moves without
it. A block in a specimen counts as the component's matrix only when the Components page imports it.

What stays shared: `base.css` and `index.css` in `packages/css/src`; `DatumRoot`, `internal`, `windowing`
and other code several components use in `packages/react/src`; tests of more than one component
(`windowing.test.tsx`); blocks that compare components (Selection and focus) on the Components page; the
harness in `interact.mjs` and checks of whole screens. A plain-HTML example stays in the consumer pages
(`packages/css/examples/vanilla.html`, `workspace.html`): they prove the parts compose without a
framework, which a page per component would not.

**A new component goes in its own folder from the start.** A part shared by two components stays outside
both, and is named for what it does.

**Moves are pure.** One family at a time, in small pull requests: no behaviour or visual change, the
visual baselines must not differ, and the registry is updated in the same change.

## Public paths

The owner chose the best long-term API over compatibility. `@assurance-forge/datum-css` exported
`./src/*`, which made its file layout public, so any move broke a consumer that imported one file. In its
place, named entry points that do not follow the source layout:

- `@assurance-forge/datum-css/components/<name>.css`, one component's styles;
- `@assurance-forge/datum-css/base.css`;
- `@assurance-forge/datum-css` and `/bundle.css`, as before.

`./src/*` stays until the last family has moved, so that master never has a component that cannot be
imported, and is then removed; the CHANGELOG gives the new paths. No product under development imported a
`src/*` path when this was decided.

## Consequences

- Reviewing or trusting a component means reading its folders, which hold only its files.
- `Overlay.tsx`, `Layout.tsx` and `layout.css` are split as their families move; the moves change no
  rule, so the contract is unchanged.
- An agent or person adding a component follows the table above; `pnpm registry` names a file that is
  missing.
