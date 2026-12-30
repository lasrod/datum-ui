# List

A flat list of items in one Tab stop (the WAI-ARIA listbox), either selecting the object being worked on or opening
the item focused, such as a recent file. For an expandable hierarchy, use a tree; for items with several columns, a
table; for one value of a form, a select.

## Anatomy

- `.datum-list-frame`: round the list where it has a row action, holding the list and its buttons.
- `.datum-list`: the `role="listbox"`, named by `aria-label`; a `<ul>`, or a `<div>` when it holds groups.
- `.datum-list-group`: a `role="group"` `<ul>`, named by its `.datum-list-heading`, a `role="presentation"` row.
  A heading with a count holds `.datum-list-heading-text` and `.datum-list-heading-count`.
- `.datum-list-item`: each `role="option"`, indented by `data-level`.
- Inside an item, in order: an icon, `.datum-list-item-label`, or `.datum-list-item-text` holding the label and a
  `.datum-list-item-description` and a `.datum-list-item-detail` under it, then `.datum-list-item-meta`. The icon stays on the label's
  first line, and so does the meta where it fits beside the label; else it goes under it,
  unless it has `data-short`, for a code of up to four characters (`decisions/0087`).
- `.datum-list-row-action`: the "⋯" on the selected row, a button after the list; where the pointer hovers, a second
  one with `data-hover` on the row under it.

## States

