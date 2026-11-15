<!-- Copied from datum-ui/docs by scripts/sync-plugin-reference.mjs. Edit the original. -->

# Component contract

Every DATUM component meets these rules. The `ui-component-engineer` agent builds to them;
`ui-design-reviewer` and `ui-accessibility-auditor` check against them.

## Layers

| Layer | Package | Holds | Rule |
| --- | --- | --- | --- |
| Tokens | `@datum-ui/tokens` | DTCG-style JSON → CSS variables, TS values, ImGui header, contrast report | Edit `tokens/*.tokens.json`, run `pnpm tokens`. Never edit `dist/` by hand. |
| Quantity | `@datum-ui/quantity` | Parsing, formatting, stepping, bounds, draft and commit timing, framework-free | One implementation. React renders it; `bindQuantityInput` gives it to a plain input. No numerical rules in a screen. |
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
| Demonstration data | `lib/*Model.ts`, `lib/recording.ts`, `lib/copy.ts` | Fixture values, limits and mock signals. Never a design rule, and never a product requirement. Keep it plain data: this repository proves UI, and simulation or domain logic belongs in the products. |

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
| Horizontal selection | segmented, tabs, toggle buttons | 1px `selection.indicator` on the **block-end** edge + `selection.text`. A segment that needs to read as lifted uses `surface.raised` |
| Vertical collections | list, outliner, tree | `selection.surface` + 1px indicator on the **inline-start** edge + `selection.text` |

The two families differ on purpose. A vertical collection usually names the object being
worked on, so it gets the full treatment, and there is normally one on a screen. Horizontal
selection records a setting or a view, and there may be several. Each is recognisable by its
edge and text, and none needs a tinted surface. Do not add variants to tune this; if a group
needs more emphasis, it probably names the object, so make it a list.

The edge is required, because a surface difference alone is below 3:1. Selected-plus-focused
keeps both cues in one clean rectangle: the ring stays on the outline, and the active edge
shows just inside it, 3px from the outline. Nothing may project past the ring. Show this state in the matrix,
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
- **Weight ranks.** Control labels are regular. Medium is for headings, the subject, main readings and
  the primary action. Selection never uses weight: it would move neighbouring labels.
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
- Surfaces: regions are blocks of `surface.panel` on `surface.frame`, 8px apart, and no rule runs
  between them (`decisions/0018-surface-stack.md`). The project bar (`data-frame`) and the status
  bar sit on the frame. `surface.canvas` is the work surface inside a region: a viewport's ground, a
  document column, a field's box.
- Radius: 6px for structure (panel, dock, rail, and the block a viewport forms), 4px for controls,
  8px for overlays.
- Use logical properties only (`inline-size`, `padding-inline`, `inset-inline-start`).
- Separators, inside a region: when two neighbours need separating, one element owns the 1px
  rule, so it is never doubled. This does not put a rule between every pair of neighbours: use
  spacing where a rule adds no information. A later sibling owns a repeating rule
  (`label + label`, `.datum-section + .datum-section`). Toolbar groups are separated by space,
  and toolbars, panel headers and status bars have no rule.
- Type anchors: one per region, semibold. The subject at heading size, a region's name at prose
  size, section headers and chart titles at control size. Labels stay regular and secondary.
  Selected text is the accent (`selection.text`), without weight.
- Control boundaries (`line.control`) are not separators. A control must stay recognisable, and the
  form that does so varies: a button or checkbox keeps its box; a single-line field is a raised fill
  with a bottom line, and its full box returns on hover, pending, invalid and disabled; a segmented
  control has dividers and no outer box; a multi-line text area keeps its box
  (`decisions/0015-open-fields.md`). A field's line must meet 3:1 on the surface it sits on.
- Frame inset: every region starts and ends its content 12px from the frame (`space.12`):
  toolbar, tabs (by their text), panel header, section, list, footer and status bar. This is
  the shared datum line; do not give one region its own.
- Property grids share one label column width, so separate grids in a panel line up, and it
  grows only for a single word that will not fit. The unit column has a shared minimum for the same
  reason. Words rather than quantities use `data-values="text"` and start-align.
- An action's glyph must not share a form with a control or a status shape: a stop icon is not
  an empty square beside a checkbox, and the neutral status square does not sit beside
  playback controls.
- List rows are `--datum-list-row-height`: control height less 8px when compact or
  comfortable, the full 48px at touch.
