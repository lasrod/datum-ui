# 0066: An action on a field

Status: accepted (2026-12-17). Issue #250, from lasrod/assurance-forge#1307, #1334 and #1364. The owner chose B
plus D from screenshots of four options drawn by the interaction designer.

## Context

Assurance Forge puts a menu of commands on each language field of a description (Move to German, Swap with the
German text, Remove the English text) and on each read-only row of another language. DATUM had no place for it, so
the product drew a ghost icon-only `Button` in a second column of its own grid on the label row. Its reviews found
that the "⋯" was drawn in `text.primary`, the strongest mark in a row whose label and (?) are `text.secondary`; that
its 2px focus ring reached 4px across the field's top border and its hover fill touched it; that its menu placed
itself by window collision, so its end lined up with nothing; that, in DOM order, the "⋯" before the field was
reached before the (?) after the label, though the (?) comes first on screen; and that a menu acting on the whole
text looked the same as one acting on one field. The product also needed "Add a language…" under the fields.

## Decision

1. **An `action` slot at the label row's end,** on `Field`, `FieldLabel`, `ReadOnlyField` and `ChoiceField`, which
   holds a `FieldMenu`: an icon-only menu trigger (`.datum-field-label-action`, Lucide's ellipsis) and its `Menu`.
2. **Drawn as the toggletip's mark is over a control,** from the same properties (toggletip.css): `text.secondary` at
   rest, `text.primary` on hover, focus and open; a 24px hit area that ends on the control's top edge, under the line
   and the 4px gap, so it reaches none of the control; a chip 2px round the 16px glyph, the focus ring on the chip's
   inner edge, and the pressed chip while its menu is open. The glyph is centred on the line the label is on (`1lh`),
   so it holds on a product's tighter label line (#247). In forced colours the chip's fill is dropped, as the mark's
   is, and open keeps a 1px boundary.
3. **Order: label, (?), status, action, by construction.** The action is the row's last child, so the order seen is
   the order Tab takes: the mark, the action, the control. It is placed at the row's end, not floated: two floats to
   the same end stack in DOM order, so a status and an action as floats came out the other way round where the label
   left room for both on one line, which the designer saw in Japanese. The row keeps the hit area's width and 4px at
   its end on every line, so the label wraps before it and a status floats to just before it.
4. **Its name is made from the label as it is read:** "Actions for Description EN, English", the code and the
   language included (decisions/0051), and the menu takes the same name. The words are copy, `actionLabel`, with an
   English default, as `languageLabel` is: 「説明 EN（英語）の操作」 in Japanese. `label` replaces the whole name, for a
   label that is not text or for commands that act on more than the field. The name shows as the trigger's tooltip,
   above it, since the contract gives every icon-only control one.
5. **Its menu opens below with its end on the trigger's end,** and above where it does not fit: `placement="bottom
   end"`, set by `FieldMenu`, not by the product. In the contract this is a rule for every menu: a menu from a trigger
   at a region's inline end places its end on the trigger's end; one at the start or in running text, `bottom start`.
6. **One field and the whole text are told apart by the menu's structure and words, not by two looks.** The "⋯" menu
   holds the field's own commands first, then, after a separator, a `MenuSection` headed for the whole text
   ("Description, all languages") with the commands on it. A product with a menu on the whole text alone names its
   scope in `label` ("Actions for Description 2, all its languages").
7. **No unavailable trigger.** A field whose commands cannot run now opens its menu, where each item is unavailable
   and says why (decisions/0038); a trigger that cannot open says nothing about which command is missing.
8. **`FieldAction`, a quiet text action under a field,** for a command about it that opens something ("Add a
   language…"): `Field`'s or `ReadOnlyField`'s `after`, or plain `.datum-field-action`. A `<button>`, since it opens a
   dialog here and goes nowhere; metadata size, `text.link`, underlined on hover; its first letter on the field's edge.
   Its box is its words, so its focus ring is 1px round them, and its hit area and the room it takes reach a list row
   tall (24/32/48px), so at touch it is a large target with a ring that still fits the words. Under a field it is
   described by the field's label.

## Rejected

- **A. As it was: the product's ghost `Button` in its own grid.** Its colour, ring, fill and menu placement were each
  the product's to fix, every product again, and the order in the DOM was the grid's.
- **C. The language code as the trigger,** the issue's preferred form. Its name ("Language of Description, English")
  and its content (Remove the English text, Swap with…) disagree; every code in a panel looks pressable, though most
  fields would have nothing behind theirs; a field with no language, or not in a language, has no code to press; and
  it puts a control inside the label's line, where the code is part of the name.
- **The status and the action as two floats,** in either DOM order: one order puts them the wrong way round on
  screen, the other makes Tab disagree with what is seen.
- **A different look for a whole-text action:** a second glyph is one more thing to learn, and the scope is better
  said in words, in the menu's heading and in the trigger's name.

## Consequences

- The label row with an action keeps 28px at its end on every line: in a 7rem label column, a long label wraps a
  little sooner.
- A `ConsequencePopover` for a command that changed several fields is anchored to the group of fields, by the product,
  so it covers none of them (lasrod/assurance-forge#1334). A placement prop on it is not added here.
- Tab in an open `Menu` is unchanged here; it is filed separately.

## Later changes

- **Changed by #288.** The owner chose these from screenshots on 18 December 2026, from options the design review
  raised (Assurance Forge, lasrod/assurance-forge#1393):
  - **Scope widened (§8).** A `FieldAction` may also end a list of groups of fields and add an item to it inline
    ("Add a description" after a list of descriptions). It goes after the list, not in the last group's last field's
    `after`, where that field's label would describe it. It is a plain `<button>`, with no `aria-haspopup` or
    `aria-expanded`, described by the list's name where it has one (a heading "Descriptions"), or by nothing where its
    words name the item. Its words take an ellipsis only when it opens something ("Add a language…" opens; "Add a
    description" does not). Adding moves focus into the new item's first editable field, whose label is the
    announcement: there is no live region. A new item dismissed, by Escape or left empty, puts focus back on the
    action; a product that hides the action while an item is pending shows it again before it moves focus there.
    Removing an item moves focus to the next item's first field, else the previous one's, else the action. Where the
    list cannot grow the action is unavailable with its reason, keeping its place and its Tab stop (decisions/0038),
    not hidden: `unavailable` and `reason` on `FieldAction`, `aria-disabled` in plain HTML.
  - **Rhythm: the reach is the box (option C).** A `FieldAction`'s box is its reach, a list row tall
    (`--datum-list-row-height`), with its words in the middle, and space is measured to that box, not to the words.
    Its reach was a margin round a box of the words; it is now padding, so the box a reviewer measures is the reach,
    and neighbouring margins cannot collapse into it. Its focus ring is still 1px round the words, drawn on a box of
    their line. At the end of a list of groups the box is one group gap after the last group, and the gap after it,
    which separates the list from what follows, is larger than the gap before it by at least one step of the spacing
    scale (12px before, 16px or more after).
  - **Size: follows the labels (option B).** A `FieldAction` is set at the size of the field labels round it. The
    label, the label row and the action read one public pair, `--datum-field-label-size` and
    `--datum-field-label-line-height`, which default to the metadata size and line, so nothing changes in DATUM's
    defaults, and a product that raises its labels (Assurance Forge sets them at control size) raises its actions
    with them. The box stays one list row: at 14/20 the reach is 2px at compact.
  - Rejected: a separate list-end component (the same look, a second name to learn); hiding the action at the limit
    (a control that comes and goes says nothing about why); measuring rhythm to the words (it changes with the
    words' size, and the reach is what a person can hit); a fixed metadata size (the smallest interactive text in a
    panel whose labels are larger).

- **Changed by #309.** The label row's `action` also takes a `FieldCommand`: one command, where a field has only one
  and a menu of one would hide it behind "⋯" (Assurance Forge's "Stop citing" on a cited item,
  lasrod/assurance-forge#1412). It is §2's trigger, the same class and the same CSS, with the command's own icon in
  place of the ellipsis at the same size and stroke; so it looks as the menu's trigger does, and the owner was not
  asked to choose. It opens nothing (no `aria-haspopup`), is named by the command, shown as its tooltip above it, and
  is described by the field's label, as a `FieldAction` is. Unlike the menu's trigger (§7) it can be unavailable, with
  its reason, since there is no menu to say why. One action per row: a menu or a command. Rejected: the slot taking only
  a `FieldMenu`, so a product uses a menu of one (a command behind a press that shows nothing else, and the product's
  stop-gap); the product's own icon `Button` in the slot (drawn in `text.primary` at stroke 2, inline, about 4px low,
  and wrapping a two-word label).

- **Changed by #289.** In forced colours a text action was drawn in `ButtonText` with nothing else, so it read as
  static text where the secondary button it replaced kept a boundary. It is now drawn in `LinkText` and underlined at
  rest, as it looks outside forced colours.
