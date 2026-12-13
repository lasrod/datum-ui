# 0054 — Whole quantities, and quantities with no unit

**Status:** accepted, 13 December 2026. Answers issue #172, found by Assurance Forge with a setting that is a
count. Extends [0011](0011-quantities.md) and [0017](0017-owner-governed-quantities.md).

## Context

`displayDecimals: 0` is display only, so `12.5` in a count was valid and was committed. The product refused it
in `onCommit`, so the reason came after the commit and not while typing, and the product held a numerical
rule. A count has no unit either, but the field kept an empty column of four characters for one.

## Decision

1. **`integer: true` on `QuantityDef`.** A fraction is refused with its own problem, `integer`, which speaks at
   once, since more typing cannot make it whole. `12.0` is 12, and is handed on as `12`.
2. **One message for what is not a whole number.** `1,204` and `abc` give `integer` too: the ordinary messages
   say "use a point" and "such as 12.5", which are wrong here.
3. **No step is less than 1 or makes a fraction.** Alt's tenth of a step is rounded down, to 1 at least. A
   step stops on the last whole number inside a bound that is not whole.
4. **With `unit: ''` there is no unit element and no unit column** (`data-unitless`). In a property grid the
   value keeps the group's columns: digits that line up matter more there than the empty space.
5. **`aria-required` only for `required: true`.** A value is required by default, and saying so on every field
   of an inspector would be noise. A product that wants it said says it.
6. **An entry the owner refused has no `aria-valuenow`,** as one the rules refuse has none. Its text is in
   `aria-valuetext`.

## Options not taken

- **Whole numbers implied by `displayDecimals: 0` and a whole step.** A speed shown without decimals can still
  hold 62.5.
- **Rounding a typed fraction.** It would store a number nobody typed (0011).

## Consequences

- `QuantityProblem` has a new code. An exhaustive `switch` in a product stops compiling until it has words for
  `integer`, as with `above` and `owner` in 0017.
