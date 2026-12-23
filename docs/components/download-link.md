# Download link

A link that downloads a file, in the look of a button. For a command, use a button; for a web page, an external link.

## Anatomy

- `a.datum-button.datum-download-link`: a real `<a href download>`, with the button's `data-variant` and
  `data-icon-only`.
- An icon, before the label.
- The label: the link's accessible name.
- The file's name, visually hidden after the link: its description, where the label does not say it.
- When unavailable, a reason, a polite region and a tooltip after the link, as a [button](button.md) has
  (`decisions/0038`).

## States

Rest, hover, pressed and focus are the contract's [States](../component-contract.md#states), and the variants its
[Emphasis](../component-contract.md#emphasis): at most one primary per task group, links and buttons counted
together. Its own:

- **Unavailable** (`aria-disabled`, and no `href`): it keeps its Tab stop, and says why on hover, focus and a press.
- **Forced colours:** `LinkText`, as other links; `GrayText` when unavailable.
- **No loading, toggle or skipped disabled state:** the browser runs the download and does not say when it ends.

The Download link block on the Components page shows every state in a matrix; the diagram workspace's Connect an
agent dialog uses one in context.

## Keyboard

The native link, which is one Tab stop.

| Key | Does |
| --- | --- |
| Tab | Reaches the link, also while it is unavailable |
| Enter | Downloads the file; while unavailable, says why |
| Escape | Closes an open reason, before anything that holds the link |

## Assistive technology

- **Role and name:** a link, named by its label, or by `aria-label` when it is icon-only (required).
- **Description:** the file's name, then the reason while it is unavailable.
- **Checked so far:** jsdom (`DownloadLink.test.tsx`), the browser checks (`download-link.checks.mjs`) and axe on
  the Components page. No real screen reader has heard it.

## Plain HTML

```html
<a class="datum-button datum-download-link" href="/files/af-mcp.exe" download="af-mcp.exe" aria-describedby="af-file"
  >Download for Windows</a
>
<span class="datum-visually-hidden" id="af-file">af-mcp.exe</span>
```

The recipe, with an unavailable link, is the header of
`packages/css/src/components/download-link/download-link.css`; `packages/css/examples/vanilla.html` has one.

## React

`DownloadLink`, from `@assurance-forge/datum-react`:

| Prop | What it changes |
| --- | --- |
| `href` | The file's address: relative, http, https, blob or the page's own scheme; any other draws nothing |
| `fileName` | What the file is saved as, and the description (required) |
| `variant`, `icon`, `iconOnly` | As a button's |
| `unavailable`, `reason` | Focusable but unavailable, and why |

```tsx
<DownloadLink variant="primary" href={url} fileName="af-mcp.exe">Download for Windows</DownloadLink>
<DownloadLink href={url} fileName="af-mcp" unavailable reason="No build for this system">Download</DownloadLink>
```

From another origin the browser may ignore `fileName` and open the file instead: the server must send
`Content-Disposition: attachment` with the name.

## Records

- `decisions/0075`: a real link in the look of a button (#338).
