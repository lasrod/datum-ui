# 0011 — One quantity, read-only or editable

**Status:** accepted, 31 October 2026

## Context

`Field` was text with a unit. In one inspector group, value ends differed by 18.6px and read-only
rows missed fields by 1.7px, because a field carried its own unit. Validity came from `Number()`,
which accepts `0x10` and `1e3`, and Apply rewrote values with `toFixed`, so display precision
reached the stored value. The rules lived in the workbench, where no product could use them.

Measured at `449c6ff`, Studio, 1600×1000, dark, compact, English: value ends 1538.78 to 1557.41,
unit starts 1546.78 to 1565.41.

## Decision

1. **A framework-free package, `@assurance-forge/datum-quantity`,** holds parsing, formatting, stepping, bounds
   and a small state machine for draft and commit timing. `@assurance-forge/datum-react` renders that
   controller. `bindQuantityInput` gives it to a plain `<input>`. There is one implementation,
   because the geodata viewer has no framework, and a second copy of numerical rules would drift.
2. **Not React Aria's `NumberField`.** ADR 0003 picks React Aria for complex widgets, and this is
   the considered exception. On commit `NumberField` formats through `Intl`, so display precision
   would round the stored value, which is the defect being fixed. It filters typed characters
   rather than explaining a refusal. It is React-only, so the vanilla viewer would need a second
   implementation anyway. A plain input with `role="spinbutton"` keeps semantics simple.
3. **One geometry.** Read-only and editable are one element, `.datum-quantity`, with the same
   border and inset; a read-only border is transparent. In a property grid both sit on the grid's
   tracks through subgrid, so the browser sizes the unit column for the group:

   `value end = inner end edge − unit column − unit gap`

   Nothing is adjusted per state. Focus is an outline and pending a border style, so neither takes
   space. The unit column has a shared minimum of four characters, so separate grids in one panel
   line up until a longer unit grows its own.
4. **At rest a field reads like a read-only value:** U+2212 and thin-space groups. On focus it
   opens as plain ASCII with every stored digit. The parser accepts both forms, so copying a
   read-only value into a field works. A column does not mix two minus glyphs.
5. **The canonical value is a double in the document's unit.** DATUM never converts. Display
   precision is display only. A draft exists only if its parsed value differs from the exact
   stored value, so looking at, focusing or stepping back a field changes nothing. Editing precision
   is the double's: 15 significant digits, and an entry with more is refused rather than rounded.
6. **One grammar for en and ja.** The point is the only decimal mark, and locale changes copy,
   never parsing. Full-width forms and IME minus keys are understood. **Any comma is refused**,
   even where a point would disambiguate it: `1,204` is 1204 in one convention and 1.204 in
   another, and one rule is easier to predict than a heuristic. A decimal-comma locale needs a new
   decision, not a flag.
7. **Validation has two speeds, and availability is not timed.** Apply follows the text at once.
   The message waits only for what more typing could fix: `1` on the way to `1204` is not an error.
   A refused entry speaks immediately; a quiet one speaks on blur or Enter. There are no timers.
8. **Stepping is the keyboard's small adjustment** (a new interaction pattern, on the WAI-ARIA
   spinbutton): ↑/↓ by the step, Shift or PageUp/PageDown by ten, Alt by a tenth. It uses decimal
   arithmetic on the text, keeps sub-display digits, stops at linear bounds and wraps on a circle.
   Typing out of range is refused, never wrapped: a value silently stored as another number is
   worse than one more keystroke.
9. **Home and End stay text keys,** a deliberate deviation from the APG spinbutton. The text is
   editable, and jumping to a limit would destroy a value to reach a fixture number.
10. **No scrubbing.** A dragged label collides with selecting text, adds a pointer gesture with
    commit questions that pending mode does not need, and is the imprecise path in a tool used for
    precise values. Reconsider on task evidence.
11. **Pending is a dashed boundary.** A dash already means "not the real thing" on the plan and on
    charts. It needs no new colour and no space, and "Not applied" is in the field's description.

## Consequences

- `Field` stays for text. `Field unit numeric` still renders, and new work uses `QuantityField`.
- `PropertyRow` emits `.datum-quantity`, and `.datum-unit` is gone: a breaking change for markup
  written by hand (`CHANGELOG.md`).
- Unavailable is never editable. Mixed fields do not step, so a selection set cannot be stepped
  into a relative edit by accident.
- A signed quantity uses `inputmode="text"`: the iOS decimal keypad has no minus key.
- `container-type` must not sit on anything that needs subgrid: containment disables it silently.
  That cost an hour on the chart row, and the property grid's own container is on the panel body.
- Not validated with users: quiet-until-blur timing and the Shift and Alt step sizes.
