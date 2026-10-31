---
name: datum-contract
description: The DATUM design contract — tokens, geometry, typography, state language, component rules and the integration strategy for Simulation Studio, the geodata viewer, the translation tool and Assurance Forge. Load before designing, building, reviewing or migrating any UI in those products, or when the user mentions DATUM.
---

# DATUM design contract

DATUM is the shared visual and interaction language for Simulation Studio and its sibling
products. Its source of truth is the `datum-ui` repository (on the author's machine:
`C:\development\datum-ui`). The files in `reference/` are copies of that repository's
`docs/`, synchronised by `pnpm plugin:sync`; if the repository is available, its copies win.

Read the reference that matches the task:

| Task | Read |
| --- | --- |
| Any visual decision: colour, spacing, type, radius, states | `reference/design-spec.md` |
| Building or changing a component | `reference/component-contract.md` |
| Bringing DATUM into a product, or a product's constraints | `reference/integration.md` |

## The rules that are broken most often

1. **Semantic tokens only.** Components use `--datum-surface-*`, `--datum-text-*`,
   `--datum-line-*`, `--datum-selection-*`, `--datum-focus-ring`, `--datum-status-*`,
   `--datum-action-*`. Never a palette value, never a literal hex, never a new colour
   without a documented need.
2. **Geometry.** 4px module, 8px cadence. Radius: 0 structural (docks, panels, toolbars),
   2px controls, 4px overlays. One 1px rule between neighbours — never a doubled border.
3. **Selection** = selected surface + 2px indicator on the family's edge (block-end for
   segmented/tabs/toggles, inline-start for lists) + selected text. Focus, hover, selection
   and disabled are four different looks.
4. **`line.divider` is decorative.** A control's boundary uses `line.control` (3:1).
5. **Status is never colour alone**: shape + text. The brand accent never means "healthy".
6. **Quantities**: tabular digits, right-aligned, units in a stable column, U+2212 minus
   in read-only display, reserved width for changing values.
7. **Density changes size, not meaning**: 32 / 40 / 48px minimums; text may grow a control.
8. **Native semantics first**: real `<button>`, radios for exclusive modes, `<details>` for
   disclosure. Keyboard behaviour follows the WAI-ARIA APG pattern for the role.
9. **Cascade**: DATUM lives in `@layer datum.*`. Legacy element rules in a consuming
   product must move into an earlier layer, or they override DATUM.
10. **Report what was checked.** A passing contrast table or a nice screenshot is not an
    accessibility audit or a usability result.

## Verifying in the workbench

With the datum-ui repository available:

```sh
pnpm install
pnpm dev                                    # http://localhost:5180
node apps/workbench/scripts/shoot.mjs --out <dir> [--pages components] [--themes dark,light] [--locale ja]
pnpm check                                  # tokens, CSS bundle, plugin copy, types, tests
```

`shoot.mjs` screenshots pages and runs axe-core; it exits non-zero on console errors or
serious/critical axe violations.
