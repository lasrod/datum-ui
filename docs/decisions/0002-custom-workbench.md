# 0002 — A purpose-built workbench instead of Storybook or Ladle

**Status:** accepted (30 Oct 2026); revisit when visual-regression testing is added

## Context

The goal is to see components *together*: state matrices in both themes side by side,
three densities, English and Japanese copy, and full product screens. Storybook 10 has the
largest ecosystem; Ladle is fast and already used in Simulation Studio.

## Decision

A small Vite + React app (`apps/workbench`) with global theme, density and copy switches.
It forces `:hover`, `:active` and `:focus-visible` for display by cloning rules at runtime
(`lib/forcedStates.ts`). `scripts/shoot.mjs` screenshots each page and runs axe.

## Consequences

- There is no add-on ecosystem, so visual regression and interaction tests are built on
  Playwright directly. They are already partly there.
- Pages are plain TSX. Moving to Storybook later means writing stories, not rewriting
  components.
