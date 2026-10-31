# Studio refinement

The record of the refinement that started from commit `c912e7a`: what was measured, what
changed and why, what the reviews found, and what remains. The rules that came out of it are
in `design-spec.md`, `component-contract.md` and decisions
[0007](../decisions/0007-emphasis-and-separators.md) and
[0008](../decisions/0008-specimen-layout-and-fixtures.md). This page is the evidence.

## Baseline

All references are the workbench in Chromium through Playwright, at device scale 1, on the
reference state unless noted. The clock is paused at 00:32.40.

| Reference | Commit | Viewport | Theme | Density | Locale | State |
| --- | --- | --- | --- | --- | --- | --- |
| Studio | `c912e7a` | 1600×1000 | dark, light, both | compact | en | Ego selected, Road pressed, lane width invalid |
| Studio | `c912e7a` | 1600×1000 | dark | compact | ja | same |
| Studio | `c912e7a` | 1600×1000 | dark | touch | en | same |
| Studio | `c912e7a` | 1024×768 | dark, both | compact | en | same |
| Translation | `c912e7a` | 1600×1000 | dark, light, both | compact | en | `scenario_brief.md` open |
| Translation | `c912e7a` | 1024×768 | dark, both | compact | en | same |
| Geodata, startup, Components, Compositions | `c912e7a` | 1600×1000 | dark | compact | en | as loaded |

The brief mentions a supplied screenshot. None was attached, so the baseline is the live
implementation at that commit. IBM Plex Sans, Sans JP and Mono were confirmed loaded and in
computed use, so the weak hierarchy was not a font problem.

## Results

Measured the same way on both versions, Studio, dark, compact, English.

| Viewport size | Before | After |
| --- | --- | --- |
| 1600×1000 | 784×616 | 848×661 (+16% area) |
| 1600×1000, specimen only | not available | 1040×678 (+46%) |
| 1600×1000, Both | 88×616 | 704×391 |
| 1280×800 | 464×416 | 752×461 (+80%) |
| 1024×768 | 208×384 | 688×393 (+240%) |
| 1024×768, Both | 0×384 | 688×393, stacked |

Before, the playback strip covered the canvas, so its height is taken off the "before" figures.

| At 1600×1000 | Before | After | Note |
| --- | --- | --- | --- |
| Structural rules | 21 | 11 | Reduced on purpose |
| Tinted selections | 5 | 1 | The object being worked on |
| Filled actions at rest | 2 | 0 | Apply fills when there is something to apply |
| Control boundary edges | 59 | 61 | Left alone on purpose: controls must stay recognisable |
| Active-edge markers | 7 | 8 | Did not fall. Mode became a real segmented control |

## Comparable screenshots

Each pair is the same page, size, theme, density and locale. The "before" state is the invalid
field described above, because that was its normal screen.

| View | Before | After |
| --- | --- | --- |
| Studio, dark, 1600 | [before](studio-refinement/01-studio-dark-1600-before.png) | [after](studio-refinement/01-studio-dark-1600-after.png) |
| Studio, light, 1600 | [before](studio-refinement/02-studio-light-1600-before.png) | [after](studio-refinement/02-studio-light-1600-after.png) |
| Studio, Both, 1600 | [before](studio-refinement/03-studio-both-1600-before.png) | [after](studio-refinement/03-studio-both-1600-after.png) |
| Studio, dark, 1024 | [before](studio-refinement/04-studio-dark-1024-before.png) | [after](studio-refinement/04-studio-dark-1024-after.png) |
| Studio, Both, 1024 | [before](studio-refinement/05-studio-both-1024-before.png) | [after](studio-refinement/05-studio-both-1024-after.png) |
| Studio, Japanese, 1600 | [before](studio-refinement/06-studio-ja-1600-before.png) | [after](studio-refinement/06-studio-ja-1600-after.png) |
| Studio, touch, 1600 | [before](studio-refinement/07-studio-touch-1600-before.png) | [after](studio-refinement/07-studio-touch-1600-after.png) |
| Translation, dark, 1600 | [before](studio-refinement/08-translation-dark-1600-before.png) | [after](studio-refinement/08-translation-dark-1600-after.png) |
| Translation, Both, 1600 | [before](studio-refinement/09-translation-both-1600-before.png) | [after](studio-refinement/09-translation-both-1600-after.png) |

