# 0003 — Headless behaviour library: React Aria Components

**Status:** accepted, 31 October 2026 (proposed in v0.2 as "deferred")

## Context

The first components are native elements plus small APG keyboard helpers. Overlays
(focus management, dismissal, positioning, typeahead) are where hand-rolled behaviour
usually goes wrong, and engineering tools need locale-aware number and date input.

## Options considered

- **React Aria Components**: widest coverage (number field with locale parsing, date
  fields, colour), strongest i18n and screen-reader support. It is a larger dependency.
- **Base UI**: smaller and stable v1; it is now shadcn's default.
- **Hand-rolled**: no dependency, but high risk for overlays.

## Decision

React Aria Components (`react-aria-components`, 1.22 at adoption), as a dependency of
`@assurance-forge/datum-react`. Engineering users need locale-aware number fields (Japanese locales,
units and precision), and its i18n is the strongest.

How it is used:

- It supplies **behaviour only**: roles, ARIA, focus, keyboard, value formatting. Every
  element gets a `datum-*` class and its look comes from `@assurance-forge/datum-css`, never from React
  Aria's default class names or its `data-*` state selectors. The CSS must keep working on
  hand-written HTML.
- Wrap it; do not re-export it. Consumers use `ProgressBar`, not React Aria's, so the
  props stay DATUM's (copy as props, DATUM state names) and the library can be replaced.
- Simple controls stay native (`<button>`, radios, `<details>`, checkboxes). React Aria is
  for what native HTML does badly: overlays, combobox, number and date fields, sliders.
- First use: `ProgressBar` (October 2026). Overlays followed (`0009-overlays.md`).

## Consequences

- The geodata viewer cannot use it (no React). Overlays there need their own framework-free
  behaviour; that remains on the backlog.
- Neither React Aria (checked in 1.22.1) nor `@assurance-forge/datum-react` carries a `"use client"`
  directive. In the Next.js App Router, use DATUM's React components from client
  components until the package adds the directive (backlog).
