# Dialog

Modal: the work stops for a decision, focus is held inside, and returns to what opened it. An alert dialog is for a
consequence that needs a decision, such as a destructive confirmation. Prefer a popover, or undo, where work need not
stop.

## Anatomy

- `.datum-dialog-scrim`: the page receding behind it, in the canvas's colour (a `<dialog>`'s `::backdrop` without
  React).
- `.datum-dialog`: the surface every overlay shares, at most 28rem wide and as tall as the window allows.
- `.datum-dialog-content`: the `role="dialog"` or `alertdialog`, named by its title.
- `.datum-dialog-title`, a heading; `.datum-dialog-title-row` round it where a toggletip's mark follows it.
- `.datum-dialog-body`: paragraphs and what follows them, 8px apart, no wider than the dialog. Too tall for the window, it
  scrolls between the title and the actions (`decisions/0077`).
- `.datum-dialog-actions`: the buttons, at the end, the main action last; a `.datum-action-result` before them where a
  button's result is said (`decisions/0060`).

## States

Open or closed; what it holds keeps its own states. Japanese in its title and paragraphs breaks between phrases, as
[Overlays](../component-contract.md#overlays) says. In forced colours the scrim is drawn from `Canvas` and the dialog
takes the system's colours.

The Dialog block on the Components page has live dialogs (a plain one with a field, an alert dialog, one that says
what a button did) and the focus demonstration, and static dialogs: a long title, paragraphs and a checkbox, results,
subheadings, Japanese, and a table in a narrow dialog. The diagram workspace's About dialog is a tall one.

- **Scrolling:** a thin line at the top edge of the body, the bottom one or both, while content is hidden past it.
- **In a window under 30rem tall:** the whole dialog scrolls instead.
- **A scroll area of the product's own in the body** has `position: relative`; without it, hidden text in it makes the
  body scroll too (#377).

## Keyboard

| Key | Does |
| --- | --- |
| Tab, Shift+Tab | Move inside it, wrapping: focus is held in the dialog |
| ↑ ↓, PageUp, PageDown, Home, End | Scroll the body, with the focus on it: it is a Tab stop while it scrolls |
| Escape | Closes it; focus returns to what opened it. Clicking away closes only a `dialog` |
| Ctrl+Enter in a multi-line field | Does what the confirming button does; not in an alert dialog, nor where that button is `danger` (`decisions/0060`) |

Where focus starts and returns (`decisions/0055`): an alert dialog with a `danger` action starts on the first action
that is not one, any other on itself, and `initialFocus` names another start. When what opened it has gone or can no
longer take focus, `returnFocus` names where focus goes. The contract's [Keyboard](../component-contract.md#keyboard)
table has the row.

## Assistive technology

- **Role and name:** `dialog` or `alertdialog`, named by its title. A toggletip's mark after the title is in neither
  its name nor its description (`decisions/0056`).
- **Description:** its `description`, drawn first in the body, alone; a `dialog` without one has none, and an
  `alertdialog` without one is described by its body's paragraphs, without the controls in them (`decisions/0053`).
- **A body that scrolls:** a `group` with the dialog's own name, while it scrolls.
- **Live region:** what a button in it did is said in a `role="status"` beside the button, in the page from the start
  (`decisions/0060`).
- **Checked so far:** in jsdom, its name, the safe start and the held focus, the toggletip after the title, where
  focus starts and returns, and its description in each case (`Dialog.test.tsx`), and a dialog a menu bar's command
  opened (`MenuBar.test.tsx`). In Chromium, the browser checks start an alert dialog on the safe choice, keep Tab
  inside, return focus to the menu's trigger, follow focus where it starts and returns, measure the body's spacing and
  the results beside a button, and the system's colours in forced colours; and, in Firefox and WebKit too,
  scroll a tall dialog with the title and the actions in view (`disclosure-list.checks.mjs`); axe runs on the Components page. No real
  screen reader has heard it ([screen-reader-passes.md](../screen-reader-passes.md)).

## Who does what

Where a rule has failed in use, the issue shows how.

| Rule | React | Plain HTML | Failed in | Held by |
| --- | --- | --- | --- | --- |
| Its title, and a description that says enough | the page | the page | #37, #159 | "has no description by default", `Dialog.test.tsx` |
| Focus held inside, and Escape | the component | the browser, by `showModal()` | | "starts on the safe choice and keeps focus inside", `Dialog.test.tsx` |
| Focus starts on the safe action | the component | the page, `autofocus` | #125 | "an alert dialog with a danger action starts on the first action that is not one", `Dialog.test.tsx` |
| Where focus goes when the control that opened it has gone | the page names it, `returnFocus` | the page | #125, #226 | "returns focus to `returnFocus` when what opened it has gone", `Dialog.test.tsx` |
| The body is a Tab stop only while it scrolls | the component | the page | #339, #377 | `dialog.checks.mjs`, "hidden text at its end does not make it scroll" |
| Whether an action needs a dialog at all | the page | the page | | |

## Plain HTML

```html
<dialog class="datum-dialog" aria-labelledby="t" aria-describedby="d1">
  <form class="datum-dialog-content" method="dialog">
    <h2 class="datum-dialog-title" id="t">Clear all layers?</h2>
    <div class="datum-dialog-body"><p id="d1">This turns off every layer in this view.</p></div>
    <div class="datum-dialog-actions"><button class="datum-button" value="cancel" autofocus>Cancel</button>
      <button class="datum-button" data-variant="danger" value="clear">Clear</button></div>
  </form>
</dialog>
```

`showModal()` brings the focus trap, Escape and the focus's return; `autofocus` says where it starts. The recipe is
the header of `packages/css/src/components/dialog/dialog.css`; `packages/css/examples/vanilla.html` has one.

## React

`Dialog`, from `@assurance-forge/datum-react`:

| Prop | What it changes |
| --- | --- |
| `title`, `toggletip` | Its name; a toggletip's mark after the title |
| `open`, `onOpenChange` | Whether it is open |
| `actions` | Its buttons, given `close`, the main action last |
| `role` | `alertdialog` for a consequence that needs a decision: clicking away does not dismiss it |
| `description` | A sentence or two, drawn first in the body, and its description alone |
| `initialFocus`, `returnFocus` | Where focus starts; where it goes when what opened it has gone |
| `children`, `className` | The body; a class on the dialog |

```tsx
<Dialog role="alertdialog" title="Delete Target 2?" open={open} onOpenChange={setOpen}
  actions={(close) => <><Button onClick={close}>Cancel</Button><Button variant="danger" onClick={remove}>Delete</Button></>}>
  <p>It is removed from the scene and the viewport. You can undo this.</p>
</Dialog>
```

## Records

- `decisions/0077`: a dialog taller than the window (#339).
- `decisions/0060`: a result said in a dialog, and Ctrl+Enter (#156, #161).
- `decisions/0056`: a toggletip on a dialog's title (#95).
- `decisions/0055`: where a dialog's focus starts and returns (#125, #174, #226).
- `decisions/0053`: what describes a dialog (#37, #159, #175).
- `decisions/0009`: the overlays and their one surface.
- #377 a dialog's body scrolls for nothing hidden.
- #203 a dialog's body is no wider than the dialog.
