# 0070: A menu button draws Select's chevron at its end

Status: accepted (2026-12-18). Issue #281, point 4, from Assurance Forge's Problems panel. The owner chose B from
screenshots of four options in both themes, at touch density and right to left; the engineer settled which values of
`aria-haspopup` draw it, which do not show in the screenshots.

## Context

Assurance Forge put lucide's `ChevronDown` as the leading icon of the buttons that open its menus (Repair, Hidden
kinds). In the same panel a leading chevron is the mark of a section or a tree row that expands and collapses, so the
two read as one thing: a button that looks like a collapsed group. The contract had a chevron for a submenu item, at
its end, and for `Select`, at its end, and nothing for a button that opens a menu.

## Decision

1. **A button that opens a menu draws `Select`'s chevron at its end**, after its label and after its own icon: the same
   drawn mark, 7px with `stroke.active` sides in `text.secondary`, turned to point down, raised 2px (optical), and
   mirrored under `:dir(rtl)` so it still points down. 2px each side keeps the turned square's corners in its box, so
   the label's 8px gap and the end padding are measured to what is drawn.
2. **Which buttons.** `.datum-button` with `aria-haspopup="menu"`, or `"true"`, which ARIA defines as a menu and which
   React Aria's `MenuTrigger` sets. A button with `aria-haspopup="dialog"`, `"listbox"`, `"grid"` or `"tree"`, or none
   (React Aria's `DialogTrigger` sets none, so `Popover`'s trigger has none), is not a menu button and draws nothing:
   what it opens is not a list of commands. No React prop: the attributes are the whole contract, so plain HTML gets it.
3. **An icon-only trigger (⋯) draws none.** Its glyph already says "more", and its tooltip names it.
4. **The chevron does not turn while the menu is open.** The open button takes `surface.pressed`, the press held while
   its menu is, as an open menu-bar title does; on a primary button, the primary's pressed fill. In forced colours,
   where surfaces are gone, the open button has a `Highlight` boundary.
5. **States.** Unavailable or disabled, the chevron is `text.disabled`; on the primary fill it takes the label's colour,
   where `text.secondary` is not validated; loading, it goes with the label after 300 ms and the spinner is alone; in
   forced colours it is the button's text colour (`ButtonText`, `GrayText` when unavailable).
6. **A leading chevron means expanded or collapsed** (sections, tree rows) and is never a menu button's icon.
7. It is `::before`, placed last by `order`, because `::after` is the loading spinner.

## Options shown

- **A. Today: a chevron as the leading icon.** Reads as a collapsed section beside the panel's real ones.
- **B. A trailing chevron on every labelled menu button** (chosen). The common desktop and web convention (a split or
  drop-down button), the same mark as `Select` and a submenu item at the same end, and it separates "opens a list of
  commands" from "runs now" before the press.
- **C. No chevron: the label and `aria-haspopup`, with an ellipsis.** The quietest, but the difference is then only
  announced; a sighted user finds out by pressing, and an ellipsis conventionally means "asks for more before acting".
- **D. A trailing chevron on ghost (toolbar) buttons only.** A bordered secondary button that opens a menu would look
  like one that runs a command, so the rule would depend on the variant rather than on what the button does.

## Rejected

- **Turning the chevron when the menu opens.** A turned chevron is the language of expanded and collapsed; the open
  menu is already in view, and the pressed surface says which button it came from.
- **A chevron on a popover's or dialog's trigger.** Those open content to read or fill in, not commands; drawing the
  menu mark there would make the mark mean "opens something", which every button with a popover does.
- **A React prop.** The attributes already say it, and the geodata viewer has no React.

## Consequences

- Every `.datum-button` that opens a `Menu` gains a chevron with no change to its markup. A product that gave its menu
  triggers a chevron icon of its own removes it: Assurance Forge removes the leading `ChevronDown` from Repair and
  Hidden kinds.
- Not covered, and left as they are: `.datum-list-row-action` and `.datum-field-label-action` (icon-only ⋯ marks),
  the menu bar's titles (a menu bar's convention is no mark), `Submenu` items (their own chevron), `Select` (its own),
  toggletip marks (not `.datum-button`), and `StatusBarButton` (a status that opens its detail; `docs/backlog.md`).
