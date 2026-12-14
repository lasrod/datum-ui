# 0059 — A list, a reference and a heading among the text of a page

**Status:** accepted, 14 December 2026. The owner chose each form from screenshots. Answers issues #141, #147 and
#162. Adds to `decisions/0018`.

## Context

Assurance Forge has pages and dialogs of headings, text, fields and lists, where DATUM had only a panel's parts:

- A `ListBox` goes from edge to edge of a panel. In a padded page its labels start 12px inside the text above
  them, and the product had two rules of its own to correct that (#141).
- A `ReferenceLink` is a row's value, as high as the row. In a heading ("Details of G7") it made the line
  taller, in another weight, with gaps round it (#147).
- A `Section` collapses. The headings of parts that do not, such as a dialog's, had no form. The product set them by
  hand in five places, which had drifted apart (#162).

## Decision

1. **`inset` on a `ListBox`:** the labels start and end with the text around the list, and a row's surface reaches
   8px past them, with a control's 4px corners. The list has no padding above and below. Row height, selection edge
   and keys are unchanged. What holds the list needs at least 8px of inline padding.
2. **`inline` on a `ReferenceLink`:** the size, weight, colour and line height of its text, underlined. The line is as
   high as without it. Hovering thickens the underline. An identifier in the monospace face stays regular in a
   semibold heading: that face has one weight, and another would be a synthetic bold.
3. **`.datum-subheading`:** a section heading's size and weight (control size, semibold). Each one after the first
   has a thin rule, with 16px above the rule and 12px under it, whether the parts follow each other or each is in a
   `<section>` of its own. It is a class and no component: it
   has no behaviour, and the page picks the heading level.

## Rejected

- **The list as it was, in a page:** its labels line up with nothing else there.
- **The reference as it was, in a sentence:** larger to touch, but with gaps round it and a taller line. WCAG 2.5.8
  leaves a target in a sentence at the height of its line.
- **Subheadings told apart by space alone:** quieter, but where a part starts is harder to find.
- **The browser's own `<h3>`:** larger than the dialog's title above it.
- **A `Section` that cannot collapse** (not shown to the owner): a prop that turns off the only thing a `Section` does.

## Consequences

- The space round a subheading is made for normal flow. In a grid or a flex column the gap adds to it.
- A browser lays a button out as one box. A long inline reference wraps in that box, not as the words around it do,
  and punctuation after it can start a line, in Japanese after a short one too. A `white-space: nowrap` span round a
  short reference and its punctuation keeps them together.
- A toggletip beside a subheading is not covered.
