# 0079: A long text to read is a document block

Status: accepted (2026-12-24). Issue #339. The owner took the recommended look. Beside `decisions/0061`.

## Context

A licence text is neither prose of the product's own nor a command to copy. `CodeBlock` never wraps its lines, by decision
(`decisions/0061`), so a licence in it scrolls sideways on every line, which reading text must not do (WCAG 1.4.10).

## Decision

1. **`DocumentBlock`:** a code block's box, in the interface's face, whose lines wrap.
2. **The text stays as it was given.** Its line breaks and leading spaces are kept, no line is joined to the next, and it
   is not translated.
3. **It grows to 16 lines, then scrolls,** so the next item stays near. `maxRows` changes that; `null` takes the limit away.
   It is never taller than 60% of the window.
4. **One Tab stop, whether or not it scrolls,** as a code block is, and a `group` named by its label. With no limit it never
   scrolls and is no stop.
5. **Its own language is on the text alone** (`language`), such as English in a Japanese interface (WCAG 3.1.2).

## Rejected

- **A `wrap` prop on `CodeBlock`:** two parts with one name, and against `decisions/0061`.
- **Mono:** it keeps columns, but about 47 characters fit across a dialog, so more lines break.

## Consequences

- A text broken at 78 characters breaks again in a dialog 28rem wide. A wider dialog is the product's choice.
- A table drawn with spaces does not line up: that text is a `CodeBlock`.
