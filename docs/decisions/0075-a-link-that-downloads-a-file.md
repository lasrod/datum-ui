# 0075: A link that downloads a file is a real link, in the look of a button

Status: accepted (2026-12-22). Issue #338, which set the look, the states and that there is no new tab. The engineer
chose the behaviours that do not show (points 2 to 5).

## Context

Assurance Forge's Agents dialog offers a file to download as the main action of a step (lasrod/assurance-forge#1465).
`Button` has no `href`, and `ExternalLink` always opens a new tab. A button that the page follows is not a link, so
its address cannot be copied and "Save link as…" is not offered.

## Decision

1. **`DownloadLink`, a real `<a href download>`** with the button's own class, `.datum-button`, and so its variants,
   states and densities; `.datum-download-link` only takes the underline away. No target, and no external-link arrow.
2. **The file's name is required** (`fileName`). It is the `download` attribute, and the link's description, unless the
   label already says it.
3. **Unavailable, it has no address.** `href` and `download` go, so no click, middle click or menu can follow it.
   `role="link"`, `tabindex="0"` and `aria-disabled` keep what the address gave, and the reason is a button's
   ([0038](0038-unavailable-controls-say-why.md)). Without an address Enter makes no click, so the component makes one. Space
   does nothing, as on any link.
4. **No loading and no pressed state.** The browser runs the download and does not tell the page when it ends.
5. **An address is relative, or http, https, blob or the page's own scheme.** Any other, such as `javascript:` or
   `data:`, is left out with a warning in development, as `Toggletip`'s link is.

## Rejected

- **`href` on `Button`.** A button's props (`type`, `pressed`, `loading`, `disabled`) have no meaning on a link, and one
  component with two roles hides which one a screen reader hears.
- **`download` on `ExternalLink`.** It is a way out of the product, with an arrow and the words "(opens in a new tab)".
- **Keeping `href` while unavailable** and cancelling the click: the address could still be followed from the
  browser's menu.

## Consequences

- From another origin a browser may ignore `download`: the server's `Content-Disposition` names the file. The
  component cannot check this; its page says so.
- In forced colours an available link takes the system's link colour, where a button takes the button's.
- Plain HTML gets the look; an unavailable link's Enter is the page's, as the rest of a reason's behaviour is.
