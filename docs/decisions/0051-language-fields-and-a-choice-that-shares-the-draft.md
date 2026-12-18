# 0051 — A field in a language, a status in the label row, and a choice that shares a field's draft

**Status:** accepted, 13 December 2026. Answers issues #163, #164 and #165, for Assurance Forge's
editing of a case in two languages (lasrod/assurance-forge#837; its plan, `docs/roadmap/languages.md`,
LG1 to LG8, and the interface design its owner accepted on 13 December 2026).

## Context

A SACM case can hold a description in several languages, each value with its own `lang`, and a name in
one. Assurance Forge edits English and one second language side by side ("Description · EN" above
"Description · JA"), shows other languages read-only, marks the field whose value the diagram shows when
that is not the interface's language ("Shown"), and edits a name and its language as one value. DATUM had
none of the three parts: a product would have composed a label with a code and a spoken name, put a status
inside a `<label>` where it joins the name, and put a `Field` beside a `SegmentedControl`, which are two
drafts with two commits.

## Decision

### A field in a language (#165)

1. **`language` on `Field` and `FieldLabel`,** a BCP 47 tag. The label shows the primary subtag in
   capitals after a middle dot ("Description · EN"), seen and not read (`aria-hidden`). The name says the
   language's name in the interface's language, read and not seen (visually hidden): "Description,
   English", 「説明（英語）」. The control has `lang`. The full tag (en-GB) goes in the control's
   description only, where it says more than the code. A tag given with `_` (en_US) is read, and written
   as BCP 47 has it (en-US), on the control and in the description.
2. **The interface's language** for the name is `locale`, or the `lang` of the nearest `DatumRoot` that
   has one, then English. The name comes from `Intl.DisplayNames`, so no table of names is kept, and a
   product can give `languageName` where the platform's is not the one wanted. The words round it are copy:
   `languageLabel`, `(name) => ", " + name` by default.
3. **A value with no language is `language={null}`:** the label says "no language" (copy,
   `noLanguageLabel`) and the control has `lang=""`, which HTML defines as unknown. It is not guessed.