- Rows indent 16px per level, at any depth, through `--datum-level`. A tree's mark takes a 16px column
  then the row's gap, so a child's mark sits under the start of its parent's name or icon; a leaf keeps
  the column empty. The mark's target is 24px wide and the row's height.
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
| Segmented | one per group (native radios) | arrows (native). An `unavailable` option stays in the order, shows its reason on focus and hover, and choosing it does nothing; Escape dismisses the reason. One that is on keeps its edge, in the disabled colour |
| ListBox | one | ↑/↓ move and select, Home/End |
| Tree | one | ↑/↓ move and select, → opens a branch or goes to its first child, ← closes it or goes to the parent (mirrored in RTL), Home/End, `*` opens the siblings, typing a name moves to it. The mark toggles without selecting (`decisions/0019-tree.md`) |
| Section | one per header | Enter/Space (native `<details>`) |
| Time-series chart | one per plot (`role="slider"`) | ←/→ step 1%, Shift or PageUp/Down 10%, Home/End, Escape leaves |
| Progress bar, Steps | none | not interactive; the current or failed step is `aria-current="step"` |
| Menu | one (the trigger) | Enter, Space or ↓ opens; ↑/↓ and typeahead move; Enter chooses; Escape closes and returns focus |
| Popover, Dialog | focus moves in | Tab inside; Escape closes and returns focus. A dialog holds focus inside until it closes |
| Tooltip | none of its own | shows on focus and hover of its trigger; Escape dismisses |
| Splitter | one per seam (`role="separator"`) | arrows resize, Shift for bigger steps, Home/End go to the limits, Enter closes the panel |
| Quantity field | one per field (`role="spinbutton"`) | ↑/↓ step, Shift or PageUp/PageDown ×10, Alt ÷10, Enter commits or applies, Escape returns to the text at focus. Home/End stay text keys (`decisions/0011-quantities.md`) |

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

- The seam between panels is the 8px gap on the frame, and the splitter's hit area is centred on it:
  it fills the gap at compact density and reaches 8px into each block at touch, which both keep clear
  of controls. Controls that act on the whole panel sit at its end, and never scroll away.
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
- A control that exists but cannot act now says why: `unavailable` on a button or a segment, with a
  reason reachable by keyboard. Prefer that to removing it when it will become available.
- A menu of only disabled items leaves focus nowhere. Make the trigger unavailable, and say why.
- Panels ask for a size; the grid decides. The main surface keeps its minimum whatever was asked
  for, so a smaller window takes the room back from the panels, and gives it back when it grows.
- Opening or closing a panel moves focus to the control that replaced the one pressed.
- State that must outlive a layout change, such as an open confirmation, lives above the tier
  split, so resizing a window never closes a question.

## Quantities

A quantity is a value with a unit, in one definition (`QuantityDef`): unit, display decimals, bounds,
wrap, step. The rules are in `@datum-ui/quantity`, so a screen holds no numerical rules of its own.
Reasons are in `decisions/0011-quantities.md`.

**The value.** The canonical value is a finite double in the unit the document stores. DATUM never
converts. Display precision is fixed per measurement and is display only. A value is one of:

| State | Meaning | Read-only | Editable |
| --- | --- | --- | --- |
| value | Known | Formatted, with its unit | Formatted at rest, plain on focus |
| missing | No value exists | Dash, announced "No value" | Empty, not invalid; typing creates one; arrows do nothing |
| unavailable | Exists, but cannot be known now | The word, and the reason beside it | Never editable |
| mixed | A selection set disagrees (exact values) | The word, unit kept | Empty with the word as placeholder; typing sets all; arrows do nothing |
| empty | Text cleared | n/a | Required: blocks commit. Optional: clears to missing |
| invalid | Refused or out of bounds | n/a | `aria-invalid`, a text-prefixed message, blocks commit |

**Geometry.** Read-only and editable are one element, `.datum-quantity`, with one border and inset:

`value end = inner end edge − unit column − unit gap`

- In a property group, labels share a start, values an end, and units a column sized for the group.
- A state never moves a digit: focus is an outline, pending a border style, invalid a border colour.
- Changing digits moves nothing else: tabular digits, and reserved width where values are live.
- Never adjust a field's inset per component. If a value is off its column, the structure is wrong.
- Do not put `container-type` on an element that must be a subgrid: containment disables it.

**Presentation.** Display uses U+2212 for minus and thin-space digit groups, and never shows −0.000.
Wrapping quantities wrap their display rounding: 359.96 at one decimal is 0.0. A field's text at
rest reads exactly like a read-only value, and opens as plain ASCII with every stored digit, so nothing
is hidden from an edit. Live values are not `aria-live` per frame.

