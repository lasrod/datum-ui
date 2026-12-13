# 0031 — A product's own mark may move: intro, busy, interactive

**Status:** accepted, 30 November 2026. Answers issue #28: the rule is the one the owner proposed there, and
the owner chose the answers to its two open questions from written options. Amends `design-spec.md` §6,
which said to avoid decorative startup animation.

## Context

Assurance Forge is getting a brand mark with motion: three isometric plates in tonal steps of the accent
(lasrod/assurance-forge#563), with four states. `static` is the default. `intro`: the mark assembles on the
welcome page, once per start, in under a second. `busy`: a slow wave through the plates where a spinner
would be, until the work is done. `interactive`: the plates fan apart while the mark is pointed at or
focused, 160 ms each way. The mark and its files are the product's. DATUM is asked for a rule, because §6
says to avoid decorative startup animation, and the next product will meet the same question.

## Decision

A product may give its own mark motion, within these limits:

1. **Intro.** Once per start, under one second, and only where the mark is already shown, such as a
   welcome page. It never delays the first interaction: the page takes input while it plays, and nothing
   waits for it to finish. It does not loop.
2. **Busy.** The mark may stand in for a progress indicator of unknown length. It says that work is going
   on, so it starts when the work does and stops when the work does. Where progress is known, the progress
   bar is still the right part. The motion is never the only signal: the busy state is also in text, as an
   indeterminate `ProgressBar`'s is, in a `role="status"` region or the label beside the mark, so a screen
   reader and a person with motion reduced still learn it.
3. **Interactive.** Only on a mark that is itself a link or a button. The motion is decoration on top of
   the control's states: the focus ring stays, and the motion never stands in for focus or hover.
4. **Timing.** Durations and easing come from the motion tokens (`motion.duration.*`,
   `motion.ease.standard`): `standard` (160 ms) for the interactive state, the intro inside one second.
   Nothing flashes more than three times a second (WCAG 2.3.1).
5. **Reduced motion.** With `prefers-reduced-motion: reduce` the mark is still in every state: the intro
   shows its last frame, busy shows the static mark beside its text, interactive does not move.
6. **Colour.** The mark is drawn in tonal steps of the accent, mixed from `brand.mark` in the theme with
   `color-mix()`, so it follows a change of accent. It is identity, never status: it does not turn to success, warning or error colours, and its busy state is
   not a health signal.
7. **Accessible name.** A mark that is an image has the product's name as its accessible name; one beside
   the product's name in text is decorative (`aria-hidden`). Its state is never announced through its name.

*Changed 13 December 2026 (#150): point 6 is for a mark that takes the accent. Assurance Forge's owner chose
the product's blue shield in fixed brand colours, without motion, over the three plates this decision was
written for, so a product may also keep fixed identity colours, recorded in its own brand notes and checked on
both themes. "Never status" holds for both, and the motion rules hold for any mark that moves.*

## Not chosen

- **No motion at all,** as §6 had it. A once-per-start intro under a second that blocks nothing, and a busy
  state that replaces a spinner, cost the person nothing, and the identity is the product's to express.
- **Motion on a mark that is not a control.** Pointing at a picture that moves but does nothing suggests a
  control that is not there.
- **A busy mark beside a known progress value,** which would say less than the bar.

## The owner's choices

The issue left two questions open. The owner chose from these options:

1. **The accent's tonal steps are derived, not tokens.** A product mixes its mark's steps (Assurance Forge:
   two lighter, one darker) from `brand.mark` with `color-mix()`, so a change of accent reaches the mark,
   and DATUM adds no colours. A mark is not text or a control, so no contrast pair governs it (WCAG excepts
   logotypes). Not chosen: three `brand.mark.*` tokens per theme, which DATUM would own and keep in step;
   and fixed colours in the product, which a change of accent would not reach.
2. **No product-mark slot yet.** DATUM records the rule; a slot contract (a class, `data-state`, a size, the
   naming rule) waits for a second product with a mark that has states. Not chosen: shipping
   `.datum-product-mark` now, with one user.

## Consequences

- `design-spec.md` §6 names this exception to "avoid decorative startup animation".
- `component-contract.md` has a "Product mark" section with the limits.
- DATUM ships no mark, no animation, no tokens and no slot for this. A product draws its own mark to the
  rule.
