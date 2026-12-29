# 0087: A row's kind goes under a name it does not fit beside

Status: accepted (2026-12-28). Issue #387. Chosen by the owner from screenshots of three options for the list
row and two for the narrow screen, and the exception for short codes from two more.

## Context

A list or tree row held its name and its meta (the kind, and a state such as "edited") on one line whatever the
name's length. In the Studio's outliner at 1280px a long vehicle name took five lines in the room its meta left.
In Case languages at 390px the properties took 200px or 22rem beside the diagram, which left it little room or none.

## Decision

1. **A row is one line while its name and meta fit side by side**, and looks as it did.
2. **Where they do not fit, the meta takes a line of its own under the name**, at the row's end. The name then has
   the row's width. It wraps between words, and inside one only when that word is longer than the row.
3. **What stands before the name stays with it**: an icon, a tree's toggle or a reorder grip never has a line alone.
4. **A meta of up to four characters stays beside the name**, whatever the name's length. Under it, "G1" would take a
   line for a few pixels, and the codes of a tree would not make a column. Plain HTML marks it with `data-short`;
   React sets that from the text.
5. **An option with a second line is as it was.** Its text is cut and not wrapped, so its meta stays beside it.
6. **The Case languages screen puts the diagram above the properties under 40rem of room.** Each scrolls by itself.
   The elements and their order are the same at both sides of the change, so the focus and the text being typed stay.
   The 200px dock of the stress fixture is kept where the two are side by side.

This amends `decisions/0052`, point 6: an option's meta is on its label's first line only when it fits there.

## Rejected

- **The meta always under the name.** Even to read, but each row is about twice as tall and fewer objects show.
- **The meta always beside the name**, as before: the longer the name, the less room it had.
- **The same rule for short codes.** In an argument tree in a 224px dock most codes took a line of their own, and the
  tree was 416px tall and not 376px.
- **The meta under the name whenever the name would have less than 7rem.** Short names went to two lines for nothing.
- **One pane at a time, with tabs, on the narrow screen.** Each pane has the full height, but an edit cannot be
  seen in the diagram while it is made.

## Consequences

- A tree's toggle is out of the row's flow, so that it, and the line into a row's part (`decisions/0068`), stay as
  tall as the row.
- Rows in one list can differ in height by a line. A long tree or table already measures its rows.
- A product's own content before a label, other than an icon, toggle or grip, keeps the meta beside the name.
- A panel's title still breaks inside a word that is wider than its room (`docs/backlog.md`).
