# Radio

One choice among several, stacked, each with its label and, where it helps, a description and a toggletip; or one
choice from a long list in several groups. For a few short modes side by side, use a segmented control; for an option
that is on or off on its own, a checkbox; for a long list that need not all be seen, a select.

## Anatomy

- `.datum-radio`: the row. A `<label>` round the radio and its text where the choice is plain; a `<div>` where it has
  a description or a mark.
- The native `<input type="radio">`, its first child: the ring, with the dot drawn by its `::before`.
- `.datum-radio-label`: the `<label>`, the name alone, and a toggletip's mark after its last word, outside it
  (`toggletip.css`). The label's `::before` covers the whole row, so the row is the target.
- `.datum-radio-description`: the line or two under the label, the radio's description.
- When unavailable, the reason's description, polite region and tooltip in the row, after the label
  (`decisions/0038`).
- `.datum-radio-group`: a `<fieldset role="radiogroup">` with its legend (`.datum-field-label`, or a
  `.datum-field-label-row` with a mark), the rows and a `.datum-field-message`.
- `.datum-radio-list`: the `role="radiogroup"` of a long list, its label (`.datum-field-label`), a
  `.datum-radio-list-frame` that draws the edge lines, holding `.datum-radio-list-body.datum-scroll-area`
  (`tabindex="-1"`) with a `.datum-radio-list-group` fieldset per group, or a `.datum-radio-list-empty` sentence
  (`aria-hidden`), then a visually hidden `role="status"` that says it, and a `.datum-field-message` after the frame.

## States