States that did not exist before:
[validation fixture](studio-refinement/10-studio-validation-after.png),
[stress fixture](studio-refinement/11-studio-stress-after.png),
[specimen only](studio-refinement/12-studio-specimen-after.png),
[640×400, the stage scrolls](studio-refinement/13-studio-short-after.png).

## Task model

- **Objects.** Vehicles, a person, a prop, a road and a lane. Each object owns its properties,
  so lane width is on the lane and a vehicle shows a link to it.
- **Selection** says what you are looking at. It works in every mode.
- **Mode** says what you can change. An object from another mode is read-only, with a one-click
  switch. Neither one changes the other.
- **Edits are pending.** Drafts belong to their object until Apply, which is one undo step.
- **Draft problems and diagnostics are separate.** 1.20 m cannot be applied. 2.20 m can, and
  then it is a warning on the committed scene. Every limit is fixture data, and is labelled so.
- **Reference state:** Scenario mode, Ego selected, telemetry open, nothing invalid, one
  committed warning. **Stress fixture:** long names, drafts, busy content, all at once.

To confirm with the product owner: whether mode should gate editing in the real Studio. That
is an assumption here, not a finding.

## Review ledger

The design review and the accessibility audit ran independently, on the rendered screens, as
general agents following the role files, because the plugin is not installed here. Each ran
twice. The second run re-tested the first run's findings and looked for damage from the fixes.

**What the review loop changed.** It is why these were caught at all:

| Found by | Finding | Outcome |
| --- | --- | --- |
| Audit | At short heights the project bar slid under the canvas, out of a pointer's reach | Fixed: bars are `max-content`, and the stage scrolls |
| Re-audit | The same kind of failure in the Geodata viewer at very small sizes | Fixed: overlays join the normal flow |
| Audit | An action could remove the focused button and drop focus to `<body>` | Fixed: focus moves to what replaced it |
| Re-audit | The tier fix could take back focus someone had already moved | Fixed: it acts only if focus was inside at that moment |
| Audit | In forced colours, focus on a selected item was only a 2px shift | Fixed: its own form |
| Audit | Diagnostics buttons' names omitted their visible text | Fixed |
| Audit | Save, Undo and the warning count changed silently | Fixed: polite regions mounted from the start |
| Review | Section headings ranked below their labels (a regression from this work) | Fixed: stays small, in primary text |
| Review | Translation had two "selected objects" (a regression from this work) | Fixed: a file is where you are, a segment is the object |
| Review | Three datum lines within 8px of each other | Fixed: one 12px frame inset |
| Review | Source and target lines 5px apart in Translation | Fixed |
| Review | Playback showed no state, and Stop and Restart did the same thing when paused | Fixed: a state word; Restart runs |
| Re-review | Removing the Stop icon's fill made it look like a checkbox | Fixed: a different icon, and a rule |
| Review | Reference links looked selected | Fixed: text colour with an underline |

Rejected: the re-review suggested returning the inspector to 20rem. At 20rem the Controller's
segments wrap, so it stays at 21rem.

## What was verified

- `pnpm check`: passes, with 154 contrast pairs and 62 unit tests (charts 8, React 20, workbench
  34).
- `pnpm build`: passes.
- `node apps/workbench/scripts/interact.mjs`: 60 of 60, in Chromium. This covers toolbar entry,
  selection, editing, playback sync, the minimum area at ten sizes, focus recovery, 200% text,
  specimen view, and emulated forced colours.
- `node apps/workbench/scripts/shoot.mjs`: 46 captures with no console errors or axe WCAG
  violations. Axe's best-practice results `landmark-unique` and `region` remain in places.
