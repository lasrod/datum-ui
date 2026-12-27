# 0083: A dotted underline marks text for review

Status: accepted (#371).

## Context

A value in a report may be missing from the test log. It needs a second look even when it may be right.

## Decision

Keep the letters and numbers in the sentence. Dots beneath them distinguish the mark from a link's solid line and
from an insertion, even in forced colours. A static mark uses HTML `mark`. Its sentence supplies the context,
since a screen reader may read straight through a mark.

When the product supplies a short explanation, the marked text itself opens a toggletip. An inline span with
the button role takes one Tab stop. Enter, Space and click pin the text. Escape closes it with focus on the word.
The first line of a wrapped mark anchors the explanation. The word is an inline target (WCAG 2.5.8).

## Rejected

A native button creates a box that can move a phrase to the next line. A separate glyph takes up space.
A wavy line suggests a spelling error. A dashed line can look solid under a short number.
