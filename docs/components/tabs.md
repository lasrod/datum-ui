# Tabs

Switches between views of one region, such as a dock's Diagnostics, Events and Timeline, one view at a time. For a
mode or setting, use a segmented control; for moving between pages or screens, a link or a menu.

## Anatomy

- `.datum-tabs`: the `role="tablist"`, named by `aria-label`, with the rule under it.
- `.datum-tab`: each `<button role="tab">`, an optional icon, then its label.
- `.datum-tabs-bar`: where the region has controls of its own (a dock's Hide), a row round the tab list and
  `.datum-tabs-actions` at its end; the bar then owns the rule under both.
- `.datum-tab-panel`: the `role="tabpanel"` of the selected tab, a positioned scroller.

## States

Rest, hover, focus and disabled are the contract's [States](../component-contract.md#states); selected, and selected
and focused together, are the horizontal selection family's in
[Families and their active edge](../component-contract.md#families-and-their-active-edge). Its own:

- **Selected** (`aria-selected="true"`): the block-end edge and `selection.text`, with no fill.
- **Disabled** (`:disabled` or `aria-disabled="true"`): `text.disabled`, no hover.
- **Wrapped**: tabs that do not fit go whole onto another row; nothing scrolls out of sight. Labels are short so a
  narrow dock's tabs fit on one row (`decisions/0039`).
- **An action in the bar** draws its focus ring inside, as the tabs do (#73).
- **Forced colours:** a selected tab has a `Highlight` outline; selected and focused, `4px double CanvasText`.

The Tabs block on the Components page shows a tab list with a disabled tab; the Selection and focus block shows a
tab hovered, selected, focused, and selected and focused.

## Keyboard

The APG tabs pattern, with automatic activation: the list is one Tab stop.

| Key | Does |
| --- | --- |
| Tab | Reaches the selected tab, then the bar's actions, if any, then the panel |
| ← → | Move to the previous or next tab and select it, wrapping; mirrored right to left |
| Home, End | The first or last tab, and select it |

Disabled tabs are skipped. The contract's [Keyboard](../component-contract.md#keyboard) table has the row.

## Assistive technology

- **Role and name:** a tab list named by `label`; each tab named by its label; the panel named by its tab.
- **States:** `aria-selected` on each tab; the selected tab has `aria-controls` for the panel. A disabled tab is a
  disabled button.
- **Panel:** only the selected tab's panel is in the page, and it is focusable, so Tab reaches its content's start.
- **Checked so far:** the Tab stop, an arrow key that skips a disabled tab and selects, and the panel that follows,
  in jsdom; the roving index's wrap, skip, Home/End and right to left on its own (`nextIndex`, in
  `datum.test.tsx`). In Chromium, the browser checks find the Studio's dock tabs by role and name and select them,
  and axe runs on the Components page. No real screen reader has heard it
  ([screen-reader-passes.md](../screen-reader-passes.md)).

## Plain HTML

```html
<div class="datum-tabs" role="tablist" aria-label="Bottom dock">
  <button class="datum-tab" role="tab" id="tab-events" aria-selected="true" aria-controls="dock-panel">Events</button>
  <button class="datum-tab" role="tab" id="tab-timeline" aria-selected="false" tabindex="-1">Timeline</button>
</div>
<div class="datum-tab-panel" role="tabpanel" id="dock-panel" aria-labelledby="tab-events" tabindex="0">…</div>
```

The page gives the keys: the CSS draws the states only. The recipe is the header of
`packages/css/src/components/tabs/tabs.css`. `packages/css/examples/overlays.html` is a
working page, with the keys, and `vanilla-overlays.mjs` checks it in a browser.

## Who does what

| | React | Plain HTML |
| --- | --- | --- |
| The tab list's name | the page | the page |
| Short labels that say what each view is | the page | the page |
| Roles, names and states of tabs and panel | the component | the page |
| Arrows, Home and End; one Tab stop | the component | the page |
| A heading or name for what is in the panel | the page | the page |

## React

`Tabs`, from `@assurance-forge/datum-react`:

| Prop | What it changes |
| --- | --- |
| `label` | The tab list's name |
| `items` | Each tab: an `Option`'s `value`, `label`, `icon` and `disabled`, and its `panel` |
| `value`, `defaultValue`, `onChange` | The selected tab, controlled or not |
| `actions` | Controls for the whole region, at the end of the tab row; not tabs |
| `panelClassName` | A class on the panel |

An item's `accessibleName` and `unavailable` are not drawn by `Tabs`.

```tsx
<Tabs label="Bottom dock" items={[
  { value: 'diag', label: 'Diagnostics', panel: <Diagnostics /> },
  { value: 'events', label: 'Events', panel: <Events /> },
]} />
```

## Records

- `decisions/0039`: tab labels are short, so a narrow dock's tabs fit on one row (#51).
- `decisions/0022`: a workspace's dock of several views is `Tabs`, with Hide among its actions.
- `decisions/0018`: selected text is the accent at rest.
- `decisions/0007`: the block-end edge for settings and views.
- #73: an action in the tab bar draws its focus ring inside.
