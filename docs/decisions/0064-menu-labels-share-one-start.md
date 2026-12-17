# 0064: Menu labels share one start

Status: accepted (2026-12-17). Issue #248. The owner chose the look from screenshots of four.

## Context

A menu item's icon stood before its label, so in a menu where only some items had one, a label after an icon started
24px further in than its neighbours: the icon's 16px and the 8px gap. Assurance Forge set its agent items apart with an
icon, and the ragged start read as an indent, as if they were a level down. Check marks did not have the problem: they
already take a reserved column in every item once any item in the menu can be checked.

## Decision

1. **Once any item in a menu has an icon, every label leaves its room,** so labels share one start. The room is the
   icon's size and the gap, kept as a margin before the label, so the check column, where there is one, stays first.
2. **A menu with no icon keeps none.** Most menus have no icon, and they do not change.
3. **Per menu, not per section,** so the labels of two sections still line up. A submenu is a menu of its own and
   decides for itself.
4. **In CSS alone,** with `:has()`, as the check column is: the plain HTML and `MenuItem` do not change. The icon is an
   `<svg>` that is the item's first child.

This is how WinUI's MenuFlyout (its icon placeholder), Fluent's menu list (`hasIcons`) and macOS's menus line up their
items.

## Rejected

- **Icons after the label:** labels line up, but icons do not, since the shortcut, the help mark and the submenu
  chevron are at that end too; and an icon at the start is what makes a menu quick to scan. It would also change every
  menu that has icons.
- **One column for a check or an icon, in every menu:** a menu with neither indents for nothing, and a checkable item
  with an icon cannot show both.
- **As it was:** the ragged start is the problem.

## Consequences

- A menu with one icon indents all its labels by 24px. Leave an icon off rather than add one to a single item.
- A long label can widen the menu by up to 24px, within its 24rem.
- A menu with check marks and an icon has two leading columns, so a label starts 52px in.
- A heading stays at the item's inset, as it does beside check marks.
