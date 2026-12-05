# Quantities, telemetry and product integration

The record of the refinement that started from commit `449c6ff`: what was measured, what changed
and why, what the reviews found, and what remains. The rules that came out of it are in
`component-contract.md`, `design-spec.md` and decisions
[0011](../decisions/0011-quantities.md), [0012](../decisions/0012-telemetry-composition.md) and
[0013](../decisions/0013-distribution.md). This page is the evidence.

## Baseline

The workbench in Chromium 149 through Playwright, at device scale 1, Windows 11. Studio, reference
fixture, clock paused at 00:32.40, compact, English, unless noted. Before: `449c6ff`.

## Task model

- **A person** selects an object, reads what it was told to do and what happened, edits a quantity,
  resolves a bad entry, applies, looks at the run, and undoes or revises.
- **What each number is.** Start position, requested behaviour and domain constraints are committed
  scene data, and edits change them. Observed values come from a recording at the clock, so
  ego's t can read −1.179 m against a start of −1.250 m. Both are true. A value under a chart's
  cursor belongs to an inspected moment, which moves neither the clock nor anything else.
- **When an edit takes effect:** on the next run, and the commit note says so. The specimen has no
  simulation, so a recording does not change, and chart references belong to it too.
- **Selection** is a subject, one active member of a set, so a selection set fits the hierarchy.

### This repository proves UI

An earlier version of this work modelled the run: a closed-form motion model, integrated road
geometry, a calibrated plan and camera behaviour, so that Apply recalculated everything. The owner
removed it: this repository is for UI elements and testing them, and simulation logic belongs in the
products. Telemetry is now a few mock curves, the viewport is a schematic that says it is not to
scale, and camera controls stay visible with the reason they are unavailable. The brief's question
of whether camera, Recenter and scale should do something is answered by saying they do not here.

`@assurance-forge/datum-quantity` stays: it is the behaviour of an input, which is UI, and the vanilla viewer needs it.

## Results

| At 1600×1000 unless noted | Before | After |
| --- | --- | --- |
| Value ends in the inspector, spread | 18.63px | 0 |
| Unit starts in the inspector, spread | 18.63px | 0 |
| Read-only against editable value end | 1.7px apart | 0 |
| Plot height, default dock | 72px | 90px |
| Plot height, dock enlarged by about 200px | 72px | 294px |
| Tallest header against neighbours | 64 / 20 / 20px | 56 / 56 / 56px, level |
| Plots at 1024×768 | Time axis below the fold | Three in a row, 70px, axes visible |
| Plots at 1280×640 | Time axis below the fold | Three in a row, 70px, one-line headers |
| Seeking back | Plot restarts from one sample | History kept |
| Viewport | 848×660 | 848×628 |

The viewport gave up 32px at the default size. That is the cost of plots that show a scale, and a
dock can be closed or sized. Measured with `apps/workbench/scripts/interact.mjs` and scripts kept out
of the repository; rendered coordinates, not CSS values.

## Comparable screenshots

Each pair is the same page, size, theme, density and locale. Before and after differ in one fixture
value: the road limit is 60 in place of 50, so a limit and a set speed are two lines.

| View | Before | After |
| --- | --- | --- |
| Studio, dark, 1600 | [before](quantity-telemetry/01-studio-dark-1600-before.png) | [after](quantity-telemetry/01-studio-dark-1600-after.png) |
| Studio, light, 1600 | [before](quantity-telemetry/02-studio-light-1600-before.png) | [after](quantity-telemetry/02-studio-light-1600-after.png) |
| Studio, Both, 1600 | [before](quantity-telemetry/03-studio-both-1600-before.png) | [after](quantity-telemetry/03-studio-both-1600-after.png) |
| Studio, dark, 1024 | [before](quantity-telemetry/04-studio-dark-1024-before.png) | [after](quantity-telemetry/04-studio-dark-1024-after.png) |
| Studio, Japanese, 1600 | [before](quantity-telemetry/05-studio-ja-1600-before.png) | [after](quantity-telemetry/05-studio-ja-1600-after.png) |
| Studio, touch, 1600 | [before](quantity-telemetry/06-studio-touch-1600-before.png) | [after](quantity-telemetry/06-studio-touch-1600-after.png) |
| Studio, 640 wide | [before](quantity-telemetry/07-studio-narrow-640-before.png) | [after](quantity-telemetry/07-studio-narrow-640-after.png) |
| Studio, 1280×640 | [before](quantity-telemetry/08-studio-short-1280x640-before.png) | [after](quantity-telemetry/08-studio-short-1280x640-after.png) |
| Studio, specimen only | [before](quantity-telemetry/09-studio-specimen-1600-before.png) | [after](quantity-telemetry/09-studio-specimen-1600-after.png) |
| Studio, validation | [before](quantity-telemetry/10-studio-validation-1600-before.png) | [after](quantity-telemetry/10-studio-validation-1600-after.png) |
| Geodata viewer | [before](quantity-telemetry/11-geo-before.png) | [after](quantity-telemetry/11-geo-after.png) |

