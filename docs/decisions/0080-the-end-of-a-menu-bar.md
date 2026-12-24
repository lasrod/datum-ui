# 0080: The end of a menu bar holds a standing state

Status: accepted (2026-12-24). Issue #337. The owner took the recommended look.

## Context

Assurance Forge keeps "Agents: on" in view at its menu bar's end, beside a file's name, and it opens a dialog. It was a
24px `StatusBarButton` in the product's own grid, whose size and baseline did not match the titles.

## Decision

1. **`MenuBar` has an `end`,** a region beside the `role="menubar"`, never in it: what is there is not a command, and an
   element that is no menu item may not be in a menu bar.
2. **A `StatusBarButton` there is a title's height** (24, 32 or 48px by density), and its words are the titles' size, on their
   baseline, in `text.secondary`. The region sets this, not a prop, so the size cannot be used where it does not belong.
3. **Items are 16px apart, at the end.** Where both do not fit, the region drops whole under the titles.
4. **Tab reaches it after the titles.** The arrows and letters move between titles only.
5. **The region says nothing by itself.** It has no role, no name and no live region. A product says a change in its own
   polite region.
6. **A button there that opens a dialog has `aria-haspopup="dialog"`.** `aria-expanded` is for one that shows a panel or a
   popover beside the page's work.

## Rejected

- **Text at 12px, as in the status bar:** it reads as a caption, and needs a correction to share the titles' baseline.
- **A size on `StatusBarButton`:** a second way to say where it is.

## Consequences

- The issue asked for 32, 40 and 48px. A title is a list row's height, 24, 32 and 48px, and the button follows the titles.
- With `end`, `className` goes on the row that holds both, which is what the product places.
- The status bar's 24px at every density is the status bar's own rule.