4. **`LanguageLabel`** is the label's text with its language, for a product's own label (a property
   label, a section title). `languageCode` and `languageName` are exported for one that labels a language
   in its own way, and `langOf` for one that marks text in a language itself: it gives the `lang` the fields
   give (#196).
5. **`ReadOnlyField`** is a value shown and not edited where a field would be: a label above its text,
   in a group named by the label, the text with `lang`. It is not a Tab stop: a value that cannot be changed
   here is not a control, and the plan's keyboard order passes over read-only rows. It takes `language`,
   `status` and `toggletip` as `Field` does.

### A status in the label row (#164)

6. **`status` on `Field`, `FieldLabel` and `ReadOnlyField`,** a `Status`, in the label row beside the
   `<label>`, never inside it, so it is not part of the name. It is the control's description, before the
   full tag, the unit and the hint: "Description, English", then "Shown". `FieldLabel` takes `statusId` for
   a product's control to name: a `Field` or `ChoiceField` named from a grid's label cell takes it in
   `aria-describedby`, which adds to the description the component builds (status, full tag, unit,
   message) and never replaces it. Not a Tab stop.
7. **At the row's end, floated.** It goes on the label's last line where it fits and takes a line of its
   own where it does not, at the end either way, so it never moves the label or its toggletip, never
   overflows a narrow label column, and marks line up down stacked fields. Metadata size, as the label.
   The row is a block formatting context only when it holds one. In a label | field grid's 7rem column,
   "Description · JA" and "Shown" do not fit on one line in English and do in Japanese: both were checked.

### A choice that shares the field's draft (#163)

8. **`ChoiceField`:** a single-line text whose value carries one of a few options, `{ text, choice }`,
   committed whole by `onCommit`. The choice is a `SegmentedControl` (native radios), at the field's
   height, **before** the text, so Tab reaches it (one stop, arrows) and then the text, as the plan's order
   says. Each option shows a code and is named by `accessibleName` (new on `Option`, so any segmented control
   can show a code and read a name); with `lang` on an option, the text takes it while that option is
   chosen, so an input method and spelling follow the language being typed.
9. **One draft.** The draft exists while text or choice differs from `value`. Both boundaries dash while it
   does, and "Not applied" is in both descriptions. Escape anywhere in it puts both back and keeps the
   focus; with nothing to put back it goes on, to a dialog or a panel. Enter, in the text or on a radio, or
   focus leaving the whole field, commits both as one value, once: moving between the choice and the text
   commits nothing, and a value whose answer is still coming is not sent again. Enter with nothing to commit
   goes on, to submit a dialog's form. Nothing commits on the Enter that confirms an input method's
   conversion. A press inside that leaves focus nowhere, as a click on a radio does in Safari, is not
   leaving it, and focus is put on the radio chosen; if focus is not in the field once the click is over (a
   press on the gap, or on the segment already chosen), it has left, and the draft commits.
10. **The owner decides.** `onCommit` may return a reason, at once or from a promise: the draft stays, the
    part the reason is about takes the error colour and `aria-invalid` (the text, the choice, or both: a reason
    alone is about the pair, and `{ reason, part }` names the part), the reason is under the field with its
    prefix, and it is said in a polite region; it clears when the draft changes. An answer to an entry since changed is ignored, so a late
    acceptance never clears a newer refusal. A commit that fails, by a throw or a rejected promise, applied
    nothing: the draft stays, not applied, and the next Enter or leaving sends it again; reporting the
    failure is the owner's (a throw is not swallowed). `error` says the same for a reason that arrives some
    other way, with `errorPart` for its part. A value that changes while the field has no focus takes its draft away (an undo); with focus,
    the draft stays unless it equals the new value. `draft` and `onDraftChange` let the owner hold the
    draft, so it outlives the field.
11. **Wrapping is intrinsic.** The text takes what the choice leaves, down to 8em (in its own size, so it
    follows a larger text size); below that, the choice wraps onto a line of its own above the text, at its
    start, 4px over it. No container query: the threshold follows the choice's own width, two options or
    three. 8em is a usable minimum for a name, about 15 Latin letters or 8 Japanese characters; it is a
    custom property, `--datum-choice-field-text-min`.
12. **States.** Read-only shows the chosen code as text in the choice's place, in the text's description,
    and nothing can be typed in it. Unavailable (`unavailable`, `reason`) keeps every Tab stop and says why, as an
    unavailable segment does (`0038`): each segment takes the reason, and the text gets the same tip; the
    text's box is `text.disabled` so it can be seen, as an unavailable checkbox's is. Disabled disables the
    fieldset and the text. With fewer than two options no choice is drawn and the text keeps the option's
    `lang`: a choice of one is no choice, and the plan's English-only case looks as it did.

## Options not taken

- **A `Select` for the language.** It is a menu's value, a popover away, and hides the other language; two
  or three short codes are a segmented control's job, and the choice is seen at once.
- **The choice after the text.** It reads as a unit, but the language is chosen before the text is typed,
  and the plan's keyboard order puts it first.
- **A container query for wrapping**, as the design first suggested. It needs a fixed threshold that is wrong
  for three options, and containment on the field.
- **The status straight after the label.** In a narrow column a status kept on the label's line overflows
  it; one that wraps alone sits under the label's start, and marks do not line up down a panel.
- **A read-only text area with `tabIndex={-1}`.** It keeps a control's box and role for something that cannot
  be changed, and the plan says read-only rows are not Tab stops.

## Consequences

- **Added by #228.** `ChoiceField` is for a field that commits by itself. In a dialog whose button commits, such as
  Assurance Forge's Rename Case…, the reason for it does not hold: the button is the one commit, whatever the number
  of controls. The contract now has a `SegmentedControl` above a `Field` there. A form mode of `ChoiceField` was not
  added: without its draft, its Enter, its Escape and its commit on leaving, only the layout would be left of it.
- **Added by #278.** A refusal can depend on more than the stored value: a name refused for the case as it stands
  may be allowed once the case changes elsewhere. The owner passes what its answer depends on as `question`, a
  key; when it changes, the refusal shown is withdrawn, its mark and reason go, and the same draft, still not
  applied, is sent again by the next Enter or leaving, not by itself: only the user's own commit applies a draft.
  An answer that arrives for a draft sent under an earlier key refuses nothing. The key changes for a change made
  elsewhere, never as part of the commit it answers.
  Clearing the refusal when `error` changes was not chosen: an owner that returns a reason and sets `error` in
  the same render would then send the draft twice again (#255). A controlled refusal was not chosen either: a
  key is all the owner needs to say, and it keeps the caret and the focus where a new `key` on the field did not.
- **Added by #255.** A refused draft is not sent again until it changes, or until the stored value it was refused
  against changes. It was: Enter, then leaving the field, sent the same draft twice and said its refusal twice,
  though leaving is no new decision. Enter on it still takes the key, so a dialog's form is not submitted with a
  refused field. Typing it again, even to the same words, is a new draft and is sent.
- **Changed by #255.** A refusal marked both boundaries whatever it was about, so a name a file cannot hold made
  its language look wrong too. Now only the part the reason is about takes the error colour and `aria-invalid`,
  as a date input made of several fields marks only the field in error (GOV.UK's date input). The owner says
  which, since only it knows what its reason is about; a reason that does not say is about the pair, and looks as
  before. A part not refused keeps its pending dash: the draft is still not applied. The reason is in both parts'
  descriptions, so it is heard from either. Where no choice is drawn (read-only, or one option), the text is
  the part there is. Chosen by the owner from screenshots of three options; the others were the old look, and
  only the text ever red, which points at the wrong part when the language is what was refused.
- **Added by #199.** A field can stop being editable with a draft and the focus in it, as when a panel goes
  read-only while the next object loads. The draft was then dropped without a word. Now what was typed or chosen
  and not yet sent is sent as the field stops being editable: nothing more can be typed, and the field still shows
  what it was typed for. The owner still decides, and can refuse it. A draft already refused is not sent then, nor
  one the owner gave. A value that changes in a field that is not editable takes the draft, with focus or
  without. So the owner makes the field read-only first, with the value and the `onCommit` it had, and
  shows something else in a later render. A new value in the same render leaves the draft unsent, and a new
  `onCommit` there gets it, since the field cannot tell whose it is. Waiting for the focus to leave was tried first:
  the value could change before it did. No `waiting` state was added: the rule needs none.
- **Changed by #182.** The name first had the language and not the code seen, so a voice command that says
  the code matched nothing (WCAG 2.5.3), and Chromium put a space before the comma ("Description , English").
  The name is now "Description EN, English", with the code and the language in one hidden piece, and an option
  is "EN English": its `accessibleName` is read after its label. Not checked with a screen reader yet
  (`backlog.md`).
- Assurance Forge passes its interface language's words for `languageLabel`, `noLanguageLabel`,
  `pendingLabel`, `errorLabel` and the legend; DATUM keeps no translations.
- Which languages a case offers, which value the diagram shows and when the choice shows at all stay the
  product's rules. The workbench's Case languages screen runs a plain stand-in for them.