Rest, hover, focus and disabled are the contract's [States](../component-contract.md#states); the radio, the choice,
the group and the list are in [Radio](../component-contract.md#radio), and the scroll area's inset in
[Geometry](../component-contract.md#geometry). Its own:

- **Chosen** (`:checked`): the ring and an 8px dot in `action.primary`, on the canvas (`decisions/0072`).
- **None chosen**: no radio checked, none looks chosen.
- **Focus**: the checkbox's ring, from `:focus-visible` or `data-focus-visible`, which the page sets while focus came
  by keyboard: WebKit drops `:focus-visible` after an arrow.
- **Unavailable** (`aria-disabled="true"`): it looks as a disabled one does, keeps its dot and its ring visible at
  3:1; its label and description are both `text.disabled`, exempt as an inactive control's text (WCAG 1.4.3); it says
  why (see [Unavailable, with a reason](unavailable-with-a-reason.md)).
- **Required** and **invalid** on a group or a list: required is said, not drawn; invalid draws the rings that can be
  chosen in `status.error`, with a prefixed message.
- **Scrolled list**: a 1px `line.divider` at its top while content is past the top, and at its bottom while there is
  more below; none where the browser has no scroll-driven animation.
- **Empty list**: one sentence the product gives, a control tall.
- **Forced colours:** the dot in the system's text colour; a disabled or unavailable one's ring, dot and text in
  `GrayText`.
- **Touch**: the description stays tight under its label; a mark's target over it is 34px tall and 48px wide, under
  DATUM's 48px in height by the owner's choice (`decisions/0072`).

The Radio block on the Components page shows unchosen, chosen, unavailable and unavailable chosen in each state,
then a group with descriptions and marks, a plain group and an invalid one. The Compositions page's "One choice
from a long list" has the list in a dialog, as it opens and filtered to nothing.

## Keyboard

Native radios with one `name`, so the keys are the browser's, as the APG's radio group pattern describes; DATUM
promises no more than they do:

| Key | Does |
| --- | --- |
| Tab | Reaches the chosen radio; with none chosen, a radio, choosing nothing |
| ← → ↑ ↓ | Move and choose; in a list, across its groups, scrolling the choice into view with its description |
| Space | Chooses the focused radio when none is chosen |

Engines differ: with none chosen, Chromium's Shift+Tab reaches the last radio and Firefox's the first; Chromium and
Firefox wrap at the ends and WebKit does not; in WebKit, with none chosen, radios separated by a (?) button are each a
Tab stop.

Nothing clears a choice. An unavailable choice stays in the order: arriving on it shows its reason, choosing it
puts the choice back and says the reason, and the first Escape closes the reason and goes no further. The contract's
[Keyboard](../component-contract.md#keyboard) table has the row.

## Assistive technology

- **Role and name:** radio, named by its label alone; the mark is beside the `<label>`. A group is a radio group named
  by its legend (by the legend's text alone where a mark follows it). A list is one radio group named by its label,
  and each of its groups a group named by its legend.
- **States:** checked; `aria-required` and `aria-invalid` on a group or a list; `aria-disabled` on an unavailable
  radio.
- **Description:** the choice's description, then an unavailable one's reason, which a press or Space also puts in a
  polite region (an arrow onto it does not); a group's or a list's message.
- **Messages:** a list filtered to nothing says its sentence in a polite region that is in the list from the start,
  once the sentence has held for a second, so typing is not read key by key. The drawn sentence is hidden from
  assistive technology and the region holds the same words, so browse mode meets it once.
- **Checked so far:** names, descriptions, groups, the keys with none chosen and across a list's groups, an
  unavailable choice, a list's message and its empty sentence's region in jsdom; in Chromium, the browser checks take Tab into a group with none
  chosen, the arrows across a list's groups, Space on an unavailable choice, the row's and the mark's targets at
  compact and touch in English and Japanese, the focus ring at the scroll area's edges, each choice the arrows reach
  shown whole, and the edge lines; in WebKit, the ring after an arrow; in Firefox, the scroll area as no Tab stop. axe
  runs on the Components and Compositions pages. No real screen reader has heard it
  ([screen-reader-passes.md](../screen-reader-passes.md)).

## Plain HTML

```html
<fieldset class="datum-radio-group" role="radiogroup">
  <legend class="datum-field-label">Show its label</legend>
  <label class="datum-radio"><input type="radio" name="place-label" value="always"><span>Always</span></label>
  <div class="datum-radio">
    <input type="radio" id="zoomed" name="place-label" value="zoomed" aria-describedby="zoomed-d">
    <span class="datum-radio-label"><label for="zoomed">When zoomed in</label></span>
    <span class="datum-radio-description" id="zoomed-d">From 1:25 000, where labels no longer overlap.</span>
  </div>
</fieldset>
```

The recipe, with a mark, a required and invalid group and the long list, is the header of
`packages/css/src/components/radio/radio.css`; `packages/css/examples/vanilla.html` has a place's label setting with a
mark and an unavailable choice.

## React

`Radio`, `RadioGroup` and `RadioList`, from `@assurance-forge/datum-react`, with `RadioChoice` and `RadioListGroup`:

| Prop | What it changes |
| --- | --- |
| `Radio`: `label`, `description`, `toggletip` | The name, the line under it, and a `Toggletip` after the label |
| `Radio`: `unavailable`, `reason` | Focusable but unavailable, and why |
| `RadioGroup`: `legend`, `showLegend`, `toggletip` | The group's name, hidden unless `showLegend`, and a mark after it |
| `RadioGroup`: `choices`, `value`, `onChange` | Each `RadioChoice`: `value`, `label`, `description`, `toggletip`, `disabled`, and `unavailable` with its reason; the chosen value, or `null` |
| `RadioGroup`: `required`, `hint`, `error`, `errorLabel`, `invalid`, `disabled` | As a segmented control's |
| `RadioList`: `label`, `hideLabel` | The list's name, shown as a field label unless hidden |
| `RadioList`: `groups`, `value`, `onChange`, `emptyLabel` | Each `RadioListGroup`: `legend` and `choices`; the sentence when none has any (copy) |
| `RadioList`: `required`, `hint`, `error`, `errorLabel`, `invalid` | As a group's |

```tsx
<RadioGroup legend="When may an agent challenge?" showLegend value={challenge} onChange={setChallenge}
  choices={[{ value: 'never', label: 'Never', description: 'Only a person raises a doubt.' }, …]} />
<RadioList className="guidelines" label="Guideline" groups={passes} value={guideline} onChange={setGuideline}
  emptyLabel={`No guideline matches “${filter}”.`} />
```

An unavailable `Radio` with no `reason` and no description warns in development. Bound a `RadioList`'s block size,
and fix it where a filter changes what it holds. In plain HTML the page does what `RadioList` does: it scrolls a
focused choice's row into view (`scrollIntoView({ block: 'nearest' })`) and marks keyboard focus with
`data-focus-visible`. It also scrolls the chosen row into view, without moving focus, when the list opens, when it sets
the choice, and when a filter is cleared; not while one is typed.

## Records

- `decisions/0072`: the radio's look, the choice with a description and a mark, the long list, the scroll area's
  inset, and mixed as a checkbox's alone (#325).
- `decisions/0056`: where a toggletip goes. `decisions/0038`: an unavailable control says why.
