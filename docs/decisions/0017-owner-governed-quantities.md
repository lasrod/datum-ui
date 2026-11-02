# 0017 — Fields an owner governs

**Status:** accepted, 2 November 2026

Extends [0011](0011-quantities.md). Comes from the Simulation Studio pilot, where every field needed
all of this, and it made up most of a 293-line product adapter.

## Context

A scenario keeps a value as text, which can be a parameter reference such as `$Top` or an exponent
such as `1e1`. What may be written is the product's decision, and a write can be refused after the
field thinks it is valid. A product with transactions wants one undo step, not one per arrow press.
`QuantityField` could express none of this, so the pilot swapped in a second input for text, wrote
to the DOM after each render, and blurred and refocused the field to follow an outside change.

## Decision

1. **A stored value can be text:** `{ state: 'text', text }`. It shows verbatim, at rest and in
   editing, in the same geometry. It has no `aria-valuenow`, and arrows do not step it.
2. **`acceptText` admits what the grammar refuses.** The owner's predicate is asked only about text
   that is not already a value, so it cannot widen a bound. There is no second input and no swap.
3. **`onCommit(value, text)`.** The text is the typed digits with the input forms removed, so an owner
   whose record is text is not handed a rounded number. Accepted text comes as `(null, text)`, and
   clearing as `(null, null)`. A handler that only takes a number still works.
4. **The owner can refuse.** `onCommit` returns a reason, and the entry stays in the field with it,
   because the alternative loses what the person typed. An `error` prop covers a reason that arrives
   later, and pending mode. A problem in the text speaks first, because it has to be fixed first.
5. **Escape from a refused entry reaches the stored value.** A field that opens on a refused entry has
   nothing else to return to, and with no draft in the owner's hands, this would otherwise be a dead
   end. It adds one press to the contract's "a second press does nothing".
6. **`minExclusive`** refuses the minimum itself, as a new problem, `above`. Stepping does not act
   rather than stop short, since there is no last value above an exclusive minimum.
7. **`commitSteps: false`** holds arrow steps for Enter or blur, as one commit.
8. **`inputProps` and rest props on `PropertyRow`,** so a product can add test ids and `title`
   without reaching into the DOM.

All of it is in the controller, so `bindQuantityInput` gets the same behaviour.

## Consequences

- `QuantityValue` and `QuantityProblem` have new members. An exhaustive `switch` in a product stops
  compiling until it handles `above` and `owner`, which is the point: it has new words to supply.
- `aria-valuemin` is left out for an exclusive minimum, because it would claim that value is allowed.
- A field holding text is still `role="spinbutton"`, with its text as the value text. Not tested with
  a screen reader.
- Pending mode's owner still decides what Enter does, so it keeps its own refusal path through `error`.
- The pilot's adapter has not been rewritten on this yet, so "removes the adapter" is expected, not shown.