**Parsing.** One grammar for every locale; locale changes copy, never parsing. The point is the only
decimal mark. Accepted: signs, leading and trailing points, full-width forms, IME minus keys, thin
space groups in threes, and a trailing copy of the unit, so a read-only value can be pasted in.

| Result | Examples | Why |
| --- | --- | --- |
| A value | `1.` `.5` `-.5` `+1` `007` `１２．５` `−1.250` `1 204.375` `-1.250 m` | Unambiguous |
| Incomplete | empty, `-` `.` `-.` `1 2` `12 34` | A prefix: more typing can finish it |
| Refused: comma | `1,5` `1,204` `1,204.5` `1、5` | Decimal in one convention, grouping in another |
| Refused: number | `1e3` `0x10` `Infinity` `NaN` `1.2.3` `--1` | Measurements, not expressions |
| Refused: unit | `12 km` in a metres field | No silent conversion |
| Refused: precision | more than 15 significant digits | A double would round it silently |

The owner can admit more with `acceptText`, which is asked only about text that is not already a
value, so a parameter reference such as `$Top` is held verbatim. A stored value can be that text:
`{ state: 'text', text }` shows as written, has no `aria-valuenow`, and does not step
(`decisions/0017-owner-governed-quantities.md`).

**Bounds and step.** Linear bounds are inclusive; a wrapping quantity is half-open. Bounds compare the
exact parsed value, so 5.000001 fails a limit of 5 although it would display as 5.00. Bounds check
drafts only: a stored value out of range shows as it is, and can only be a diagnostic. Stepping acts
from a valid in-range value, in decimal arithmetic, keeps sub-display digits, stops at a linear
bound, and wraps on a circle. Typing out of range is refused, never clamped or wrapped. With
`minExclusive` the minimum itself is refused, and stepping does not act rather than land on it.

**Draft and commit.** Text is the person's until they leave: nothing rewrites it while it has focus.

| Event | Pending | Immediate |
| --- | --- | --- |
| Typing | Updates the draft; nothing else changes | Same, until commit |
| Blur | No commit. A valid draft takes the display form at its typed precision; an invalid one stays verbatim | Valid: commits. Invalid: stays, not committed |
| Enter | Applies the object's drafts unless one is invalid. Focus stays; a problem here is revealed | Commits this field |
| Arrow | Updates the draft | Commits each step, or holds them for Enter or blur with `commitSteps: false` |
| Escape | Returns to the text at focus, or to the value of a commit made since then. A second press does nothing and bubbles | Same, but a field that opened on a refused entry goes on to the stored value first |

A draft exists only if its value differs from the exact stored value. Focus, blur, Tab-through and
step-and-back leave stored precision alone, and commit writes only pending fields, as the parsed
value. Do not parse, step or commit during an IME composition: Enter that confirms a conversion is
not Enter.

**The owner decides what may be written.** `onCommit(value, text)` passes the parsed number and the
typed digits; accepted text is `(null, text)` and clearing is `(null, null)`. It can return a reason to
refuse: the entry stays in the field with that reason, and clears when the text changes. An `error`
prop says the same for a reason that arrives later, or for pending mode. A problem in the text speaks
first.

**Validation timing.** Availability of commit is never timed: it follows the text. Only the message
waits, and only for what more typing could fix: an incomplete or out-of-bounds entry stays quiet
until blur or Enter. A refused entry speaks at once. Once shown, a message updates live and clears
the moment the text is valid. A draft without focus always shows its problem.

**Assistive technology.** `role="spinbutton"`, `aria-valuenow` when the text is a valid value,
`aria-valuemin` and `aria-valuemax` unless it wraps, and the unit, "Not applied" and any problem in
`aria-describedby`. A description changing on a focused field is not spoken, so a problem is also
said in a `role="status"` region mounted from the start, and said again on another attempt. Only a
whole, unsigned quantity asks for a numeric keypad: an iOS decimal keypad has no minus key, and in a
comma locale it offers a comma, which the grammar refuses. Not checked on a device.