Defects as they were: [the enlarged dock](quantity-telemetry/12-telemetry-enlarged-before.png) and
[the charts after a seek](quantity-telemetry/13-telemetry-after-seek-before.png).

The working demonstrations are on the Compositions page: Quantity group, and Telemetry at dock sizes.

## Design direction

After the reviews the owner chose four directions from rendered options, proposed by the design
expert with sources and captured as temporary overrides. Side-by-side sheets hid the two subtle
ones, so those were flipped on the same pixels at a monitor.

| Decision | Chosen | Record |
| --- | --- | --- |
| Line weight | 1px marks, 2px focus ring, 1.25px chart lines | [0014](../decisions/0014-line-weights.md) |
| Control boxes | Open fields, a fill and a bottom line; segments unboxed | [0015](../decisions/0015-open-fields.md) |
| Label weight | Regular, with medium kept for headings and readings | [0016](../decisions/0016-quiet-labels-and-grid.md) |
| Chart grid | Horizontal rules only | [0016](../decisions/0016-quiet-labels-and-grid.md) |

The accent stays on selected settings: 0015 closed that decision, because a neutral edge would be hard
to tell from a field's bottom line. Captures can hide things. The line-weight capture hid a focused
selection losing its edge, so its inner edge is 3px, and thin line keys hid series colour, so a key is
now the plot's end mark. A final review then covered all of this. It found no blockers, and measured the
choices on real surfaces: a field's line is 3.80:1 dark and 3.25:1 light, focus is clear on every
control, and axe finds nothing. It found that a focused plot's ring cut through the legend, a
regression from this work, and seven smaller items, all fixed, with the stale text it listed.

## Pilot in Simulation Studio

One real workflow, in the product, installed from the release tarballs with no `link:` path. The work
is on branch `datum/pilot-quantity-inspector` of `simulation-studio`, commits `d1eef5f0..18b2e2b6`, not
pushed. It used the release at `c7f9bcf`, so it has the 2px lines, and predates the fixes below.

Simulation Studio's Vehicle tab now uses `Panel`, `Subject`, `QuantityField`, `QuantityRow`,
`PropertyGrid`, `CommitBar` and `Button`.
[Before](quantity-telemetry/14-pilot-vehicle-before.png),
[after](quantity-telemetry/14-pilot-vehicle-after.png),
[the full screen](quantity-telemetry/15-pilot-vehicle-full-after.png),
[a refused entry](quantity-telemetry/16-pilot-invalid-after.png).

| Step | How it was verified, in a production build in Chromium | Result |
| --- | --- | --- |
| Select | E2E: the ego actor, then its tabs | Pass |
| Understand configuration and observed state | E2E: limits and a telemetry reading in km/h | Pass; observed state stays on the Telemetry tab, as before |
| Edit | E2E and probe: typing, arrow steps, `３０`, `30 m/s`, `1e1` | Pass |
| Resolve an invalid entry | E2E: `fast`, `-5`, `0` and empty each show a message, nothing changes, Escape restores | Pass |
| Apply | E2E: Enter writes, one undo step, focus kept | Pass |
| Inspect the run | E2E: runs as ego, stops, clicks the plot, and the reading moves | Pass; the speed cap itself is not asserted |
| Undo or revise | E2E and probe: Ctrl+Z from the field, the header's Undo, back to depth 0 | Pass |

The product's checks: at the baseline, 1626 unit tests and typecheck, lint and build. At the final
commit: typecheck, build and the two relevant E2E tests, 2 passed. At the commit before it, which
differs by one import: 26 unit tests in the affected directories, ESLint and dependency rules. Computed
styles of everything outside the region match the baseline in nine states, with one status-bar `span`
unexplained, and one chip masked.

**Not validated by the pilot:** the full unit and E2E suites after the change, because of the machine's
limits, the agent bridge, screen readers, touch, real IME composition, forced colours, light theme and
Japanese. The product has one dark theme and English copy. Telemetry charts were not migrated.

| Responsibility | Stayed in the product | DATUM took |
| --- | --- | --- |
| What may be written, and refusals | Yes | Number grammar and range problems |
| Commit timing, transaction, undo | Yes | Draft state and the Enter signal |
| Authored text, `$Parameter`, exponents | Yes, in DATUM's plain markup | Nothing yet |
| Display units | Yes | Never converts |
| Unavailable values and telemetry plots | Yes | Nothing |
| Test ids, `title`, placeholder | Set on DATUM's input | Nothing yet |
| Dock layout | Yes | Tracks, and value and unit alignment |
| Input geometry, states, focus, pending | No | All of it |
| Read-only values, header, form actions | The words | Rendering |
| Announcing a problem | No | The status region |

