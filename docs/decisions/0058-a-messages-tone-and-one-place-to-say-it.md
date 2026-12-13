# 0058 — A status-bar message's tone, news while an action still stands, and one place to say it

**Status:** accepted, 13 December 2026. The owner chose items 1 and 2 from screenshots. Answers issues #98, #139 and
#99. Adds to `decisions/0037` (item 6) and `0036`.

## Context

- Some messages are refusals or failures, and looked like any other news (#98).
- A message says what the person did, with Undo. Then news arrives about something else, such as an agent's
  finding. 0037 says that the next message replaces the last, and not what becomes of the Undo (#139).
- Assurance Forge said an edit's consequence in a `ConsequencePopover` and in the status bar. Both are polite live
  regions, so a screen reader heard the sentence twice (#99).

## Decision

1. **`StatusBarMessage` takes a `tone`:** `error` when it was refused or failed, `warning` when it was done and something
   was lost or needs a look. The status shape and the words take the status colour, as a `Status` and a
   `StatusBarButton` beside it do. A long message wraps clear of the shape. The shape and the
   colour are not in the accessibility tree, so the words say what went wrong ("Layout failed: G4 links to
   itself"). Without a tone it is news, in `text.primary`.
2. **News replaces the message, and an action that still applies names what it acts on:** "Agent filed a finding on
   G3", then "Undo statement change". The words on the button are the product's, so nothing is added. When the
   action no longer applies it goes, as before. News with something to do about it is a `Notice` (0033).
3. **A consequence is said in one place.** Where there is a control to point at, that is the popover: it is announced
   wherever the person is looking, so the status bar does not repeat it. Where there is none, it is the status bar.
   Nothing is added to `ConsequencePopover`.

## Rejected

- **Only the shape in the colour:** quieter, but a failure is easier to miss, and it looks unlike the other warnings
  in the bar.
- **The news only:** Undo would go because of something the person did not do.
- **The news, then the earlier message:** long, reads as one sentence, and needs a prop to keep the second half from being
  announced again.
- **A popover that shows its message and is not live** (#99): a popover used alone with it would say nothing to a screen
  reader, and nothing on the screen would show that.
- **`role="alert"` for an error:** a polite region says it next, without cutting off what is being read. What needs an
  answer before work goes on is a dialog's.
