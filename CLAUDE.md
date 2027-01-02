# DATUM UI — working rules

This repository designs and proves UI for several products. Read `README.md` for the
layout, `docs/design-spec.md` for the design intent, `docs/component-contract.md` for the
rules every component meets, and `docs/integration.md` for what each consuming product can
use.

## Commands

- `pnpm dev`: workbench on http://localhost:5180
- `pnpm tokens`: rebuild tokens after editing `packages/tokens/tokens/*.json`
- `pnpm css:bundle`: rebuild `packages/css/dist/datum-ui.css` after editing CSS
- `pnpm fonts`: rebuild `packages/fonts/dist` after a font-weight token or a fontsource version changes
- `pnpm charts:bundle`: rebuild `packages/charts/dist/datum-charts.js` and `packages/quantity/dist/datum-quantity.js` after editing either package's `src`
- `pnpm plugin:sync`: copy `docs/` into the agents' plugin after editing docs
- `pnpm registry`: check `docs/components.json` and rebuild `docs/component-status.md` after adding a
  component or changing its evidence (matrix, plain-HTML example, keyboard checks, screen-reader records)
- `pnpm api`: rewrite `api/*.api.md`, the public API of each published TypeScript package, after changing
  what a package exports, or a token. A change there is a change a consumer can see: read it in review.
- `pnpm css:lint`: no raw colour, radius or spacing value in component CSS. One that is right is disabled on its line, with the reason.
- `pnpm lint`: ESLint, with the rules of hooks and jsx-a11y. A rule broken on purpose is disabled on its line, with the reason.
- `pnpm format:check`: every tracked text file follows `.editorconfig`: LF, a final newline, no trailing space,
  spaces to indent. No formatter rewrites the code; its layout is the author's.
- `pnpm docs:check`: every document on the map (`docs/README.md`), every relative link leads somewhere, no claim word (`docs/style.md`).
- `pnpm scripts:test`: the release, CI-gate and audit scripts, against a registry made on this machine. Nothing is published.
- `pnpm check`: types, tests, `lint`, `format:check`, `docs:check`, `css:lint`, the API reports and generated-file checks. Run it before saying work is done.
- `pnpm accept`: interaction, vanilla consumer, axe and visual comparison in a real browser.
  `--update` rewrites baselines, after a person or reviewer has looked at what changed.
- `pnpm release:pack`, `pnpm release:verify`: versioned tarballs, and a clean-consumer install.
- `node apps/workbench/scripts/shoot.mjs --out <dir> …`: screenshots plus axe. Needs the
  dev server running. Use a separate `--out` per width or `--query`.
- `node apps/workbench/scripts/interact.mjs`: keyboard, selection, editing, playback and
  layout checks in a real browser. Needs the dev server running.

## Rules

- Generated files are committed and never edited by hand: `packages/tokens/dist/*`,
  `packages/css/dist/*`, `packages/fonts/dist/*`, `packages/charts/dist/*`, `packages/quantity/dist/*`, and
  `plugins/datum-ui-experts/skills/datum-contract/reference/*`, `plugins/datum-ui-experts/LICENSE`,
  `docs/component-status.md` and `api/*.api.md`.
- `LICENSE` (Apache-2.0) covers everything the author wrote here (`docs/decisions/0098`). Third-party material
  keeps its own licence and is listed in `THIRD_PARTY_NOTICES.md`; add any new one there.
- Every component works as plain HTML plus `@assurance-forge/datum-css`, because the geodata viewer has
  no framework. React adds behaviour only. Numerical rules live in `@assurance-forge/datum-quantity`, never in
  a screen.
- Use semantic tokens only. Add no new colour, radius, spacing value or interaction pattern
  without a recorded reason in `docs/decisions/`.
- Every component appears in a state matrix on the Components page and in at least one
  composition or screen, and has a row in `docs/components.json`. Its status is computed from that
  row's evidence; never raise it by citing a check that does not test what the row claims.
- A component's CSS, React, tests, specimen and browser checks each live in its own folder in their
  package, named as its registry row (`docs/decisions/0044`). Moving one changes nothing it does.
- Look at the rendered result in both themes, at compact and touch density, in English and
  Japanese, and at a narrow width before calling UI work finished. Report what you checked.
- Judge the complete screen as well as its parts (`docs/design-spec.md` §8), and follow the
  review loop in the `datum-contract` skill: a report alone does not finish the work.
- Keep each fix in its layer: workbench chrome, shared component, product composition or
  demonstration data. Fixture values are not design rules or product requirements.
- A design direction the contract does not settle is chosen by the owner, from screenshots of
  expert-proposed options grounded in best practice (the `datum-contract` skill).
- This repository holds UI elements and tests them. No simulation or domain logic: demonstration
  data stays plain, and a control with nothing behind it says why.
- Run heavy work one at a time. Several agents with browsers and builds have made this machine
  unresponsive.
- Commit with `git commit -s`, as the maintainer: CI refuses a commit without its author's sign-off (`CONTRIBUTING.md`).
- Delegate to the `datum-ui-experts` agents where they fit:
  - designing a workflow: `ui-interaction-designer`
  - building a component: `ui-component-engineer`
  - reviewing: `ui-design-reviewer` and `ui-accessibility-auditor`
