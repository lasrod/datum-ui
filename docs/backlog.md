# Backlog

What DATUM itself still lacks: its confirmed defects, what is not built, and what only a person or a device can check.
What a product has to do, or has asked for in its own screens, is in [pilots.md](pilots.md). How far each component is
proven is in [component-status.md](component-status.md), made from [components.json](components.json).

Every item was read against the code and the examples on 2026-12-29 (#393). An item says where to see it. One that is
settled goes to [Closed](#closed), with what settled it.

## Confirmed defects

Measured again on 2026-12-29 in Chromium, or read in the code where the row says so.

| Defect | Where to see it | Record |
| --- | --- | --- |
| A menu's side and its submenus' arrow keys follow the interface locale. With only the page's `dir="rtl"`, a `Menu`, `MenuBar`, `FieldMenu` or `ContextMenu` is left to right. `Select` and `Field`'s suggestions follow the field | Components, Menu, with `dir=rtl` and an English locale | #388 |
| The Diagram workspace's docks are named "Hide ケース" in Japanese: the composition passes `Workspace` no Japanese `copy` | Compositions, Diagram workspace, Japanese | `decisions/0022` |
| A panel's title breaks inside an ordinary word where its dock is narrow: "Navigator windows" takes four lines at 5rem | Any `Panel` that narrow; `.datum-panel-title` has `overflow-wrap: anywhere`, for identifiers | `decisions/0087` |
| The Studio's playback strip takes two rows at 1024px and touch density, 112px of the viewport's height | Studio screen, 1024px, touch | `decisions/0008` |
| A tab panel is always a Tab stop, also when it holds something that takes the focus | `Tabs.tsx`, read in the code | [tabs.md](components/tabs.md) |
| A selection list moves and selects on an arrow, Home or End held with Shift, Ctrl, Alt or ⌘, and takes the key from the browser | `List.tsx`, read in the code | #140, `decisions/0049` |
| A toolbar's and a menu bar's one Tab stop is set in an effect of the bar, so a button that mounts without its bar rendering again is not counted until it does | `Toolbar.tsx` and `MenuBar.tsx`, read in the code | [toolbar.md](components/toolbar.md) |
| An unavailable control's label is `text.disabled`, 3.0:1 to 4.4:1 by its ground. It rests on the exemption of WCAG 1.4.3 for inactive components, which is arguable for a control that answers a press | Components, Unavailable, with a reason | `decisions/0038` |
| `Tooltip` stands down only for its direct child: an unavailable button inside a wrapper inside a `Tooltip` would open both. Nothing in the workbench does this | `Tooltip.tsx`, read in the code | `decisions/0038` |

These were reported and not measured again. Each needs the setup it names:

- **A short narrow workspace in a host with padding at its end** (#154): scrolled to the end, the dock sits on the
  host's edge without that padding. The workspace keeps `block-size: 100%`, so its tracks overflow its box. A growing
  box breaks a host that sizes it in a `1fr` grid row (`decisions/0022`, item 7), and `max-content` fails in Firefox.
- **Focus when an overlay closes as a modal opens** (#102): the control may be announced on the way to the dialog.
  Where the focus should go is to be designed before it is built.
- **A toggletip's mark costs the text near it its subpixel antialiasing** over a composited canvas, in Chromium at 2x
  (#56). Drawing the chip and glyph with nothing positioned, as a section's header does, would end it.
- **A Japanese field label with no break, wider than its container,** can leave its mark on a line of its own
  (`decisions/0042`, item 7).
- **A property row is met three times in a screen reader's browse mode,** and `Subject` focuses a span where a heading
  would say its level.
- **A returning focus test failed once** in a full `pnpm check` and in no run since: `Dialog.test.tsx`, "a dialog that
  takes another's place inside a third returns to its `returnFocus`".

## Not built, or not decided

By component. An item here is a gap, not a fault: build it when a product needs it.

- **Charts** (`decisions/0006`): a table view of a recorded run, min/max decimation for long windows, an event lane on
  the time axis, and a right-to-left time axis. Series 1 is also blue in the `blue` palette, 10.9 from the accent in
  light (`decisions/0063`): look at a chart beside a selected item before a product in `blue` has charts.
- **Choice field:** its draft held by a product's `CommitBar` (`draft`, `onDraftChange`) is not composed anywhere.
- **Consequence popover** (`decisions/0036`): no public `placement` or `avoid`. A region narrower than its widest button
  lets it cross. In plain HTML it may change sides as its control moves, and its region is named per page.
- **Context menu** (`decisions/0028`, `decisions/0065`): a table row it is opened on is not marked, and a row drawn
  again while it is open loses its mark. A menu whose items are all unavailable for one reason says it on each.
- **Diagram canvas** (`decisions/0023`, `decisions/0068`): the workbench's has no selectable connector, solid shape,
  corner badge or Alt+↑, so those rules of the contract are drawn by no specimen. Its rings are not snapped to device
  pixels (#142), and nothing in the viewport can be picked by pointer or key.
- **External link** (`decisions/0045`): a path is shown percent-encoded, exact but unreadable in Japanese, and a very
  long address has no cap.
- **Field, multi-line** (`decisions/0042`): keeping the caret in view as a box grows in a dock that scrolls, and a
  wheel at the box's end passing to the dock.
- **Field action** (`decisions/0066`): DATUM has no list-of-groups component, so the focus rules on add and removal are
  the product's to keep.
- **Icons** (`decisions/0004`): an icon component, and a Lucide sprite for plain HTML.
- **List** (`decisions/0048`, `decisions/0050`): sticky headings, collapsing a group and windowing, for `ListBox`,
  `Select` and `RadioList`. One rule for a focused item that becomes unavailable in place, and for one that also moves
  to another group. No callback says that the last available item went.
- **Menu** (`decisions/0073`): whether a unique mnemonic runs its item, as on Windows, and whether it is drawn before
  the ellipsis. An option in a `MenuSection` with `selection` cannot be `unavailable`; the API says to use `disabled`.
- **Menu bar** (`decisions/0025`): Alt and a letter from outside the bar, and a way to keep the bar exposed to
  assistive technology while a menu is open.
- **Notice** (`decisions/0033`): its shadow is faint in dark. F6 goes only into the notice, not round the regions.
- **Numbers in a sentence, right to left** (`decisions/0074`): the product isolates one with `<bdi dir="ltr">`.
- **Select** (`decisions/0032`): a list that narrows as a person types, and several values.
- **Section** (`decisions/0041`): whether the browser's own find in page opens a closed one is not checked.
- **Slider, and empty and error states:** no components.
- **Status bar** (`decisions/0037`), the owner's to settle: at 0 the button's bare rail can read as a dash; the edge
  touches the ring when open and focused; pressed barely differs from hover in light. Not built: an `info` tone, and a
  busy track. A label longer than the bar wraps to a row that is not a multiple of 24px.
- **Status-bar button** (`decisions/0070`): no chevron is drawn where it opens a menu, and it takes no `aria-controls` of
  its own for the panel it opens.
- **Table** (`decisions/0029`, `decisions/0069`, `decisions/0071`): selecting several rows, resizing and reordering
  columns, a control in a cell with a key to reach it, editing, typeahead, a loading state, and cutting a path at its
  start or middle. A list in a cell is all in its row's name; a shorter one was raised in #261. A row that becomes unavailable with the focus on it does not say so.
  Rows in groups (`decisions/0095`): folding a group is not built. Columns that do not fit (`decisions/0096`): the table
  offers no sort by a column that has left, so the product does, or the column stays. In forced colours the sorted heading's arrow is not drawn.
  As columns leave a long table, its focused row is held in view for about 200 ms; a scroll of the page round the
  table's own pane in that time, by touch or the scrollbar, is not told apart, and can be undone.
- **Toggletip** (`decisions/0036`, `decisions/0041`): after a label that wraps, its mark takes a line of its own, except
  in a section's title. Beside a mark at a dock's end, its text can cross into the next dock.
- **Tree** (`decisions/0019`, `decisions/0043`): selecting several, drag and drop, and renaming in the row. Find in page
  reaches only the rows drawn; `windowFrom={Infinity}` opts out.
- **Unavailable controls** (`decisions/0038`): a checkbox's long reason starts before its row. Plain HTML has no shared
  script for the timing and the one-open rule.
- **Workspace** (`decisions/0024`): a default size from CSS for a view in a stacked dock.
- **Without React:** shared keyboard helpers for a toolbar, tabs and a list box (`decisions/0003`). The examples show no
  menu mnemonic, no `FieldAction` at a list's end, and no F2 into a table's cell.
- **Next.js:** the React package carries no `"use client"` (`decisions/0003`).

## Needs a person or a device

Every change runs the interaction checks, the plain-HTML checks and axe in Playwright's Chromium, Firefox and WebKit
([development.md](development.md)). None of them hears a screen reader, and Playwright's WebKit is not Safari. The
status page lists these as pending for each component; #63 holds the work.

| What | How |
| --- | --- |
| NVDA, VoiceOver and JAWS, on every component | A script for each: [screen-readers/scripts/](screen-readers/scripts/README.md), with [screen-reader-passes.md](screen-reader-passes.md) |
| Safari on macOS and iOS | Radios, which a click does not focus there; a table's scroll anchoring, which WebKit lacks (`decisions/0043`); edge lines in lists |
| WebKitGTK, the Linux web view | A mark's `1lh`, an external link's glyph, and a multi-line field without `field-sizing` |
| A touch device and a pen | A tap that pins a reason and one that closes it; a long press on iOS, which sends no `contextmenu`; a drag over a chart; the notice above a touch keyboard; a comma locale's keyboard in a `QuantityField` |
| Windows' own contrast themes | Emulation forces the engine's own palette, and WebKit forces none. A selected table row there has an outline, as the focus has |
| A real input method | Enter that confirms a Japanese conversion must not commit a `ChoiceField` or a language field; a menu's mnemonics |
| Voice control | "Click DE" on a language's code; a tree row's part, whose name axe reports as a mismatch (`decisions/0068`) |
| Arabic or Hebrew text | The checks lay out English and Japanese right to left. A `Select`'s Arabic list is checked; runs in other parts, and icons that point, are not |
| Find and its results | No screen reader has read the search field, a manual list, `more` or a `<mark>`; and no real Japanese input method or Android keyboard has typed in it (`decisions/0093`) |
| A table's rows in groups | No screen reader has read a group's row or its row group: steps 14 to 17 of the table's script (`decisions/0095`) |
| A table whose columns have left, or that scrolls sideways | No screen reader has read the second line, and no touch device has scrolled it: steps 18 to 20 of the table's script (`decisions/0096`) |
| Real operators | Whether a dock that scrolls suits long telemetry (`decisions/0008`) |

## The repository

- **References off Windows:** the 59 screenshots are compared on Windows only.
- **The table's time budget** is 100 ms for a longest task in the development build, where the tree's is 50.
- **The Components page is slow in Firefox:** 5 to 24 s to open on the author's machine, mostly in one pause of the
  browser's own (#390). It is the workbench's page, with about 23,000 elements; no product loads it.
- **An axe rule is accepted, not solved:** `label-content-name-mismatch` on a list option with a second line and on a
  drawn description in a `Select`. WCAG 2.5.3 holds ([list.md](components/list.md)).

## Closed

What the backlog said until 2026-12-29 and no longer holds, with what shows it.

| It said | Now |
| --- | --- |
| The Components page scrolls sideways by 87px at 1024px | It does not: 0px measured. #382; `narrowWindowChecks` holds it |
| The Diagram workspace runs past a 720px window | It is 24px to 696px in one, at the narrow tier. #382; `narrowWindowChecks` |
| Escape on an `AnchoredTooltip` may go on to a dialog | It is heard on the window first (`AnchoredTooltip.tsx`), and `AnchoredTooltip.test.tsx` holds that it goes no further |
| `Panel`'s `<header>` raises axe's `landmark-no-duplicate-banner` | axe reports nothing for it on the Studio screen, whose panels are named sections |
| A start panel is partly outside `vanilla.html` at 320px | The page does not scroll sideways, and each example wider than the window scrolls by itself |
| A list item's wrapping label squeezes its meta | The meta goes below when it does not fit, and a short code stays beside (`decisions/0087`, #387); `listChecks` |
| No screen wires a context menu on a tree | The List and Tree examples do (`lib/rowMenu.tsx`) |
| No plain-HTML context menu, tabs or anchored tooltip | `packages/css/examples/overlays.html` has them, and `vanilla-overlays.mjs` checks them (#389) |
| Many components have no page | All 44 have one (`docs/components/`) |
| The status-bar checks are a section of `interact.mjs`, and the engineer agent names an old CSS path | They are in `status-bar.checks.mjs` (#390), and the agent names `components/<name>/<name>.css` |
| Firefox and WebKit are unchecked, per component | Every interaction check runs in both, except forced colours in WebKit (`NOT_IN` in `interact.mjs`). Safari is still open, above |
