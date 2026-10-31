# DATUM UI — working rules

This repository designs and proves UI for several products. Read `README.md` for the
layout, `docs/design-spec.md` for the design intent, `docs/component-contract.md` for the
rules every component meets, and `docs/integration.md` for what each consuming product can
use.

## Commands

- `pnpm dev`: workbench on http://localhost:5180
- `pnpm tokens`: rebuild tokens after editing `packages/tokens/tokens/*.json`
- `pnpm css:bundle`: rebuild `packages/css/dist/datum-ui.css` after editing CSS
- `pnpm charts:bundle`: rebuild `packages/charts/dist/datum-charts.js` after editing `packages/charts/src`
- `pnpm plugin:sync`: copy `docs/` into the agents' plugin after editing docs
- `pnpm check`: everything CI would check. Run it before saying work is done.
- `node apps/workbench/scripts/shoot.mjs --out <dir> …`: screenshots plus axe. Needs the
  dev server running. Use a separate `--out` per width or `--query`.
- `node apps/workbench/scripts/interact.mjs`: keyboard, selection, editing, playback and
  layout checks in a real browser. Needs the dev server running.

## Rules

- Generated files are committed and never edited by hand: `packages/tokens/dist/*`,
  `packages/css/dist/*`, `packages/charts/dist/*`, and `plugins/datum-ui-experts/skills/datum-contract/reference/*`.
- Every component works as plain HTML plus `@datum-ui/css`, because the geodata viewer has
  no framework. React adds behaviour only.
- Use semantic tokens only. Add no new colour, radius, spacing value or interaction pattern
  without a recorded reason in `docs/decisions/`.
- Every component appears in a state matrix on the Components page and in at least one
  composition or screen.
- Look at the rendered result in both themes, at compact and touch density, in English and
  Japanese, and at a narrow width before calling UI work finished. Report what you checked.
- Judge the complete screen as well as its parts (`docs/design-spec.md` §8), and follow the
  review loop in the `datum-contract` skill: a report alone does not finish the work.
- Keep each fix in its layer: workbench chrome, shared component, product composition or
  demonstration data. Fixture values are not design rules or product requirements.
- Delegate to the `datum-ui-experts` agents where they fit:
  - designing a workflow: `ui-interaction-designer`
  - building a component: `ui-component-engineer`
  - reviewing: `ui-design-reviewer` and `ui-accessibility-auditor`
