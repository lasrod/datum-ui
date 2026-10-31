<!-- Copied from datum-ui/docs by scripts/sync-plugin-reference.mjs. Edit the original. -->

# Component contract

Every DATUM component meets these rules. The `ui-component-engineer` agent builds to them;
`ui-design-reviewer` and `ui-accessibility-auditor` check against them.

## Layers

| Layer | Package | Holds | Rule |
| --- | --- | --- | --- |
| Tokens | `@datum-ui/tokens` | DTCG-style JSON → CSS variables, TS values, ImGui header, contrast report | Edit `tokens/*.tokens.json`, run `pnpm tokens`. Never edit `dist/` by hand. |
| Styles | `@datum-ui/css` | `.datum-*` classes in `@layer datum.components` | Must work as plain HTML. No framework assumptions. |
| Charts | `@datum-ui/charts` | Canvas plots for live data, framework-free | Draws marks only; all text stays in the HTML frame. Colours from custom properties. |
| Behaviour | `@datum-ui/react` | Markup, ARIA, keyboard; React Aria Components for complex widgets | No styling decisions. Copy is a prop. React Aria is wrapped, never re-exported. |
| Proof | `apps/workbench` | State matrices, compositions, product screens | Every component appears in a matrix and in at least one composition. |

### What belongs where

| Layer of a screen | Lives in | Holds |
| --- | --- | --- |
| Workbench chrome | `App.tsx`, `workbench.css` `.wb-*` | Page list, theme, density, copy, fixture and specimen controls. Not product. It stays quieter than a specimen, and its look never sets a rule for one. |
| Shared components | `packages/css`, `packages/react` | Controls and their states. A fix that any product would want goes here. |
| Product composition | `screens/`, `workbench.css` `.scr-*` | How one product arranges those parts: regions, docks, tiers, what is open. |
| Demonstration data | `lib/*Model.ts`, `lib/copy.ts` | Fixture values and limits. Never a design rule, and never a product requirement. |

A composition's own grid, docking and tier CSS is legitimate and needs no new component.
Overriding a shared control's look from a screen is not: fix the component, or add a
documented state to it. Scoping a token inside a region, as the workbench chrome does for
`selection.indicator`, is allowed because every control there stays intact.

## States

Each interactive component documents, styles and shows in the workbench:

- **default**
- **hover**: `surface.hover`; never the only way to discover something.
- **focus-visible**: a 2px `focus.ring` outline. It sits inside dense containers (toolbar,
  tabs, segmented, list) and outside free-standing controls, so it is never drawn on top of
  the primary-action fill.
- **pressed**: `surface.pressed`.
- **disabled**: `text.disabled` and `line.divider`. Use `aria-disabled` when the control must
  stay focusable to explain itself.
- where applicable:
  - **selected** (selection family, below)
  - **invalid** (`aria-invalid`, `status.error` boundary, a text-prefixed message)
  - **loading** (`aria-busy`, a spinner, clicks ignored)

Selected, focused, hovered and disabled must look different from each other.

## Families and their active edge

| Family | Members | Selected treatment |
| --- | --- | --- |
| Horizontal selection | segmented, tabs, toggle buttons | 2px `selection.indicator` on the **block-end** edge + `selection.text`. A segment that needs to read as lifted uses `surface.raised` |
| Vertical collections | list, outliner, tree | `selection.surface` + 2px indicator on the **inline-start** edge + `selection.text` |

The two families differ on purpose. A vertical collection usually names the object being
worked on, so it gets the full treatment, and there is normally one on a screen. Horizontal
selection records a setting or a view, and there may be several. Each is recognisable by its
edge and text, and none needs a tinted surface. Do not add variants to tune this; if a group
needs more emphasis, it probably names the object, so make it a list.

The edge is required, because a surface difference alone is below 3:1. Selected-plus-focused
keeps both cues in one clean rectangle: the ring stays on the outline, and the active edge
doubles to 4px inside it. Nothing may project past the ring. Show this state in the matrix,
one control per cell.

