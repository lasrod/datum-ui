# 0045 — An external link, out of the product to an address

**Status:** accepted, 11 December 2026. Answers issue #121, for Assurance Forge's clickable evidence
links (lasrod/assurance-forge#1038), with that product owner's decisions of the same day: only http and
https open; no question before opening; the full address is visible before the click; a host that is not
ASCII is shown in punycode.

## Context

Assurance Forge shows where each piece of evidence is kept: a path, or a web address in a Solution's
location or written in a node's text. People want a web address to open. DATUM had `ReferenceLink`, a
button that goes to an object inside the product, and the Toggletip's one link, filtered by `safeHref`,
which admits relative addresses, `mailto:` and the page's own scheme. Neither is a way out: a reference is
not a link, and `safeHref` is too wide for text that comes from a case file, where a `file:` path or a
Windows protocol handler handed to the system is how a document could run something.

## Decision

1. **`ExternalLink`, a real `<a href>`**, and `.datum-external-link` for plain HTML. The look is the
   property panel's link: the text's own colour, an underline of 1px, 2px under the pointer and while
   pressed, the focus ring, no visited colour (it would show the case's history to whoever looks at the
   screen, and a desktop shell has none). An arrow after the text, drawn in the link's end padding, so it
   stays on the last line and is not underlined. Where the link opens is visually hidden text in its name,
   a prop with an English default ("(opens in a new tab)").
2. **`externalHref(text, schemes)` decides what is a link.** http and https by default. The scheme is read
   as written, in lower case, so `HTTPS:` is text, as Assurance Forge's export rule reads it. An http or
   https address must be absolute with `//` and a host. Refused anywhere in the text: white space, controls,
   format characters (bidi controls, zero-width characters, the soft hyphen, the byte-order mark),
   backslashes, and a user name or password before the host (`https://trusted@evil.example`). What passes is
   parsed by the browser's URL parser, and the link's `href` is the parser's serialisation, with a host that
   is not ASCII in punycode. A refused address is the same text with no link: there is no disabled link.
3. **Opening happens inside the click.** Without `onOpen`, the browser's default action opens a new tab
   with `rel="noopener noreferrer"`. With `onOpen(href, event)`, the default is prevented and the product
   opens the address itself, as a desktop shell does through the system's browser. A middle click
   (`auxclick`) goes to `onOpen` too, or a shell's webview would open it on its own. Opening after an
   `await` is blocked as a popup in WebKit, so DATUM never defers it.
4. **The address is seen before the click.** By default it is the link's text. Where the text differs, or
   the box that holds the link cuts it, a tooltip shows the address on hover and keyboard focus. A table
   cell that truncates already shows its text in the table's tooltip, so the link does not add a second.
5. **An address breaks anywhere** (`word-break: break-all`, on by default when the text is the address),
   so a long one fills its lines and never widens its container.

6. **On a diagram canvas (#124)**, an address written in a node's text is a link the product draws: a 1px
   underline in the text's own colour on every wrapped line, 2px under the pointer, its glyph boxes as its hit
   area, a plain click to open (Ctrl or ⌘ click still adds or removes the node, as on a term), a 4px move to
   pan instead, a tap or a pen without hover to select rather than open, the address in an `AnchoredTooltip`,
   and the node's context menu as the keyboard route. The rules are in the contract's Diagram canvas section.
   A plain click, not Ctrl or ⌘ click, because every other link in node text opens on a plain click, and
   DATUM's navigation gives Ctrl or ⌘ click to the selection; a modifier to open would also need a sentence
   to be found, which the products' rules forbid. Touch selects because a tap is imprecise on dense text and
   no hover has shown the address first.

## Rejected

- **A confirmation before opening.** The product owner decided against it: the click is the consent, and the
  address is visible before it.
- **The accent colour.** In a property panel and in a selected row the accent means selected.
- **The arrow as a text character (↗).** The fonts DATUM ships subset Latin, so U+2197 falls back to
  whatever face the system has; a mask follows `currentColor`, the theme and forced colours.
- **The arrow as an inline box after the text.** A browser may wrap before an atomic inline, leaving it
  alone on a line, and the link's underline would run under it.
- **Showing the path decoded.** The `href` the parser writes is the address that opens; a decoded path can
  hold characters that read as something else. A product that wants readable text passes it as the link's
  text, and the tooltip then shows the address.

## Consequences

- **Changed by #238.** The arrow was drawn out of the flow, in the link's end padding. Where an address that breaks anywhere
  ended at a line's end, Chromium and WebKit wrapped the padding alone, so the arrow stood on a line of its own, and Firefox
  wrapped the last character but drew the arrow where the line had ended, over the text. The arrow is now in the flow,
  after the last character, in a piece that never wraps: `ExternalLink` does it for a text that is a string, and plain HTML
  puts the last character in a `.datum-external-link-end` and `data-end` on the link. Narrowed a pixel at a time from
  the address's width to 120px, it is right in Chromium, Firefox and WebKit. Other children, and markup without the
  piece, keep the end padding.
  - **CSS alone was tried first:** the arrow in the flow, joined to the text by a word joiner. Chromium and Firefox keep
    the two together; WebKit breaks beside the joiner under `word-break: break-all`, as beside any other joining
    character tried, and draws bars over and under an arrow masked on an inline box.
  - **The piece says `display: inline` in its own `style` too.** A test's DOM without DATUM's styles, such as jsdom,
    reports no display for it, and the accessible-name code that testing libraries use then puts a space before the last
    character, so a product's test that finds the link by its name would fail.

- Assurance Forge can show a Solution's location as a link in Element Properties and in the evidence
  register, and route opening through its desktop shell, with one rule for what may open.
- `safeHref` stays the Toggletip's filter; its scope is a guideline link written by the product, not text
  from a document.
- The address shown is `url.href`, so a path with non-ASCII characters shows them percent-encoded unless
  the product gives readable text.
