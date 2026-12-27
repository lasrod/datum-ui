# 0086: Suggestions at the caret

Status: proposed (#368).

## Context

A writer needs to name a measurement point in a paragraph. The single-line field offers replacements
for a whole value. Here the writer needs to keep the words on either side of the reference.

## Decision

Keep a native textarea. The product supplies a trigger character and names with optional replacement
text. While a query is active, filter the names, announce the count and position the existing listbox
at the caret. Measure a collapsed range in a temporary copy of the text at the same width, accounting
for the textarea's scroll offset. The textarea retains focus and identifies the active option through
aria-activedescendant. Suspend matching and selection while an input method composes text.

Enter, Tab or a click replaces the trigger and query in one edit. Escape leaves them as written.
The product receives the whole value through onChange and the chosen text through onInsert.

## Rejected

A rich text editor would require serialization and a separate selection model for a plain string.
A list attached to the bottom of the field can be several lines from the word being edited.
