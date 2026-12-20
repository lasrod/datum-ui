# 0072: A radio, a choice with a description, and a long radio list across groups

Status: accepted (2026-12-20). Issue #325, raised from Assurance Forge (lasrod/assurance-forge#1397). The owner chose
the radio's look (A1), the choice's layout (B1) and the long list (C1, with E1 for an empty filter) from screenshots
of three options each, on 20 December 2026. On the same day, from screenshots again, the owner kept each description
tight under its label at touch (T2), chose an edge line on the long list only while content is scrolled past (Q1 B),
and dimmed an unavailable choice's label and description both (Q2 C). The engineer chose what does not show: the keys,
the names, the scroll area's inset as a shared rule, keyboard focus marked for WebKit, and the checkbox fix.

## Context

Assurance Forge needs one choice among several in two forms: a group whose choices each have a description and a
(?), such as when an agent may challenge, and a long list in several groups, such as the guideline a finding cites,
from the passes of a review, filtered by typing, which can start with none chosen. DATUM had the segmented control
for a few short modes side by side (0040), and no radio. The product built stand-ins on the checkbox's row.

Two defects came with them. A radio of a group with none checked matches `:indeterminate`, and the checkbox's mixed
rule (`.datum-checkbox > input:indeterminate`) drew its mark on every radio put in a checkbox's row, so a group with
nothing chosen looked chosen. And a focus ring on a control flush with a scroll area's edge was cut by the area,
which clips at its padding box.

## Decision