**What it changed in DATUM.** The cascade recipe was not neutral, and is corrected in `integration.md`.
A focused field now follows a stored value that changes under it, such as an Undo fired from the
field. The label column can be set, and a bare CSS import resolves in strict TypeScript.

**The next shared capability** is an owner-governed `QuantityField` (`backlog.md`): product fields
hold document text such as `$Top`, and the product must be able to refuse a value. Every field in the
panel needed this, and it is most of a 293-line adapter.

## Review ledger

The design review and the accessibility audit ran independently, on the rendered screens, as general
agents following the role files, because the plugin is not installed here. Interaction design ran
first the same way, and set the quantity contract and value semantics. Where this work departs from
that design: stored digits beyond 15 significant are refused, a field at rest reads like a read-only
value, and the owner's direction above replaced its run and camera design.

**Checks that found what tests did not:**

| Found by | Finding | Outcome |
| --- | --- | --- |
| Vanilla check | Immediate mode discarded a refused entry on blur | Fixed in the shared controller, with a test |
| Implementer's eye | `container-type` silently disabled subgrid, so chart headers took 105px | Removed |
| Implementer's eye | At 1280×640 the compact title broke mid-word | Title and reading always stay; references give way |
| Design review | A series key beside a reading made 35.9 read as −35.9 | The key beside a number is the plot's end mark |
| Design review | A note said the recording held ego only, beside a chart of Target 1 | Copy corrected, section limited to vehicles and people |
| Design review | Apply moved a chart reference while the note said "next run" | References belong to the recording |
| Design review | An unavailable primary regained its fill under the pointer | Fixed in the shared button |
| Design review | At 640 wide and touch, the inspector opened 11px tall | 159px |
| Design review | Hidden text escaped its scroller, adding a blank 412px scroll | Panel bodies and tab panels are positioned |
| Audit | Field errors reached no live region | A status region, mounted from the start, in React and vanilla |
| Audit | Returning to an invalid field removed its error | Fixed in the controller |
| Audit | Escape after Enter went back past the apply, and left a phantom draft | Fixed in the controller |
| Audit | A hovered reason could not be dismissed, and was clipped at 320px | The reason uses the overlay |
| Audit | A decimal keypad could make decimals untypeable in comma locales | Only a whole, unsigned quantity asks for a keypad. Inferred, not device-tested |
| Audit | A compact chart told its second reading by colour alone | End marks differ by shape |
| Implementer | The first visual test of a run failed by 37 pixels, on text over a canvas | Pinned layers in capture; threshold unchanged, 5 of 5 repeat runs pass |

Polish left on purpose: one name for one quantity in every context, because a chart title and a
property label have different room; a 2.5px offset in a transient cursor label; Controller's natural
width. Touch tooltips on unavailable buttons and browse-mode noise are in the backlog.

## What was verified

Commands at the commit this page was last updated. The manifest in `release/0.3.0-rc.1/` names the
exact commit of a pack.

- `pnpm check`: passes: 197 unit tests (quantity 88, charts 8, React 53, workbench 48), with
  tokens, CSS, charts, quantity and plugin outputs current.
- `node apps/workbench/scripts/interact.mjs`: 209 of 209, in Chromium.
- `node apps/workbench/scripts/vanilla.mjs`: all pass, on the page with no framework or bundler.
- `apps/workbench`, `playwright test`: 26 of 26, 27 images, repeated five times.
- `pnpm release:verify`: all pass: pnpm with Vite and strict TypeScript, npm with Next.js 15 and a
  real server component, and no build step. Nothing resolves into the repository.
- axe, in the audit: no violations under the WCAG 2.2 AA tags on Studio, Components, Compositions and
  Geodata, dark and light, English and Japanese, or on the validation fixture and vanilla page.
- `pnpm accept`: passes, running the interaction, vanilla, axe and visual steps above in one command.
- `pnpm build`: passes.

Baselines were regenerated after each reviewed change. They detect change; they are not proof of
quality, which came from reading the screens.

Read by eye: Studio in both themes, compact and touch, English and Japanese, at 1600, 1024, 1280×640
and 640, in the design review, including 2× crops of the dock and inspector with real keyboard focus.

## Not verified

- No screen reader was run. Announcements are inferred from Chromium's accessibility tree and from
  watching live regions.
- Chromium only, on Windows. No Firefox, Safari or real touch device, so the keypad decision is
  inferred, and subgrid in other browsers is untested.
- The CI workflow has not run. Its browser job assumes Windows baselines hold on `windows-latest`.
- No Linux baselines: Docker was not running.
- Forced colours were emulated, and zoom was simulated with root font size.
- No usability testing. Quiet-until-blur timing, the step sizes and the size thresholds are judgement.
- Comfortable density and right-to-left were not reviewed.
- Traffic side: ego in lane −1 going +s is right-hand traffic, in a project named after Shibuya. This
  is fixture data, and is left to the owner.
