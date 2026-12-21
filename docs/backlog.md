# Backlog

Known gaps, found while building v0.2. Highest value first.

## Next, from the Simulation Studio pilot

- **Rewrite the pilot's adapter on `QuantityField`'s owner props** (`decisions/0017`). It should mostly
  go away, and that is what shows these props are right. It needs a new release of the tarballs.
- **Charts in a real run.** Not attempted. From reading, `TimeSeriesChart` would not fit Studio's
  telemetry: `sample` is a per-step React prop, against its ADR-0044, more than three series throws,
  it takes one unit where default plots mix units, and it has no playhead or off-screen pause.
- **`Panel`'s `<header>`** raises axe's moderate `landmark-no-duplicate-banner` in a product, where the
  panel sits in a named section. Possibly a rule quirk; a `div` would avoid it.

## Components
- The Layout family's folders (#60): the status-bar browser checks are still one section in `interact.mjs`, a single
  sequence over the status-bar button, its message, the bar and the progress bar's inline value; splitting it per
  folder means opening its pages again for each part. The Status-bar button row lists `status-bar-button.css` alone,
  although its count's rail is drawn by `progress-bar.css` and its reason by `tooltip.css`. The
  `ui-component-engineer` agent's definition still says component CSS is `packages/css/src/*.css`.