In forced-colours mode, every selected state adds a `Highlight` outline, because backgrounds
and box-shadows are removed. That outline would replace the focus ring, so a focused selection
takes its own form (`4px double CanvasText`), and a current table row gets the outline too.
Unavailable controls use `GrayText`.

Forced states in a matrix cover one control per container. Forcing focus on a whole list
shows several focused rows at once, which cannot happen and hides the real state.

## Emphasis

- **Primary action:** at most one in a meaningful task group, such as one form or one
  dock's commit actions, and none where no action leads. Judge it by the group, not by a
  fixed region count. Playback is not a commit, so a playback strip beside an editor has no
  primary button. An unavailable primary loses its fill.
- **Hierarchy inside a panel:** title, then section heading, then label and value. A title
  that names an object uses `.datum-panel-subject` with the kind in `.datum-panel-meta`.
  Section headings are metadata size, medium weight, `text.primary`: smaller than a label,
  but ranked above it by weight and colour.
- **Accent has one job per region.** In a property panel the accent means selected, so a link
  there keeps the text colour and is carried by its underline. An action never relies on hover
  to be seen: an action that matters keeps its boundary, and a cell link keeps its underline.

## Geometry

- Minimum heights come from density: `--datum-control-height` is 32 (compact), 40
  (comfortable) or 48 (touch). These are minimums: text may grow a control. Never set a
  fixed `height`.
- Radius: 0 for structure (panel, toolbar, dock, status bar), 2px for controls, 4px for
  overlays.
- Use logical properties only (`inline-size`, `padding-inline`, `inset-inline-start`).
- Separators: when two neighbours need separating, one element owns the 1px rule, so it is
  never doubled. This does not put a rule between every pair of neighbours: use spacing
  where a rule adds no information. A later sibling owns a repeating rule (`label + label`,
  `.datum-section + .datum-section`). Toolbar groups are separated by space, and panel
  headers have no rule.
- Control boundaries (`line.control`) are not separators, and are not thinned out to reduce
  density: a control must stay recognisable.
- Frame inset: every region starts and ends its content 12px from the frame (`space.12`):
  toolbar, tabs (by their text), panel header, section, list, footer and status bar. This is
  the shared datum line; do not give one region its own.
- Property grids share one label column width, so separate grids in a panel line up, and it
  grows only for a single word that will not fit. Words rather than quantities use
  `data-values="text"` and start-align.
- An action's glyph must not share a form with a control or a status shape: a stop icon is not
  an empty square beside a checkbox, and the neutral status square does not sit beside
  playback controls.
- List rows are `--datum-list-row-height`: control height less 8px when compact or
  comfortable, the full 48px at touch.
- Scale: spacing comes from the token scale. A documented optical correction is allowed: a
  named `optical.*` token, or a value with a comment saying what it corrects. An off-scale
  value is a defect only if it has neither.

## Keyboard

Prefer native elements: `<button>`, `<input type=radio>` for exclusive modes, `<details>`
for disclosure, `<input type=checkbox>`. Composite widgets follow the WAI-ARIA APG:

| Widget | Tab stops | Keys |
| --- | --- | --- |
| Toolbar | one for its buttons from the first Tab, before any arrow key; it returns to the last focused | ←/→, Home/End (mirrored in RTL) |
| Tabs | one | ←/→ move and select (automatic activation), Home/End; disabled skipped |
| Segmented | one per group (native radios) | arrows (native) |
| ListBox | one | ↑/↓ move and select, Home/End |
| Section | one per header | Enter/Space (native `<details>`) |
| Time-series chart | one per plot (`role="slider"`) | ←/→ step 1%, Shift or PageUp/Down 10%, Home/End, Escape leaves |
| Progress bar, Steps | none | not interactive; the current or failed step is `aria-current="step"` |
| Menu | one (the trigger) | Enter, Space or ↓ opens; ↑/↓ and typeahead move; Enter chooses; Escape closes and returns focus |
| Popover, Dialog | focus moves in | Tab inside; Escape closes and returns focus. A dialog holds focus inside until it closes |
| Tooltip | none of its own | shows on focus and hover of its trigger; Escape dismisses |
| Splitter | one per seam (`role="separator"`) | arrows resize, Shift for bigger steps, Home/End go to the limits, Enter closes the panel |