- The product screens were read by eye in both themes, compact and touch, English and Japanese,
  1600, 1024, narrow and short, and in the reference, validation and stress fixtures. The
  Components page was at first read only as a scaled-down full-page image: see below.
- Selected-plus-focused list rows, tabs and segments were read at 3× with real keyboard focus,
  in both themes and at compact and touch density.
- The vanilla example renders with no console errors, including the moved chart reference markup.

## A defect every check passed

After delivery, a person looking at the Components page saw that a focused selection looked
wrong. Two defects:

- **The geometry.** The first rule moved the ring in by one ring width, so the active edge projected
  past it as a spur. This was real on every list, tab and segment, not only in the demo.
- **The demo.** Focus was forced on a whole list, showing two focused rows, a state that cannot
  exist.

Why nothing caught it:

| Check | Why it passed |
| --- | --- |
| `interact.mjs` | It asserted the rule as written: offset −4px, shadow present. It proved the code matched the intent, and the intent was wrong |
| axe, contrast | Neither judges shape. Both colours passed |
| Implementer's read | The Components page was read as a full-page image at half scale. The second focused row was visible and was dismissed as "forced" |
| Design review | It read Components at reduced scale, and said so. Its report's verdict was on complete screens |
| Accessibility audit | It noted the edge and ring merging, and judged that acceptable under WCAG. It does pass WCAG. It looked wrong anyway |
| Re-reviews | Both were scoped to earlier findings, so neither looked again |

What changed: the rule (0007), one control per cell in forced states, a `--crop`/`--scale` option in
`shoot.mjs`, and a requirement that state matrices are judged at real size, with real focus.

## Overlays and panels

The same two reviewers then reviewed the menus, dialogs and resizable panels, this time reading
2px states at real size. That pass found what earlier ones could not:

| Found by | Finding | Outcome |
| --- | --- | --- |
| Audit | On short stages the dock splitter reported a false size, and could get stuck | Fixed: every region is observed, and the value stays in range |
| Audit | A small dock left the inspector 0px tall in the narrow tier | Fixed: an 18rem floor, and content height on short stages |
| Audit | A window resize destroyed an open delete dialog | Fixed: the question lives above the tier split |
| Audit | Tooltip wrappers undid the toolbar's first Tab stop | Fixed: the toolbar remembers real focus |
| Audit | Three presets do not replace dragging (WCAG 2.5.7) | Fixed: Panel sizes steppers |
| Review | "Largest viewport" broke the inspector and telemetry | Fixed: it is now Viewport only, and narrow panels stack label over value |
| Review | Menu hover was nearly invisible on `surface.raised` | Fixed: overlays use `surface.panel` |
| Review | Focused invalid fields lost their error boundary | Fixed |
| Review | Hover states were dropped from the matrix by a selector bug in `forcedStates.ts` | Fixed |
| Implementer, at 3× | The close preview rendered solid in every check | Fixed: another defect only looking could find |

## Not verified

- No screen reader was run. Announcements are inferred from the accessibility tree and DOM
  changes.
- Chromium only. No Firefox or Safari, and no real touch device.
- Forced colours and reduced motion were emulated, and zoom was simulated with viewport size and
  root font size.
- No usability testing. The thresholds and the mode rule are judgement, not research.
- The light theme keyboard walk was not repeated after the final fixes.

Passing these checks does not prove the UI is visually or accessibly complete.

## Remaining limitations

Tracked in [`backlog.md`](../backlog.md):

- At 1024 and in touch the playback strip wraps Speed onto a second row, which costs viewport
  height. All controls stay visible.
- At about 1280×640 the telemetry panel scrolls, so a time axis can sit below the fold.
- The outliner is a flat list to a screen reader until the Tree component exists.
- A read-only value and a field's value align closely but not exactly.
- Section open state does not survive a tier change.
- Reasons on unavailable icon buttons are `title` text, which a sighted keyboard user cannot see,
  until a tooltip exists.
- The viewport is a renderer stand-in: it shows the selection, but you cannot select in it.
- The Geodata viewer has no name on its selected area, and its overlays differ from the Studio's
  camera dock.
