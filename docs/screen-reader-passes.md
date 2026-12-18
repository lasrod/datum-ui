# Screen-reader passes

For the person who runs DATUM's components with a real screen reader (#63). Until a component has a pass
recorded here, all that has been checked is Chromium's accessibility tree, axe and jsdom: no one has heard it.
A component with a record in `components.json` becomes **stable** (`pnpm registry`).

## Setup

- Readers: NVDA (latest) with Firefox and with Chrome on Windows; VoiceOver with Safari on macOS. JAWS is
  welcome but not required.
- Run `pnpm dev` and open http://localhost:5180. The Components page has each component's state matrix; the
  screens (Studio, Case languages, Diagram workspace) show it composed.
- Test in English; a pass in Japanese is a separate record.
- Use the keyboard only, in focus mode first, then read the same component in browse mode (NVDA) or with
  the VO keys (VoiceOver).

## What every pass checks

1. **Name, role and state** on arrival: what is said, in what order, and whether anything is said twice.
2. **Keyboard**: the keys in the contract's keyboard table work while the reader runs, and the reader does
   not take them.
3. **Changes**: a state that changes while focus is on it (selected, expanded, checked, invalid,
   unavailable) is said once.
4. **Messages**: a live region (status, error, notice) is said once, at the right moment, and not again when
   focus moves.
5. **Browse mode**: the component reads in a sensible order, and no part is met more than once.

Write what was heard, word for word where it matters, not a verdict.

## What to listen for, by component

Taken from the open items in [backlog.md](backlog.md). A component not listed gets the five checks above.

| Component | Listen for |
| --- | --- |
| Field, Choice field | The name "Description EN, English"; the status read as the description; the refusal's polite region said once; an error that appears while the field has focus said once (#251); the field action's made name, its tooltip and the text action's description (`decisions/0066`). |
| Segmented control | The radio group's required, invalid and description (`decisions/0040`); a group named by its legend with a (?) mark in it, in browse mode. |
| Unavailable, with a reason | The reason as the description when arriving; the polite region after a press on a button, a checkbox, a segment and an item in a menu; whether an `aria-disabled` checkbox says "unavailable" twice (`decisions/0038`). |
| Select | An unavailable option's description. |
| List | A group's name and an option's description (`decisions/0048`); the option focus is given back to when items change (`decisions/0050`); the row action's made name, and finding it after the list (`decisions/0067`). |
| Tree | The swap from a row to its part on Alt+↑, and the part's name (`decisions/0068`). |
| Table | Row focus and sorting; the grid's links hint and F2 into a cell (`decisions/0045`); a list in a cell: the items counted, and `aria-current` on a reference (`decisions/0069`); long tables, which render only rows in view. |
| External link | The "(opens …)" words (`decisions/0046`). |
| Menu, Menu bar, Context menu | The bar and submenus; Tab leaving a menu (#273); a shortcut read from `aria-keyshortcuts` (#241); the row a context menu is open for (`decisions/0065`). |
| Tooltip | A tooltip that repeats its trigger's name is not read as a description (#268). |
| Toggletip, Consequence popover | Each region as it opens; a checkbox's state followed by an informing message (`decisions/0036`). |
| Notice | The announcement, and F6 into the notice (`decisions/0033`). |
| Status bar, its button and message | The button's name, the message region and a keyed repeat. |
| Time-series chart, Progress bar | The slider's value text, progress and live regions. |

## Recording a pass

1. Write the record as `docs/screen-readers/<component>-<reader>-<yyyy-mm-dd>.md` (for example
   `docs/screen-readers/list-nvda-2026-12-18.md`), from the template below. The first record also adds a row
   for the `screen-readers/` folder to the map, [README.md](README.md).
2. Add it to the component's row in [components.json](components.json):

   ```json
   "screenReaders": [
     { "reader": "NVDA 2026.4", "browser": "Firefox 146", "date": "2026-12-18", "record": "docs/screen-readers/list-nvda-2026-12-18.md" }
   ]
   ```

3. Run `pnpm registry` and `pnpm docs:check`.
4. A problem heard is filed as an issue and linked from the record. A component with an open problem keeps its
   record: the record says what was heard, not that it passed.

### Template

```markdown
# <Component>, <reader> <version>, <browser> <version>

- Date: <yyyy-mm-dd>
- System: <Windows 11 / macOS version>
- Where: <workbench page and state, or screen>
- Language: <English / Japanese>

## Heard

| Action | Said |
| --- | --- |
| Tab to … | "…" |

## Problems

- <what, and the issue it is filed as>, or "None heard."

## Not covered

- <what this pass did not try>
```