- Pages (#61): the rows that moved before the pages began have none yet: Choice field, Select, List, Tree, Table,
  External link, Code block, Progress bar, Steps, Time-series chart, Notice, Toggletip, Consequence popover, Splitter
  and rail, Workspace.
- `Dialog.test.tsx`, "a dialog that takes another's place inside a third returns to its `returnFocus`": failed once
  in a full `pnpm check` (the packages' tests run in parallel) and passed on its own and in the next two full runs. A
  timing flake, like those in #106.
- Drawn descriptions (#315): a `Select` option's `detail` that is not text is drawn as it was, and axe's
  `label-content-name-mismatch` still reports its option; only text can be drawn from `data-text`. The plain-HTML
  consumer check (`vanilla.mjs`) does not run that rule on `vanilla.html`'s select; it was run by hand. No screen
  reader has read a description held in a visually hidden element beside an `aria-hidden` drawn line; Chromium's
  accessibility tree and jsdom have.
- A `ListBox` option with a second line (#315): axe's `label-content-name-mismatch` (serious) reports it in plain HTML
  (the three Saved places in `vanilla.html`), while WCAG 2.5.3 holds: the visible label is the name, the line its
  description. Drawing the line from `data-text`, as a select's reason and a menu's note now are, was not taken: the
  line is on the page, and drawn words cannot be found in page or copied. A product's axe gate excludes
  `.datum-list-item[role="option"]:has(.datum-list-item-description)` from that rule (`docs/components/list.md`). On
  the Components page axe counts no visible text in a React `ListBox` row with a second line (its `isVisibleOnScreen`
  is false for the label; the cause is not found), so the rule does not apply to those rows there.
- The overlays' folders (#60): a menu, a menu bar's menus, a context menu and a select's list are drawn on the popover's
  surface, so `components/menu.css` needs `components/popover.css` with it, and an item's reason or help
  `components/tooltip.css`; the Menu rows list them. The Select row lists `select.css` alone, as it did before the
  split, although its list is a `.datum-popover` and its cut value a `.datum-tooltip`.
- A menu button's chevron (#281, `decisions/0070`): checked in Chromium (Playwright), forced colours emulated. Not
  decided: whether a `StatusBarButton` that opens a menu (the workbench's warning count) draws it; it draws none, as a
  status that opens its detail. No real screen reader has been run on a menu button; the mark is drawn only, and
  `aria-haspopup` already says it opens a menu.
- A `FieldAction` at a list's end (#288, `decisions/0066`): checked in Chromium (Playwright) and jsdom only. No real
  screen reader has heard the new item's label as the announcement of an add, or the action's reason; Firefox, Safari,
  forced colours on the unavailable action's focus ring and right to left are unchecked. The focus rules on add,
  dismissal and removal are the product's to keep: DATUM has no list-of-groups component, so they are proven only by
  the workbench's composition. "Left empty" removes the item when focus leaves it, and moves focus to the action only
  where focus had nowhere else to go; a Tab out of it is not undone. `vanilla.html` has no list-end example: its
  markup is in `field.css`'s header. `--datum-field-label-size` is not read by a label row's status, which stays at the
  metadata size.
- Menu mnemonics (`decisions/0073`, #333): checked in jsdom and in Chromium, WebKit and Firefox (Playwright), with
  synthetic keys: no real input method on a real keyboard, no screen reader, and the vanilla example has no mnemonic or
  its keys. The mark follows a closing ellipsis (開く…(O)) where Windows writes 開く(O)…: the owner may prefer Windows'
  order, which puts an element boundary in the item's name that jsdom reads as a space. A mnemonic does not run its
  item; whether a unique one should, as on Windows, is open. The F10 binding is the product's and is not shown in the
  workbench.
- Radio and radio list (`decisions/0072`, #325): checked in jsdom and in Chromium (Playwright), with one check each in
  WebKit (the ring after an arrow) and Firefox (the list's scroll area as no Tab stop); no screen reader has heard a
  list's groups or a choice's description, and a `role="radiogroup"` holding fieldsets is unverified (the fallback
  is an outer `role="group"`). Safari's and Firefox's edge lines, WebKit's Tab stops between (?)s and right to left are
  unlooked-at; forced colours were not emulated. axe cannot tell an unavailable choice's description belongs to an
  inactive control (1.4.3 exempt). A `RadioList` does not windowed-render: a list of hundreds renders every row. The
  (?)'s popover in `vanilla.html` is placed under its hit area, not from the glyph as React's is.
- A table row that is unavailable (`decisions/0071`, #298): checked in jsdom and in Chromium (Playwright), forced
  colours emulated. No screen reader has heard the row's description or the reason said on Enter; Firefox, Safari and
  right to left are unlooked-at. A row that becomes unavailable while it has focus does not say so, as a control does
  (#288). The reason's tooltip opens on keyboard focus after 300 ms, where a control's opens at once.
- A list in a table cell (`decisions/0069`, #261): checked in Chromium
  (Playwright), forced colours unemulated for the edge, and jsdom; no real screen reader has counted the items or read
  `aria-current` on a reference, and Firefox, Safari and right to left are unlooked-at. At touch density the items keep
  the text's rhythm (20px references, 4px apart), meeting WCAG 2.5.8 by spacing only. The row's accessible name still
  holds every item; a shorter one (the row header, the rest as a description) was raised in #261 and is not built.
  A long reference (#330): stacking and the cut column are measured in Chromium, WebKit and Firefox, left to right
  only; the measurement right to left is in the code, unchecked. A stacked reference wider than the whole list still
  breaks where it must. The tooltip now shows when only a cut reference is cut, unchecked by a test.
- Diagram canvas selection (#290, `decisions/0023`): the workbench's `DiagramCanvas` has no selectable or hovered
  connector, no solid shape and no corner badge, so the selected connector's 2.5px line, the solid shape's line outside
  and the badge's halo are the contract's only, drawn by no DATUM specimen and measured by no check. Its 2px outline on
  a small selected shape is drawn in forced colours only (its one mode without a selection fill); both forced-colours
  rules are measured at a device pixel ratio of 1 only. Assurance Forge has to replace its choice's 2px ring with the
  1px `selection.indicator` line 1px outside the diamond, and add the 1px halo to its problem mark; its connector
  weights and its exported viewer's 2px outline already match. Alt+↑ to a connector on the workbench canvas stays
  open (below).
- Tree row's part (`decisions/0068`, #257): checked in Chromium (Playwright), its forced-colours emulation and jsdom only.
  No real screen reader has heard the swap from row to part (a new element focused) or its name; speech input is
  unchecked, and axe's `label-content-name-mismatch` on the element standing for the part is accepted, not solved.
  Firefox, Safari, Windows High Contrast and right to left are unlooked-at. The workbench's `DiagramCanvas` takes no
  Alt+↑ and draws no connector ring; the contract's connector band, its arrowhead wider than the band's inner gap (the
  band touches it), and rings and the selection outline not snapped to device pixels (#142) are open. Discovery of
  Alt+↑ is the product's menu (Select Line with its shortcut); the tree sets no `aria-keyshortcuts`.
- Row action (`decisions/0067`, #253): checked in Chromium (Playwright) and jsdom only; no real screen reader has read
  the action's made name or found it after the list, and Firefox, Safari, a real touch screen (only Chromium's media
  emulation and the unit test's stand-in) and right to left are unchecked. The list is placed by measuring, not CSS
  anchor positioning; a windowed `ListBox` would need the selected row rendered. Only a selection list takes it. The
  Diagram workspace's fixture has one problem, so the pointer's action is shown in the List block, not there.
  Assurance Forge's (?) inside a problem row still has to move into the menu or the details.
- The row a context menu is open for (`decisions/0065`, #252): only a list's option and a tree's item are marked;
  a `Table` row a menu is opened on is not (the hook looks for `option` and `treeitem`). The vanilla example has
  no context menu, so the plain-HTML recipe (list.css) is not shown working there. A row drawn again while the
  menu is open loses the mark. Checked in Chromium and its forced-colours emulation only; no real screen reader,
  Firefox, Safari or Windows High Contrast.
- Field action (`decisions/0066`, #250): no real screen reader has read the trigger's made name, its tooltip or the
  text action's description; only Chromium was measured, Firefox and WebKit(GTK) unchecked. The made name takes the
  label's text from its React children, so a label that is not text needs `label`, and a `FieldMenu` with no name warns in development. `ConsequencePopover` still has no
  `placement` or `avoid` (the issue's first comment): a product anchors it to the group of fields itself. In the
  case-languages screen "Add a language…" is described by the last field's label, which names one language, though it
  adds to the whole text; a product may prefer to describe it by the group's heading.
- The `blue` palette (`decisions/0063`): chart series 1 is also blue, 10.9 from the accent in light (OKLab distance × 100). Look
  at a chart beside a selected item and a progress bar before a product in `blue` has charts.
- External link, menu note and links in Table cells (`decisions/0045`, `0046`; #121 to #124): only Chromium
  was measured, and only its accessibility tree read; no real screen reader (NVDA, JAWS, VoiceOver) has read
  the link's "(opens …)" words, the grid's links hint or F2 into a cell. Firefox and WebKit unchecked,
  including WebKitGTK, where the glyph's mask and `1lh` need a look. A path is shown percent-encoded
  (`/%E3%83%91…`), as the browser serialises it, which is exact but unreadable for a Japanese path; a
  decoded display that still shows every byte that differs would need a rule of its own. No length cap: a
  very long address wraps in full. The vanilla example's Table link has `tabindex="-1"` but no script for
  F2 or Escape; the geodata viewer would need its own. In the Diagram workspace composition at touch
  density the evidence register is shorter than a row with its heading, so the focused row sits under the
  sticky head; a composition matter, not the Table's.
- Multi-line field (`decisions/0042`): keeping the caret in view while a box grows inside a dock that
  scrolls (the browser scrolls the box, not always the dock); scroll chaining at the box's end, where a
  wheel passes to the dock; WebKitGTK (the geodata viewer's and Tauri's Linux WebView) and Firefox before
  152 without `field-sizing`; 400% zoom and a 320px reflow with a capped box; a real screen reader's
  reading of the box and its hint. Only Chromium was measured. The Translation screen's segment editor
  sets its own size over the shared text area (two lines, a 4px inset, a vertical grip): move it onto
  `Field multiline`, or record why a table cell differs. A standalone `input.datum-input` (no group) has
  no invalid or disabled box, as a text area now has.
- A Japanese field label with no break between its words, wider than its container, can leave its mark on
  a line of its own: Chromium breaks before the mark as it wraps the label's run as a last resort
  (`decisions/0042`, item 7). A section's title line may share it. A grid whose label column is
  `min-content` never narrows below such a label.
- Segmented control with no value (`decisions/0040`): a real screen reader's reading of the radio
  group's required, invalid and description (NVDA, JAWS, VoiceOver; only Chromium's tree was read), and
  Firefox and Safari. Assurance Forge's Use pattern… dialog moves from `value=''` to `value={null}`,
  `required` and `aria-describedby`, and drops any box it drew. Every segmented control gained a box: on
  the Studio screen that is eight more boxes, four of them in the workbench chrome; judge
  the cumulative border count there with the owner if it reads heavy.
- Menu bar: access keys (Alt+F), if a product needs them, and a way to keep the bar exposed to
  assistive technology while a menu is open (`decisions/0025`). An `unavailable` option in a
  `MenuSection` with `selection` would still change the selection.
- Menu bar and toolbar: the one Tab stop is set on the DOM in an effect, so a title or button mounted
  without its bar rendering again can leave the bar with none until it does. Hold the stop in state.
- Stacked dock views (`decisions/0024`): a default size for a view from CSS, as docks have
  `--datum-workspace-start-default`; today a product passes `layout.viewSize`.
- Toggletip and consequence popover (`decisions/0036`): a real screen reader's reading of each region
  (NVDA, JAWS, VoiceOver), and of a checkbox's state followed by an informing message; right to left in a
  browser; Firefox, Safari and a Tauri window's F6; touch and a pen. A checkbox's mark sits after the
  label's box, so beside a label that wraps it is not after the last word. The menu help's tooltip is hidden
  from assistive technology while the menu is open (React Aria's menu hides what is outside it); its
  description carries the text. A focused field-label mark's ring reaches 2px over the field's top edge.
  Assurance Forge's standing hints and notes are not yet moved behind marks.
- Consequence popover inside its region (`decisions/0036`, D15 and D16, #53): a toggletip keeps React
  Aria's window bound, so beside a mark at a dock's end its text can cross into the next dock; a region
  narrower than a popover's widest button lets it cross, starting at the region's start; right to left is
  untested in a browser; in `vanilla.html` the region is named per page, since an `@position-try` rule
  cannot take the anchor's region from the element. In plain HTML the window fallbacks end 8px inside the
  region's end rather than starting under the control (Chromium 149 tried no more than five fallbacks), and
  where nothing fits the browser keeps the first position, not the side with more room; while its control
  moves, the browser may keep its last position or go back below (Chromium did each on different
  machines), so only the React component keeps its side. No screen in the
  workbench has a consequence in a centre's bar above a bottom dock, so D16's case is shown by the Components
  specimen, not a composition.
- A toggletip after a label that wraps goes to a line of its own in a property label, a field's label line
  and a checkbox's group: a word joiner cannot hold it, since a browser may wrap before any inline-block
  (CSS Text 3, 5.1). A section's title line keeps it with the last word by not wrapping the line and
  letting the title in it wrap (`decisions/0041`); the other hosts need their label text in an element of
  its own to do the same. Section (`decisions/0041`): Assurance Forge's Pattern Properties is not in the
  workbench, so its Parameters section is not shown with a mark here; Firefox and Safari, a real screen
  reader, and the browser's own find in page opening a closed section are not checked.
- A mark over a control (#242, #247): the hang comes from `1lh`, measured only in Chromium; Firefox (120+) and
  Safari (16.4+) have the unit but were not measured. A segmented control's group named by `aria-labelledby` on
  its legend's text was read in Chromium's accessibility tree only, by no real screen reader, nor how browse mode
  reads the legend with a mark in it. `QuantityField` takes no `status` as `Field` does; none was asked for.
- A toggletip mark is `position: relative` with `isolation: isolate` (its chip and glyph are absolute
  pseudo-elements), so Chromium overlap-tests it against composited canvases and squashes it, with
  positioned content after it, into a layer whose text loses LCD (subpixel) antialiasing. Seen in the 2x
  captures once the Studio's "Requested behaviour" gained a mark (#56): the Controller choice under it
  ("pending"), and the enlarged telemetry dock with the capture's own `will-change` promotion. The 1x
  screens keep LCD text. Drawing the chip and glyph in a one-cell grid, with nothing positioned, as the
  section header does (`decisions/0041`), would end it for every host; the baselines show the grayscale
  text until then. The 2x outliner baseline also predates the "Show hidden entities" mark, within tolerance.
- Status bar (`decisions/0037`), the owner's calls: at 0 a status-bar button's bare 48px rail can read
  as a dash between the label and the count, at 1x in light; an end mark on the rail would need a choice.
  Open and focused, the edge touches the ring, as a focused tab's does; a 1px gap would separate them, for
  the whole selection family or not at all. Pressed keeps a surface that barely differs from hover's in
  light (both change the line). `aria-controls` on a button that opens a panel, once a panel has a stable
  id: the workbench's docks have none.
- Status bar, the rest: a button whose own label is longer than the bar wraps at the
  metadata line height, so that row is not a multiple of 24px. An `info` tone, and a busy (indeterminate) track,
  if a product needs them. Assurance Forge's four status-bar buttons and `StatusAction` are not yet
  moved. To check: NVDA and VoiceOver on the button's name, the message region and a keyed repeat;
  Firefox and Safari (`align-content` centres a plain item in its 24px row only from Firefox 125 and
  Safari 17.4); a touch device; Windows' own contrast themes; and right to left beyond a mirrored page in
  Chromium.
- Context menu (`decisions/0028`): a long press on iOS, which sends no `contextmenu` event, and the
  Studio's outliner and viewport, which do not use it yet. A menu where every item is unavailable for one
  reason repeats it on each item; a product may want it said once.
- Panels in the Translation tool: resizing and rails are only in the Studio so far. It could be a
  `Workspace` with an end dock.
- `Workspace` in Simulation Studio and Assurance Forge (`decisions/0022` lists what Studio changes).
  Not yet in either product.
- Remember panel sizes between sessions. They reset on reload, which keeps screenshots repeatable;
  a product would persist them.
- Windowed `Tree` and `Table` (`decisions/0043`): WebKit (Safari, Tauri on macOS) has no scroll anchoring,
  so a wrapped row measured just above the view while scrolling up moves the rows in view by the
  difference, once; a manual correction there would double Chromium's. Not checked in WebKit or Firefox,
  nor with a real screen reader (NVDA, JAWS, VoiceOver). `ListBox` and `Select` lists are not windowed.
  Find in page and browse mode reach only rendered rows (`windowFrom={Infinity}` opts out); a find that
  searched the row list and rendered its hits, as an in-list filter, is not built.
  `interact.mjs` holds the tree to the 50 ms budget in the development build, but the table only to
  100 ms there (its End measured up to 47 ms alone, 83 ms within a full accept run, so that bound has
  little margin); a check against the production build would hold both.
- Tree: multiple selection, drag and drop, renaming in the row. A context menu works on it through
  `useContextMenu`, below the focused row from the keyboard, but no screen wires one yet.
- Table (`decisions/0029`): multiple selection,
  resizing and reordering columns, a cell that holds a control and → into the cells, editing a cell,
  typeahead on the row-header column, disabled rows, a loading state, truncating at the start or middle
  of a path. The Studio's `.scr-table`s wait on a cell that holds a control. To check: NVDA and
  VoiceOver on row focus and on sorting, WebKit, and right to left beyond the selected edge.
- Slider/range, empty and error states.
- Notice (`decisions/0033`): its shadow over a 3D viewport and in dark, where it is faint; a region
  that cycles with F6 among the workspace's regions, not only into the notice. To check: NVDA and
  VoiceOver on the announcement, F6 in a browser window and in a desktop shell, Firefox and WebKit.
- Select (`decisions/0032`): a searchable combobox and multiple selection, if a product needs them;
  windowing for hundreds of options; the cut value's tooltip on touch (the open list shows the name
  whole). To check: NVDA and VoiceOver on an unavailable option's description, Firefox and WebKit.
- Icon component and SVG sprite for Lucide (`decisions/0004`).
- Charts: a table view for recorded (not live) runs, once the data table exists; min/max
  decimation for long windows; an event/marker lane on the time axis (scenario events,
  collisions); right-to-left time axis if a consumer needs it (`decisions/0006`).
- ListBox second line and groups (`decisions/0048`): sticky headings in a long grouped list,
  collapsing a group, windowing a long `ListBox`. To check: NVDA and VoiceOver on a group's name and an option's description,
  Firefox and WebKit.
- ListBox selection keys (#140, `decisions/0049`): a selection list moves and selects on an arrow, Home or
  End held with Shift, Ctrl, Alt or ⌘, and prevents the key's default, where an action list leaves those
  chords alone (`decisions/0047`); with nothing selected, Shift+Down now also acts as Home. With nothing
  selected, Down is mapped from `value`, so a product whose `onChange` stores the value late, or refuses
  it, sees each Down select the first item again.
- List items (`decisions/0052`): a list whose items' metas differ in width gives each label a different
  width, and a label that wraps squeezes its meta to its longest word; a shared or reserved meta column is
  still to be designed (#134). A selected table row in forced colours still has an outline, as the focus
  has; the list's bar may suit it.
- ListBox focus when its items change (#145, `decisions/0050`): checked in Chromium (Playwright) and jsdom
  only; Firefox and WebKit unchecked, and no screen reader has read the option the focus is given back to.
  A focused item that becomes unavailable in place keeps the focus, but an action list's Tab stop and the
  arrows go to the first available item, so they part from the focus (as before #145); an item that becomes
  unavailable as it is drawn again under another group is treated as gone, and the focus moves to the
  nearest available item. One rule for both is still to choose. When the last available item goes (an
  empty or all-unavailable list), the focus stays on `<body>`: the product moves it, and ListBox has no
  callback to say so; add one if a product needs it.

## Known defects
- **Radio list edge lines in WebKit (#63):** WebKit leaves the scroll timeline the list names through `timeline-scope`
  unresolved, so the 1px lines at a scrolling list's edges never show there; the list scrolls with neither line.
  A known failure of `interact.mjs` in WebKit. A timeline WebKit resolves (the lines inside the scroller, with
  `scroll()`) would need the lines redrawn and their geometry checked again.
- **Focus ring after a context menu in Firefox (#63):** Firefox draws no `:focus-visible` on a row focused after a
  pointer press, nor on the menu item Shift+F10 then focuses, nor on the row Escape gives the focus back to, where
  Chromium draws all three. A person who clicks a list or tree row and opens its menu by key sees no ring in Firefox.
  Known failures of `interact.mjs` in Firefox. A fix draws the ring from the input's modality as well
  (`data-focus-visible`, as the radio and segmented control do for WebKit) in the menu, the list and the tree.
- **Numbers in other text, right to left (#63):** a quantity's value and input and a chart's values are left-to-right
  isolates (decisions/0074), so a sign and digit groups keep their order. A number drawn as plain text elsewhere is
  not: a table cell such as "1 280" on the Components page has its groups reordered in a right-to-left page. The same
  isolate on a numeric table cell, and a check that walks every page for a reordered number, would cover it.
- **Primary pressed state:** it looks almost the same as hover (`color-mix` derived); it
  should get its own token or a clearer step.

- **Long names in a list row:** a name wraps, but the kind and state stay beside it, so a very
  long name in the stress fixture wraps into a narrow column.
- **Section open state** does not survive a tier change: the region remounts. Keep it in the
  model when the inspector moves to a product.
- **Tab panels** always take a Tab stop, even when they hold focusable content.
- **Comparison stages** repeat landmark names in Both mode (axe `landmark-unique`,
  best-practice only).
- **Geodata viewer:** the selected area is named in its readout, but not on the map, and its
  overlays have a border where the Studio's camera dock has none. Settle one overlay rule.

- **Playback strip at 1024 and touch:** Speed wraps to a second row, which costs viewport
  height. Everything stays visible. Shorter labels or an overflow menu would give it back.

- **Unavailable controls that say why (`decisions/0038`), what stays open:** a tap is a click in the
  tests, and no touch device was used, so a tap pinning the reason and a tap outside closing it are
  unproven on one. No screen reader was run: NVDA, JAWS and VoiceOver on the description when arriving,
  on the polite region after a press (a button's, a checkbox's, a segment's, and the one inside a menu's
  popover), and on whether a press on an `aria-disabled` checkbox says "unavailable" twice. Firefox and
  Safari. A checkbox's reason is centred under its row, so a long one reaches before the row's start
  and, near the window's start edge, is held 12px inside the window and no longer centred: start-aligned
  under a checkbox would need a choice. `Tooltip` and the menus still meet a focus ring at 4px; only the
  reason tip stands 8px clear of one. `Select`'s unavailable option keeps its line, on purpose. Plain HTML has no shared script for
  the timing and the one-open rule: each page writes its own, as `vanilla.html` does.
- **Unavailable controls, the label's contrast (`decisions/0038`):** the boundary is now 3:1 or more, but
  the label and the mark stay `text.disabled` (3.78:1 dark, 3.67:1 light), resting on the
  inactive-component exemption of WCAG 1.4.3, which is arguable for a control that answers a press.
- **`AnchoredTooltip` with `useAnchoredTooltip`, Escape inside a dialog:** the hook closes on any key
  from a listener on the document, and the tooltip's own Escape listener is on the document too, added
  later. React can take the second away between the two, so Escape may go on to a dialog that holds a
  canvas with defined terms. The reason tip had the same fault and now listens on the window. Not
  reproduced for a canvas term, since no screen puts one in a dialog. There its tooltip would also be
  inert, so the pointer could not rest on it: `Tooltip` got `data-react-aria-top-layer` for that, and
  `AnchoredTooltip` did not, because beside an open menu it would put a menu item's tip in the
  accessibility tree.
- **Workbench, 1024px:** the Status-bar button block's state matrix does not shrink, so the Components
  page scrolls sideways by 87px. Seen while checking, not caused by the reasons.
- **`Tooltip` stands down only for its direct child:** an unavailable button with a reason inside a
  wrapper inside a `Tooltip` would open both. Nothing does this yet.
- **`vanilla.html` at 320px:** its start panel is partly outside the window, which is the example
  page's layout and not a component's. The reason tip is held inside the window by the page's script.
- **Screen reader noise in browse mode:** a property row meets its name three times, and `Subject`
  focuses a generic span where the heading would say "heading level 2".

- **A panel title breaks inside a word** when its dock is narrow ("Navigat/or"): `.datum-panel-title`
  has `overflow-wrap: anywhere` for identifiers, which also splits ordinary words. Seen in the Workspace
  examples at their minimum before their demonstration sizes were raised.
- **A side seam's hit area at touch** reaches 8px into the start of the bottom dock's first tab when the
  bottom dock runs between the side docks: the tab row's inset is 0 at touch. It was so before
  `Workspace`; the touch check tests only the vertical overlap.
- **A dock header's first control loses the top of its focus ring at compact density:** the Problems dock's
  Hide button is flush with the dock's top, `.datum-workspace-dock` has `overflow: hidden`
  (`packages/css/src/components/workspace/workspace.css`), and `--_seam-clear` is 0 at compact, so the ring's top edge is clipped.
  It was so before #54.
- **A short narrow workspace with a tall view, in a host with padding at its end** (#154): scrolled to the
  end, the dock sits on the host's edge without that padding (the Workspace examples' 8px). The workspace
  keeps `block-size: 100%`, so its tracks overflow its box, and a scroller adds its end padding after its
  children's boxes, not after what overflows them. A growing box (`min-block-size: 100%`) would keep the
  padding but breaks a host that sizes the workspace in a `1fr` grid row (`decisions/0022` item 7), and
  `block-size: max-content` works in Chromium and WebKit but not Firefox. Seen only in the examples; the
  Studio's bars follow the workspace, and Assurance Forge's host is a grid. Stacked views left stacked in
  this state (plain HTML only: React shows tabs below the wide tier) keep the dock at its floor and,
  one above another, scroll inside it.
- **Diagram workspace in Japanese:** the docks' Hide and Show buttons read "Hide 問題": the composition does
  not pass `Workspace` its Japanese copy, so the English default is used.
- **Diagram workspace at 720px:** the Compositions page gives the workspace a minimum width wider
  than a 720px window, so the host, and the notice in its corner, run past the window's edge.
- **Focus when an overlay closes as a modal opens (#102):** a question cancelled by the click that opens a
  `Dialog` sends focus back to its control as the modal mounts; the control is made inert a moment later and
  React Aria then focuses the dialog, so a screen reader may announce the control on the way. Where focus
  should go, and which product setups DATUM supports, is to be designed before it is built.

## To verify
- The notice rising clear of keyboard focus (#54) in Firefox and Safari, with a touch keyboard, and over a
  modal dialog's controls, which are in the top layer above it but still lift it.
- The menu bar and submenus with NVDA and VoiceOver, on a touch device (a tap on another title while a
  menu is open), in Firefox and Safari, and in right-to-left text.
- A `QuantityField` on a real iPhone set to a comma locale such as Swedish, and iOS radio focus on tap.
- Real screen readers: NVDA and VoiceOver on charts (slider value text), progress and live
  regions. Only Chromium's accessibility tree has been checked so far: Playwright reads no other engine's.
- Browsers (#63): the interaction checks, the plain-HTML consumer and axe run in Playwright's Chromium, Firefox and
  WebKit on Windows, and every page right to left and in emulated forced colours. Still to do by hand: Safari on
  macOS and iOS (Playwright's WebKit is not Safari), WebKitGTK, the geodata viewer's Linux WebView, a touch
  device, Windows' own contrast themes on a real machine (emulation forces colours from the engine's own palette,
  and WebKit forces none), and real right-to-left text: the checks lay out English and Japanese right to left, so
  how Arabic or Hebrew runs, and icons that point (undo, redo, arrows), are unchecked. The longest-task budgets and
  the accessibility-tree checks are Chromium's alone.
- Touch-drag inspection on a real device, and charts in Firefox and Safari. Everything was
  tested in Chromium.
- Selecting in the viewport: the stand-in canvas only shows the selection. Real picking, and a
  keyboard route to it, comes with the renderer.
- Long telemetry over a dock: at very short stages the dock's panel scrolls. Check this with
  real operators; the height rule is a judgement call (`decisions/0008`).

- Language fields and `ChoiceField` (#163, #164, #165, `decisions/0051`) with NVDA and VoiceOver: the name
  "Description EN, English", the status read as the description, the options' spoken names, and the refusal's polite region.
  Firefox and Safari not run: in Safari a click on a radio does not focus it, which the field handles by
  focusing the radio chosen; check it there, and with a Japanese input method on macOS and Windows (the
  Enter that confirms a conversion must not commit). Voice control with the code ("click DE").
- Screen-reader markup fixed before the first passes (#63), from code and Chromium's tree only: a status-bar
  message that focus moves to is quiet as a live region (`aria-live="off"`) until the next one, and the role word said
  for the focused region is not known; `RadioList` says its empty sentence after a one-second pause, from a hidden
  region beside the drawn copy. A `TableList` mark's meaning and an item's text are in the reading order and also its
  reference's description (`decisions/0069`): a reader that reports descriptions in browse mode may say them twice.
  Each is a step in its script in [screen-readers/scripts/](screen-readers/scripts/README.md).
- `ChoiceField` in a product's pending mode, with a `CommitBar` holding its draft (`draft`, `onDraftChange`):
  only immediate commit was composed.

## Infrastructure
- Startup and loading screens: confirm the real Simulation Studio startup steps and timings
  with its code; the workbench uses plausible placeholders.
- Linux visual baselines, so the comparison can run off Windows. Docker was not available.
- Framework-free keyboard helpers (toolbar, tabs, listbox) for the geodata viewer.
- Review the ImGui header inside the running Assurance Forge app.
- Pilot: migrate one complete Simulation Studio workflow (DESIGN-SPEC §8). The inspector
  plus playback strip is the suggested first candidate.
