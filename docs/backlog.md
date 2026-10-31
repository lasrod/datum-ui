# Backlog

Known gaps, found while building v0.2. Highest value first.

## Components
- Overlays: menu, popover, tooltip, dialog, and the decision in `decisions/0003`.
- Number field with step, scrub and locale parsing. Today's `Field` is text with a unit.
- Tree (outliner with expand/collapse). `ListBox` only indents a flat list.
- Data table: sortable, resizable, virtualised. The geodata and diagnostics views need it.
- Slider/range, select/combobox, toast/notification, progress, empty and error states.
- Icon component and sprite (`decisions/0004`).

## Known defects
- **Playback strip overflow:** in long copy at 1280 px, the strip runs out of room and the
  simulation-time readout scrolls out of view. It needs an overflow strategy (collapse labels
  to icons, or an overflow menu).
- **Wrapped segmented row:** when a segmented selector wraps, the second row has no rule
  separating it from the first.
- **Primary pressed state:** it looks almost the same as hover (`color-mix` derived); it
  should get its own token or a clearer step.
- **Field hover:** the hover border change is subtle in the light theme.

## Infrastructure
- Visual regression: Playwright screenshot baselines per page × theme × density.
- Publish the packages, to a private registry or as git-tagged tarballs, instead of `link:`.
- Framework-free keyboard helpers (toolbar, tabs, listbox) for the geodata viewer.
- Chart and data-series colours: not validated (see `packages/tokens/VALIDATION.md`).
- Review the ImGui header inside the running Assurance Forge app.
- Pilot: migrate one complete Simulation Studio workflow (DESIGN-SPEC §8). The inspector
  plus playback strip is the suggested first candidate.
