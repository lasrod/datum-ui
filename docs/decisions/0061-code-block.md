# 0061 — A read-only code block

**Status:** accepted, 14 December 2026. The owner chose the look from screenshots. Answers issue #160. Uses
`decisions/0060` for its Copy.

## Context

Assurance Forge shows a command or a configuration to copy in a dialog. DATUM had no part for it, so the product drew a
`<pre>` of its own. A box that scrolls must be reachable from the keyboard (WCAG 2.1.1), and that box was not at first. The
browser's scrollbar took a third of a one-line box.

## Decision

1. **`CodeBlock`, and `.datum-code-block` on a `<pre>`:** a 1px `line.divider` box on `surface.canvas`, in mono, its label
   above it as a field's is. One line is one control tall, plus its scrollbar where the
   system gives one room.
2. **Its lines never wrap, and it scrolls sideways.** A line break in a command or a path would change what is read, and
   indentation is meaning in a configuration, which is why WCAG 1.4.10 excepts such content. It takes the width it is
   given and never gives it one.
3. **A thin scrollbar** (`scrollbar-width: thin`), with a thumb in `line.control` on no track, says that a line goes on. The
   thumb carries that at 3:1, so the box's edge does not have to and stays quiet. It is DATUM's first rule for a scrollbar
   inside a component, and is for this one: panels and tables keep the browser's.
4. **Always one Tab stop,** whether or not it scrolls. Plain HTML then needs no script, WebKit, which does not make a
   scroller focusable, is as the others, and a resize never takes the focus away. It is a `group` named by its label, not a
   `region`, which would be a landmark for each command.
5. **The focus ring is a bordered box's:** on the border, as a text area's.
6. **Copy is the product's button,** 8px under the block with its result beside it. The product owns the clipboard, what
   went wrong and the words. It copies its own string.

## Rejected

- **A filled box with Copy above it:** the text fades at the end to show that it goes on, so its last letters are hard to
  read, and the scrollbar shows only on hover or focus.
- **Copy inside the box:** it looks like a field to type in, Copy takes width from every line, and its result needs an
  empty line kept under each box.
- **A Tab stop only while it scrolls:** it needs a script, and a wider window would take the focus away.
- **Built-in Copy, colours, line numbers, a wrap switch, a height limit:** nothing has asked for them.

## Consequences

- A short command is a Tab stop that does nothing. It can still be read there by name.
- Where the system hides scrollbars until something scrolls (macOS), the cut text alone says that it goes on at rest.
- Assurance Forge's own box, its Tab stop and its ring go when it takes this.
