# 0077: A dialog taller than the window keeps its title and its actions in view

Status: accepted (2026-12-24). Issue #339. The owner took the recommended look; the rest does not show and is the
engineer's.

## Context

A dialog scrolled whole when it was taller than the window, so its title and its Close went out of view. The contract kept
them in view for content too wide (#203), and said nothing of content too tall. Assurance Forge's About dialog lists 80
to 290 components.

## Decision

1. **Every dialog's body scrolls between its title and its actions.** No prop asks for it: content grows where nobody
   expected it to. A dialog that fits looks as it did.
2. **A thin line, `line.divider`, shows at an edge of the body only while content is hidden past it**, as a radio list's do
   (`decisions/0072`). Where a browser has no scroll-driven animation, none shows.
3. **In a window under 30rem tall the whole dialog scrolls,** as before. Zoom makes a window low too, and a title and
   actions that keep their place would leave the body no room.
4. **While it scrolls, the body is a Tab stop,** a `group` with the dialog's own name, so a key can scroll it in every
   browser (WCAG 2.1.1). It is none while all of it shows. A body that has the focus keeps it when its content gets
   shorter, and stops being a stop when the focus leaves.
5. **Where focus starts does not change** (`decisions/0055`).

## Rejected

- **Lines always, under the title and over the actions:** two more lines in every dialog, most of which do not scroll.
- **A sticky title and sticky actions:** they lie over the content and can cover what has focus (WCAG 2.4.11).
- **A prop to ask for it:** it would be missing where it is needed.

## Consequences

- An arrow key no longer scrolls a tall dialog the moment it opens: Tab goes to the body first.
- Plain HTML gets the look from the CSS. A page whose body can be long gives it `tabindex="0"`, `role="group"` and
  `aria-labelledby` itself.
- A toggletip's mark on a dialog's title has a hit area 32px tall at touch density, where it had 40px: the body's
  scroll area starts nearer the title.
- What wraps `.datum-dialog-body` in an element of its own keeps the old behaviour.
