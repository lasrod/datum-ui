---
name: datum-contract
description: The DATUM design contract — tokens, geometry, typography, state language, component rules and the integration strategy for Simulation Studio, the geodata viewer, the translation tool and Assurance Forge. Load before designing, building, reviewing or migrating any UI in those products, or when the user mentions DATUM.
---

# DATUM design contract

DATUM is the shared visual and interaction language for Simulation Studio and its sibling
products. Its source of truth is the `datum-ui` repository
(`github.com/lasrod/datum-ui`). The files in `reference/` are copies of that repository's
`docs/`, synchronised by `pnpm plugin:sync`; if the repository is available, its copies win.

Read the reference that matches the task:

| Task | Read |
| --- | --- |
| Any visual decision: colour, spacing, type, radius, states | `reference/design-spec.md` |
| Building or changing a component | `reference/component-contract.md` |
| Bringing DATUM into a product, or a product's constraints | `reference/integration.md` |
| How far a component is proven: draft, candidate or stable, and what it lacks | `reference/component-status.md` |

## The rules that are broken most often

1. **Semantic tokens only.** Components use `--datum-surface-*`, `--datum-text-*`,
   `--datum-line-*`, `--datum-selection-*`, `--datum-focus-ring`, `--datum-status-*`,
   `--datum-action-*`. Never a palette value, never a literal hex, never a new colour
   without a documented need.
2. **Geometry.** 4px module, 8px cadence. Radius: 6px structure (panels, docks, rails, a
   viewport's block), 4px controls, 8px overlays (`decisions/0018`). When two neighbours need separating, one owns the 1px rule, so
   it is never doubled; where space already separates them, use no rule. Documented optical
   corrections are allowed: only an unexplained off-scale value is a defect.
3. **Selection** = a 1px indicator on the family's edge (block-end for segmented/tabs/toggles,
   inline-start for lists) + selected text. The object being worked on (a list) also takes
   `selection.surface`; settings and views do not, so they stay secondary to it. Focus, hover,
   selection and disabled are four different looks, and a focused selection keeps its edge.
4. **`line.divider` is decorative.** A control's boundary uses `line.control` (3:1). A single-line
   field shows it as a bottom line, and its full box returns on hover, pending, invalid and
   disabled.
5. **Status is never colour alone**: shape + text. The brand accent never means "healthy".
6. **Quantities are one thing, read-only or editable.** Use `.datum-quantity`, `QuantityField`
   and `QuantityRow`. In a group, labels share a start, values an end and units a column, and no
   state moves a digit. No numerical rules in a screen: parsing, stepping and bounds come from
   `@assurance-forge/datum-quantity`. Display rounding never reaches a stored value. U+2212 for minus, and
   reserved width for changing values.
7. **Density changes size, not meaning**: 32 / 40 / 48px minimums; text may grow a control.
8. **Native semantics first**: real `<button>`, radios for exclusive modes, `<details>` for
   disclosure. Keyboard behaviour follows the WAI-ARIA APG pattern for the role.
9. **Cascade**: DATUM lives in `@layer datum.*`, so unlayered element rules in a consuming
   product override it. Scope them out with `:where(:not([data-datum] *))`; do not layer them.
10. **Report what was checked.** A passing contrast table or a nice screenshot is not an
    accessibility audit or a usability result.
11. **Judge the whole screen.** Each part can pass while the screen fails. Accept a reference
    state on useful work-surface area, cumulative border density, typography hierarchy and
    competing selected states (`design-spec.md` §8). At most one filled action per task
    group, and none where no action leads.
12. **Keep each fix in its layer.** Workbench chrome, shared component, product composition or
    demonstration data. A reference state is not a stress fixture, and fixture limits are not
    product rules. A screen's grid is ordinary layout CSS; restyling a shared control is not.
13. **Say what a number is.** Configuration, pending edit, request, observation, domain constraint
    or inspected value. Two numbers can differ legitimately: explain it, do not force it. Say when an
    edit takes effect, and which moment a reading belongs to. Inspecting never moves the clock.
14. **Selection is a subject,** an active member of a set, so a selection set fits the hierarchy.
15. **Telemetry takes the room it is given.** Plots fill what headers and axes leave, down to a
    stated minimum. Never hard-code a plot height in a dock.

## How a design direction is chosen

A direction the contract does not settle is the product owner's to choose, from screenshots:

1. An expert names the decision and proposes two to four options, each with its best-practice
   basis, what it risks, and how it would be applied. The current state is one of them.
2. The options are captured from the running UI as temporary overrides: same state and size, side
   by side, in both themes where it matters, at real size. Nothing changes in the repository yet.
3. The owner sees the options and one recommendation, with what each costs.
4. After a pick, implement it, record it in `docs/decisions/`, and check what the capture could hide.

## How UI work is finished

UI work is one loop, and a review report alone does not finish it:

1. Design and implement.
2. Capture and inspect the rendered result yourself.
3. Record ranked findings, each with a location and evidence.
4. Correct the important findings, in the layer they belong to.
5. Reinspect what changed.
6. Report what remains, and what was not checked.

## Verifying in the workbench

With the datum-ui repository available:

```sh
pnpm install
pnpm dev                                    # http://localhost:5180
node apps/workbench/scripts/shoot.mjs --out <dir> [--pages components] [--themes dark,light,both] [--locale ja] [--query 'fixture=stress&view=specimen']
node apps/workbench/scripts/interact.mjs    # keyboard, selection, editing, playback, layout at sizes
pnpm check                                  # tokens, CSS bundle, plugin copy, types, tests
pnpm accept                                 # interaction, vanilla consumer, axe, visual comparison
```

`shoot.mjs` screenshots pages and runs axe-core; it exits non-zero on console errors or
serious/critical axe violations. It does not judge anything visual: read the images. Use a
separate `--out` per width or query, because file names do not include them.

A full-page image of a tall page reaches you scaled down, and focus rings and active edges are
1px or 2px. Judge state, focus and selection from a crop at real size or larger
(`--crop '.wb-states' --scale 3`), and with real keyboard focus as well as forced states. A
check that reads a computed value proves the value, not the look. A page read at reduced scale
has not been inspected at that level: say so in the report.

Visual comparison detects change; a reviewer decides whether the change is right. Do not treat a
passing comparison, or an updated baseline, as proof of design quality. Update baselines with
`pnpm accept --update` only after looking at what changed.
