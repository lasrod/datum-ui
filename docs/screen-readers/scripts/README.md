# Screen-reader listening scripts (#63)

One script per DATUM component, named by its registry folder ([components.json](../../components.json),
[decisions/0044](../../decisions/0044-a-folder-per-component.md)). Each takes a few minutes per reader. They say what the markup should make a reader say, derived from the React source and
the workbench specimens; where a reader words a thing its own way, the script says so. They are a guide for listening,
so write what was heard, then pass or fail for each step.

How to run, what every pass checks and how to record it are in
[screen-reader-passes.md](../../screen-reader-passes.md); these scripts are the per-component steps it points at.

## Before you start

- `pnpm dev`, then http://localhost:5180. Each script gives a URL with `#page=…&locale=en&example=…`,
  which opens the page with the focus on that example's heading: Tab goes on into the example, and the reader says the
  heading first. For another example on the page, use the index beside it ("Find an example", then the "Examples" list:
  arrows move, Enter opens, Back returns), or its heading (NVDA: H, or NVDA+F7 > Headings; VoiceOver: VO+U > Headings).
- Pairs: NVDA + Firefox and NVDA + Chrome on Windows; VoiceOver + Safari on macOS. VoiceOver + Safari on iOS where a
  script has an iOS column (touch-relevant components). For iOS, start the dev server so the phone can reach it (Vite's
  `--host` option) and open `http://<computer's address>:5180`.
- Assurance Forge runs in Tauri: WebView2 (Chromium) on Windows, WKWebView (Safari's engine) on macOS. So NVDA +
  Chrome and VoiceOver + Safari are the pairs closest to the product; NVDA + Firefox covers the geodata viewer and other
  browsers. If time is short, do those two first.
- NVDA: Tools > Speech viewer shows every word said, to copy into the table. Keep Settings > Object presentation >
  "Report object descriptions" on. NVDA+Space toggles browse and focus mode.
- VoiceOver: VO = Ctrl+Option. In Safari, turn on Settings > Advanced > "Press Tab to highlight each item on a
  webpage", or Tab skips buttons and links. The caption panel (VO+Cmd+F10) shows what is said.
- English first. A Japanese pass (`locale=ja`) is a separate record.

## Order

The components Assurance Forge depends on most come first (`docs/integration.md`: a React interface in a Tauri window;
`Tree` for its argument navigation; `MenuBar`, `ContextMenu`, `Workspace`, `Dialog`, `Select`, `SegmentedControl`,
`Notice`, Field actions, registers as `Table`, and the status bar). Button goes first as a calibration: it shows how
your reader orders name, role, state and description, which the others rely on.

| # | Script | Why here |
| --- | --- | --- |
| 1 | [button.md](button.md) | Calibration; every overlay and bar uses it |
| 2 | [unavailable-with-a-reason.md](unavailable-with-a-reason.md) | Shared by most controls below |
| 3 | [tree.md](tree.md) | Assurance Forge's argument navigation |
| 4 | [table.md](table.md) | Registers, evidence, finding lists |
| 5 | [menu-bar.md](menu-bar.md) | Assurance Forge's frame |
| 6 | [menu.md](menu.md) | Field menus, row actions, every menu button |
| 7 | [context-menu.md](context-menu.md) | Canvas and outline commands |
| 8 | [workspace.md](workspace.md) | Assurance Forge's docks |
| 9 | [dialog.md](dialog.md) | Add an away goal, Use pattern, Connect an agent |
| 10 | [field.md](field.md) | Properties, descriptions, languages |
| 11 | [choice-field.md](choice-field.md) | Name and its language |
| 12 | [select.md](select.md) | Module choice in dialogs |
| 13 | [segmented-control.md](segmented-control.md) | Use pattern's questions |
| 14 | [radio.md](radio.md) | The finding dialog's guideline list |
| 15 | [list.md](list.md) | Cases, problems, findings |
| 16 | [notice.md](notice.md) | Agent filings |
| 17 | [status-bar.md](status-bar.md) | The frame's bottom edge |
| 18 | [status-bar-button.md](status-bar-button.md) | Problems, review progress |
| 19 | [status-bar-message.md](status-bar-message.md) | What just happened, Undo |
| 20 | [consequence-popover.md](consequence-popover.md) | Undo and confirm at the control |
| 21 | [toggletip.md](toggletip.md) | Help on properties and dialogs |
| 22 | [checkbox.md](checkbox.md) | Settings, with a toggletip and a consequence |
| 23 | [panel-and-section.md](panel-and-section.md) | Docks' regions and the inspector |
| 24 | [property-grid.md](property-grid.md) | Read-only properties |
| 25 | [subject-commit-and-reference.md](subject-commit-and-reference.md) | Inspector title and commit |
| 26 | [tooltip.md](tooltip.md) | Icon-only buttons |
| 27 | [anchored-tooltip.md](anchored-tooltip.md) | Canvas terms, menu help |
| 28 | [external-link.md](external-link.md) | Evidence addresses |
| 29 | [popover.md](popover.md) | Status-bar details |
| 30 | [code-block.md](code-block.md) | Connect an agent |
| 31 | [tabs.md](tabs.md) | Dock views |
| 32 | [toolbar.md](toolbar.md) | Diagram bar, Studio |
| 33 | [splitter-and-rail.md](splitter-and-rail.md) | Dock seams and rails |
| 34 | [status.md](status.md) | Words with a shape |
| 35 | [quantity.md](quantity.md) | Simulation Studio, geodata viewer |
| 36 | [progress-bar.md](progress-bar.md) | Studio startup, inline progress |
| 37 | [steps.md](steps.md) | Studio startup |
| 38 | [time-series-chart.md](time-series-chart.md) | Studio telemetry |
| 39 | [download-link.md](download-link.md) | Connect an agent |
| 40 | [disclosure-list.md](disclosure-list.md) | About dialog's components |
| 41 | [document-block.md](document-block.md) | About dialog's licences |
| 42 | [changed-text.md](changed-text.md) | Proposed changes in prose and tables |
| 43 | [search-field.md](search-field.md) | Find, with its results |
| 44 | [marked-text.md](marked-text.md) | What a search found, in a result |
| 45 | [arrival-mark.md](arrival-mark.md) | A count that has just changed |

A component that is still **draft** in `docs/component-status.md` needs its missing evidence as well: a record is worth
keeping, but does not promote it.

## Recording a result

A record is this folder's script for the component, its Results filled in, saved one folder up as
`docs/screen-readers/<folder>-<readers>-<yyyy-mm-dd>.md`. How to name it, what it adds and how it reaches
`docs/components.json` are in [screen-reader-passes.md](../../screen-reader-passes.md), under "Recording a pass": the one
convention for both.