Selection, focus and the list family's active edge are the contract's [States](../component-contract.md#states) and
[Families and their active edge](../component-contract.md#families-and-their-active-edge). Which kind of list, and the
rules for its parts, are its own sections of the contract:
[A list whose items open something](../component-contract.md#a-list-whose-items-open-something),
[A list among other content](../component-contract.md#a-list-among-other-content),
[A list item with a second line, and groups](../component-contract.md#a-list-item-with-a-second-line-and-groups),
[A list of results](../component-contract.md#a-list-of-results),
[A row action](../component-contract.md#a-row-action) and [Long lists](../component-contract.md#long-lists). Its own:

- **Selected** (`aria-selected="true"`): the selected surface and text, and the edge at the inline start.
- **Action list** (`data-action`): every option `aria-selected="false"`; the focus shows the ring and no edge.
- **Pressed** (`:active`, or `data-pressed` while Enter or Space is down, in an action list): the pressed surface.
- **Manual activation** (`data-activation="manual"`): the focus ring moves along the rows and the opened one stays
  selected; a press shows the pressed surface.
- **More of a group** (`data-more`): an option in the link colour, never selected.
- **Unavailable** (`aria-disabled="true"`): skipped by the keys; when no item is available, the first holds the Tab
  stop.
- **Inset** (`data-inset`): the labels line up with a padded page's text, the rows 8px past it.
- **With a second line:** the label wraps to two lines at most, the line under it to one, each with an ellipsis. With
  `data-description-lines="2"` that line has two, and the label is never cut. Nor is a detail.
- **Context target** (`data-context-target`): a 1px outline inside the row a context menu is open for, on a row that
  is not selected; the focus ring wins over it.
- **Forced colours:** the selection is a bar on the edge, and the ring is the focus.

The List block on the Components page shows the matrix, an action list, groups, second lines, an inset list, a row a
context menu is open for, and row actions.

## A list under something that stays

`focus` and `reveal` scroll a row the least distance that shows it in its scroller, as the arrows do. They do not see
what is stuck over the rows: with a `position: sticky` search field or heading in the same scroller, the row can end
under it. Put what stays, such as a search field and the number of results, outside what scrolls, and let the list have
its own scroller under it. Where it cannot be moved, give the scroller a `scroll-padding-block-start` of its height.

Give that scroller `tabindex="-1"`: Firefox makes a scrolling element a Tab stop of its own, with no name.

In a low window, or with the page enlarged, what stays leaves the results no room. Let the panel scroll as a whole there,
by giving the results a least height:

```css
.panel { display: flex; flex-direction: column; overflow-y: auto; }
.panel-head { flex: none; }
.results { flex: 1 1 auto; min-block-size: 12rem; overflow-y: auto; }
```

The panel is then a scroller too, and has `tabindex="-1"` as well.

The first item of a group stops the scroll early enough to show a heading of one line over it, so Home and ↑ show the
heading.

## Reordering

Use `ReorderableList` from `@assurance-forge/datum-react` for short flat lists. Give it `label`, `items`, `value`,
`onChange` and `onMove(value, toIndex)`. The destination is the zero-based index **after** the move. Remove the
item by value and insert it at that index in the next render. Leave the order unchanged to refuse. Give an item
`fixed: true` to hold its position while keeping it selectable. A disabled item also holds its position.

Alt+↑ and Alt+↓ move the focused option. The buttons after the list move the selection. The grip takes the drag,
and Escape cancels. Localise `moveUpLabel`, `moveDownLabel` and `positionLabel(position, count)`. The last takes
one-based numbers including fixed rows, for example "3 of 7". In plain HTML see
`packages/css/examples/reorder.html` for a fixed start, grips, the landing line, buttons and the live region.

## Keyboard

The APG listbox, one Tab stop, with focus following selection in a selection list.

| Key | Does |
| --- | --- |
| ↑ ↓, Home, End | Move, skipping unavailable items and crossing groups; in a selection list, select |
| ↓, ↑ with nothing selected | Select the first, or the last, available item (`decisions/0049`) |
| A letter | Moves to the next item whose label starts with what is typed; a repeated letter goes to the next |
| Enter, Space (selection list) | Select the focused item if it is not selected |
| Enter, Space (action list) | Open the focused item: Enter once while held, Space on its release |
| Enter, Space (manual activation) | Choose the focused item, the selected one too: Enter once while held, Space on its release. The arrows only move |
| ↑ on the first item | With `onLeaveStart`, leaves the list for what is before it |
| Enter, Space on a group's `more` | Asks for more, once until the list is rendered again; the focus goes to the first new row |
| Shift+F10, the context-menu key | Open the focused row's own menu, with a `rowAction`; closing it goes back to the row. Else a [context menu](context-menu.md) on the row, if the product has one |
| Tab (row action) | From the list to the selected row's "⋯"; Enter opens its menu, Escape returns to it |

Enter and Space with a modifier are left alone. When the items change, the focus stays on its item, also in another
group; if the item goes, the focus goes to the item now at its place, and only when the focus was in the list
(`decisions/0050`).

## Assistive technology

- **Role and name:** a listbox named by `label`; groups named by their headings, which never take the focus.
- **Items:** an option named by its label and meta, and described by its second line and its detail. An action list's options are
  all `aria-selected="false"`.
- **axe and a second line:** axe's `label-content-name-mismatch` (serious) reports an option with a second line where it
  counts the line's words as part of the option's visible label, as it does in `vanilla.html`. WCAG 2.5.3 holds: the
  visible label is the name, and the line is its description. The line stays text, not drawn from `data-text` as a
  select option's reason and a menu item's note are (#315): it is on the page, and drawn words could not be found in
  page or copied, which costs more than the finding. A product's axe gate excludes
  `.datum-list-item[role="option"]:has(.datum-list-item-description, .datum-list-item-detail)` from that rule, for
  example with `new AxeBuilder({ page }).exclude(…)`; that selector removes the three findings in `vanilla.html` and
  nothing else.
- **Row action:** a button named for its row ("Actions for Sn1: Evidence is stale"), as its menu is; the row has
  `aria-expanded` while the menu is open. The context target is visual only. The button has
  `aria-keyshortcuts="Shift+F10"`. The option has not: the attribute is for what activates the element it is on, and
  it would be read on every row.
- **Checked so far:** in jsdom, the keys, selection and opening, groups, second lines, typeahead, focus when the items
  change and the row action (`List.test.tsx`). In Chromium, `list.checks.mjs` checks the keys, groups, typeahead,
  forced colours, the context target and the row action, and runs axe on the list, its actions and the matrix; axe runs
  on the Components page. No real screen reader has heard it ([screen-reader-passes.md](../screen-reader-passes.md)).
  Open in `docs/backlog.md`: NVDA and VoiceOver on groups, descriptions, the focus given back and the row action;
  Firefox and WebKit; the selected edge right to left, which `list.css` does not mirror yet; a shared meta column;
  sticky headings, collapsing a group and windowing.

## Plain HTML

```html
<ul class="datum-list" role="listbox" aria-label="Recent files" data-action>
  <li class="datum-list-item" role="option" aria-selected="false" tabindex="0">
    <span class="datum-list-item-label">Braking system</span>
    <span class="datum-list-item-meta">AEB-2</span>
  </li>
</ul>
```

The keys and the row action's place are the page's. Selection, second lines, groups, an inset list, the context
target and the row action are in the header of `packages/css/src/components/list/list.css`;
`packages/css/examples/vanilla.html` has a list, an inset list and a row action.

## React

`ListBox`, from `@assurance-forge/datum-react`:

| Prop | What it changes |
| --- | --- |
| `label` | The list's name |
| `items` or `groups` | The items, or groups each with an `id`, a `heading`, `items`, and a `count` and `more` if wanted |
| Item `label`, `icon`, `meta`, `description` | The name, an icon, text at the end, a second line read as the description |
| Item `detail` | A line after the description, never cut |
| `descriptionLines` | `2`: an excerpt on two lines |
| Item `level`, `disabled` | Indentation; skipped by the keys |
| `value`, `onChange` | A selection list: the selected item and the choice |
| `activation` | `"manual"`: the arrows move the focus only, and a press chooses, the selected item too |
| `onLeaveStart` | ↑ on the first available item |
| `ref` | `focus(value)` and `reveal(value)` (`ListBoxHandle`) |
| `onAction` | An action list, in place of `value`: the item opened |
| `inset` | Labels in line with a padded page's text |
| `rowAction` | A selection list's "⋯": `children` for a row's menu, `onAction`, `actionLabel` (copy), `label`, and `when` for rows with no commands |

```tsx
<ListBox label="Entities" value={selected} onChange={select}
  items={[{ value: 'ego', label: 'Ego', meta: 'vehicle' }, { value: 'p3', label: 'Pedestrian 3' }]} />
<ListBox label="Recent files" inset onAction={open} items={recent} />
```

## Records

- `decisions/0094`: a detail, an excerpt, a count and more of a group (#422).
- `decisions/0093`: a selection that waits for a press (#422).
- `decisions/0067`: a row action the list owns (#253).
- `decisions/0065`: the row a context menu is for (#252).
- `decisions/0059`: a list, a reference and a heading among the text of a page (#141).
- `decisions/0052`: choosing, typing a name, and one line for an item's icon and meta (#129, #134).
- `decisions/0050`: a list keeps its focus when its items change (#145).
- `decisions/0049`: a selection list's first arrow when nothing is selected (#140).
- `decisions/0048`: an item with a second line, and groups under headings (#136, #137).
- `decisions/0047`: a list whose items open something (#128).
- #177 a key on a control inside an item is the control's; #148 Enter selects the focused item.