Toolbars, tabs and status bars never hide anything behind a scroll with no scrollbar. Whole
groups, tabs or items wrap onto another row. A toolbar's Tab stop starts on its first available
button.

If an action removes the focused control, move focus to what replaced it: the new subject, the
view it opened, or the next field in the same item. Focus never falls to `<body>`, including
when a layout tier change remounts a region. A tier change restores focus only if focus was
inside the specimen at that moment, so it never takes back focus someone had moved away.

## Overlays

- One surface: `surface.panel`, a `line.control` boundary, the overlay radius, no shadow. The
  boundary separates it, and panel keeps item hover visible in both themes.
- Overlays in a portal carry the root's theme, density and language with them
  (`useOverlayRoot`); otherwise one opened from the light half of a comparison is dark.
- Choose by what the user must do. A **tooltip** names or explains, in plain text, and holds
  nothing interactive; it must be hoverable and is never the only route to essential
  information. A **popover** is anchored and non-modal, and can hold controls. A **menu** holds
  commands and options. A **dialog** stops the work for a decision, so prefer a popover, or
  undo, where work need not stop.
- A destructive confirmation is an `alertdialog`: its title says what happens, it starts on the
  safe choice, and clicking away does not dismiss it.
- Menu items that hold options are `menuitemcheckbox` or `menuitemradio`, with a mark in a reserved
  column. A disabled item says why in its label where the reason is not obvious.
- Use a Tooltip, not `title`, on icon-only controls: a sighted keyboard user never sees a `title`.
- Without React, use the native `popover` attribute and `<dialog>`: they stay in the DOM, so they
  inherit the theme, and they bring dismissal and focus return. Menu arrow keys are the consumer's.

## Panels

- A docked panel can be resized on its seam, closed from its own header, and reopened from a rail
  it leaves at the same edge. All three work without a pointer drag.
- A closed panel leaves its name: a vertical rail turns its label, and a closed dock keeps a
  button per view, so its counts stay visible and any view is one click away.
- Offer a route that needs no dragging (WCAG 2.5.7). The Splitter's keys do not count for a pointer
  user, and fixed presets are not equivalent to choosing a size: use steppers, as the Studio's
  Panel sizes dialog does. The same control is the equivalent for the 8px hit area at compact
  density (WCAG 2.5.8). Touch density is 24px.
- A seam's hit area must not take any of a neighbouring control: both sides keep it clear.
- A gesture with a threshold previews its result: past the point where letting go closes the
  panel, the seam shows it. Say how a splitter works in its `hint`.
- A menu of only disabled items leaves focus nowhere. Make the trigger unavailable, and say why.
- Panels ask for a size; the grid decides. The main surface keeps its minimum whatever was asked
  for, so a smaller window takes the room back from the panels, and gives it back when it grows.
- Opening or closing a panel moves focus to the control that replaced the one pressed.
- State that must outlive a layout change, such as an open confirmation, lives above the tier
  split, so resizing a window never closes a question.

## Quantities

- Use tabular digits (`.datum-num`), right-aligned.
- Units go in a stable column (`PropertyGrid`) or inside the field boundary (`Field unit`).
  A unit is announced through `aria-describedby`, not hidden.
- Read-only display uses U+2212 for minus, thin-space digit grouping, and fixed decimals per
  measurement. Editable inputs keep ASCII `-` so values parse.
- Live values reserve their width (`min-inline-size` in `ch`) and are not `aria-live` per
  frame.
- A missing value is an explicit dash, announced as "No value".

