# 0004 — Icons: Lucide

**Status:** accepted, 31 October 2026 (open in v0.2)

## Context

DESIGN-SPEC §2 requires one icon construction grid and optical size per context. The
workbench has used Lucide as a placeholder.

## Decision

Lucide (ISC licence) is the icon set. It is drawn on its 24px grid at a 1.5 stroke, which
gives a ~1px line at 16px, the DATUM small icon size.

- React consumers use `lucide-react`. Vanilla consumers (the geodata viewer) use the same
  icons as inline SVG or a sprite built from the `lucide` package.
- Lucide's outline square reads as a checkbox at 16px, so Stop uses the filled square.
- Domain symbols Lucide lacks (road, junction, signal, ego vehicle, sensor) are drawn on
  Lucide's grid and stroke, so they sit with it. Each new one is recorded here.

## Still to do

An `Icon` component in `@assurance-forge/datum-react` that fixes size and stroke per density, and an SVG
sprite for vanilla consumers (backlog).
