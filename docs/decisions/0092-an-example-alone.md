# 0092: An example can be shown alone, in a window of its own, by a link

Status: accepted (2026-12-29). Issue #397. The workbench alone: no package changes.

## Context

A fault often shows at one window size, with one content, in one state (#377, #378). A reviewer was told how to get there.
The Components page is also taller than the image WebKit can take, so an example far down could not be photographed there.

## Decision

1. Any example can be shown alone (`view=example&example=<id>`), from a button in the bar once it is open. The pages and
   their index stay whole, for Find and for the checks.
2. It is drawn in a frame, with a size chosen by name: all the room, desktop, tablet, phone, narrow (320px) or low. What asks
   the window's size, such as a dialog, gets the one chosen. With both themes there are two frames.
3. The address holds everything: page, example, window, settings, theme, palette, density and copy. A word that is no
   option counts as absent, and an example that is not there is said to be missing. Changing a setting adds nothing to the
   browser's history. Opening the example does, so Back returns to the page.
4. An example can have settings of its own, and code to copy in React and plain HTML for what is set. Two have them to
   begin with: a header over a round block, and a dialog longer than its window. The code is written beside the example's
   words. A test checks that its HTML is whole and uses only classes that exist, and that its React imports what it draws.
5. Reset takes out the window and the settings, and keeps the theme, palette, density and copy, which belong to the workbench.
6. `shoot.mjs --example <id>` photographs one alone and runs axe on it.

## Rejected

- **A box of the chosen width in the page:** a media query and a dialog would still see the workbench's window.
- **Storybook for this:** `decisions/0002` chose a workbench of our own, and this needed few parts.
- **Settings for every example now:** most show all their states already. One gets settings when a review needs them.

## Consequences

- A frame loads the workbench again, so an example alone takes a moment longer to show than its page does to scroll there.
- The code to copy is not made from the example. When an example changes, its code is changed by hand.
