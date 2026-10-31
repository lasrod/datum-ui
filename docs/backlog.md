# Backlog

Known gaps, found while building v0.2. Highest value first.

## Components
- Submenus and a menu bar (File, Edit, View). The menu has neither yet.
- Context menu on the outliner and viewport. React Aria has no trigger for it, so it needs its own
  pointer and keyboard handling.
- Panels in the Translation tool: resizing and rails are only in the Studio so far.
- Remember panel sizes between sessions. They reset on reload, which keeps screenshots repeatable;
  a product would persist them.
- Number field with step, scrub and locale parsing. Today's `Field` is text with a unit.
- Tree (outliner with expand/collapse). `ListBox` only indents a flat list, so `road_0412`
  and its lane are a flat list to a screen reader today (`aria-level` is invalid on `option`).
- Data table: sortable, resizable, virtualised. The geodata and diagnostics views need it.
- Slider/range, select/combobox, toast/notification, empty and error states.
- Icon component and SVG sprite for Lucide (`decisions/0004`).
- Charts: a table view for recorded (not live) runs, once the data table exists; min/max
  decimation for long windows; an event/marker lane on the time axis (scenario events,
  collisions); right-to-left time axis if a consumer needs it (`decisions/0006`).

## Known defects
- **Wrapped segmented row:** when a segmented selector wraps, the second row has no rule
  separating it from the first.
- **Primary pressed state:** it looks almost the same as hover (`color-mix` derived); it
  should get its own token or a clearer step.
- **Field hover:** the hover border change is subtle in the light theme.

- **Long names in a list row:** a name wraps, but the kind and state stay beside it, so a very
  long name in the stress fixture wraps into a narrow column.
- **Value and unit columns:** a read-only row and a field line up to within a few pixels, but not
  exactly, because a field carries its own unit. Fix with the number field.
- **Section open state** does not survive a tier change: the region remounts. Keep it in the
  model when the inspector moves to a product.
- **Tab panels** always take a Tab stop, even when they hold focusable content.
- **Comparison stages** repeat landmark names in Both mode (axe `landmark-unique`,
  best-practice only).
- **Geodata viewer:** the selected area has no name on the map, and its overlays have a border
  where the Studio's camera dock has none. Apply the viewport tag and settle one overlay rule.

- **Short docks:** at about 1280×640 the telemetry panel scrolls, so a chart's time axis can sit
  below the fold. Everything is reachable; a compact chart header would fix it.

- **Playback strip at 1024 and touch:** Speed wraps to a second row, which costs viewport
  height. Everything stays visible. Shorter labels or an overflow menu would give it back.

## To verify
- Real screen readers: NVDA and VoiceOver on charts (slider value text), progress and live
  regions. Only Chromium's accessibility tree has been checked so far.
- Touch-drag inspection on a real device, and charts in Firefox and Safari. Everything was
  tested in Chromium.
- Selecting in the viewport: the stand-in canvas only shows the selection. Real picking, and a
  keyboard route to it, comes with the renderer.
- Long telemetry over a dock: at very short stages the dock's panel scrolls. Check this with
  real operators; the height rule is a judgement call (`decisions/0008`).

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
