# 0053 — What describes a dialog

**Status:** accepted, 13 December 2026. Answers issue #159. Changes the default #37 left in place.

## Context

A dialog's `aria-describedby` is read as it opens. `Dialog` pointed it at `description` when it had one, and
otherwise at its whole body. For a dialog of controls that is every label, button and list item in it: about
470 characters in Assurance Forge's Agents dialog and 1,260 in its finding form. APG leaves the attribute out
when the content is structured.

Assurance Forge went through its 15 dialogs that are not alert dialogs and have no toggletip by the title. 11
are forms or structured content and want no description. 4 have a sentence about themselves, which fits
`description`. None wanted its whole body.

## Decision

1. **A `description` is the description**, as before.
2. **A `dialog` without one has none.** Its title still names it, and focus moving in reads the first control.
3. **An `alertdialog` without one is described by the paragraphs straight inside its body**, in order, and by
   the body itself only when it has none. Its message must be read, since it interrupts; a checkbox or a
   field under the message is not part of it.
4. **`children` is optional**, for a dialog whose `description` is its whole message.

## Options not taken

- **`description={null}` for "none", with the old default kept.** Every form would have to know to ask, and the
  survey found no dialog the old default suits.
- **The paragraphs of every dialog.** A form's paragraphs are often hints in the middle of it, read out of
  their place.

## Consequences

- A `dialog` whose body is only a message, with no `description`, is no longer read as it opens: the message
  goes in `description`. The changelog says so.
- A control inside one of an alert dialog's paragraphs was still read with it. Since #175 it is not: the
  paragraphs' words without it are kept in a hidden element that describes the dialog. A toggletip by the title, outside
  the name and the description, is #95.
- A `Popover` takes a `description` on the same terms since #205: read as focus moves in, and none without it. It had
  no way to say the sentence it opens for.
