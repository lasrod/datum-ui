# External link

A way out of the product to a web address, with the address as its text by default. For an object inside the
product, use a reference (`ReferenceLink`, a button); for a command, a button.

## Anatomy

- `a.datum-external-link`: a real `<a href>`, with `target="_blank"` and `rel="noopener noreferrer"`, or the
  product's own opening.
- The text: the address, or the product's words for it.
- `.datum-external-link-end`: the text's last character, in a piece that never wraps, with `data-end` on the link;
  the arrow after it is drawn by the CSS, not written in the markup (#238).
- `.datum-visually-hidden`: where it opens, after the text, in the link's name.
- `.datum-external-link-text`: in place of the link, the same text with no link, for an address that may not open.
- A `.datum-tooltip.datum-external-link-tooltip` with the address, where the text is not the address or is cut.

## States

Rest, hover, pressed and focus are the contract's [States](../component-contract.md#states); what a link shows and
what may open is its [External link](../component-contract.md#external-link) section, and why it keeps the text's
colour is [Emphasis](../component-contract.md#emphasis). Its own:

- **Rest:** the text's own colour, a 1px underline, no visited colour.
- **Hover and pressed:** a 2px underline; pressed adds `surface.pressed` behind it.
- **Focus:** the focus ring round each of its lines.
- **Not openable:** text, with no link and no disabled state.
- **Mono and breaking anywhere** (`.datum-mono`, `data-break="anywhere"`): an address that fills its lines and never
  widens what holds it.
- **Right to left:** the arrow points up and to the left.
- **Forced colours:** `LinkText` for the text and the arrow.

The External link block on the Components page shows addresses long and short, one in Japanese words, one with a
host that is not ASCII, and three that may not open; the Table's links block and the diagram workspace composition
use it in context.

## Keyboard

The native link, which is one Tab stop.

| Key | Does |
| --- | --- |
| Tab | Reaches the link; where the text is not the address, its tooltip shows the address |
| Enter | Opens it: a new tab, or the product's `onOpen` |
| Escape | Dismisses the tooltip |

Focus stays on the link when it opens. In a table cell, a link is reached as the Table's cells say
([Table](../component-contract.md#table), `decisions/0046`).

## Assistive technology

- **Role and name:** a link, named by its text and then where it opens ("… (opens in a new tab)"); the arrow is not
  read. The words are the product's, in the interface's language, round a text with
  its own `lang` (`textLanguage`).
- **Not openable:** plain text, with no role.
- **Checked so far:** in jsdom, the name, the schemes and addresses refused, punycode, the tooltip, `onOpen` on
  Enter and a middle click (`ExternalLink.test.tsx`). In Chromium, the browser checks
  (`external-link.checks.mjs`) find the link's text and hidden words, the tooltip on keyboard focus, Enter through
  `onOpen`, Escape, and the arrow's place at every width; axe runs on the Components page. No real screen reader has
  read the "(opens …)" words ([screen-reader-passes.md](../screen-reader-passes.md)); Firefox and WebKit are
  unchecked, and a path is shown percent-encoded (`docs/backlog.md`).

## Plain HTML

```html
<a class="datum-external-link datum-mono" data-break="anywhere" data-end href="https://example.org/safety/plan"
  target="_blank" rel="noopener noreferrer"
  >https://example.org/safety/pla<span class="datum-external-link-end" style="display: inline">n</span
  ><span class="datum-visually-hidden"> (opens in a new tab)</span></a
>
<span class="datum-external-link-text datum-mono" data-break="anywhere">C:\Reports\hil\run-0412.pdf</span>
```

The page checks the address before it writes an `<a>`, and a desktop shell opens it inside the click handler. The
recipe is the header of `packages/css/src/components/external-link/external-link.css`;
`packages/css/examples/vanilla.html` has links, among them one in a table.

## React

`ExternalLink`, from `@assurance-forge/datum-react`, with `externalHref` and `EXTERNAL_SCHEMES`, the check it makes:

| Prop | What it changes |
| --- | --- |
| `href` | The address as the product holds it; a link only if `externalHref` accepts it, otherwise text |
| `children` | The text, where it is not the address; the address then shows in a tooltip |
| `textLanguage` | The text's language, a BCP 47 tag, where it is not the interface's: `lang` on the text alone; `null` for none |
| `schemes` | The schemes that open, without the colon; http and https by default |
| `onOpen` | Opens the address itself, inside the click, in place of a new tab; a middle click too |
| `opensLabel` | Where it opens, read after the text (copy): "(opens in a new tab)" by default |
| `mono`, `breakAnywhere` | Monospace; breaking between any two characters, on by default when the text is the address |

```tsx
<ExternalLink href={location} mono />
<ExternalLink href={url} onOpen={openInBrowser} opensLabel="(opens in your browser)">Run report</ExternalLink>
<ExternalLink href={url} textLanguage="ja">試験結果</ExternalLink>
```

## Records

- `decisions/0060`: text in a language of its own (#196), changed by #352: `textLanguage`.
- `decisions/0046`: links in table cells (#122).
- `decisions/0045`: an external link, out of the product to an address (#121); changed by #238, the arrow with the
  last character.
- #124 a link on a diagram canvas; #123 an address in a menu note.