## Charts

- Marks only on the canvas; title, unit, legend, values and reference labels are HTML.
- At most three series per plot, from `data.series-1..3`. Values and names use text colours;
  the series colour sits on the line key beside them.
- Different units are different charts (small multiples sharing a time window), never a
  second y-axis. A `ChartGroup` shares the inspection cursor.
- One series shows no legend: the title names it. A reference line (a limit) is a dashed
  hairline with its label in the legend.
- Live values follow the quantity rules below. The plot is inspectable by keyboard, and its
  spoken value changes only on keyboard input (`decisions/0006-time-series-charts.md`).
- When too narrow for one line, several series become a table so values share a column.

## Progress

- The value is always text (a percentage, or `valueLabel` such as "2 of 5") as well as a
  fill. Indeterminate progress still names what it is doing.
- Announce step changes through a polite live region, never each percentage. The region
  must be mounted before its text changes, and a failure's message includes the reason.
- Update the value in steps a person can follow: a bar changing many times a second makes
  NVDA beep.
- Link the detail with `aria-describedby`: children of `role="progressbar"` are not read.
- With reduced motion, indeterminate progress stops moving and stays as text plus a dimmed
  fill.
- Failure keeps the bar where it stopped, uses `tone="error"`, and gives a text-prefixed
  reason and a way forward.

## Editing

- Say whether an edit is immediate or pending. Pending edits are drafts until committed, and
  belong to their object, so a draft survives a change of selection.
- Derive validity from the value being edited. Availability of Apply and Revert follows from
  it: Apply needs a valid change, Revert needs a change.
- Use `unavailable` rather than `disabled` for actions that can become available, so focus
  stays on the button after it is used. Explain it: link a nearby polite status with
  `aria-describedby`, or say why in the title ("Nothing to undo"). Use `disabled` for an action
  that cannot become available here.
- Commit actions are scoped to the visible subject. When the subject changes, they follow it.
- Announce results that otherwise change silently, such as Saved, Undone, or a changed warning
  count, in one polite region mounted from the start.
- A name that includes a target must start with the visible text (WCAG 2.5.3):
  `road_0412: open Target 2`, not `Open Target 2`.
- A draft problem is on the field: `aria-invalid`, and a text-prefixed message saying what to
  enter. A committed problem is a diagnostic, and stays in the diagnostics view. A draft
  never shows up in diagnostics, and a diagnostic never blocks Apply.
- Limits in the workbench are fixture data. Show them as such, and do not carry one into a
  product as a rule.

## Composition

- Give the main surface a stated minimum area and let it take the remaining space. Supporting
  regions are sized to their content.
- A specimen responds to the width it has, which in a comparison column is not the window's.
  Use a container query for a style change, and measured width in `rem` where regions move,
  so enlarging text moves to a simpler layout.
- Before the main surface drops below its minimum, resize, collapse or reposition the
  supporting regions. Every function stays reachable. Do not clip essential content, shrink
  text, or remove controls.
- Below the frame's minimums the stage scrolls: a control must never slide under another
  region where a pointer cannot reach it. Bars that can wrap are `max-content` tracks.
  Overlays that can no longer clear each other leave the overlay and join the normal flow.
- Each layout tier opens on the subject's properties or the task's main view, not on a
  supporting view that hides them.
- A reference state and a stress fixture are different evidence (DESIGN-SPEC §8). The invalid
  field lives in the Components matrix and in deliberate error fixtures, not in a reference
  screen. Workbench fixture controls stay in the workbench chrome, not inside a specimen.

## Copy and localisation

UI copy in components is a prop with an English default (for example, `Field errorLabel`).
Labels and object names may wrap. They never truncate silently, and words never break in the
middle: in Japanese too, so property labels use `word-break: keep-all`. Technical identifiers
(`road_0412`, `s`, `t`) stay as they are in every language. Test with the workbench's 日本語
copy and at a narrow width (`--width 1024` in the screenshot script).
