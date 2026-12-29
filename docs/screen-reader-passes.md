# Screen-reader passes

For the person who runs DATUM's components with a real screen reader (#63). Until a component has a pass
recorded here, all that has been checked is Chromium's accessibility tree, axe and jsdom: no one has heard it.
A component becomes **stable** when every step of its script has passed in NVDA on Windows and no reader's last
record has a failed step (`decisions/0089`).

## Setup

- Readers: NVDA (latest) with Firefox and with Chrome on Windows; VoiceOver with Safari on macOS. JAWS is
  welcome but not required.
- Run `pnpm dev` and open http://localhost:5180. The Components page has each component's state matrix; the
  screens (Studio, Case languages, Diagram workspace) show it composed. Each script's address opens its example, with
  the focus on the heading.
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

Write what was heard, word for word where it matters, then pass or fail for each step.

## What to listen for, by component

Each component has a listening script: where to find it in the workbench, the steps, what each should make a reader
say, and a Results table. They are in [screen-readers/scripts/](screen-readers/scripts/README.md), with the order to
run them in. The table below is their summary, taken from the open items in [backlog.md](backlog.md).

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

1. Copy the component's script from [screen-readers/scripts/](screen-readers/scripts/README.md), fill in its Results
   (what was said, word for word where it matters), and add the two sections of the template below at its end.
2. Save it as `docs/screen-readers/<component>-<readers>-<yyyy-mm-dd>.md`: `<component>` the registry folder (as the
   script is named), `<readers>` the readers heard, joined by `-`. For example
   `docs/screen-readers/list-nvda-2026-12-18.md`, or `docs/screen-readers/button-nvda-voiceover-2026-12-22.md` for a
   file that holds several pairs.
3. Add it to the component's row in [components.json](components.json), one entry for each reader and browser pair,
   each pointing at the record:

   ```json
   "screenReaders": [
     { "reader": "NVDA", "version": "2026.4", "browser": "Firefox 146", "platform": "Windows 11", "datum": "0.6.4",
       "date": "2026-12-18", "record": "docs/screen-readers/list-nvda-2026-12-18.md",
       "tasks": { "1": "pass", "2": "fail", "3": "not tried" } }
   ]
   ```

   `tasks` has the script's steps, each `pass`, `fail` or `not tried`; a step left out is not tried. The outcome is
   worked out from them: **fail** with any failed step, **pass** when every step passed, else **incomplete**.

4. Run `pnpm registry` and `pnpm docs:check`.
5. A problem heard is filed as an issue and linked from the record. A failed record
   stays, and keeps the component from being stable, until a later one by the same reader and browser passes.

### Template

What a record adds after the script's Results (the script already asks for the readers, browsers, system, date,
tester and language):

```markdown
## Problems

- <what, and the issue it is filed as>, or "None heard."

## Not covered

- <what this pass did not try>
```
