# 0003 — Headless behaviour library: deferred, React Aria Components preferred

**Status:** proposed — decide before building the first overlay (menu, combobox, dialog)

## Context

The current components are native elements plus small APG keyboard helpers. Overlays
(focus management, dismissal, positioning, typeahead) are where hand-rolled behaviour
usually goes wrong.

## Options

- **React Aria Components**: widest coverage (number field with locale parsing, date
  fields, colour), strongest i18n and screen-reader support. It is a larger dependency.
- **Base UI**: smaller and stable v1; it is now shadcn's default.
- **Hand-rolled**: no dependency, but high risk for overlays.

## Leaning

React Aria Components. Engineering users need locale-aware number fields (Japanese
locales, units and precision), and its i18n is the strongest. Any choice is React-only, so
the geodata viewer will need its own overlay behaviour.
