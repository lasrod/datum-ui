# 0001 — Tokens → plain CSS → thin React, plus an ImGui header

**Status:** accepted (30 Oct 2026)

## Context

The consumers span React 19 (Simulation Studio, Translation Lab), a framework-free static
page (geodata viewer) and C++ Dear ImGui (Assurance Forge desktop). See `../integration.md`.

## Decision

- One token source (DTCG-style JSON) generates CSS custom properties, a TS module of
  resolved values (for WebGL and canvas), and `datum_imgui.h`.
- Component styling is plain CSS in cascade layers (`datum.tokens < datum.base <
  datum.components`). State comes from real attributes and pseudo-classes.
- `@assurance-forge/datum-react` adds markup, ARIA and keyboard behaviour only.

## Consequences

- Any component can be used in the vanilla viewer by copying its markup.
- The React-free consumers must re-implement composite keyboard behaviour (toolbar and tab
  roving) until framework-free helpers exist.
- Consumers must place their legacy element rules in an earlier layer, or they override
  DATUM. This step is part of every adoption.
- ImGui gets visual alignment, not component parity.
