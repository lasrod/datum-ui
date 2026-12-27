# 0084: Strike removed text and double underline added text

Status: proposed (#370).

## Context

Before accepting a correction, a reader needs to see both readings of a sentence or a table cell. The old
value matters as much as the new one. Some screen readers skip the meaning of native change elements.

## Decision

Use HTML `del` and `ins` with the same foreground as their host. A line through the letters marks a removal.
Two continuous lines under the letters mark an insertion. These shapes survive forced colours. They take no
space in the line and add no Tab stop. The product supplies each changed run and any separator.

A localised prefix inside each element can say which change follows. Hide only that prefix visually. Keep the
actual text available to assistive technology even if the reader ignores the semantics of the element.

## Rejected

A single underline already means a link. Dots mark text for review (#371). Red and green alone lose their
distinction in forced colours. Dimming the old value makes comparison harder.
