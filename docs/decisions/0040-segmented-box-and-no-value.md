# 0040 — A segmented control has a box, and a question can have no answer yet

**Status:** accepted, 9 December 2026. Answers issue #65. Amends [0015](0015-open-fields.md) item 2 for
segmented controls only; fields keep their open form.

## Context

[0015](0015-open-fields.md) took the outer box and fill off a segmented control: its dividers and its
selected segment described it. That holds while a segment is selected. Assurance Forge's Use pattern…
dialog asks, for each optional element of a GSN pattern, whether to include it, and neither answer may be
chosen for the person. With nothing selected, "Include | Leave out" read as two loose words: the divider,
`line.divider`, is 1.43:1 on `surface.panel` in the light theme and 1.64:1 in the dark, below the 3:1 that
WCAG 1.4.11 asks of a control's boundary. The component also had no way to say "no value" other than `''`
through a generic, and no `required`, invalid state or description.

An interaction designer shot four options from the running workbench, on a dialog's surface, in both
themes, with no value, answered, and invalid after Apply: dividers only, as now (A); a bottom line in
`line.control` while unanswered (B); the full box while unanswered (C); and the box always (D). The owner
chose D.

## Decision

1. **Every segmented control has a box**: 1px `line.control`, at the control radius, round the whole group,
   in every state, answered or not. On `surface.panel` it is 3.75:1 light and 4.30:1 dark; on the frame,
   the canvas and `surface.raised` it is 3.11:1 to 4.96:1. The dividers between segments stay, in
   `line.divider`, inside it. The selected segment is unchanged: its 1px accent edge at the block end and
   its selected text, inside the box.
2. **No value is a state.** `value` is `V | null`; `null` checks no radio. It looks as any group does: "not
   yet answered" stays neutral, the plain box.
3. **Required, invalid and a description are the group's.** The fieldset is the radio group
   (`role="radiogroup"`, named by its legend), so it carries them. `required` sets `aria-required` and
   changes nothing visible; the browser does not block a form for it. `error`, `errorLabel` and `hint` are
   `Field`'s and `Select`'s: an error sets `aria-invalid`, draws the box in `status.error`, and shows the
   field message with its "Error:" prefix under the control, replacing the hint. `aria-describedby` is
   passed to the group, before the message's id, so a question can point at the statement it is about.
4. **Error colour appears only when the product says so**, after Apply for example. A required group with
   no value is not invalid until then.
5. **Disabled** (the whole group) takes `line.divider` for the box, as a disabled field does, over invalid
   too. A group whose options are `unavailable` keeps the `line.control` box: they take focus and say why
   ([0038](0038-unavailable-controls-say-why.md)).

## Why D

- **B, a bottom line while unanswered**, was the thinnest pass and kept 0015's open form, but a group
  would change shape the moment it is answered, and a bottom line under a group of segments reads as an
  underline, not a control.
- **C, the box only while unanswered**, said "still open" most clearly, but it made a box mean
  "unanswered", which the contract says is neutral, and a group would lose its boundary on the first
  choice.
- **D** is recognisable in every state and changes nothing on an answer. Its cost: every segmented control
  on every screen gains a box, which adds to a screen's border count. The owner accepted that for a
  boundary that always meets 3:1.

## Consequences

- **The geometry is unchanged.** The box replaces 0015's transparent 1px border. It is drawn by
  `.datum-segmented::after` over the segments, and each segment owns the rules at its start and top: where
  a segment starts a row, or is in the first row, that rule lies under the box. So a group whose segments
  wrap has one rule at the box's side, not two, and its rows are parted by one rule, in either direction.
  The group clips to its rounded box (`overflow: clip`), so a segment's fill stops at the corners; a
  reason's tip is in the top layer and is not clipped.
- **A message wraps to the control's width** (`contain: inline-size`), so an error never widens the
  control or moves its segments. A product that wants the message on one line gives the group its
  container's width, as the Use pattern composition does.
- **The role is `radiogroup` on every group.** A test that found a segmented control by role `group`
  finds it by `radiogroup`. Plain HTML adds `role="radiogroup"` to the fieldset.
- **Forced colours**: the box is forced to `CanvasText`, invalid included, where the message's prefix says
  invalid; a disabled group's box is `GrayText`.
- **Neighbours**: no screen puts a segmented control flush against a bordered neighbour. Where one sits
  beside a button (camera modes and Recenter, 4px; a toolbar's groups) space separates the two boxes, so
  no rule is doubled.
- Not checked: a real screen reader's reading of the radio group's required, invalid and description
  states (only Chromium's accessibility tree and the tests), Firefox and Safari, and Windows' own contrast
  themes (forced colours were emulated in Chromium).
