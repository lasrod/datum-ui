# 0055: Where a dialog's focus starts and returns

Status: accepted (2026-12-13). Issues #125 and #174.

## Context

The contract says a destructive confirmation starts on the safe choice, but `Dialog` left that to a native
`autoFocus` each product had to remember. Where focus returned was React Aria's record of what had focus as the
dialog opened. When that had left the page, or nothing had focus, closing left focus on the page's body (WCAG
2.4.3), and Assurance Forge and this workbench each moved it on by hand. The same happens when one dialog takes
another's place: the second records a button in the first.

## Decision

- **An `alertdialog` with a `danger` action starts on its first action that is not one.** The product has said
  which action is destructive, so it need not say which is safe. Any other dialog starts on itself, as before,
  so its title is read and nothing in it is chosen for the person.
- **`initialFocus`**, a ref or an id, names another start. It must be in the dialog; otherwise the default applies.
  An `autoFocus` in the dialog is kept over the default, so existing products see no change.
- **`returnFocus`**, a function as on `ConsequencePopover`, is used only when what had focus has gone, can no
  longer take it (a button disabled because nothing is left to act on, or hidden), or there was nothing. It is read as the dialog closes, so it can name what replaced the control. It goes before React Aria's
  own fallback, the first control of a dialog around this one. When the origin went with the menu it was in, focus
  still goes to the menu's trigger. Focus the product has already moved stays where it is.
- Focus returns without a ring after a press however the dialog goes: closed by the person, by the product, or
  taken away.

## Considered

- **An element as `returnFocus`.** #125 asked for an element or a function. An element given while the dialog is
  open may have gone by the time it closes; a function covers it, and there is one form for both components.
- **Finding a place without the product**, such as the last control with focus outside any overlay. It may be far
  from the work that just changed. Only the product knows what replaced the control.

## Consequences

- An `alertdialog` with a `danger` action and no `autoFocus` starts on its safe action, not on itself.
- **Added by #226.** Focus returned in the frame after the dialog went, and a dialog taken away whole after awaited work
  could still have the page behind it inert then: focus was lost, always in Firefox and WebKit and most of the time in
  Chromium where it was measured. Where focus goes is now settled once React Aria has freed the page, and not before,
  as what opened the dialog looks unable to take focus until then. A `Popover` closed
  after awaited work, and a `Menu` whose command awaits, do not need it: measured the same way, they lost none of 60 and
  none of 20 in each of Chromium, Firefox and WebKit.
- Without `returnFocus`, focus can still be left on the body when the origin has gone.
