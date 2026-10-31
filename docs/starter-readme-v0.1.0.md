# DATUM

**Design foundations · draft v0.1.0 · 28 October 2026**

DATUM is a proposed visual language for precise, professional software: continuous surfaces, deliberate alignment, restrained moss/lime emphasis, and legible measurements. It begins with the supplied Simulation Studio screenshot and is intended to grow across products.

DATUM is a working name for this proposal. This package is a reviewable starting point, not a mature production design system. No existing application files were changed. No usability study or full accessibility audit has been performed.

## Contents

| File | Purpose |
| --- | --- |
| `DESIGN-SPEC.md` | Design rationale, geometry, interaction rules, and adoption criteria |
| `tokens/base.tokens.json` | Shared foundations |
| `tokens/light.tokens.json` | Light theme and semantic aliases |
| `tokens/dark.tokens.json` | Dark theme and semantic aliases |
| `scripts/build.py` | Token generation and validation |
| `dist/datum.css` | Generated CSS custom properties |
| `dist/contrast-report.json` | Checked color-pair results |
| `VALIDATION.md` | Validation scope and limitations |

## Use the foundations

From this directory:

```sh
python3 scripts/build.py
python3 scripts/build.py --check
```

The first command builds and validates. The second also checks that generated output matches the checked-in output. Read `VALIDATION.md` before interpreting these checks as evidence about a complete interface.

Load the generated stylesheet and activate it on a product root:

```html
<link rel="stylesheet" href="./dist/datum.css">
<main class="product" data-datum data-datum-theme="dark">
  <!-- Your application components -->
</main>
```

```css
.product {
  background: var(--datum-surface-canvas);
  color: var(--datum-text-primary);
}
```

Set `data-datum-theme` to `light` or `dark` on that same root. Omit it to follow `prefers-color-scheme`, with light as the fallback. CSS custom properties use the prefix `--datum-`, followed by the token path with dots replaced by hyphens.

This package supplies tokens, not finished components. It does not include a CSS reset, icon library, font files, interaction code, or a production application. IBM Plex Sans and Mono are the proposed type family; source and license them through the [official repository](https://github.com/IBM/plex), then test font loading and fallback metrics in your product.

## Make it a shared product system

Edit source tokens and regenerate the CSS; do not maintain the generated file by hand. Build a small shared component package around these foundations. Start with a toolbar, button, field, segmented selector, property row, tab, and inspector, including their real states.

Pilot one complete Simulation Studio workflow, then apply the same components to a different product. That second application is the practical test of whether the language is reusable. Record intentional exceptions, appoint an owner, publish versions and changes, and migrate incrementally.

The design contract and a short policy for future coding agents are in `DESIGN-SPEC.md`.