**Without React.** Style with `.datum-quantity`. Behaviour comes from `bindQuantityInput` in
`datum-quantity.js`: immediate commit, the same parsing, stepping and messages, with `acceptText`,
`commitSteps`, a returned refusal and `setError`. It keeps `aria-valuetext` with the text, using
`missingLabel`, `mixedLabel` and `unavailableLabel` (copy is the page's), and shows an unavailable value
read-only with its reason: nothing is written over it, even when it becomes unavailable under focus. A
field that accepts text asks for a text keyboard. A pending editor builds on `createQuantityController`.

## Data inspection and time context

- Every number belongs to one kind of value, and the screen says which: configuration, a pending
  edit, a request, an observation, a domain constraint, or a value at an inspected moment. Name the
  section, not each row. Two numbers can differ legitimately; do not force them to match.
- Name what starts a run as such ("Start position"), and what comes from it as such ("Observed at
  simulation time"). A coordinate needs its frame stated once, near it.
- `TimeContext` says which moment numbers belong to, on one line that never changes height. Use the
  clock's own name while following it, not "Latest": after a seek it is not the latest of anything.
- Inspecting is not navigating. A cursor moves readings only, never the clock, the selection or the
  plan. Seeking is an explicit action.
- Inspected readings differ by more than colour: a dotted rule, and a boundary on the context.
- A reference is a limit, a target or another comparison, and the dash says which.
- Say when an edit takes effect, near the commit action. A draft affects nothing outside its field.
- Illustrative data says so once, where it shows, and in the product composition, so it survives
  specimen view. Workbench fixture limits are named as fixture data.

## Charts

- Marks only on the canvas; title, unit, legend, values and reference labels are HTML. Series lines
  are 1.25px (`decisions/0014-line-weights.md`).
- At most three series per plot, from `data.series-1..3`. Values and names use text colours;
  the series colour sits on the key beside them.
- Different units are different charts (small multiples sharing a time window), never a
  second y-axis. A `ChartGroup` shares the inspection cursor.
- Every chart has the same two header lines: quantity, unit and main reading, then series and
  references. The main reading is one step stronger, with its series key beside it, and its width
  is reserved.
- A series key is the plot's end mark: circle, diamond or square, so it differs by shape as well as
  colour. A line key beside a number reads as a minus sign. A reference keeps its dash.
- Horizontal rules only. A shared cursor aligns moments across plots
  (`decisions/0016-quiet-labels-and-grid.md`).
- The pointer over a plot is a drawn crosshair in the theme's text colour with a surface halo, not
  the platform's, which is white on Windows. Forced colours keep the platform's.
- Plots start level in a row, however a legend wraps. Axes line up.
- With `fill`, tabs, headers, the time context and axes take what they need, and plots take the
  rest, down to a minimum of 3.5rem, which is two value ticks and the time labels. Enlarging a region
  enlarges plots. Below that, a compact header folds to one line, where references give way first
  and stay in the assistive text. A row is preferred down to 13rem columns, because a stack's one
  time axis can scroll away (`decisions/0012-telemetry-composition.md`).
- A reference line is dashed by kind, `limit`, `target` or `reference`, and its label is in the legend
  without its number.
- Live values follow the quantity rules. The plot is inspectable by keyboard, and its spoken value
  changes only on keyboard input (`decisions/0006-time-series-charts.md`).
- After a seek or a changed run, change `revision`: a plot's history is replaced, not appended to.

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

## Selection and subject

- A panel is about an **active subject**: one object, or a selection set with one active member.
  Hold it as a set from the start (`{ ids, active }`), and read it through one function, so a set can
  arrive without changing the hierarchy.
- `Subject` names it, in a panel's title: the object and its kind, or the set ("3 vehicles", with no
  kind). `active` drives focus and the viewport tag; the set drives everything else.
- A set's inspector shows the fields its members share. Each cell is one value, or mixed. Sections
  with nothing shared are absent. Findings and events are per object, so a set shows a count.
- A set can be edited only if every member can. A typed value is written to each member as an absolute
  draft, so drafts stay with their objects. There is no relative edit: mixed fields do not step.
- Commit actions are scoped to the subject, and say so: "2 changes on 3 objects".

Selected, focused, hovered and status stay four separate things on every surface, including a canvas.
A linked reference (`ReferenceLink`) opens the object that owns data. It keeps the text colour with an
underline, because the accent means selected in a property panel, and its name starts with the
visible text. Derive references rather than hard-coding them: a lane label comes from the position.

## Pending changes

- `CommitBar` holds what is pending, in words, and Revert and Apply, in the panel's footer. It stays in
  view below the scrolling body. The note shows at once and is spoken after a pause, so typing is
  not narrated key by key.
- If a single field blocks the commit, the note names it, because it may be in a closed section.
- Say when a change takes effect beside the action, not in a tooltip.
- A pending field has a dashed boundary, and "Not applied" in its description.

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
