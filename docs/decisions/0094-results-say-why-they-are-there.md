# 0094: A result says why it is there, and a long group ends with an option for more

Status: accepted (2026-12-30). Issue #422. Chosen by the interaction design of Assurance Forge's Find panel.

## Context

A result is chosen by its name, then by the words found, then by where it is. A `ListBox` item had one line under its
name, cut at the end (`decisions/0048`). A search can find hundreds, and a list draws every row it is given.

## Decision

1. **`descriptionLines={2}`** lets the line under the name be an excerpt on two lines. The name over it is then whole:
   cut, it could be read only by opening the result.
2. **`detail`** is a line after it that wraps and is never cut: which words are missing, and where the item is. The option
   is described by the excerpt and then the detail.
3. **`MarkedText`** puts what was found in `<mark>`: semibold, with a solid 1px underline, and the primary text colour in a
   secondary line. There is no fill, so a mark is not taken for a selection and shows on the selected row and in forced
   colours. Nothing is added to the text, so names and descriptions are the plain text.
4. **`count`** stands at the end of a group's heading and is part of the group's name.
5. **`more`** is the last option of its group. The arrows, Home and End reach it; it is never selected, not even in a
   list that selects as the arrows move, and typing a name passes it. Enter, Space or a click calls `onMore`.
6. **When the new rows come, the focus goes to the first of them**, also when they come later, but only if it is still on
   that option. A second press before the product renders the list again asks for nothing more.
7. **Every row is in the page.** `content-visibility` is not used: with it VoiceOver in Safari lost the names of tree rows
   (#413) and the cells of tables (#415).

## Rejected

- **A button after the list for more:** past the other groups, away from the rows it adds, and one more Tab stop.
- **Loading as the list scrolls:** the end of the list moves, and a keyboard user cannot get past it.
- **A background for marks:** it needs a new colour that must work on every surface, and forced colours remove it.
- **Dotted or double underlines:** they mean text for review (#371) and added text (`decisions/0084`).
- **Rendering only the rows in view:** Find in page and a screen reader's browse mode would miss the rest
  (`decisions/0043`). A group that asks before it grows keeps the list short.

## Consequences

- An `<option>`-like row for a command is unusual. Its words must say what it does ("Show 50 more").
- Where a reader says a row's place, such as "4 of 12", the browser counted the options in the page, `more` among them.
  The group's total is in its name. `aria-setsize` is not set: `count` is copy, such as "1,000", and not a number, and
  what readers say in groups numbered so has not been heard.
- A thousand three-line rows were measured in Chromium, production build, median of five: a longest task of about 750 ms
  to appear, against about 120 for the same page without them, most of it laying out text. An arrow, End, Home or opening
  a row stayed under 15 ms. With `content-visibility` they appeared in about 150 ms. Show 50 or so a group, then more.
