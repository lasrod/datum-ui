# Backlog

Known gaps, found while building v0.2. Highest value first.

## Components
- Overlays: menu, popover, tooltip, dialog, built on React Aria Components (`decisions/0003`).
- Number field with step, scrub and locale parsing. Today's `Field` is text with a unit.
- Tree (outliner with expand/collapse). `ListBox` only indents a flat list.
- Data table: sortable, resizable, virtualised. The geodata and diagnostics views need it.
- Slider/range, select/combobox, toast/notification, empty and error states.
- Icon component and SVG sprite for Lucide (`decisions/0004`).
- Charts: a table view for recorded (not live) runs, once the data table exists; min/max
  decimation for long windows; an event/marker lane on the time axis (scenario events,
  collisions); right-to-left time axis if a consumer needs it (`decisions/0006`).

## Known defects
- **Playback strip overflow:** at narrow widths (found with long pseudo-translated copy at
  1280 px, before that option was removed), the strip runs out of room and the
  simulation-time readout scrolls out of view. It needs an overflow strategy (collapse labels
  to icons, or an overflow menu).
- **Wrapped segmented row:** when a segmented selector wraps, the second row has no rule
  separating it from the first.
- **Primary pressed state:** it looks almost the same as hover (`color-mix` derived); it
  should get its own token or a clearer step.
- **Field hover:** the hover border change is subtle in the light theme.

## To verify
- Real screen readers: NVDA and VoiceOver on charts (slider value text), progress and live
  regions. Only Chromium's accessibility tree has been checked so far.
- Touch-drag inspection on a real device, and charts in Firefox and Safari. Everything was
  tested in Chromium.
- Telemetry appears twice in the Studio mock-up (inspector section and dock tab). Decide
  whether both stay when the pilot is designed.

## Infrastructure
- `"use client"` directives in `@datum-ui/react`, so Next.js server components can import it.
- Startup and loading screens: confirm the real Simulation Studio startup steps and timings
  with its code; the workbench uses plausible placeholders.
- Visual regression: Playwright screenshot baselines per page × theme × density.
- Publish the packages, to a private registry or as git-tagged tarballs, instead of `link:`.
- Framework-free keyboard helpers (toolbar, tabs, listbox) for the geodata viewer.
- Review the ImGui header inside the running Assurance Forge app.
- Pilot: migrate one complete Simulation Studio workflow (DESIGN-SPEC §8). The inspector
  plus playback strip is the suggested first candidate.
