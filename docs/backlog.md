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
- Status bar (`decisions/0037`), the owner's calls: at 0 a status-bar button's bare 48px rail can read
  as a dash between the label and the count, at 1x in light; an end mark on the rail would need a choice.
  Open and focused, the edge touches the ring, as a focused tab's does; a 1px gap would separate them, for
  the whole selection family or not at all. Pressed keeps a surface that barely differs from hover's in
  light (both change the line). `aria-controls` on a button that opens a panel, once a panel has a stable
  id: the workbench's docks have none.
- Status bar, the rest: an unavailable button's reason is whatever `aria-describedby` points at, until the
  shared reason tip of #47 item 1 exists. A button whose own label is longer than the bar wraps at the
  metadata line height, so that row is not a multiple of 24px. `Notice` stands 8px above a one-row bar
  and covers the upper rows of a wrapped one (seen in the Diagram workspace at 1024px in Japanese, with a
  message): the offset could follow the bar's height. An `info` tone, and a busy (indeterminate) track,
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
- Windowing for `Tree`: render only the rows in view. Rows are flat and `treeRows` gives their order,
  so it fits without a change to the markup; until then `content-visibility` skips their layout. Names
  wrap, so a windowed tree must measure rows rather than assume one height.
- Tree: multiple selection, drag and drop, renaming in the row. A context menu works on it through
  `useContextMenu`, below the focused row from the keyboard, but no screen wires one yet.
- Table (`decisions/0029`): windowing (with `aria-rowcount` and `aria-rowindex`), multiple selection,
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

## Known defects
- **List and tree rows right to left:** the selected edge is drawn with a physical x offset, so right to
  left it is on the inline end. The table's rows mirror it (`decisions/0029`); `list.css` does not yet.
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

- **Touch and unavailable buttons:** a tap focuses them, but their tooltip does not open, so the
  reason needs a persistent `aria-describedby` target. Segments are fine.
- **Screen reader noise in browse mode:** a property row meets its name three times, and `Subject`
  focuses a generic span where the heading would say "heading level 2".

- **A panel title breaks inside a word** when its dock is narrow ("Navigat/or"): `.datum-panel-title`
  has `overflow-wrap: anywhere` for identifiers, which also splits ordinary words. Seen in the Workspace
  examples at their minimum before their demonstration sizes were raised.
- **A side seam's hit area at touch** reaches 8px into the start of the bottom dock's first tab when the
  bottom dock runs between the side docks: the tab row's inset is 0 at touch. It was so before
  `Workspace`; the touch check tests only the vertical overlap.

## To verify
- The menu bar and submenus with NVDA and VoiceOver, on a touch device (a tap on another title while a
  menu is open), in Firefox and Safari, and in right-to-left text.
- A `QuantityField` on a real iPhone set to a comma locale such as Swedish, and iOS radio focus on tap.
- Real screen readers: NVDA and VoiceOver on charts (slider value text), progress and live
  regions. Only Chromium's accessibility tree has been checked so far.
- Touch-drag inspection on a real device, and charts in Firefox and Safari. Everything was
  tested in Chromium.
- Selecting in the viewport: the stand-in canvas only shows the selection. Real picking, and a
  keyboard route to it, comes with the renderer.
- Long telemetry over a dock: at very short stages the dock's panel scrolls. Check this with
  real operators; the height rule is a judgement call (`decisions/0008`).

## Infrastructure
- Startup and loading screens: confirm the real Simulation Studio startup steps and timings
  with its code; the workbench uses plausible placeholders.
- Publish the packages to a registry. They are versioned local tarballs today, and `private`.
- Linux visual baselines, so the comparison can run off Windows. Docker was not available.
- Framework-free keyboard helpers (toolbar, tabs, listbox) for the geodata viewer.
- Review the ImGui header inside the running Assurance Forge app.
- Pilot: migrate one complete Simulation Studio workflow (DESIGN-SPEC §8). The inspector
  plus playback strip is the suggested first candidate.