1. **The radio is a native `<input type="radio">`, `.datum-radio`**, drawn round in the checkbox's 16px box
   (`icon.size.small`), on the label's first line. Unchosen: a 1px `line.control` ring on `surface.canvas`; hover,
   the ring in `text.primary`. **Chosen (A1): the ring and an 8px dot, both `action.primary`, on the canvas**, not a
   filled disc. Focus is the checkbox's ring. Disabled and unavailable are the checkbox's, the unavailable ring in
   `text.disabled` (3:1). Forced colours: the dot in `CanvasText`, disabled and unavailable in `GrayText`, the ring
   kept. A radio never shows a mixed state.
   The ring is drawn from `:focus-visible` or from `data-focus-visible`, which the page sets while focus came by
   keyboard (React Aria's `useFocusRing` in React; a keydown and pointerdown listener in plain HTML): WebKit drops
   `:focus-visible` from a radio an arrow key moved to, so it would show no ring. The segmented control draws its
   ring the same way, for the same reason.
2. **A choice (B1):** the `<label>` holds the name alone. An optional description sits directly under the label,
   where the label starts, in the metadata size and line in `text.secondary`, wrapped and never cut: it is the
   radio's description (`aria-describedby`). An optional toggletip's mark follows the label's last word, outside the
   `<label>` (0056). The row's block padding is `(control height − line) / 2`, so a choice of one line is one control
   tall. The label's `::before` covers the whole row, so a press on the description, the gap or the padding chooses;
   the mark is drawn over it.
3. **The description stays tight under its label at every density, and the (?)'s target keeps to the label's line
   (T2).** Its hit area starts where the label ends (as after a checkbox's label) and runs from the row's top to where
   the description starts: the label's line and the padding over it, 26px at compact and 34px at touch. It is a list
   row wide (24px compact, 48px at touch) and stops short of the row's end. So a press on the description never opens
   it; without a description it is the row's height. It meets WCAG 2.5.8 (24 by 24 CSS px) at every density. At touch
   it is under DATUM's 48px touch minimum in height, by the owner's choice: reaching 48px would move each description
   14px down from its label, which loosens the pair and makes a group with marks taller than one without; the target
   is 48px wide, and the rest of the row, which chooses, is no hazard beside it. Its chip is 2px round the glyph with
   the ring on its edge, so neither reaches the description.
4. **An unavailable choice's label and description are both `text.disabled` (Q2 C)**, as a disabled one's are, and
   as the rest of an unavailable control reads. Like every unavailable control's text (0038), it relies on WCAG
   1.4.3's exemption for an inactive user interface component: the radio cannot be chosen, and its reason says why.
   Its ring keeps the 3:1 of 1.4.11, so where it is and that it is there stays visible. The checkbox is unchanged.
5. **A group** (`RadioGroup`) is a `<fieldset role="radiogroup">` named by its legend, a field's label, or a label row
   with a mark after it (the group then named by the legend's text alone, as a segmented control's). Required is said,
   not drawn; invalid draws the rings that can still be chosen in `status.error`, with a prefixed message under the
   choices, as a field's.
6. **Keys are the browser's**, from one `name`: one Tab stop, and the arrows move and choose. DATUM adds nothing to
   them and promises no more than they do, which differs by engine: Chromium wraps and, with none chosen, reaches the
   first radio on Tab and the last on Shift+Tab; Firefox reaches the first on Shift+Tab too; WebKit does not wrap, and
   with none chosen, radios separated by a (?) button are each a Tab stop. Arriving with none chosen chooses nothing.
   None chosen is allowed, and nothing chooses for the person. A choice cannot be cleared. An unavailable choice keeps its place in the arrows' order: arriving on
   it shows its reason and says nothing, and a press, Space or an arrow onto it is cancelled, which puts the choice
   back, as 0038 does for a segment.
7. **The long list (C1)** (`RadioList`): one element with `role="radiogroup"`, named by the list's label, holding a
   scroll area of `<fieldset>`s, one per group, every radio with the one name, so the arrows cross the groups. No
   fieldset is a radio group of its own, and no group is disabled as a whole. Each legend is drawn as a list's group
   heading (`.datum-list-heading`: metadata size, medium, `text.secondary`), 12px over each group but the first, with
   no rule between groups, and not sticky. The scroll area is no Tab stop of its own (`tabindex="-1"`): Firefox makes a
   scrolling element one, here with no name. A choice the keyboard reaches is scrolled into view whole, row and
   description (`scrollIntoView`, `block: "nearest"`), since the browser brings in the radio alone. Required and
   invalid are the group's, with the message under the list describing it.
   **Its edges (Q1 B):** a 1px `line.divider` line at the list's top while content is scrolled past the top, and at its
   bottom while there is more below, level with the content around the list, not with the scroll area's pull-out.
   Scroll-driven animation shows each over the first or last pixel of scroll; a browser without it shows none, which
   is how the list was before. The lines are the radio list's (`.datum-radio-list-frame`), not `.datum-scroll-area`'s:
   they need a box that is not pulled out, which one scroll element cannot give, and nothing else needs them yet.
   **Its block size** is the product's: bounded, as a dialog's body is, and fixed where a filter changes what it holds,
   so what follows it does not move as the filter narrows.
8. **Empty (E1):** a group with no choices is left out. When no group has any, the list shows one sentence the product
   gives ("No guideline matches “brake”."), a control tall, never a blank area. Filtering is the product's, and so is
   keeping the chosen choice in its group while it does not match, so a choice is never hidden.
9. **A scroll area whose content takes focus is inset by the ring's reach** (`.datum-scroll-area`, base.css). A focus
   ring reaches `--datum-focus-reach` past its control, the focus width and the 2px it stands off (4px). The area is
   padded by that on every side and pulled out by as much inline, so its content starts and ends with the content
   around it (the radios under a filter field), every ring stays whole at every edge, and focus moved by a key stops
   that far clear of the block edges (`scroll-padding-block`). What holds the area needs that much inline padding.
10. **Mixed is a checkbox's alone:** `.datum-checkbox > input:where([type="checkbox"]):indeterminate`, and the hover rule's
    exception likewise, so a radio placed in a checkbox's row no longer draws the mixed mark. A radio is
    `.datum-radio`, never `.datum-checkbox`.

## Rejected

- **A0, a filled accent disc with a 6px dot** (the checkbox's checked look, round, as macOS and Windows draw it): the
  heaviest mark, and the same fill as a checked checkbox, so only the shape and the mark tell a radio from a checkbox
  beside it.
- **A2, the neutral ring with an accent dot** (Carbon): the quietest, but chosen rests on the dot alone, the weakest
  at a glance in a long list.
- **B0, the checkbox's row centred in a control with a padded description 6px under it** (Assurance Forge's stand-in):
  only the label line is a target, and the gap loosens a label from its description.
- **B2, the description after the label on its line:** cut first in Japanese and at narrow widths, and the labels no
  longer form a column.
- **C0, 4px padding with the legend at control size and 8px between groups:** the radios sit 4px in from the field
  above, and the legend competes with the labels.
- **C2, a sticky group heading:** a surface over the list, which then needs scroll padding so focus is not hidden
  (2.4.11). Too much for three to six short groups.
- **E2, each empty group kept with a line of its own:** noisier than leaving it out, as `ListBox` groups do.
- **T1, a (?) 48px tall at touch, the description moved down to make room**: DATUM's touch minimum met, at the cost
  of a 14px gap between label and description at touch and groups with marks taller than groups without. The owner
  kept the description tight.
- **Q1 A, no edge** (as first built): unscrolled, the list ends in a glyph cut in half; scrolled, a cut description
  under the list's label reads as its hint. **Q1 C, a 16px fade at a clipped edge:** text and focus rings fade, and
  nothing shows where the list stops. **Q1 D, a divider box round the area:** a container inside the dialog, its
  content inset 8px off the filter field. **Q1 E, B's lines always on:** a line where nothing is cut marks nothing.
- **Q2 A, the description in `text.secondary` while the label dims** (as first built): an unavailable label dimmer
  than its own description. **Q2 B, both readable:** only the ring and the dot say unavailable, which reverses 0038's
  choice for the checkbox. **Q2 D, B on a described choice only:** two looks for one state.
- **`role="radiogroup"` on each fieldset of the list:** several radio groups for one choice, which a screen reader
  announces as separate questions.

## Consequences

- New: `Radio`, `RadioGroup`, `RadioList` and `RadioChoice`, `RadioListGroup` in `@assurance-forge/datum-react`;
  `.datum-radio`, `.datum-radio-label`, `.datum-radio-description`, `.datum-radio-group`, `.datum-radio-list` and its
  parts in `@assurance-forge/datum-css`; `--datum-focus-reach` and `.datum-scroll-area` in base.css. No token.
- Assurance Forge can drop its `.af-radio` stand-in and its override of the mixed mark.
- The scroll-area rule applies to any scroller of focusable content a product builds; existing DATUM scrollers that
  hold their own focus treatment (list, tree, table) are unchanged.
- At touch, the (?) over a description is 34px tall, under DATUM's touch minimum, as item 3 says.
- axe reports an unavailable choice's description as low contrast (`color-contrast`, serious; about 3.7:1): it
  exempts a disabled control's label, and text inside an element with `aria-disabled`, but cannot tell that a
  description belongs to an inactive control. It is exempt under 1.4.3, as item 4 says, so the workbench's axe run
  (`shoot.mjs`) leaves out that node alone, `.datum-radio:has(> input[aria-disabled="true"]) >
  .datum-radio-description`. A product that runs axe needs the same exception.
- Open: no real screen reader has heard a radio list's groups. A `role="radiogroup"` holding fieldsets is valid ARIA,
  but unverified with NVDA, JAWS and VoiceOver; if one mishandles it, the fallback is an outer `role="group"` named by
  the list's label, with the radios' one name still making one choice. The list's label is a visible field label by
  default, and `hideLabel` names it without showing it.
