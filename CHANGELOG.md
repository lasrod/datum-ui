# Changelog

All DATUM packages, the plugin and the workbench share one version. Before 1.0 a minor version may
break the contract, and this file says how to migrate. See
[`docs/decisions/0013-distribution.md`](docs/decisions/0013-distribution.md) for the policy.

## 0.6.10

A mark that something has just arrived, for a count or a tag that changes while a person looks elsewhere. Nothing that was
there changes. The release tag is `v0.6.10` and the npm dist-tag is `latest`.

### Added

- `ArrivalMark` and `.datum-arrival` (#446, `decisions/0099`): the ground of a count or a tag fades once when it changes.
  Nothing when it is first shown, several changes within a second are one, and there is none with reduced motion or in
  forced colours. It shows on a panel, a selected row and a status bar.
- The token `motion.duration.arrival`, 480 ms.

## 0.6.9

Faults found by the first security review (`docs/security/`) are fixed: content could hang a chart or a number field. A
product that uses the components as they are has no code to change. How the repository is kept is written down and
checked further, for the OpenSSF Best Practices badge. The release tag is `v0.6.9` and the npm dist-tag is `latest`.

### Security

Faults in 0.6.8 and earlier, found by the first security review. An advisory is published with this release.

- `TimeSeriesChart` and `createTimeSeriesChart`: a time, value or reference that is infinite, or too large to count in
  steps (such as a time in nanoseconds), hung the page until it ran out of memory. Such an axis now has no ticks, and a
  sample or reference that is not finite is left out.
- `QuantityField` and `parseQuantity`: text of tens of thousands of characters took seconds to refuse. Text longer
  than a number can be is now refused at once. A draft with more than 100 decimals no longer throws.
- `ExternalLink`: `rel` and `target` that arrive in a spread object no longer replace its own.
- `TimeSeriesChart`'s `height` and `Table`'s column widths: a value holding `;`, `{` or `}` is left out. On a server it could
  start a style of its own.

### Changed

- A release's tarballs are the same, byte for byte, when the same commit is packed again. `@assurance-forge/datum-react`
  listed its dependencies in an order that varied.
- A release carries its attestation as a file, `datum-ui.intoto.jsonl`, so its tarballs can be checked from the release alone
  (`docs/threat-model.md`).
- A release is packed and verified in separate jobs, so the newest Vite, Next and React, which verifying installs, never
  run beside the tarballs that are published.
- A GitHub release is made as a draft and published once its files are on it, so GitHub can then lock them.

### Documentation

- `docs/integration.md` says how to show content your product did not write.
- New: `GOVERNANCE.md`, `CODE_OF_CONDUCT.md`, and in `docs/` the architecture, a security assurance case, the security
  practices and a roadmap. `SECURITY.md` says how a report is handled and when a version stops getting fixes.

## 0.6.8

DATUM is open source: any product may use it, under the Apache License 2.0. A table scrolled sideways keeps its name's
text apart from what passes under it. A product that uses the components as they are has no code to change; its notices
name the new licence. The release tag is `v0.6.8` and the npm dist-tag is `latest`.

### Changed

- DATUM is under the Apache License 2.0, in place of the DATUM Licence 1.0, so any product may use it (`decisions/0098`).
  The packages and the plugin name `Apache-2.0` in `license` and carry its text; `@assurance-forge/datum-fonts` stays under
  the SIL Open Font License 1.1. A product that ships DATUM replaces the DATUM Licence in its notices with this one.

### Fixed

- `Table` scrolled sideways: the text of the column kept in place ends 8px before the rule, where a name that wraps could
  touch the text passing under it (#437). Nothing else moves. A plain page that sets `data-pinned` with the script of
  `packages/css/examples/table-columns.html` takes its new lines, which leave out the margin at the name's end too.

## 0.6.7

A table can hold its records in groups, and has an answer for columns that do not fit. An error's mark is
no longer a diamond, and icons can be seen in forced colours. A product that uses the components as they are has no code to
change; a TypeScript wrapper that takes its type from `Table`'s props may (see Changed). Three things look different after
the upgrade: an error's mark, a table that scrolls sideways, and a row with a `Status`, which can be 1px shorter.

No screen reader and no touch device has been tried on what is new here (#63). The release tag is `v0.6.7` and the npm
dist-tag is `latest`.

### Added

- `Table`'s `groups`, in place of `rows`: records in groups in one grid, with one heading row and one Tab stop (#425,
  `decisions/0095`). Each group is a body under a row of its own, with a heading and a count in whole words, that sticks
  under the column headings while its records scroll. The arrow keys, Home, End, PageUp and PageDown go through every
  group; a group's row takes the focus and is never selected; a group with no records is kept. Past 200 rows only
  those in view are rendered, as before. Plain HTML: `packages/css/examples/table-groups.html`. No screen reader has
  read it (#63).
- A column's `leaves` in `Table`: when the columns do not fit, the highest number leaves first, and its values go to a
  second line under the row's name, each with its heading for a screen reader (#426, `decisions/0096`). At 200 % zoom too.
  By the stylesheet alone, so plain HTML has it: `packages/css/examples/table-columns.html`. No screen reader has read it
  (#63).
- `MenuItem`'s `count`: a number at the item's end, in one column with the others, and part of the item's name (#428).
- `Submenu`'s `unavailable` and `reason`: it keeps its place, opens nothing and says why, as an unavailable `MenuItem` does (#428).

### Changed

- `Table`'s props are a union: `rows`, or `groups`. `Omit<ComponentProps<typeof Table>, …>` makes both optional, and an
  `interface` cannot extend them: such a wrapper names `rows` itself, or is a `type` that keeps the union (#425).
- Every `Table` that still does not fit its pane keeps the `rowHeader` column in place as it scrolls sideways, where another
  column has room beside it, with a rule at its end, and shows a chevron in the heading row while more columns lie that way (#426). Before, a scrollbar was the
  only sign. There is nothing to change in a product. The focused row's ring is then drawn by `::after`, not by `outline`.
- The error mark of `Status`, `StatusBarButton` and `StatusBarMessage` is a circle with a cross cut out of it, no longer a
  filled diamond, which GSN uses for an undeveloped element (#433, `decisions/0097`). It is 10px, not 8px, so the words
  after it start 2px later. No markup or prop changes.
- A `Status` beside other text, as in a table's cell, stands on the same line as that text. It stood on its mark, up to
  2px off, and could make its line 1 or 2px taller (#433).

### Fixed

- In forced colours an icon in a menu item, a list item, a select and a table cell takes its text's colour. It kept the
  theme's, which could be hard to see on the system's ground (#434).
- In forced colours the arrow of a table's sorted heading is drawn. It had the ground's colour, so it was not seen.
- `Tree`, `Table`, `Workspace` and `ListBox` give their `ref` one handle for the component's life, also where the `ref`
  is written inline. A new one made a product that keeps the handle in state render without end (#424).
- The release waits until npm serves each package's tarball, not only until it shows the version. 0.6.6's check after
  publication failed on a tarball npm did not serve yet (#427).

## 0.6.6

A search field over results that stay on screen, and repairs to a list's row menus and to submenus. One change can need a
change in a product: a `useContextMenu` round a `ListBox` with a `rowAction` no longer gets the menu key there, only the
right click.

No screen reader and no touch device has been tried on the new components (#63). The release tag is `v0.6.6` and the npm
dist-tag is `latest`.

### Added

- `SearchField`: a text to search for over results that stay, with a magnifier, a × and an input method's keys left alone
  (#422, `decisions/0093`). Plain HTML: `packages/css/examples/find.html`.
- `ListBox` for results (#422, `decisions/0093`, `decisions/0094`), all of it opt-in: `activation="manual"`, an item's
  `detail`, `descriptionLines={2}`, a group's `count` and `more`, `onLeaveStart`, and a `ref` with `focus` and `reveal`.
- `Button`'s `wrap`: text of any length takes more lines, and the button never leaves its container (#422).
- `ListRowAction`'s `when`: no "⋯" and no Tab stop on a row with no commands; the room stays (#422).
- `MenuItem`'s `note` takes elements as well as a string, so words in another language can have their `lang` (#422).
- `MarkedText`: what a search found, in `<mark>`, with nothing added to the text (#422).

### Fixed

- A list's row menu gives the focus back to its row as it closes, in view, not to another row that was the Tab stop (#422).
- Shift+F10 and the context-menu key on a `ListBox` row with a `rowAction` open that row's menu. A `useContextMenu` round
  such a list no longer gets the key there, only the right click (#422).
- A row's "⋯" has a hit area at least 48px wide on a touch screen at every density (#422).
- A submenu that fits on neither side of its item, as at 320px, lies in the window under it. It was cut off at its start.
  One that opens back turns its item's mark (#422).
- A `Toolbar` given a `ref` keeps its arrow keys and its one Tab stop, and sets the `ref` (#422).
- A `ref` callback that returns a cleanup (React 19) has it run as the control goes, and is not called with null, in
  `Button`, `Checkbox`, `Radio`, the fields, the links, `StatusBar`, `StatusBarButton`, `TableList`, `Tooltip` and the
  triggers of menus, popovers and dialogs (#422).
- Option+Tab, which reaches every control in Safari, stays inside a modal `Dialog` and closes a menu, as Tab does (#418).
  An overlay's key handlers see it as a plain Tab.

## 0.6.5

Fixes since 0.6.4, most of them for the keyboard, screen readers and narrow windows. Two of them can need a change in a
product: a scroll area of its own in a `Dialog` needs `position: relative`, and an override of a chosen segment's edge
needs `background-image` in place of `box-shadow`. Rows with long names, and a pressed primary button, look different.

VoiceOver in Safari has been heard on five components, by an automatic capture and not by a person, and none of those
passes is complete. NVDA, a touch device, Windows contrast themes and a Japanese input method remain open (#63). The
release tag is `v0.6.5` and the npm dist-tag is `latest`.

### Fixed

- A `Dialog`'s body no longer scrolls, draws its line or takes a Tab stop when all it holds is in view: a `RadioList`
  keeps its hidden text in its own scroll area, and hidden text at the body's end takes no space (#377). A scroll area
  of a product's own in a dialog needs `position: relative`, as the contract now says.
- VoiceOver in Safari reads a `Table` row's cells, and not "blank" for each (#415). As in a tree, below, the rows no longer
  have `content-visibility: auto`.
- VoiceOver in Safari says a `Tree` row's name, not only its state and position (#413). The rows no longer have
  `content-visibility: auto`: a plain-HTML tree of 5,010 rows takes up to 53 ms longer to appear, measured in Chromium.
- A `StatusBarButton` whose label wraps takes a 24px row for each line, with its tone's shape on the first, as a
  message does (#382). One on a single line is as it was.
- A `Workspace` that changes its arrangement for the room it has keeps each `Section` open or closed as it was, and with
  it the focus, which went to another control when the sections had changed (#386). A section is known by its title: two
  with the same title in one view need `open`. A quantity being typed keeps its caret or selection too.
- At touch density a side seam's hit area no longer covers the start of the first tab in the dock beside it: the tab row
  starts 8px in (#386). At the other densities nothing moves.
- A control that a key scrolls to in a `Panel`'s body or a dock's tab keeps its whole focus ring (#386).
- A long name in a list or tree row has the row's width: its meta goes under it where the two do not fit side by side
  (#387, `docs/decisions/0087`). A row where they fit is as it was, and so is an item with a `description`.
  A meta of up to four characters, such as "G1", stays beside the name: plain HTML marks it with `data-short`.
- A primary button's pressed fill is told apart from its hover, in both palettes and themes (#388, `docs/decisions/0088`).
- VoiceOver says an unavailable control's reason, and a `QuantityField`'s problem, on each press and not only the first
  (#411). The hidden region is empty for 200 ms before the same words are put back.
- A `SegmentedControl` in Firefox no longer shows a hairline of the accent down the seam beside the chosen segment at 125%
  and 150% (#378). The active edge is a background now, not an inset shadow: a product that overrides it by `box-shadow`
  needs `background-image`.
- A `Select`'s open list takes the direction of its field, from the page's `dir` or one nearer, and not from the
  interface locale (#388). A `Field`'s suggestions already did.
- Words from an input method, such as Japanese, are kept in a multi-line `Field` with `suggestions` and a controlled value.
  In Firefox 162.0.1 they were lost once the list had opened: that browser says the words are done before it says the value changed.

### Documentation

- `packages/css/examples/overlays.html` has tabs, a context menu and an anchored tooltip without a framework (#389).
- A component's status needs a full NVDA pass on Windows to be stable, and a failed or incomplete screen-reader record
  never promotes it (#389, `docs/decisions/0089`). The status page shows what is pending. No component changed.
- A bar of a product's own in a `Workspace`'s centre header needs a toolbar's padding, or the centre's round edge cuts
  the corner of its first control (#378). No component changed.

## 0.6.4

Since 0.6.3, writers can insert references in prose, flag words for review and show text changes. Lists can
be reordered, segmented controls can show a shortcut and deeply nested trees render without overflowing
the call stack. Existing consumers can upgrade without changes. Products that display their own shortcut
can remove it when adopting the new `shortcut` prop.

Manual checks with a screen reader, Safari, a touch device, Windows contrast themes and a Japanese input
method remain open (#63). The release tag is `v0.6.4` and the npm dist-tag is `latest`.

### Added

- A multiline `Field` can offer suggestions at the caret and insert a reference as plain text (#368).

- `ReorderableList` lets people rearrange a short list with Alt+↑ and Alt+↓, a drag or two buttons. Fixed rows
  keep their places. The product owns the order (#369).

- `ChangedText` shows removals and additions in sentences and table cells, with optional spoken labels (#370).

- `ReviewMark` marks a word or number for review in running text. Give it an `explanation` to open a toggletip
  at the word (#371).

- `SegmentedControl` and `SegmentedRow` `shortcut`: a key that does the same from elsewhere in the window, as quiet text
  after the segments, described and in `aria-keyshortcuts` (#372, `docs/decisions/0082`). A product that drew its own
  `<kbd>` drops it.

### Fixed

- `Tree` no longer overflows the call stack on deeply nested branches, even when they are closed (#374).
- `SegmentedControl` and `SegmentedRow` pass `aria-keyshortcuts` to their group, for a key that does the same from
  elsewhere in the window (#372). It was dropped.

## 0.6.3

Since 0.6.2. Added: a dialog that scrolls between its title and actions, a list whose items unfold and a document to read
(#339), a standing state at the menu bar's end (#337), usual values beside a text field (#359), and property rows that
stay beside their labels in a narrow panel (#361). Fixed: a corrected search in a radio list, which 0.6.2 scrolled away
from what it found (#360), and numbers in a right-to-left table (#63). To migrate: a plain-HTML dialog whose body can be
long gives it three attributes (`Dialog`, below). Not checked: a real screen reader, Safari, a touch device, Windows' own
contrast themes and a real Japanese input method (#63). Published from the tag `v0.6.3` under the `latest` dist-tag.

### Added

- `data-narrow="beside"` on a `PropertyGrid`: in a narrow panel its rows stay beside their labels, for controls known to
  be short (#361). Stacking stays the default.
- `DisclosureList` and `Disclosure`: a list where each item unfolds, quieter than a `Section` each (#339,
  `docs/decisions/0078`).
- `DocumentBlock`: a long text to read, such as a licence, whose lines wrap (#339, `docs/decisions/0079`).
- `Field` `suggestions`: a few usual values offered beside any text a person types, from a chevron in the field (#359,
  `docs/decisions/0081`).
- `MenuBar` `end`: a standing state such as "Agents: on" at the bar's end, outside the menu bar, as tall as the titles and on
  their baseline (#337, `docs/decisions/0080`).

### Changed

- `Dialog`, and `.datum-dialog-body` in plain HTML: taller than the window, the body scrolls between the title and the
  actions, which stay in view (#339, `docs/decisions/0077`). A dialog that fits looks as it did. While it scrolls the body
  is a Tab stop, so an arrow key scrolls a tall dialog after one Tab. Plain HTML gives a body that can be long
  `tabindex="0"`, `role="group"` and `aria-labelledby`.

### Fixed

- `RadioList`: correcting a search no longer scrolls to the chosen choice, away from what the search finds. It scrolls
  there when the filter is cleared (#360).
- `Table`: a signed or grouped number in an end-aligned cell keeps its characters' order in a right-to-left page, where
  "1 280" was drawn with its groups exchanged (#63).

## 0.6.2

Since 0.6.1. Added: a segmented control as a row of a property grid (#348, `docs/decisions/0076`), a link that downloads
a file (#338, `docs/decisions/0075`), and a language for an external link's text (#352). Fixed: a focused link out of
sight in WebKit (#352), a radio list's edge lines and chosen row (#350, #351), numbers in a right-to-left page and text
in forced colours (#63), and what a screen reader is given in five components (#63). Nothing to migrate; a product in
another language gives one new text (`WorkspaceSizes`, below). Published from the tag `v0.6.2` under the `latest`
dist-tag.

### Added

- `SegmentedRow`: a `SegmentedControl` as a row of a `PropertyGrid` (#348, `docs/decisions/0076`). Its legend and toggletip
  are in the label column and name the group, and the segments start at the value column's edge. A product that hid the
  legend and drew the word itself can stop. In plain HTML it is a `.datum-property-row`.
- `DownloadLink`, and `.datum-download-link` for plain HTML (#338, `docs/decisions/0075`): a real `<a href download>` in
  the look of a button, with its variants, states and densities. The file's name is its description, and an unavailable
  one says why and has no address.
- `RadioList` scrolls the chosen choice into view, without moving focus, when it opens, when the value is set and when a
  filter gives choices back (#351). A product that did this itself can stop.
- `ExternalLink` has `textLanguage`, for a text that is not in the interface's language: `lang` goes on the text alone,
  and the arrow stays with its last character (#352). It replaces a `<span lang>` given as the children, which still works.
- `WorkspaceMeasure`'s docks have `fitsContent`, and `WorkspaceSizes` has `copy.fitsContent`, with an English default:
  give the translation (#353).

### Fixed

- `SegmentedControl` in a `PropertyRow`: its hint or error has the column's width, not the segments' (#348).
- `ExternalLink`: in WebKit, Tab no longer scrolls a focused link out of sight in a long dialog (#352).
- `RadioList`: no edge line stays after a filter leaves nothing to scroll (#350).
- A field label's language: the dot before the code never starts a line (#349).
- `WorkspaceSizes`: a dock that takes its content's height, in a narrow and short window, is no longer stepped, which
  stored a size that showed later; its buttons say why. Its rows fit a dialog at 320px, 8px apart (#353).
- In a right-to-left page (#63, `docs/decisions/0074`): a quantity and a chart's value keep their sign and digit groups in
  order, still at the page's end, and a selected list row has its edge on the right.
- `Dialog`: in Firefox's forced colours its text was light on a light ground (#63).
- `Tree`: in WebKit, focus that left the tree kept the Tab stop on the old row (#63).
- `SegmentedControl`: in WebKit the radio covered only a corner of its segment (#63).
- `RadioList`: a filter that leaves nothing was silent. `emptyLabel` is now said politely after a one-second pause, and
  met once in browse mode (#63). In plain HTML: `aria-hidden` on the drawn sentence, and a `role="status"` beside it.
- `StatusBarMessage`: a message that focus moves to was announced twice (#63).
- `ToolbarGroup` has the `group` role only when it is named: an unnamed group said nothing but "group" (#63).
- `Subject`: a space parts the title from its kind when they are read or copied (#63).
- A choice field in plain HTML: name each option with the code that is seen, "EN English" and not "English" (#63).

## 0.6.1

Since 0.6.0. Added: a mnemonic key on menu-bar titles and menu items, for labels typeahead cannot reach (#333,
`docs/decisions/0073`). Fixed: in a table list a long reference squeezed its text to a character a line (#330). Nothing
to migrate. Published from the tag `v0.6.1` under the `latest` dist-tag.

### Added

- `mnemonic` on `MenuBarMenu`, `MenuItem` and `Submenu` (#333, `docs/decisions/0073`): one Latin letter or digit,
  matched by `event.code`, so it works under any keyboard layout and with an input method on. It is drawn as "(F)" after
  a label that does not start with it, as in ファイル(F), and the accessible name stays the label. Like typeahead, it
  moves focus and runs or opens nothing; duplicates cycle; Ctrl, Alt, Meta and IME composition are ignored. In plain
  HTML: `data-mnemonic` and a `.datum-menu-mnemonic[data-key]` span. `docs/components/menu-bar.md` says to bind F10 to
  focus the bar, and why Alt+letter is not reliable in browsers.

### Fixed

- `TableList`: a reference too long to sit beside its text, in a narrow cell, took the whole cell and its text wrapped
  one character per line (#330, `docs/decisions/0069`). Such an item now takes `data-stack`, measured by React, and its
  text goes under its reference; the other items keep their column. Without `data-stack` (plain HTML that does not set
  it) the text keeps a floor of 6ch. In a cut column a reference takes at most half the cell and is cut with an ellipsis.

## 0.6.0

Since 0.5.1. Added: a radio, a radio group and a grouped long radio list (#325, `docs/decisions/0072`). Fixed: a radio
in a checkbox's row with none chosen drew the checkbox's mixed mark (#325); in WebKit a radio's and a segment's focus
ring went after an arrow key. Nothing to migrate. Published from the tag `v0.6.0` under the `latest` dist-tag.

### Added

- `Radio`, `RadioGroup` and `RadioList`, and `radio.css` for plain HTML (#325, `docs/decisions/0072`). A native radio
  drawn as a 1px ring and an 8px dot in the accent on the canvas. A choice has an optional description, directly under
  its label and never cut, and an optional toggletip after its label; the whole row chooses it. A group may start with
  none chosen. `RadioGroup` takes `hint`, `error`, `invalid` and `required`, as `SegmentedControl` does. An unavailable
  choice keeps its place in the arrows' order, dims as a whole, and says why (`docs/decisions/0038`). `RadioList` is
  one choice across several groups, each a fieldset under a list heading, in a scroll area that keeps focus rings
  whole, with a line at an edge only while content is scrolled past it; a group with no choices is left out, and
  `emptyLabel` says when none is left. Bound its height, and fix it where a filter changes what it holds.
- `.datum-scroll-area` and `--datum-focus-reach` (`base.css`): a scroll area inset by a focus ring's reach, so a ring
  at its edge is not cut and its content still lines up with what is round it. Give it `tabindex="-1"`, or Firefox
  makes it a Tab stop.

### Fixed

- A radio in a `.datum-checkbox` row, in a group with none chosen, matched `:indeterminate` and drew the checkbox's
  mixed mark (#325). The mixed mark is now a checkbox's only. Assurance Forge's stand-in override can go.
- In WebKit, a radio's or a `SegmentedControl` segment's focus ring went after an arrow key, which drops
  `:focus-visible`. The ring is now drawn from `data-focus-visible` too, which the React components set; in plain HTML,
  set it while focus arrived by keyboard (`packages/css/examples/vanilla.html`).

### For a product that runs axe

- An unavailable radio's dimmed description relies on WCAG 1.4.3's exemption for an inactive control's text, as its
  label does. axe cannot tell that a description is an inactive control's, so leave
  `.datum-radio:has(> input[aria-disabled="true"]) > .datum-radio-description` out of `color-contrast`, as
  `apps/workbench/scripts/shoot.mjs` does (`docs/decisions/0072`).

## 0.5.1

Since 0.5.0. Added: several marks on a table list item, and its reference described by the item (#322). Fixed: a
segmented control's legend in WebKit (#326), a label row's command beside its field in a grid that centres the row
(#323), and Shift+Tab out of a context menu opened inside its own Tab stop (#324). Nothing to migrate. Published from
the tag `v0.5.1` under the `latest` dist-tag.

### Added

- `TableListItem` takes `marks`, more marks after `mark`, each `{ mark, label }` (#322, `docs/decisions/0069`,
  amended), such as counter-evidence and GSN's defeated cross on one item. They are 4px apart, and one hidden text
  after them names them all, as a list in the interface's language. The mark's slot widens to the list's widest marks,
  so its references still share a column. Plain HTML: each glyph in its own span in `.datum-table-list-mark`, then one
  `.datum-visually-hidden` text (`table.css`).

### Changed

- A `TableListItem`'s reference is described (`aria-describedby`) by its marks' meanings and its text, so moving along
  a row's references with ← and → reads each item whole, not its identifier alone (#322, WCAG 1.3.1). Plain HTML: the
  same, by ids (`table.css`).

### Fixed

- In WebKit a `SegmentedControl`'s shown legend had no gap before the segments, so its toggletip's 24px target
  overlapped them by 4px (#326, WCAG 2.5.8). WebKit lays a fieldset's legend out of the grid; the rows are now parted
  by margins, which every engine keeps. Chromium and Firefox draw it as before. The browser checks now measure this in
  WebKit and Firefox too.
- A `FieldCommand` or `FieldMenu` trigger beside its field, in a product's grid that centres the label row and takes
  DATUM's padding off, sat 4px below the label's line (#323). It is now placed from the label's first line itself,
  with CSS anchor positioning; a browser without it keeps the former placement, right for DATUM's own padding.
- Shift+Tab in an open `ContextMenu` whose `anchor` is inside a focusable element (a canvas in its host) went back to
  that element; it now goes to the Tab stop before it (#324).

## 0.5.0

Since 0.4.4. **Breaking:** `@assurance-forge/datum-css/src/*` is gone; every component's styles now have a folder of
their own, imported as `components/<name>.css` or through the bundle (#60, see Changed for the table of paths). Added:
a table row that is unavailable and says why (#298); one command in a field label row, `FieldCommand` (#309); a field
action that ends a list of fields (#288); a list of items in a table cell (#261); a `ChoiceField` refusal tied to a
question (#278); a splitter's spoken size as copy (#312). Changed: the diagram canvas's selected connector, choice and
small shapes (#290); a trailing chevron on a menu button (#281); a chart says "Inspecting" before an earlier moment
(#312). Fixed: axe's name check on a select's and a menu's second lines (#315), Tab in an open menu (#273), a tooltip
that repeats its trigger's name (#268), and more below. Also, from the trust plan: a page for every component
(`docs/components/`, #61), the reviewed public API of each package (`api/`, `pnpm api`) and a format check (#62).
Published from the tag `v0.5.0` under the `latest` dist-tag.

### Added

- `Splitter` takes `valueText`, the size a screen reader says, from the size in rem (#312). It was a fixed English
  "12 rem"; the default is the same, and `Workspace` passes its copy's `splitterValue` to its splitters. Nothing to
  migrate.
- `Table` takes `unavailable`, a function of a row that gives why the row cannot be acted on now, such as a record
  already cited (#298, `docs/decisions/0071`). The row stays selectable and in the arrows' order, with
  `aria-disabled="true"` and its reason as its description; it is drawn as an unavailable list item is, in
  `text.disabled`, on the selected surface too. Its reason shows under the row's name on hover and keyboard focus;
  Enter, and a double click where there is `onAction`, say it and run nothing. Plain HTML: `aria-disabled` and
  `aria-describedby` on the row, and `aria-disabled="false"` on its links and buttons, which still work (`table.css`).
  Nothing to migrate.
- `ChoiceField` takes `question`, a key for what a refusal depends on besides the stored value. When it changes,
  a refusal shown is withdrawn and the same draft is sent again by the next Enter or leaving; an answer to a draft
  sent under an earlier key refuses nothing (#278, `docs/decisions/0051`).
- `TableList` and `TableListItem`: several items in one `Table` cell, one per line, each a mark in a fixed slot, a
  `ReferenceLink` to what it names, its text and its meta (`.datum-table-list`). A list a screen reader counts; a
  wrapped line starts under the text; 4px between items keeps a reference's ring off the line above; the references
  are reached by F2 and ← → as a cell's links are; a cut cell's tooltip lists every item, one a line. `selected` on an
  item puts `aria-current` on its reference and draws a 1px edge before it, which stays once the focus has gone, the
  look the owner chose (#261, `docs/decisions/0069`). Nothing to migrate.
- A `FieldAction` may end a list of groups of fields and add an item to it inline, such as "Add a description" after a
  list of descriptions (#288, `docs/decisions/0066`). It takes `unavailable` and `reason`, as `Button` does, for a list
  that cannot grow: it keeps its Tab stop and says why. The contract says where it goes, what describes it, where focus
  goes on add, dismissal and removal, and its rhythm: its box is its reach, a list row tall, one group gap after the
  last group, with a larger gap after it.
- `--datum-field-label-size` and `--datum-field-label-line-height`: a field label's size and line, read by the label,
  the label row and `FieldAction`, the metadata size and line by default (#288). Nothing changes in DATUM's defaults. A
  product that raised its labels with a font of its own on `.datum-field-label` sets these instead, and its text
  actions follow.
- `FieldCommand`: one command in a field label row's `action`, where a menu of one would hide it, such as "Stop citing"
  (#309, `docs/decisions/0066`). It is `FieldMenu`'s trigger, `.datum-field-label-action`, with the command's own icon
  in place of the ellipsis, at the same size and 1.5 stroke: quiet at rest, hung at the row's end, the chip and its
  ring. Named by `label`, shown as its tooltip above it, described by the field's label; `unavailable` and `reason`
  as on `FieldAction`. In plain HTML, an `<svg>` inside the button. One action per row: a menu or a command. Nothing
  to migrate; a product that used a one-item `FieldMenu` for a single command can use this instead.

### Changed

- A time-series chart says "Inspecting" before the values at a moment that is not the latest, as it says "Latest"
  before the latest ones (#312). `inspectingLabel` had no default, in `TimeSeriesChart` and in
  `@assurance-forge/datum-charts`, so an inspected moment was said with no word before it. Pass `inspectingLabel` to
  translate it. Its module is now `time-series-chart/TimeSeriesChart.tsx`, named as its folder; the package's
  exports are the same.
- **Breaking: `@assurance-forge/datum-css/src/*` is gone** (`decisions/0044`, #60). Every component's
  styles now have a folder of their own, so the package no longer exports its source layout. Import the whole
  package (`@assurance-forge/datum-css`, or `/bundle.css` without a CSS `@import` resolver), or one component's
  styles by its named entry point, `@assurance-forge/datum-css/components/<name>.css`, and `/base.css` first. Where
  you import files one by one, keep the order of `src/index.css`, which the cascade relies on. Nothing a class
  draws or does changes. To migrate, replace each path:

  | Imported until now | Import instead |
  | --- | --- |
  | `datum-css/src/index.css` | `datum-css` |
  | `datum-css/src/base.css` | `datum-css/base.css` |
  | `datum-css/src/field.css` | `datum-css/components/field.css`, `components/checkbox.css` |
  | `datum-css/src/quantity.css` | `datum-css/components/quantity.css` |
  | `datum-css/src/selection.css` | `datum-css/components/segmented-control.css`, `components/tabs.css` |
  | `datum-css/src/overlay.css` | `datum-css/components/popover.css`, `components/menu.css`, `components/menu-bar.css`, `components/tooltip.css`, `components/dialog.css` |
  | `datum-css/src/layout.css` | `datum-css/components/toolbar.css`, `components/panel-and-section.css`, `components/subject-commit-and-reference.css`, `components/property-grid.css`, `components/status-bar.css`, `components/status-bar-button.css`, `components/status-bar-message.css`, `components/status.css` |
  | `datum-css/src/components/<name>/<name>.css` | `datum-css/components/<name>.css` |

  Each `datum-css` above is `@assurance-forge/datum-css`. A file may build on another, as `menu.css` draws on the
  surface in `popover.css`, which its header names: import both.
- A button that opens a menu draws `Select`'s chevron at its end, after its label and its own icon, pointing down and
  mirrored right to left; the open button takes `surface.pressed`, and the chevron does not turn (#281,
  `docs/decisions/0070`, option B, chosen by the owner). It comes from the attributes: `.datum-button` with
  `aria-haspopup="menu"` or `"true"`, which `Menu`'s trigger already has, so no prop is added. An icon-only trigger and
  a button that opens a popover or a dialog draw none. Migrate: remove any chevron icon a product put on a menu
  trigger; Assurance Forge removes the leading `ChevronDown` from Repair and Hidden kinds. Plain HTML adds
  `aria-haspopup="menu"` and keeps `aria-expanded` with the menu.
- The diagram canvas's rules settle five points from Assurance Forge (#290, `docs/decisions/0023`). A selected
  connector is 2.5px in `selection.indicator`, snapped up to whole device rows, and a hovered one 2px in
  `line.control`; a selected solid shape (GSN's choice) keeps its fill, with the second 1px line 1px outside it; a
  selected shape too small for the inner line, where nothing else marks it, has a 2px outline; a corner badge over the
  selection or focus lines has a 1px `surface.canvas` halo; in forced colours focus is one 2px `CanvasText` ring. The
  workbench's `DiagramCanvas` now draws the last two that apply to it: focus in forced colours as one 2px ring, where
  it drew two 1px lines, and a 2px outline on a selected node too small for the inner line in forced colours. A
  product's renderer follows the contract; Assurance Forge moves its choice's 2px ring to the 1px line outside.
- A `FieldAction`'s reach is padding, not margin: its box is a list row tall, so space is measured to it, and a
  neighbouring margin no longer collapses into it. The look and the layout are the same; its focus ring, still 1px
  round the words, is drawn on a pseudo-element (`::after`), and its `::before` hit area is gone (#288). CSS of a
  product's own that styled `.datum-field-action`'s `outline` or `::before` moves to `::after`.

### Fixed

- `Steps` keys its steps by place, so two steps with the same name no longer collide (#312).
- `vanilla.html` shows `Steps` in plain HTML; the registry rows of Steps, the time-series chart and List list the
  decisions and plain HTML they lacked; stale comments on the toggletip's word joiner say what
  the contract does; and the progress bar's indeterminate cycle says why its 1600ms is not a motion token (#312).
- An unavailable `Select` option's reason, a `Select` option's `detail` and a `MenuItem`'s `note` no longer fail
  axe's `label-content-name-mismatch` (serious) (#315). Each is the element's description, not part of its name, but
  its words were text inside the element that carries the role, so axe counted them in its visible label, and a
  product with an axe gate failed with a Select's list or such a menu open.
  Each is now drawn with CSS from `data-text` on its element, which is `aria-hidden`, and the same text, visually
  hidden, is the description, as a menu's shortcut has been since #241. The look is the same, to the pixel, and the
  name and the description are as before. A `detail` that is not text is drawn as it was, and axe still reports it.
  Plain HTML: put the text in `data-text` with `aria-hidden="true"` on `.datum-select-option-note`,
  `.datum-select-option-detail` and `.datum-menu-item-note`, and the text in a `.datum-visually-hidden` element that
  `aria-describedby` names; the item is named with `aria-labelledby` (the headers of `select.css` and `menu.css`).
  Markup with the text inside still draws as before. A `ListBox` item's second line is left as text, because it is
  on the page, where drawn words could not be found in page or copied: axe still reports such an option when it
  counts the line, WCAG 2.5.3 holds (the visible label is the name), and a product's axe gate excludes
  `.datum-list-item[role="option"]:has(.datum-list-item-description)` from that rule (`docs/components/list.md`).
- Right to left, an open `Section`'s chevron points down, and a closed one to the inline end, the left; it pointed
  sideways when open (#300). The drawn sides mirror, so `.datum-section-header::before` now turns the other way under
  `:dir(rtl)`, as the tree's and `Select`'s do. Nothing to migrate.
- A `MenuItem` with a `note` is laid out as a list item with a second line: 4px block padding, at least a control
  tall (32, 40 or 48px by density), so the focus ring clears the note's descenders, and its icon, shortcut and marks
  on the label's first line, where they were centred on both lines (#281, `docs/decisions/0028`). Plain HTML gets it
  from `.datum-menu-item-note` inside the label. The note stays the item's description, not part of its name (see
  #315 above for axe's `label-content-name-mismatch`). Nothing to migrate.
- A windowed `Tree` or `Table` whose rows are of several heights in like numbers no longer forgets every row height
  each time its view moves, which kept End from settling (#261, `docs/decisions/0043`).
- In forced colours a `FieldAction` is drawn in `LinkText` and underlined at rest, so it is told from static text
  (#289). A `FieldMenu` trigger's tooltip, which repeats its name, no longer describes it (with #268).
- Tab and Shift+Tab in an open `Menu`, `MenuBarMenu` or `ContextMenu` close it and its submenus, run no item, and
  move the focus on from the trigger (from the element a context menu was opened on), as the WAI-ARIA menu button
  does. They did nothing (#273).
- A `Tooltip`, or a `Menu`'s `tooltip`, that only repeats its trigger's name (its `aria-label` or text, case and
  spacing aside) no longer describes the trigger, so a screen reader reads the name once (#268).

## 0.4.4

Since 0.4.3: the design changes chosen for issues found taking DATUM into Assurance Forge. A field's action, a "⋯"
menu at its label row's end and a quiet text action such as "Add a language…" under it (#250); a row action the
list owns, outside the option (#253); a tree row's line, reached by Alt+↑, and the diagram canvas's connector
route and ring (#257); the row a context menu is open for, outlined 1px (#252); a toggletip on quantities and on a
segmented choice (#242, #247). Changed: a selected diagram node's double outline (#256), menu labels sharing one
start (#248), a refused `ChoiceField` marking only its refused part (#255), and a mark over a control hung from its
label's line (#247). Every entry says how to migrate; nothing is removed. Published from the tag `v0.4.4` under the
`latest` dist-tag.

### Added

- **A tree row's part, such as the line into it** (#257, decisions/0068). `TreeNode.part = { label }` gives a row below
  the roots one selectable part, here the line that places it under its parent in the diagram the tree outlines. Alt+↑
  moves from the row to its part and selects it, Alt+↓ back; the part takes the row's place at its level and position,
  named by `part.label`, and ↑/↓/←/→/Home/End act from it as from its row. `selectedPart` says the part is selected, not
  the row (then the row is not `aria-selected`), and `onSelect` takes a second argument, `part`. `treeTarget(target,
  source)` tells a Delete handler or a context menu's `onOpen` whether the line or the row is meant. The look is a 1px
  `selection.indicator` elbow in the row's indent, and focused a 2px ring round the indent step and the mark column; in
  forced colours a 2px `Highlight` elbow and a `CanvasText` ring. Plain HTML: a `.datum-tree-part` in the row's toggle,
  and `data-part="selected"` or `"active"` on the row (tree.css). The contract's Diagram canvas section and Keyboard
  table now give a connector its keyboard route (Alt+↑ from the node it leads to), its ring (a 2px band 3px clear along
  its route, beneath the diagram) and say where a node's ring goes; decision 0023 is amended. **To migrate:** nothing
  for a tree without parts; an `onSelect` that takes one argument still works. To offer lines, give each row below the
  root a `part`, keep `selectedPart` with the selection, read `onSelect`'s second argument, and use `treeTarget` in the
  Delete and context-menu handlers. Without React, swap the row's element for one with `data-part="active"`, the part's
  `aria-label` and its selection, and focus it.
- **A row action on a list** (#253, decisions/0067). `rowAction` on a selection `ListBox` gives the selected row a
  menu of commands from a quiet "⋯" at its end, drawn as the field's action (0066): a button the list owns, after the
  list in the Tab order, outside every option, named for its row ("Actions for Sn1: Evidence is stale"; the words are
  `actionLabel`), as its menu is. It follows the selected row as the list scrolls, wraps or is drawn again, and every
  row keeps its room. Where the pointer can hover, the row under it has one too, not a Tab stop, which opens that
  row's menu without selecting it and marks the row (`data-context-target`). `onAction` gets the item's id and the
  row's value. `Menu` takes `onOpenChange`; `ListRowAction` is exported. Plain HTML: the list in a `.datum-list-frame`
  and a `.datum-list-row-action` after it, which the page places on the selected row (list.css). A list's meta now
  keeps its words in every script (`word-break: keep-all`), so a long Japanese name wraps before its meta does.
  **To migrate:** a product that put a button or a `Toggletip` inside an option moves the command into `rowAction`'s
  menu, and the (?)'s text into that menu or the selected row's details. With `rowAction` the list is wrapped in a
  frame: `className` stays on the list, so a list sized as a flex child is sized through its frame's parent.
- **The row a context menu is open for is marked** (#252, decisions/0065). On a list's or a tree's row that is not
  selected, a 1px outline in `line.control` inside the row shows which row the menu's commands act on, while the menu
  is open; a selected row looks as it did, and the focus ring wins. In forced colours it is 1px `CanvasText`.
  `useContextMenu` sets `data-context-target` on the row under the pointer, or the focused row for Shift+F10 and the
  Menu key, and removes it when the menu closes. **To migrate:** nothing in React where the trigger props hold a
  `ListBox` or a `Tree`; name the menu after its row, and its destructive items too. Without React, set and remove
  `data-context-target` on the row as the menu opens and closes.
- **An action on a field** (#250, decisions/0066). `action` on `Field`, `FieldLabel`, `ReadOnlyField` and
  `ChoiceField` holds a `FieldMenu`: an icon-only menu trigger at the label row's end, drawn and hung as the label's
  (?) mark is over a control, after the mark and the status, named from the label ("Actions for Description EN,
  English"; the words are `actionLabel`), its menu ending on its end. `FieldAction`, in `after` on `Field` and
  `ReadOnlyField`, is a quiet text button under the field, such as "Add a language…", described by the field's label.
  Plain HTML: `.datum-field-label-action` as the label row's last child, and `.datum-field-action`. The contract adds
  a rule for every menu: one from a trigger at a region's end places its end on the trigger's end. **To migrate:** a
  product that drew its own "⋯" in a grid beside `FieldLabel` gives `action={<FieldMenu>…</FieldMenu>}` instead, and
  drops its grid column and its `placement`. `MenuAction` is now exported.
- **`QuantityField` and `QuantityRow` take `toggletip`** (#242). The field's mark is in a label row beside its one
  `<label>`, as `Field`'s, so its name is the label's text and axe no longer finds two labels. A row's is in its
  label cell after the last word. **To migrate:** where a product drew a `FieldLabel` with the mark and a hidden
  second label (`hideLabel`), pass `toggletip` to the field instead. Plain HTML: a `.datum-field-label-row` in the
  `.datum-quantity-cell` (`quantity.css`).
- **`SegmentedControl` takes `toggletip` after a shown legend** (#247), hung over the choice as a field label's is:
  the chip 2px round the glyph, the ring on its edge, the hit area clear of the choice. The group is named by the
  legend's text alone. **To migrate:** where a product drew the legend outside the group and placed the mark
  itself, pass `showLegend` and `toggletip`. Plain HTML: the legend is a `.datum-field-label-row`, and the fieldset
  takes `aria-labelledby` on the legend's text (`selection.css`).

### Changed

- **A selected diagram node is marked by a double outline, not by colour alone** (#256, decisions/0023). Its
  `selection.indicator` outline takes a second 1px line 1px inside it, so a selection reads without colour (WCAG
  1.4.1). Every line stays 1px. **To migrate:** a product's renderer draws the inner line for a selected node: the
  shape's path inset by 2px, stroked 1px. One that drew a 2px selected outline goes back to 1px and adds it.

- **Menu labels share one start when only some items have an icon** (#248, decisions/0064). Once any item in a menu
  has an icon, every label leaves its room, as beside the check column. A menu with no icon does not change. **To
  migrate:** nothing; CSS only. A menu with a single icon now indents all its labels: leave that icon off if the
  indent is not wanted.

- **A refused `ChoiceField` marks only the part its reason is about** (#255, decisions/0051 rule 10). A name a
  file cannot hold no longer makes its language look wrong. `onCommit` may return `{ reason, part }`, with `part`
  `'text'`, `'choice'` or `'both'`, and `error` takes `errorPart`; only that part takes the error colour and
  `aria-invalid`, and a part not refused keeps its pending dash. A reason alone is about the pair and looks as
  before. `SegmentedControl` takes `invalid`, for a group whose message is elsewhere. **To migrate:** nothing in
  React; return `{ reason, part: 'text' }` where a reason is about the text. Plain HTML now marks each part by its
  own `aria-invalid`: for a refused pair, put `aria-invalid="true"` on the fieldset as well as on the input, which
  alone now means the text.

- **A mark over a control hangs from the line the label is on** (#247). A field label's toggletip (and a stacked
  property label's) took its lift and glyph offset from `--datum-type-metadata-line-height`, so on a product's
  tighter label line (11px on 14px) its 24px hit area reached 2px into the control, and where the row's line was
  16px and the token 14px its glyph sat 1px above the line's centre. Both now come from `1lh`: the hit area ends
  on the control's top edge, and the glyph is centred on the line, at any label line. A `FieldLabel` in a
  product's grid centres its line the same way. At the token's line nothing moves. **To migrate:** nothing; CSS
  only. A product that raised its stand-in mark by hand (`translate`) can use DATUM's.

## 0.4.3

Since 0.4.2: six fixes found taking DATUM into Assurance Forge. A refused `ChoiceField` draft is said once (#255); a
standalone input shows when it is refused (#254); a segment of a wrapped segmented choice is a full target (#246); a
menu item's shortcut is its `aria-keyshortcuts` and no longer trips axe (#241); an open menu closes when its trigger
becomes unavailable or loading (#245); and a field's error that comes while it has focus is said (#251). **To
migrate:** nothing has to change in React. A product that kept a menu's items unavailable while its trigger was busy
can stop. Plain HTML that draws a menu shortcut can move its text into the `<kbd>`'s `data-keys`, with a hidden
description and `aria-labelledby` (`overlay.css`). Published from the tag `v0.4.3` under the `latest` dist-tag.

### Fixed

- A `Menu` that is open when its trigger becomes unavailable or loading closes, and the focus goes back to the trigger
  (#245). Since 0.4.1 such a trigger opened nothing, but a menu already open kept its items available. A product that
  kept its items' state for this can stop.
- A `Field` whose `error` appears, or changes, while it has focus says it once in a polite region, as `ChoiceField`
  does a refusal (#251). A description that changes under focus is not read, so an error checked as it was typed went
  unsaid until the field was left and found again (WCAG 4.1.3).
- A `MenuItem`'s `shortcut` is its `aria-keyshortcuts`, in ARIA form ("Ctrl+Z" is "Control+Z"; a new `keyshortcuts`
  prop gives it where the text is localised), and axe no longer reports `label-content-name-mismatch` on the item: the
  shortcut is drawn from `data-keys`, and the same text, visually hidden, describes the item (#241). Plain HTML can
  move a shortcut's text into the `<kbd>`'s `data-keys` and a hidden description, and name the item by its label with
  `aria-labelledby` (`overlay.css`); the old markup still draws.
- `ChoiceField` no longer sends a refused draft again when the field is left, or on Enter, until the draft changes,
  so its refusal is said once (#255).
- A single-line `input.datum-input` with no `.datum-input-group` takes the error boundary when `aria-invalid="true"`,
  and its focus ring moves outside it; disabled, it takes the divider boundary on the panel fill, as a group and a text
  area do (#254).
- A segment of a segmented choice is the control's full height, in every row: it was 1px short, so a choice that
  wrapped failed WCAG 2.5.8 (target size). A single row looks as before; wrapped rows are a pixel taller each (#246).

## 0.4.2

Since 0.4.1: an external link's arrow that stays with its last character (#238), and a monospace read-only value that
breaks as an address (#239). The fonts come from fontsource 5.3.1 and 5.3.2: Plex Mono's Latin files change, and it gains
a symbols subset; no screen in the workbench changes. **To migrate:** nothing has to change in React. Plain HTML that
draws an external link can add the piece below. Published from the tag `v0.4.2` under the `latest` dist-tag.

### Fixed

- An `ExternalLink`'s arrow no longer stands alone on a line, or covers the last character, where an address ends at a
  line's end (#238). In plain HTML put the last character in a `.datum-external-link-end`, with `data-end` on the link
  (`external-link.css`); without it the arrow is drawn as before.
- A `ReadOnlyField` in `mono` breaks between any two characters, as an address does, so a path fills its lines (#239).

## 0.4.1

Since 0.4.0: palettes, so each product has its own colours (#82); a loading `Button` that keeps its width (#220); a
`Menu` or `Popover` whose trigger cannot act opens nothing (#225); the focus kept when a `Dialog` closes after awaited
work (#226); and Japanese field messages that break between phrases (#227). **To migrate:** nothing has to change. A
product in `blue` sets `palette="blue"` on its outermost `DatumRoot`. Look at a loading button that a product had widened
or delayed itself, and at a product's own workarounds for #225 and #226, which can go. Published from the tag `v0.4.1`
under the `latest` dist-tag.

### Added

- Palettes, so each product has its own colours (#82, `decisions/0063`). `palette="blue"` on the outermost `DatumRoot`, or
  `data-datum-palette="blue"` in HTML, gives a blue accent on greys that belong with it, in both themes. Without one nothing
  changes: the default is `moss`. `tokens.ts` has `palettes`, with every role in each.

### Fixed

- An unavailable or loading trigger of a `Menu` or a `Popover` opens nothing, by pointer, touch or key. A press on an
  unavailable one says its reason, and the focus stays on it (#225). A product that also made such a menu's items
  unavailable can stop.
- The focus returns when a `Dialog` is taken away after awaited work. It could be left on the page's body, most in
  Firefox and WebKit, with `returnFocus` or without (#226). A product's `flushSync` round the closing can go.
- A field's hint or error in Japanese breaks between phrases, not inside a word, as a dialog's sentences do (#227).

### Changed

- A loading `Button` keeps its width, so what stands beside it no longer moves. After 300 ms the spinner takes the
  label's place; a quicker answer shows none. `aria-busy` and the ignored clicks come at once, and the label is still the
  name (#220, `decisions/0062`). In plain HTML too. A product's own wait before `loading` can go.
- The contract says what a name and its language are in a dialog whose button commits: a `SegmentedControl` above a
  `Field`, not a `ChoiceField` (#228, `decisions/0051`).

## 0.4.0

The first release that is not a candidate, and so the one a plain install gives: 0.4.0-rc.14 with `CodeBlock`
(#160), and Escape on a help text opened by hovering no longer closes the dialog around it (#222). From here versions are
plain: a fix or an addition is 0.4.x, and a major change is 0.5.0 (`decisions/0013`). **To migrate** from 0.4.0-rc.14:
nothing has to change, but look at a product's own `::before` and `::after` (#221, below). From an earlier candidate, read "To migrate" in
each section from yours up to this one. Published from the tag `v0.4.0` under the `latest` dist-tag; `next` stays at
0.4.0-rc.14.

### Added

- `CodeBlock`, and `.datum-code-block` in plain HTML: a command or a configuration to read and copy, in mono, scrolled
  sideways in its box and reachable from the keyboard (#160, `decisions/0061`). Its Copy is the product's own button. A
  product's own `<pre>`, with its Tab stop and ring, can go.

### Fixed

- Escape on a `Toggletip` or an `AnchoredTooltip` opened by hovering closes only its text. It closed the dialog around it
  too, and what was typed there was lost (#222).
- A loading button's spinner is 16px, not 20px, so the button grows 4px less. `box-sizing: border-box` now reaches
  `::before` and `::after` inside a DATUM root, as it was meant to: look at a product's own there that have both a size
  and a border or padding (#221). DATUM's drawn arrows keep their size.

## 0.4.0-rc.14

Since 0.4.0-rc.13 the result of a button in a dialog has a place beside it (`.datum-action-row`, #156), `ListBox` takes
`inset`, `ReferenceLink` `inline`, `Field` and `ReadOnlyField` `mono` and `MenuBarMenu` `onOpenChange` (#141, #147, #214,
#215), and text keeps its language in a table's tooltip (#212). **To migrate:** nothing has to change, but look at three
things. A `ReadOnlyField`'s text is 9px in from its label. `.datum-mono` on a `.datum-input` now sets it in monospace; it
had no effect before. A segment's label is one item, so an icon goes in `icon`, not in the label. Published from the
tag `v0.4.0-rc.14` under the `next` dist-tag.

### Added

- `.datum-action-row` and `.datum-action-result`, for what a button did, said beside it in a modal dialog (#156,
  `decisions/0060`).
- Contract: Ctrl+Enter (Cmd+Enter) in a multi-line field confirms its dialog, never a destructive one (#161); an option
  for no language shows "None" (#185); the space between stacked fields (#185); and where `lang` goes on text in a language
  in a tree, a table, a list, a menu or a link (#196). All in `decisions/0060`.
- `ListBox` takes `inset` (`data-inset` in plain HTML), for a list among the headings, text and fields of a padded
  page: its labels line up with them (#141, `decisions/0059`). A product's own rules for this can go.
- `ReferenceLink` takes `inline` (`data-inline`), for a reference in a heading or a sentence (#147, `decisions/0059`).
- `MenuBarMenu` takes `onOpenChange`, called however its menu opens or closes (#215). Use it to ask what an item's
  availability needs only when the menu opens.
- `Field` and `ReadOnlyField` take `mono` (`.datum-mono` on `.datum-input` or `.datum-field-value`), for an identifier or a
  code (#214). A product's own rule for this can go.
- `.datum-subheading`, a class for the headings between the parts of a page, a panel or a dialog that do not
  collapse (#162, `decisions/0059`).

### Changed

- A `ReadOnlyField`'s text starts and ends where an editable field's does, 9px in from its label (#185,
  `decisions/0060`).
- A `Select` option's `detail` is its description, so a screen reader reads it after the name. The name does not change (#213).

### Fixed

- An open `Dialog` takes the system's colours in forced colours (Windows contrast themes). It kept DATUM's own, inherited
  from the scrim's `forced-color-adjust`.
- Japanese text with its own `lang` in a table's cell breaks between phrases where the interface is in another language,
  in Chromium (#196).
- A segment whose label is several nodes, such as a sentence with a name in a `<span lang>`, keeps them together: only the
  icon is set apart by the gap (#211). A product's own `<span>` round such a label can go. An icon goes in
  `icon`, not in the label, where it no longer takes the icon's size.
- A menu item that becomes `unavailable` while its menu is open has its `reason` as its description (#215). It was drawn,
  and a screen reader was not told.
- The tooltip of a cut table cell keeps the `lang` of each part of the cell's text (#212).

## 0.4.0-rc.13

Since 0.4.0-rc.12 `Dialog` and `Select` take a `toggletip`, `Popover` a `description` and `StatusBarMessage` a `tone`
(#95, #96, #205, #98), a draft in a `ChoiceField` is not lost when the field becomes read-only (#199), and the focus is
kept through a closed dock and before a dialog that follows a question (#200, #102). **To migrate:** nothing has to
change, but look at three things. A `<p>` straight in a `Popover` has no margin of the browser's. Hiding a `Workspace`
dock moves the focus to the button of the view that was on, so a test that expects the first view's changes. Content
wider than a `Dialog` goes in a scroller of its own. Published from the tag `v0.4.0-rc.13` under the `next` dist-tag.

### Added

- `Dialog` and `Select` take a `toggletip`, after the last word of the title or the label and outside every name and
  description, as `Field` and `Section` do (#95, #96, `decisions/0056`). Plain HTML puts a dialog's title and its
  mark in a `.datum-dialog-title-row`. A product's stand-ins for these can go.
- `StatusBarMessage` takes a `tone`: `error` for what was refused or failed, `warning` for what was done with a loss (#98, `decisions/0058`).
- `Popover` takes a `description`, as `Dialog` does: a sentence or two drawn first and read as focus moves in (#205,
  `decisions/0053`). A `<p>` straight in a popover no longer has the browser's margins.
- `langOf` is exported: the `lang` for text in a language, as the fields set it, for a product that marks such text
  itself (#196). A product's own copy can go.

### Fixed

- `ChoiceField`: a draft is no longer lost when the field becomes read-only, unavailable or disabled (#199):
  `onCommit` gets it once, then. An `onCommit` that cannot take it returns a reason, as before. An unavailable field
  with no `reason` no longer takes a click on its choice.
- `ConsequencePopover`, confirming: focus is no longer lost to the page when the question is followed by a dialog
  (#102, `decisions/0057`). A click without a press, as an assistive technology sends, puts focus on what was
  clicked, and any answer gives it back to the control that asked before `onConfirm` or `onCancel` runs. A click or
  a focus that `onConfirm` makes itself no longer calls `onCancel` too.
- `ListBox`, `Tree` and `Table`: in Firefox a row that a key moves to is scrolled wholly into view, as it already was
  in Chromium and WebKit (#202). Before, part of it could stay cut off by its scroller.
- `Dialog`: a wide `Table` in its body no longer widens the title, the actions and the body past a narrow dialog (#203).
  Put the table in a scroller of its own, which now scrolls by itself.
- Japanese in a `Table`'s cells and in a popover's sentences breaks between phrases, not inside a word, in Chromium
  (#204, #205).
- `Workspace`: a tier change that leaves the focus on a closed dock's view button no longer loses it at the next one
  (#200). The focus goes back to the control it was on, or to the view's first control when it was on the button
  already. Before, it could go to a field in the centre, such as a canvas's zoom. Hiding a dock moves the focus to
  the button of the view that was on, not the first view's.
- `Table`: a click or a double click in what a control in a cell opened, such as a `Toggletip`'s text, no longer
  selects the row or runs its action, and a mark's focus ring is whole in a compact row.

### Documentation

- News that arrives while an action still applies replaces the message, and the action's label names what it acts
  on: "Undo statement change" (#139). A consequence is said once: in the popover where there is a control to point at,
  otherwise in the status bar (#99, `decisions/0058`).
- A list whose rows can each be asked about is a `Table` with a `Toggletip` on every row, not a `ListBox` (#97,
  `decisions/0056`). It needs no new props; give the table a `linksHint` that names the explanation. The Components page has
  an example.

## 0.4.0-rc.12

Since 0.4.0-rc.11 the names of fields in a language start with what is seen (#182), a change of `Workspace` tier
keeps the focus where it was (#153), a control inside a list item keeps its own keys and clicks (#177), and a
consequence popover does not cover the field the focus has moved to (#184). There are no new props. **To
migrate:** a test or a script that finds a field in a language, or an option with an `accessibleName`, by its
exact name changes: "Description EN, English", not "Description, English"; "DE German", not "German". Published
from the tag `v0.4.0-rc.12` under the `next` dist-tag.

### Fixed

- A field in a language and an option of `ChoiceField` or `SegmentedControl` are named by what is seen, then by
  what it stands for (#182, WCAG 2.5.3): "Description EN, English", 「説明 EN（英語）」, "DE German". Before, the
  code was not in the name, and a voice command that says it found nothing. Chromium no longer puts a space before
  the comma. An `accessibleName` that starts with the label is still the whole name. Plain HTML changes
  its hidden words to match (`packages/css/src/field.css`).
- An `alertdialog` described by its paragraphs no longer reads out a control inside one, such as a `Toggletip`'s
  mark (#175, `decisions/0053`). A product's stand-in for this can go.
- `Workspace`: a change of tier keeps the focus in the view that had it, on the same control, and that view is
  the one chosen in its new dock (#153). A text field keeps its caret. Before, the focus went to another dock's tab. The dock the view belongs
  to hears it through `onActiveViewChange`, as from `showView`. A product's stand-in for this can go.
- `ConsequencePopover` opens above its control where, below, it would cover the control that the focus has moved
  to, such as the next field after a Tab (#184).
- `ListBox`: a key or a click on a control inside an item, such as a `Toggletip` in its `meta`, or in what it
  opens, is the control's (#177). Before, Space never opened it, the arrows left it, and a click on it also chose
  or opened its item. A product that stops those keys itself can stop doing so.
- `ConsequencePopover` and `Notice`: an F6 pressed as soon as they are drawn reaches their action (#176). A
  product's workaround for this can go.
- `ChoiceField`: Escape on the choice takes the focus back to the option it puts back, the group's one Tab stop
  (#183). An Escape that puts the text back is a step of the browser's own undo, as typing is, so Ctrl+Z takes it
  back and does not mix the two texts (#187).

### Documentation

- A canvas line of n px is n times a 1px line's device rows (#142). A product's mark may keep fixed identity
  colours instead of steps of the accent (#150, `decisions/0031`). A rail's button is named by the view alone,
  since `aria-expanded` says that it is closed (#100). One command on each item of a plain list is a button at
  its end, and a command that opens a dialog for more ends in an ellipsis (#151).

## 0.4.0-rc.11

Since 0.4.0-rc.10 a dialog can say where focus starts and returns (#125, #174), a quantity can be a whole number
with no unit (#172), an Escape that a quantity field uses no longer closes the dialog around it (#171), and a
focused link in a cut table cell is seen (#135). **To migrate:** a product that puts every `QuantityProblem` code
into words adds `integer`. An `alertdialog` with a `danger` action and no `autoFocus` now starts on its first
action that is not one, not on itself. Published from the tag `v0.4.0-rc.11` under the `next` dist-tag.

### Added

- `integer` on a `QuantityDef`: a whole number, such as a count (#172, `decisions/0054`). A fraction is refused as
  it is typed, and no arrow step makes one. **To migrate:** a product that puts every `QuantityProblem` code into
  words adds `integer` ("Enter a whole number, such as 12.").
- `initialFocus` on `Dialog`: what has focus as it opens, by ref or id (#125, `decisions/0055`). Without it, an
  `alertdialog` with a `danger` action now starts on its first action that is not one, so its safe button
  no longer needs `autoFocus`. An `autoFocus` inside the dialog is still kept.
- `returnFocus` on `Dialog`: where focus goes as it closes when what had focus before it has gone or is disabled,
  or nothing had (#174, #125). A product's own code that moves focus off the page's body after a dialog can go.

### Fixed

- `QuantityField` and `bindQuantityInput`: an Escape that puts the text back no longer also closes the dialog or
  popover the field is in (#171). A product's workaround for this can go.
- `QuantityField` with `unit: ''` has no empty unit column, so its digits end at the field's inner edge (#172).
  In plain HTML, leave out the unit element and set `data-unitless` on `.datum-quantity`. In a property grid it
  keeps the group's columns. Messages about its bounds have no gap where the unit would be.
- `QuantityField`: an entry the owner refused no longer has `aria-valuenow`, and `required: true` gives
  `aria-required` (#172).
- `Dialog`: focus returns without a ring after a press also when the product closes the dialog itself, or takes it
  away (#174).
- `Table`: a focused link past the cut of a truncated cell is no longer painted blank (checked in
  Chromium; WebKit, where #135 saw it too, is not checked yet). The cell shows it from its start, and the tooltip underlines it where the cell holds several (#135).

## 0.4.0-rc.10

Since 0.4.0-rc.9 there are fields for text in a language: `ChoiceField`, `language` and `status` on a field,
and `ReadOnlyField` (#163, #164, #165). Lists take Enter, Space and typed names (#129, #148), and a set of
fixes covers dialogs, popovers, tooltips and statuses. **To migrate:** a `Dialog` with no `description` is no
longer described by its body, so pass a message to be read as it opens as `description` (#159); and a product
with plain letters as shortcuts inside a `ListBox` needs other keys there, since a letter now goes to an item
(#129). Published from the tag `v0.4.0-rc.10` under the `next` dist-tag.

### Added

- `ChoiceField`: a single-line text whose value carries one of a few options, such as a name and its
  language, committed together (#163, `decisions/0051`). The choice is a segmented control at the field's
  height, before the text, and wraps above it when the field is narrow. One draft: both boundaries dash while
  it differs, Escape puts both back, Enter or focus leaving the whole field commits both once, never during an
  input method's composition, and a value awaiting its answer is not sent again; a failed commit (a throw or a
  rejected promise) leaves the draft not applied, to send again. Refused (at once or from a promise), read-only, unavailable with a reason, and disabled; `aria-describedby` takes a grid `FieldLabel`'s
  `statusId`. Plain HTML:
  `.datum-choice-field` (`@assurance-forge/datum-css/components/choice-field.css`).
- A field in a language (#165): `language` on `Field` and `FieldLabel` shows the code in the label ("Description
  · EN"), says the language's name in the interface's language ("Description, English"), from
  `Intl.DisplayNames`, and puts `lang` on the control (`en_US` written as `en-US`); `null` is "no language" and
  `lang=""`. `ReadOnlyField`
  shows a value where a field would be, as text, not a Tab stop. `LanguageLabel`, `languageCode` and
  `languageName` for a product's own labels. Plain HTML: `.datum-field-language`, `.datum-field-value`.
- A status in the label row (#164): `status` on `Field`, `FieldLabel` (with `statusId`) and `ReadOnlyField`, a
  `Status` outside the `<label>`, at the row's end, read as the control's description. Plain HTML:
  `.datum-field-label-status`.
- `Option.accessibleName` on a `SegmentedControl`'s options: a code seen, a name read ("EN", "English"); and
  `ref` on `SegmentedControl`, for a popover anchored to the group.
- Workbench: the **Case languages** screen, Assurance Forge's element properties for a case in two languages,
  with fixtures for English and Japanese (reference), English only (with either interface language) and a
  stress case (four values, one with no language, a German name, long Japanese, a 200px dock).
- `ListBox`: typing a name goes to the next available item whose label starts with it, as in a `Tree`
  (#129, `decisions/0052`). It selects the item in a selection list and only moves the focus in an action
  list. A product that used a plain letter as a shortcut inside a list should know the list now takes it.

### Changed

- `Dialog` without a `description` no longer has its whole body as its description, which read out every
  control of a form as it opened (#159, `decisions/0053`). **To migrate:** where a `dialog`'s body is a
  message to be read as it opens, pass it as `description`. An `alertdialog` needs nothing: it is described
  by the paragraphs (`<p>`) of its body, without the controls under them. `children` is now optional.

### Fixed

- `Field`: an `aria-describedby` given to it adds to the description it builds (the hint or error, the unit)
  instead of replacing it, so a grid `FieldLabel`'s status can be named without losing the rest.
- `ListBox`: Enter or Space selects the focused item when it is not selected yet, so Tab then Enter chooses
  the first item of a list with nothing selected (#148). Both still bubble, for an action of the product's
  own. The first ArrowDown still selects that item, as `decisions/0049` has it.
- `ListBox`: with every item unavailable the first one holds the Tab stop, in a selection list as in an
  action list, so the list can still be reached and read (#129). When the items change under the focus and
  none is available any more, the focus stays in the list, on its item if that is still there.
- List: an item's icon and meta sit on its label's first line when the label has more than one, instead of
  between its lines (#134).
- List and tree, forced colours: a selected row has a bar on its inline-start edge, not the outline that also
  says where the focus is (#129).
- List and tree: a row is the box that absolutely placed content in it stays in, so hidden text in a label
  scrolls with its row (#151). A product that set `position: relative` for this can drop it.
- `ConsequencePopover`, `Toggletip`, an unavailable control's reason and `AnchoredTooltip` hear an Escape or a
  press elsewhere from the moment they are drawn. One that came within some milliseconds of opening was lost
  (#152). A product's workaround for this can go.
- `StatusBarMessage` is announced while a modal `Dialog` is open (#131). Its action stays behind the modal. In
  plain HTML a native `<dialog>` opened with `showModal()` still silences the page behind it.
- `Status`: when its words wrap, the glyph is on the first line, not between the lines, and Japanese
  breaks between phrases, as in a dialog, and never before a small kana or a long-vowel mark (#155).
- `Dialog`: Japanese in the title and the sentences breaks between phrases, not inside a word, in Chromium and
  WebView2 (#126, #133). In every language a long word in a sentence wraps inside the dialog.

### Tooling

- `pnpm accept` starts a dev server of its own on a free port, and never uses one already running, which may
  serve another checkout or a path from before a file moved (#120). `playwright test` on its own still uses
  the dev server on 5180.
- Browser checks that waited a fixed time now wait for the state, or time the change in the page (#106).
  The long tree's opening and the long table's End are measured three times, and the best is taken.

## 0.4.0-rc.9

Since 0.4.0-rc.8 a short, narrow `Workspace` gives its centre surface the height a closed or short
bottom dock leaves (#154). Nothing asks a product to migrate, but the rule needs its host to be a size
container that scrolls, as `docs/integration.md` now says. Published from the tag `v0.4.0-rc.9` under the
`next` dist-tag.

### Fixed

- `Workspace`, short and narrow (in a size container under 40rem tall, at the narrow tier): the centre
  surface takes the height a closed or short bottom dock leaves, down to its minimum, instead of staying at
  its minimum above empty frame (#154, `decisions/0022` item 7). With a tall view open nothing changes: the
  surface keeps its minimum and the container scrolls. Plain HTML gets it from `.datum-workspace` as before.
  `docs/integration.md` now says what the rule needs: host the Workspace in a block between the product's
  bars that is a size container (`container-type: size`) and scrolls (`overflow: auto`).

## 0.4.0-rc.8

Since 0.4.0-rc.7 a `ListBox` keeps the focus when its items change under it, also when the focused item
moves to another group (#145). Nothing asks a product to migrate. Published from the tag `v0.4.0-rc.8` under the
`next` dist-tag.

### Fixed

- `ListBox` keeps the focus when its items change under it (#145, `decisions/0050`). With `groups`, an item
  that moved to another group lost the focus to the page, since its element is drawn again under the other
  group; now the focus and the Tab stop stay on it, unless the product selects another item in the same
  change, which then takes the focus. If the focused item goes, the focus goes to the selected item, in a
  selection list, or else to the item now at its place (the last, if the list is shorter), and the Tab stop
  and the arrows go on from there without selecting it. Only when the focus was in the list:
  a change never takes the focus from elsewhere. Flat and grouped lists, selection and action alike.

## 0.4.0-rc.7

Since 0.4.0-rc.6 a `ListBox` item can carry a second line, its description, such as a finding's marks (#136),
and a `ListBox` can group its items under headings in one list, with one Tab stop and the arrows crossing the
groups (#137), in both its selection and its action mode. With nothing selected, the first ArrowDown now
selects the first item instead of the one after it (#140). Nothing asks a product to migrate. Published from
the tag `v0.4.0-rc.7` under the `next` dist-tag.

### Added

- `ListItem.description`, a second line under an item's label, such as a finding's marks (#136,
  `decisions/0048`). It is the option's description (`aria-describedby`), not part of its name: the option is
  `aria-labelledby` its label and meta. With one, the label wraps to two lines at most and the second line to
  one, each with an ellipsis, so give the full text elsewhere. Plain HTML: `.datum-list-item-text` holding
  `.datum-list-item-label` and `.datum-list-item-description`.
- `ListBox` with `groups` in place of `items`: items under headings in one list (#137, `decisions/0048`), the
  WAI-ARIA listbox with grouped options. The list is a `<div role="listbox">`, each group a `<ul role="group">`
  named by its heading (`.datum-list-heading`, `role="presentation"`). One Tab stop; Up, Down, Home and End
  cross the groups, past the headings, which are never focused. A group with no items is left out. Both
  additions work with `value` and `onChange` and with `onAction`. New type: `ListGroup`.

### Fixed

- `ListBox` with nothing selected: the first ArrowDown selects the first available item, the one holding the
  Tab stop, instead of the one after it (#140, `decisions/0049`), in a flat or grouped list. ArrowUp selects
  the last available item, as before; Home, End and an action list (`onAction`) are unchanged.

## 0.4.0-rc.6

Since 0.4.0-rc.5 a product can lead out of itself: `ExternalLink` opens only the addresses its rule admits
(#121), a menu item's note can hold an address (#123), a `Table` cell can hold links reached with F2 (#122),
and the diagram canvas contract says how an address drawn in a node's text behaves (#124). A `ListBox` can
open its items instead of selecting them (#128), long `Tree`s and `Table`s render only the rows in view
(#40), a `ConsequencePopover` is bounded down by its region as well as across (#53), and each component is
moving to a folder of its own (#60). Three changes ask a product to migrate, each with its note under
Changed: Enter on a `Table` row with no `onAction` moves to the row's first link or button, a moved
component's styles are imported by their named entry point, and a page that copied the plain-HTML popover
recipe takes the new one. Published from the tag `v0.4.0-rc.6` under the `next` dist-tag.

### Added

- `ListBox` with `onAction(value)` in place of `value` and `onChange`, for a list whose items open something,
  such as recent files (#128, `decisions/0047`). The arrows, Home and End move the focus only, and every option
  is `aria-selected="false"`; Enter (on keydown) or Space (on its release, so a dialog the action opens does
  not take it) with no modifier, or a click, calls `onAction` with the focused item, once while a key is held
  and once for a double click; a click on an unavailable item neither opens nor focuses it. The Tab stop is
  the item last focused, also after the window loses the focus, and is never drawn as a selection.
  `data-action` on `.datum-list` marks it for the CSS: an item pressed by the pointer (`:active`) or by Enter
  or Space while it is down (`data-pressed`) has the pressed surface; there is no selection surface or edge,
  and in forced colours no outline but the focus ring. A list with `value` and
  `onChange` is unchanged.
- `ExternalLink` and `.datum-external-link`, a way out of the product to an address (#121,
  `decisions/0045`): a real `<a href>` in the text's own colour with an underline (2px under the pointer and
  pressed), an arrow drawn after its last line, and where it opens in its name (`opensLabel`, "(opens in a new
  tab)" by default). Only what `externalHref` admits is a link: http and https by default, or the `schemes` a
  product gives, written in lower case, absolute, with no user name or password, white space, control, bidi or
  zero-width character or backslash; anything else is the same text with no link. Its `href` is the parser's,
  with a host that is not ASCII in punycode. Without `onOpen` the browser opens a new tab (`noopener
  noreferrer`); with it the product opens the address itself, inside the click, as a desktop shell does, and a
  middle click comes there too. A text that is not the address, or is cut, shows the address in a tooltip. An
  address breaks anywhere (`breakAnywhere`, on when the text is the address); `mono` sets it in monospace.
  Cut means the link reaches past the inline edges of the nearest box that clips it; in a `Table` cell that
  truncates it adds no tooltip, since the cell shows its own. A refused address keeps the `ref` (typed
  `HTMLAnchorElement | HTMLSpanElement`) and what a span takes: id, `aria-*`, `data-*`, title, style.
- `noteMono` on `MenuItem`, and `data-break="anywhere"` on `.datum-menu-item-note` with `.datum-mono`: a note
  that is an address or a path, such as the web address an "Open evidence" item opens, in mono and breaking
  between any two characters, so a long one wraps at the menu's widest (24rem, or the window less 8px each
  side) rather than widening it (#123).
- The diagram canvas contract covers an address out of the product drawn in a node's text (#124): its
  underline in the text's colour on every wrapped line (2px under the pointer), its glyph boxes as the hit
  area, a plain click to open with Ctrl or ⌘ click still for the selection, a 4px move to pan, a tap that
  selects rather than opens, the address in an `AnchoredTooltip` after a delay, the cursor not carrying it
  alone, and the node's context menu as the keyboard route. Rules for the product's renderer; nothing in
  DATUM's code changes.
- Links in a `Table` cell (#122, `decisions/0046`): a cell may hold links and buttons, such as an `ExternalLink`
  per web address. None is a Tab stop; F2 on a row, or Enter on a row with no action, moves to the row's first,
  ← and → (mirrored in RTL), Home and End move along them, Escape or F2 goes back to the row, and ↑ and ↓ go
  back to the rows and move; ↑ from the first row goes to the headings. A key the Table handles there, and an
  Escape that closes a cut cell's tooltip, goes no further, so a dialog or popover the table is in stays open.
  Each link or button is taken out of the Tab order when it appears, also when a cell adds it after its row
  rendered. `linksHint` says how in the grid's description once any cell has held a link, or from the start
  for a column marked `links: true`, so it does not come and go as a windowed table's rows are rendered. A click
  on a link selects its row and opens it; a double click opens it once and is not the row's action. A truncated
  cell's tooltip shows its text as seen, without a link's hidden words, also while a link in it has keyboard
  focus, and a focused link in a cut cell has its ring round the cell's text.
- `externalHref(text, schemes?)` and `EXTERNAL_SCHEMES`: the External link's rule, for a product that checks an
  address before it shows or opens it.

- Named entry points for one component's styles, which do not follow the source layout:
  `@assurance-forge/datum-css/components/<name>.css` (for example `components/table.css`) and
  `@assurance-forge/datum-css/base.css` (`decisions/0044`, #60).
- `Tree` and `Table` with more than 200 rows render only the rows in view, 10 more at each end, and a
  spacer for the rest (`decisions/0043`, #40). Heights are measured, so rows look as they did, names wrap
  as before, and the scrollbar is the whole list's. The focused row and the Tab stop are always in the page,
  so every key, typing a name, selection and expanding work on rows that are not rendered, and scrolling
  never takes the focus. A windowed table has `aria-rowcount` and `aria-rowindex`. At 5,010 tree rows, the
  longest task opening the tree fell from 156–174 ms to 11–18 ms, and after an edit from 37–71 ms to
  12–16 ms (production build, Chromium). Lists of 200 rows or fewer render exactly as before.
- `ref.scrollToRow(value)` on `Tree` (`TreeHandle`) and `ref.scrollToRow(id)` on `Table` (`TableHandle`):
  bring a row into view, rendering it first if needed, without moving focus or selection.
- `windowFrom` on `Tree` and `Table`: the number of rows past which only those in view are rendered, 200 by
  default. Find in page and a screen reader's browse mode reach only rendered rows; a list read as a
  document, where they must reach every row, takes `windowFrom={Infinity}`.

To migrate: nothing, for a tree or table in a bounded scroller such as a dock's body. Where a product
scrolled a row it found in the DOM into view, call `scrollToRow` instead: a row out of view may not be
rendered. A test that counted every row of a long list counts the rows in view.

### Changed

- `Table`: Enter on a row with no `onAction` moves to the row's first link or button when it holds one (#122),
  where it bubbled before. To migrate: a product that listened for Enter on such a row above the table gives
  the Table an `onAction` instead; a row with no link or button still lets Enter bubble.
- Each component is moving to a folder of its own in each package (`decisions/0044`, #60), one family
  at a time; nothing it draws or does changes. Moved so far: Table, Tree, Select, Notice, Consequence popover, Toggletip, Steps, List, Splitter and rail, Progress bar, Time-series chart, Workspace, Button, Quantity, Unavailable with a reason, Anchored tooltip, Field, Checkbox, Segmented control, Tabs, Menu, Menu bar, Context menu, Tooltip, Popover, Dialog, Toolbar, Status bar, Status-bar button, Status-bar message, Status, Panel and section, Property grid, Subject, commit and reference
  (`packages/css/src/components/table/table.css`). To migrate: import a component's styles by its named
  entry point above. Every family has moved since, and `@assurance-forge/datum-css/src/*` is gone (see Unreleased).
- A `ConsequencePopover`'s region bounds it down as well as across, confirming and informing
  (`decisions/0036`, D16, #53; the owner's choice). It goes below its control inside the region, 8px clear
  of the region's foot, as before where that fits; else above its control inside the region, so a control in
  a centre's bar just above a bottom dock asks above itself rather than over the dock; else, in a region too
  short for it on either side, the window decides as before (below, else above, else the side with more
  room), and it may cross the region's edge. `ConsequencePopover` keeps the side it is on while that still
  fits at the step that chose it, so a control moving under an open question does not flip it to and fro,
  and a side the region chose is not kept once the window decides; the side resets when the product passes
  another anchor, not when a point moves or a ref's element remounts. In plain HTML the browser may keep
  its last position or go back below. 4px from its control, across and everything
  else unchanged. Plain HTML: `consequence.css`'s recipe and `vanilla.html` add the region's foot to the
  first position's bottom inset, `align-self: start` (which `flip-block` turns to `end`, so a flipped
  popover sits against its control: without it, one that flipped went to the top of the space above), and
  two window fallbacks; Chromium tried no more than five fallbacks, so in the window fallbacks the popover
  ends 8px inside the region's end rather than starting under its control.

To migrate: nothing in React. A page that copied the anchor-positioning recipe from `consequence.css` takes
the new one, or keeps being bounded down by the window alone; add `align-self: start` either way if it
uses `flip-block`.

### Fixed

- A property grid with `data-values="text"` in a narrow panel put a long value in the unit's column, a gap in
  from its label and as wide as the value's longest line; the value now starts under its label.
- A modal `Dialog` opened by a click that came without a press (a screen reader's or voice control's
  activation) now takes focus in Chromium 159, where focus was left on the page's body behind it, Escape
  reached nothing, and the rest of the page was inert (#94). React Aria 3.53.1 stopped listening after the
  first of several `transitioncancel` events on one element, which Chromium 159 sends when a menu makes its
  trigger inert mid-transition, and then waited for that element for good before focusing any modal opened
  without a press: `react-aria` is now 3.54.0 and `react-aria-components` 1.23.0, which fix it. Both are
  exact, so a consumer cannot resolve a later `react-aria-components` that brings a second `react-aria`.
- A tree row not yet laid out counted its 4px optical padding twice, so a long tree, in plain HTML too, was
  about 16% too long at compact density until every row had been seen, and its scrollbar moved as it was
  read. It is now the height of a one-line row.
- When new data removes the focused row of a `Tree` or `Table`, focus moves to the row's parent in a tree if
  that remains, else to the nearest row that remains, instead of the selection or the first row, which in a
  long list scrolled the view to the top.

### Security

- A release needs the maintainer's approval: the `npm` environment requires it before the publish job runs.
  A tag must be annotated and signed, with a signature GitHub verified, or `release.yml` publishes nothing.
  The OpenSSF Scorecard is published, with a badge in the README, and every CI job is a required check on
  master (#58, `docs/threat-model.md`).

## 0.4.0-rc.5

Since 0.4.0-rc.4 a field can hold prose, and a product's own label | field grid can use a field's label
row (#50). A section's title can carry a toggletip (#56), a segmented control can be a required question
with no answer yet, and every segmented control has a box (#65). A consequence popover stays inside its
control's region (#53), a notice rises clear of a focused control and rests above a status bar that wraps
(#54, #72), and focus returning to a control brings it into view (#74). Three changes ask a product to
migrate, each with its own note under Changed: `Section`'s markup, `SegmentedControl`'s role, and an
overridden notice offset. Releases now carry a bill of materials and an attestation (#58). Published from
the tag `v0.4.0-rc.5` under the `next` dist-tag.

### Changed

- `Section` renders a heading holding a disclosure button, the WAI-ARIA APG accordion, instead of
  `<details>` and `<summary>`, so that a toggletip can follow its title (`decisions/0041`, #56). It looks the
  same in every state, and Enter and Space still toggle it. The heading is one level below the `Panel` or
  `Section` it is in (h3 under a panel's h2), or `level`. Closed, its body is `hidden="until-found"`, so
  the browser's find in page opens it, as it did a `<details>`. Its props are a `div`'s rather than a
  `details`'s.

To migrate: a product that styled or queried `.datum-section[open]`, `summary` or `details` inside a
React `Section`, or passed `onToggle`, moves to `button.datum-section-header[aria-expanded]` and
`onOpenChange`. Plain HTML: nothing changes; `.datum-section` on `<details>` stays, and looks the same.

- A `Notice` rises clear of a keyboard-focused control it covers (WCAG 2.4.11, `decisions/0033`, #54). When
  focus that matches `:focus-visible` lands on an element no taller, as seen, than the notice, and the notice at
  rest covers part of it, the notice rises until its foot is 8px above that element, never nearer than 8px to
  its host's top. A lift that would cover as much of the element as resting does, as a capped one in a short
  host can, is not used. Risen and already 8px clear of the next such control, it stays where it is, so
  stepping through controls under its corner does not move it each time. It rests again when keyboard focus
  moves to something it does not cover at rest. Pointer focus never moves it up: on a control it covers at rest
  it stays, elsewhere it rests, and nothing the pointer causes moves it while a pointer is pressed, so a press
  on a control it uncovered lands there; keyboard focus during a press still lifts it, and a press whose release
  never reaches the page ends when the window loses focus, on a cancel, a drag's end or a context menu. A key
  measures again, a modifier alone does not. `vanilla.html` lowers its notice in a short window, so that the
  lift has room to clear what it covers. It keeps its lift while focus is inside it. A widget's active
  descendant is what is measured. No animation, no focus taken, no timeout. Plain HTML: `.datum-notice` adds
  `--datum-notice-lift` to its `inset-block-end` and takes `data-lift`, a state hook for tests and products
  that DATUM does not style; a page without React sets them in its own script, as `vanilla.html` does.

To migrate: a product that overrides `inset-block-end` on `.datum-notice` must add
`var(--datum-notice-lift, 0px)` to it, or it loses the lift.

- A `ConsequencePopover` stays inside its anchor's region, confirming and informing (`decisions/0036`, D15,
  #53). The region is the nearest of `[data-datum-region]`, `.datum-workspace-stack-view`,
  `.datum-workspace-dock`, `.datum-workspace-centre` and `.datum-panel` holding the anchor, or the window
  where there is none. It keeps 8px inside the region and 12px inside the window. Start-aligned under its
  control where that fits; otherwise moved back inside, so a control at a dock's end no longer opens a
  popover over the next dock. In a region narrower than itself it narrows to the region and wraps, the
  message onto more lines and the buttons one above the other; never narrower than its widest button. Down,
  it still goes below, or above where it does not fit, and a confirming one still follows its control. It
  now places itself rather than through React Aria's `useOverlayPosition`, whose `boundaryElement` moves an
  overlay inside a boundary but does not narrow it, and also caps its height at the boundary's foot. Plain
  HTML: `.datum-consequence[data-open]` is `inline-size: max-content` with `min-inline-size: min-content`, and
  its `max-inline-size` takes `--datum-consequence-room`, the span a placing script gives it. With CSS anchor
  positioning, name the region and add a `@position-try` fallback 8px inside it, as `consequence.css`'s
  header and `vanilla.html` do; without either, a page's popover is bounded by the window, as before.

- A dock's tab-bar action draws its focus ring inside its box, as the tabs beside it do, so a dock
  that clips no longer cuts off the ring's top edge at compact density (#73). Plain HTML: any
  `.datum-button` inside `.datum-tabs-actions` takes `outline-offset: calc(-1 * var(--datum-focus-width))`
  on `:focus-visible`.

- Every segmented control has a 1px `line.control` box round the group, at the control radius, in every
  state, answered or not (`decisions/0040`, #65), where `decisions/0015` had dividers and no outer box. The
  dividers stay inside it, and the selected segment keeps its edge and text inside it. The box meets 3:1 on
  every surface (3.11:1 to 4.96:1), where the divider that was the only boundary with nothing selected was
  1.43:1. It turns to `status.error` when the group is invalid and to `line.divider` when the whole group
  is disabled. The geometry is unchanged: it takes the transparent border's place. Segments that wrap meet
  the box's side with one rule, and rows are parted by one rule. Visual baselines change wherever a
  segmented control appears. Plain HTML: no markup change for the box; it is drawn by
  `.datum-segmented::after`, and `.datum-segmented` now clips to its rounded box (`overflow: clip`).
- `SegmentedControl`'s fieldset is a `radiogroup` (`role="radiogroup"`), so it can be required, invalid and
  described.

To migrate: a test that found a segmented control by role `group` finds it by `radiogroup`. A page
without React adds `role="radiogroup"` to `.datum-segmented-group`. A product that drew its own box round
a segmented control removes it, or the box is doubled.

### Added

- `Field` takes `multiline`, for prose: a text area in its own box that grows with its text from `rows`
  lines (3) to `maxRows` (10), then scrolls inside the box, with no resize grip; `maxRows={null}` lifts the
  limit (`decisions/0042`, #50). Its first line sits where a single-line field's text sits, so one line is
  one control tall. The label, `toggletip`, `hint` and `error` are `Field`'s. `unit` and `numeric` are
  refused with `multiline` by the types. Plain HTML: `textarea.datum-input` grows the same way through
  `field-sizing: content`, with `--datum-textarea-rows`, `--datum-textarea-max-rows` and
  `data-max-rows="none"`; where `field-sizing` is not supported it keeps its `rows` and scrolls.
- `FieldLabel`, a field's label row on its own: the `<label>` and a toggletip's mark after its last word.
  `.datum-field-label-row` outside a `.datum-field` is the label cell of a product's own label | field grid:
  its line is centred on the field's first line, and its mark's hit area stays in the label column (#50).
- `textarea.datum-input` has hover, invalid (`aria-invalid`, with the focus ring outside) and disabled
  looks, as a field's box has.

- `SegmentedControl` can have no value, and can be a required question (#65, `decisions/0040`). `value`
  is `V | null`: `null` checks no radio, in place of `''` through the generic. `required` sets
  `aria-required` on the group and changes nothing visible: not yet answered stays neutral. `error`,
  `errorLabel` and `hint` are `Field`'s and `Select`'s: an error sets `aria-invalid`, draws the box in the
  error colour and shows the prefixed message under the control, replacing the hint, and the group's
  `aria-describedby` points at it. `aria-describedby` is passed to the group, before the message, so a
  question can point at the statement it is about. A message wraps to the control's width, so an error
  never moves a segment. Plain HTML: `aria-required`, `aria-invalid` and `aria-describedby` on the
  fieldset, and a `.datum-field-message` (with `data-tone="error"` for an error) inside it after
  `.datum-segmented`; the markup is in `selection.css`.

- `Section` takes a `toggletip`, a `Toggletip` after the title's last word, on the title's line, as `Field`
  and `Checkbox` take one (`decisions/0041`, #56). It is beside the heading, never in the header button: it
  never toggles the section, its name never joins the section's, and Tab reaches it after the header. It
  stays after the last word when the title wraps. `open` and `onOpenChange` control a section, and `level`
  sets its heading. Plain HTML: a second form of `.datum-section`, for a title with a mark, with
  `.datum-section-header-row`, `.datum-section-title`, `.datum-section-header` on a `<button
  aria-expanded>`, `.datum-section-header-text` and `.datum-section-header-label`, and a few lines of script
  that turn `aria-expanded` and the body's `hidden` over; `vanilla.html` has both forms.

- `Dialog` takes a `description`: a sentence or two, drawn as the body's first paragraph, that alone
  becomes the dialog's accessible description. Without it the whole body is the description, as before.
  Give one when the body holds a table, a list or many fields, so a screen reader does not read all of it
  as the dialog opens (#37). Plain HTML: point the dialog's `aria-describedby` at that paragraph.

- `ConsequencePopover` takes `returnFocus`: where focus goes when it closes and neither the control that
  had focus before it nor anything in its anchor is still in the page, as when the product removed the
  control that opened it. The element itself if it takes focus, else the first control inside it. Without
  it, focus is left on the body, as before (#53). The contract now says how to name the other button when
  the action's own verb is Cancel: for what it keeps, "Keep reviewing".

### Fixed

- A field label's toggletip mark no longer reaches the control under it. Its 24px hit area was centred on
  the text's middle and overlapped the control's top edge by 0.91px at every density, so a click on the
  field's top row of pixels could open the toggletip; it now hangs from the line's top and ends on the
  control's edge. The glyph, chip and focus ring are 0.91px higher. No other host's mark moved (#50).
- A field label's mark no longer wraps alone onto a line of its own when an English label wraps, and a
  field label wraps between words, never inside one, as a property label does. A Japanese label wider than
  its container can still leave the mark on a line of its own (in the backlog).

- F6 back from a `Notice` or a `ConsequencePopover`, and focus returning when either closes, bring the
  control focus returns to into view when less than half of it can be seen, scrolling it the least
  distance. The page still does not move otherwise (#74).
- A `Notice` rests 8px above its status bar when the bar wraps to two rows or more, where it covered the
  bar's upper row and its Undo (#72). `StatusBar` gives its parent `--datum-statusbar-block-size`, its
  height, and keeps it current; the notice's default offset is that height plus 8px, and 24px plus 8px
  without it, as before. Plain HTML: set `--datum-statusbar-block-size` on the bar's parent when the bar's
  height changes, or set `--datum-notice-offset` as before. It reaches a notice that is inside that parent.

### Contract

- A tab's label is a word or two that tells it from its neighbours, with the full name in its panel's
  title, so a narrow dock's tabs fit on one row; a longer label still wraps (`decisions/0039`, #51).

### Security

- `Toggletip`'s `link.href` must be relative, or use http, https, mailto or the page's own scheme; any other,
  such as `javascript:` or `data:`, is left out, with a warning in the console (#58). `safeHref` is exported,
  for a product's own links. `docs/threat-model.md` says which props are safe for content from outside.
- Releases attach a CycloneDX bill of materials, `datum-ui.cdx.json`, of every package the lockfile resolves
  (development tools included) and the workflows' actions, and a GitHub attestation of it and
  the tarballs (`gh attestation verify <file> --repo lasrod/datum-ui`). The release jobs use no cache, and
  the publishing job installs nothing: it runs the npm its pinned Node ships (#58).
- CI checks the workflows with zizmor, and makes the bill of materials on every change; OpenSSF Scorecard
  runs weekly, its findings to code scanning; Dependabot proposes a version once it is 7 days old (#58).
  `docs/threat-model.md` records what is trusted, the defence for each threat, and how to check a release.

## 0.4.0-rc.4

Since 0.4.0-rc.3 an unavailable button, checkbox, status-bar button or menu item says why (#47), and the
status bar takes a button for a standing state and a message with one action, such as Undo (#49, #47).
The inline progress bar can be seen on the frame (#52), and a context menu no longer closes when an
unrelated container scrolls (#48). It is the first release published through the guarded path in
`decisions/0035` (#58). Published from the tag `v0.4.0-rc.4` under the `next` dist-tag.

### Added

- `StatusBarButton` and `StatusBarMessage` (`decisions/0037`, #49, #47 item 3). A status-bar button is a
  standing state that opens its panel: a native button with a quiet line under its label, `tone` (warning,
  error, success) for a status glyph inside the target, which repeats what the label says in words, and
  `progress` for a 48px track and a count that is part of its name ("Review R2 3 of 5 checked") and
  reserves its longest text, so the button is one width at every count. Open (`aria-expanded="true"`) is
  the selection family's edge on the hover surface; the text keeps its tone. `unavailable` keeps it in the
  Tab order with `aria-disabled`, and a press does nothing. A status-bar message is the bar's flexible
  middle, in place of `StatusBarSpacer`: a `role="status"` text that is in the page from the start and at
  most one action, such as Undo, outside the live region. A long message takes a row of its own and wraps
  there, the action is never cut, the next message replaces the last, and nothing times out; `messageKey`
  makes each message a new element, so the same words twice are announced twice. Plain HTML:
  `.datum-statusbar-button` with `data-tone`, `.datum-statusbar-button-label`, `-count` and `-sizer`, and
  `.datum-statusbar-message` with `-text`; the markup is in `layout.css`, and `vanilla.html` has a status
  bar driven by the page's own script.
- An unavailable control says why (`decisions/0038`, #47 items 1, 2 and 4). `Button` and `StatusBarButton`
  take `reason` beside `unavailable`; `Checkbox` takes `unavailable` and `reason`; `MenuItem` takes
  `reason`. A button's or checkbox's reason shows on the tooltip surface, centred under the control (under
  a checkbox's whole row), 4px clear, and 8px while the control shows its focus ring: after the pointer rests 300 ms, on keyboard focus, and pinned by a
  click, Enter, Space or a tap, which does nothing else. Escape closes it and goes no further, in a dialog
  too. An unavailable menu item's reason shows beside the menu, level with the item, at once when the item
  is chosen, with the menu kept open, and after 300 ms of rest; the first Escape closes the reason, however
  it opened, and the next the menu. The reason is the control's description, always in the page, and a press says it in a polite
  region. An unavailable button's border and an unavailable checkbox's box are
  `text.disabled`, so the edge of a control that takes focus can be seen; otherwise it looks as a disabled one. An unavailable checkbox keeps its Tab stop and its mark, and a click or
  Space leaves it as it was, mixed included. Plain HTML: `aria-disabled="true"` on the checkbox's input,
  and the markup for the description, the region and the tooltip is in `button.css`, `field.css` and
  `overlay.css`; `vanilla.html` has all three, with the page's own script.
- One explanation is open at a time: a toggletip, an unavailable control's reason, a segment's reason and
  a menu item's help or reason close each other.
- `Button`, `StatusBarButton` and `Checkbox` warn in the console, in development only, when `unavailable`
  has neither `reason` nor `aria-describedby`. `WorkspaceSizes`' buttons say why at their limit:
  `copy.smallest` and `copy.largest`, with English defaults.
- `AnchoredTooltip`'s `placement` takes `right top` and `left top`, for a caller that has read the
  direction from the element.
- `.datum-tooltip` with the `popover` attribute takes off the browser's centring, so a page without React
  can show it as a native popover and place it.
- `ProgressBar` takes `longestValueLabel`, which reserves the width of the longest value text, so "9 of 12
  checked" becoming "10 of 12 checked" moves nothing (#52). Plain HTML: a hidden
  `.datum-progress-value-sizer` before the value's text, inside `.datum-progress-value`.
- The contrast report checks `progress.fill` on `surface.frame` and `surface.pressed`, and
  `selection.indicator` on `surface.hover`.

### Changed

- The inline progress track (`.datum-progress[data-inline]`) is a 1px rail in `line.control` with the 4px
  fill on it, in place of a `progress.track` bar that could not be seen on the frame (#52). Every inline
  bar changes shape; the block bar is unchanged. An inline value starts beside the track, where one
  shorter than "100%" was end-aligned in its reserved width. Nothing to migrate.
- Every item in a `.datum-statusbar` is at least 24px high with its content centred, so a wrapped bar's
  rows are all 24px, where a row without a button was 16px. A single row does not move.
- `.datum-statusbar-button`'s underline is 1px in `line.control`, 3px under the baseline, and takes the
  text's colour on hover and while pressed; it has a pressed surface, an open state and an unavailable
  look, is at least 24px wide, and is `position: relative`. A `.datum-status` inside it still works. To
  move to the new form, put the tone on the button (`data-tone`, or `StatusBarButton`'s `tone`) and the
  words in `.datum-statusbar-button-label`.
- `Segmented`'s unavailable segment says why as an unavailable button does (`decisions/0038` item 5). Its
  reason waits 300 ms on hover, where it opened at once; Escape closes it and goes no further, in a
  dialog too; the visible tip is hidden from assistive technology, where it was a `role="tooltip"`, and
  the reason stays the radio's description; a press says it in a polite region; and it is 4px clear of
  the group, level with the reason of a button beside it.
- A menu item's `help` or `reason` tip takes its side from the item's own direction, so `dir="rtl"`
  alone is enough; where that side has no room it goes to the menu's other side, never onto the menu;
  and on a row taller than the tip, as at touch density, it is centred on the row.
- An unavailable `Button` or `StatusBarButton` with a `reason` renders two visually hidden elements after
  itself, its description and a polite region. They take no room; a parent that counts its children sees
  them. A `Tooltip` round a button that is unavailable with a reason does not open.
- **To migrate to `reason`.** A native `title` that says why a button is unavailable becomes `reason`, and
  the `title` goes. A `Tooltip` wrapped round an unavailable button to say why goes, and its text becomes
  `reason`; round an icon-only button keep it for the name. An unavailable menu item's `note` becomes
  `reason`; `note` stays for a `disabled` item and for standing text, and still works on an unavailable
  one. A disabled checkbox that will become available becomes `unavailable` with a `reason`. Nothing
  breaks without these: `title`, `Tooltip`, `note` and `aria-describedby` behave as before.

### Fixed

- In forced colours a disabled checkbox that is checked or mixed keeps its mark, in `GrayText`; it drew an
  empty box.
- In a `Dialog` the pointer can move onto a `Tooltip` and a `Menu`'s `tooltip`, which stay while it is
  on them (WCAG 1.4.13). They were inert there, as everything outside a modal is,
  and closed as the pointer left the trigger.
- `ContextMenu` no longer closes when an unrelated container scrolls (#48, `decisions/0028`). It closes on
  a scroll of what holds the element it was opened on, the page included, and not on one in the two frames
  after it opened, as when selecting a node scrolls its row into view in another panel. `useContextMenu`
  passes that element in `menuProps.anchor`, so a product that spreads `menuProps` changes nothing; one that
  builds `ContextMenu`'s props itself passes `anchor`, or keeps the old behaviour without it. `openAt` takes
  an anchor as its third argument.

## 0.4.0-rc.3

Since 0.4.0-rc.2 it adds a toggletip and a consequence popover (#44), so a product can move standing
explanatory text behind a small mark, or into one line at the moment of action. Published from the tag
`v0.4.0-rc.3` under the `next` dist-tag.

### Added

- `Toggletip` and `ConsequencePopover` (`decisions/0036`, #44), for the text Assurance Forge is moving off
  its panels. A toggletip is a 16px (?) or warning mark after a label, whose text, at a tooltip's size with a
  caret at the mark, opens on a click, Enter or Space, or after the pointer rests 300 ms; focus stays on the
  mark and the text is a polite live region already in the page. `Checkbox` and `Field` take one in
  `toggletip`, a `PropertyRow` in its `label`, and `MenuItem` has `help`, a mark whose text is the item's
  description and a tooltip beside the menu. A warning's lead is the product's, whole (`warningLead`:
  "Warning:", "注意："). A consequence popover is one line beside the control just used: informing, with
  Undo reached by F6 and closed by the next interaction, or confirming, a non-modal dialog that starts on
  the action (on Cancel when `risky`), is cancelled by a press, a click or focus going outside, and follows
  its control through a scroll. The workbench shows both on the Components page and in the Simulation
  Studio, and the plain-HTML example has all three with the page's own script, its live regions beside the
  popovers, and keys for its layer menu. datum-css now carries Lucide's ISC notice for the glyphs it draws.

### Changed

- `onAction` on `Menu`, `MenuBarMenu` and `ContextMenu` receives a second argument, the anchor for what the
  command shows next: the menu's trigger, or the context menu's point (`MenuAnchor`). Code that ignores it is
  unchanged. `MenuItem`'s own `onAction` receives it as its first.
- `@assurance-forge/datum-react` depends on `react-aria` directly, at the version `react-aria-components`
  pins, for overlay positioning and focus scopes.

## 0.4.0-rc.2

The first public release candidate, and the first on npm (#38): the packages are renamed to
`@assurance-forge/datum-*` (see Changed), carry the DATUM Licence, and are published from the tag
`v0.4.0-rc.2` with provenance, under the `next` dist-tag. Since 0.4.0-rc.1 it adds
`Workspace` with stacked docks, a menu bar, a context menu, `Select`, `Table`, `Notice` and an anchored tooltip.

### Added

- A licence (`decisions/0034`, #38): the DATUM Licence 1.0 allows use only as part of Assurance Forge or
  a modified version of it. Every package except `@datum-ui/fonts` (still OFL-1.1) and the plugin now
  carry it and name it in `license`, with a `repository`. `THIRD_PARTY_NOTICES.md`, `SECURITY.md`,
  `CONTRIBUTING.md`, issue forms and a pull request template prepare the repository for public
  reading. CI scans the whole history with gitleaks. `pnpm release:verify` checks that each package
  carries its licence.
- `Notice` and `.datum-notice` (`decisions/0033`, #31): something that happened which the person did not
  do, with one or two actions, at the end corner above the status bar, on an overlay's surface with a
  shadow from a new colour role, `shadow.floating`. It takes no focus. Its message is a polite live region already in the page; F6 moves to its first
  action and back, Escape inside dismisses, and focus returns. One at a time, no timeout. The stand-in's API,
  with `contained` for a corner of a host. The workbench shows it on the Components page and in the Diagram
  workspace; the plain-HTML example has one.
- `Select` and `.datum-select` (`decisions/0032`, #33): one value from a list, as a field-like button
  that opens a listbox in the root's theme, with React Aria's select keys. Options are `Option<V>` with a
  `detail` at the row's end, such as a count, in optional sections set apart by a rule. An `unavailable`
  option stays in the arrow-key order with its reason on a line under its name, which is its description,
  and choosing it does nothing; a `disabled` one is skipped. The field takes its container's width; a long
  value ends in an ellipsis and shows whole in a tooltip. A label, hint and error as `Field` has them. The
  workbench shows it on the Components page and as Assurance Forge's "Add an away goal" dialog in the
  Compositions page and the Diagram workspace's Edit menu; the plain-HTML example has one.
- `AnchoredTooltip` and `useAnchoredTooltip` (`decisions/0030`, #27): a tooltip at a rectangle in client
  pixels, for a target with no element, such as a term drawn on a canvas. `Tooltip`'s surface and rules;
  below and start-aligned, above where it does not fit. The hook times it from what the product's hit test
  reports: a delay the product sets, at once within 300 ms of one closing, hoverable with a 200 ms close
  delay, and closed by a press, a wheel or scroll, a blur or a key; Escape keeps focus where it is.
- A rule for text with a definition on a diagram canvas (`decisions/0030`, #27): a 1px line in
  `text.secondary` at the baseline plus 2px, 2px in `text.primary` under the pointer, none far out. The
  workbench's diagram marks a demonstration glossary, shows the definitions in a tooltip, and lists them
  in the node's details.
- A rule for a product's own mark with motion (`decisions/0031`, #28): an intro once per start under a
  second, a busy state in place of an indeterminate progress indicator with the state also in text, and
  motion on pointing or focus only on a mark that is a link or a button; motion tokens, still under reduced
  motion, identity never status. `design-spec.md` §6 names it as the exception to "no decorative startup
  animation". The accent's tonal steps are mixed from `brand.mark`, with no new tokens, and DATUM ships
  no mark slot until a second product needs one.
- `Table` and `.datum-table` (`decisions/0029`, #26): a read-only table of records as a WAI-ARIA grid,
  with one Tab stop. A column is a fixed width or a share of the rest (`tableColumns`); a heading sorts
  through `sort` and `onSortChange`, with `aria-sort` and a spoken result, and the product does the
  sorting; one selected row with the list's edge; ↑/↓, Home/End, PageUp/PageDown, and Enter or a double
  click for `onAction`; ↑ from the first row reaches the headings. The heading row sticks in the region's
  scroller; cells wrap as a list row's name, or truncate with the full text in a tooltip on hover and on
  the focused row; an empty table keeps its headings. The workbench shows it on the Components page and
  as an Evidence tab in the Diagram workspace's bottom dock, and the plain-HTML example has one.
- Measured faces in `@datum-ui/fonts` (`decisions/0021`), for text laid out outside the browser and drawn
  on a canvas, such as Assurance Forge's diagram shaped in Rust: whole TrueType files of IBM Plex Sans
  and Plex Sans JP at 400 and 600, in `measured/`, with `measured.css` declaring them as
  `DATUM Measured Sans` and `DATUM Measured Sans JP`. The interface's faces are unchanged, and a
  bundle that does not import the measured faces gains nothing.
- `DATUM Measured Mono` in `@datum-ui/fonts` (`decisions/0027`, #17): a whole TrueType IBM Plex Mono at
  400, `measured/IBMPlexMono-Regular.ttf`, for a diagram node's identifier laid out outside the
  browser. Name it before the other two measured families, which give what it lacks.
- `Workspace` and `.datum-workspace` (`decisions/0022`, #11): a centre surface with docks at the start,
  end and bottom, for Simulation Studio and Assurance Forge alike. Which docks are open and their sizes
  are the application's (`layout`, `onLayoutChange`); the workspace draws each dock's header with Hide,
  the splitters and the rails, keeps the centre's minimum, measures what each dock got, moves focus,
  and changes tier as the Studio screen did. `bottomSpan` is `centre` (default) or `full`.
  `WorkspaceSizes` gives the stepper rows that need no dragging. `Splitter` passes `data-*` attributes
  through. The Studio screen is built on it.
- Rules for a diagram canvas (`decisions/0023`, #10): a node-and-connector diagram may draw its text,
  in `type.control`; its roles map onto existing tokens (no `diagram.*` tokens); lines keep 1px on
  screen at every zoom; scroll pans, Ctrl or ⌘ with the wheel and a pinch zoom, arrows move as in a
  tree, Shift+1/2/0 fit and reset; an item per node in the page carries the accessible structure. The
  workbench shows it as a state matrix and a Diagram workspace composition.
- `MenuBar`, `MenuBarMenu` and `.datum-menubar` (`decisions/0025`, #18): the WAI-ARIA menu bar, drawn in
  the page, built from the existing menu parts. One Tab stop; arrow keys move between titles and, in an
  open menu, to the neighbouring menu; Escape returns to the title; pointing at another title opens it.
- `Submenu`: an item that opens a further menu beside it, in a `Menu` or a menu bar. Its items report to
  the menu's `onAction`.
- `MenuItem unavailable`: `aria-disabled` and still reachable by the arrow keys, so its `note` is read;
  choosing it does nothing. `disabled` is unchanged and still skipped.
- `WorkspaceDock.arrangement: 'stacked'` (`decisions/0024`, #19): a dock shows its views along its
  length, each a block with its own header and Hide, with a `Splitter` on each seam. A hidden view
  leaves a rail in its place; hiding the last closes the dock. `WorkspaceLayout` gains optional
  `hidden` and `viewSize`, `WorkspaceChange` an optional `view`, `WorkspaceMeasure` the views that can
  be resized (`resizable`), and `WorkspaceSizes` a stepper row for each. `WorkspaceView` gains
  `nameInText` and `min`. Below the wide tier the views are tabs.
- `WorkspaceMeasure.docks[].views`, and `showView` and `hideView` on `WorkspaceHandle` (`decisions/0026`,
  #20): a product's View menu asks the workspace which dock holds each view at this tier and whether it
  shows, and shows or hides one, without copying the tier rule. A dock that holds several docks' views
  keeps its own selected tab and tells the dock a view belongs to.
- `ContextMenu` and `useContextMenu` (`decisions/0028`, #24): a menu opened at a point, on any element,
  a canvas included. A `contextmenu` event opens it at the pointer, and the context-menu key or Shift+F10
  at `keyboardPosition`, on its first item; `onOpen` lets the product hit-test the point first. Its items
  are the menu's. It opens back from the point near the end edge, stays in the viewport, and closes on a
  click or scroll outside, a wheel, Escape and a window blur.
- `watchCanvasStyle` and `readCanvasStyle` in `@datum-ui/charts`: any canvas reads resolved tokens from
  its own element and learns when to draw again.

### Fixed

- In forced colours a focused unavailable menu item kept no outline, so focus vanished on it.
- A chart redraws its backing store when only the device pixel ratio changes, such as when a window
  moves to a screen with another scale.
- A dialog's body puts 8px between its children (#32), so successive paragraphs, and a paragraph and
  the checkbox or field after it, no longer run together. It stays in flow, so a button or checkbox in
  the body keeps its own width. A product that added this spacing itself can remove it.

### Changed

- **Breaking: the packages are renamed** to the npm scope `@assurance-forge` (`decisions/0035`, #38), because
  the `@datum-ui` scope on npm belongs to someone else. They are published to npm from a tagged release,
  with provenance. To migrate, replace each `@datum-ui/<name>` with `@assurance-forge/datum-<name>` in
  `package.json` and in imports, for example `@datum-ui/react` → `@assurance-forge/datum-react` and
  `@datum-ui/css/bundle.css` → `@assurance-forge/datum-css/bundle.css`. Classes, custom properties,
  file names and the plugin keep their names. Tarballs are now `assurance-forge-datum-<name>-<version>.tgz`.
- A `MenuItem`'s `note` and `shortcut` are its accessible description, no longer part of its name:
  "Save", described by "Nothing has changed" and "Ctrl+S". A test that finds an item by a name that
  includes its note or shortcut now matches the label alone. Plain HTML points `aria-describedby` at the
  note (`overlay.css`).
- `Menu`'s `onAction` also reports items in its submenus. `Workspace` passes fields it does not know
  through `onLayoutChange` unchanged, so a layout that carries `hidden` or `viewSize` keeps them.
- Canvas surfaces with an element in the page read tokens from custom properties, not the TS values
  (`integration.md`), which were a copy that could not follow a region's theme or forced colours.

## 0.4.0-rc.1

A release candidate with `Tree` and `@datum-ui/fonts`, for Assurance Forge (#12). It is a minor version
because it breaks the contract of 0.3.0-rc.1: see Migrating. Packages are versioned local tarballs in
`release/0.4.0-rc.1/`, with a `manifest.json` that ties them to a commit.

### Added

- `Tree` and `.datum-tree` (`decisions/0019`): an outliner with expand and collapse, on the WAI-ARIA tree
  pattern, with selection and open branches held by the application. `treeRows` gives the visible rows
  in order. The Studio outliner is a tree, so `road_0412` and its lane are a hierarchy to a screen reader.
- List rows indent at any depth: `--datum-level` (registered, not inherited) replaces the private
  `--_level`. `aria-level` and `data-level` 2 to 4 still set it; deeper rows set it inline.
- `@datum-ui/fonts` (`decisions/0020`): IBM Plex Sans and Sans JP at 400, 500 and 600, and Plex Mono at
  400, as woff2 unicode-range subsets with one stylesheet. Import it once beside `@datum-ui/css`; it
  replaces a product's `@fontsource` imports. The release now has six tarballs.
- Fields an owner governs (`decisions/0017`): a `text` stored value, `acceptText`, a refusal returned
  from `onCommit`, an `error` prop, `minExclusive`, `commitSteps: false`, `inputProps`, rest props on
  `PropertyRow`, and `setError` on `bindQuantityInput`.
- `surface.frame` (`decisions/0018`): the floor the regions sit on. `.datum-app` uses it, and
  `data-frame` puts a toolbar on it.
- `missingLabel`, `mixedLabel` and `unavailableLabel` on `bindQuantityInput`, which now keeps
  `aria-valuetext` with the text and shows an unavailable value read-only, with its reason.

### Changed

- Type anchors (subject, region names, section and chart headings) are drawn in the real Plex SemiBold.
  No product loaded a 600 face before, so browsers drew a synthetic bold of the 500 face, which looks
  heavier and differs by platform. The "Error:" prefix of a field message is semibold too, not the
  browser's 700.
- A list row's name never pushes its kind out of the row, and breaks inside a word only when the word is
  longer than the room left: the trailing kind wraps between its words first. Before, the name could
  break mid-word while the kind stayed whole (`decisions/0019`).
- `onCommit` also receives the typed text. A handler that takes only a number still works.
- Escape from a field that opened on a refused entry goes to the stored value; Escape from an edit of
  one restores the refused entry with its reason.
- A field that accepts text asks for a text keyboard (`inputProps.inputMode` still wins), and an
  unavailable value cannot be edited or committed over, in React or the vanilla binding.
- The pointer over a chart plot is a drawn crosshair that follows the theme. The platform's own is
  white on Windows, which vanished on the light theme.
- Regions are blocks on the frame, 8px apart, with no rule between them (`decisions/0018`). Toolbars
  and status bars own no rule, and the status bar sits on the frame. Radii are 6/4/8px.
- One semibold anchor per region: panel titles at prose size, the subject at heading size, section
  headers and chart titles at control size.
- `selection.text` is the accent: a selected tab, segment, toggle or list row says so at rest.

### Migrating

- `QuantityValue` and `QuantityProblem` have new members. An exhaustive `switch` needs `above` and
  `owner` cases: `above` is new copy, and `owner` carries its own `message`.
- An application background aliased to `--datum-surface-canvas` should move to
  `--datum-surface-frame`, and regions should be separated by an 8px gap rather than a divider.
  Compositions that drew a rule between a toolbar or status bar and its neighbour can drop it.
- A composition that neutralised `--datum-selection-indicator` for a quieter selection should
  neutralise `--datum-selection-text` too.

## 0.3.0-rc.1

A release candidate for review. Packages are versioned local tarballs in `release/0.3.0-rc.1/`, and
`manifest.json` there ties them to a commit, the generated assets and the plugin contract.

### Added

- **`@datum-ui/quantity`:** framework-free parsing, formatting, stepping, bounds and draft timing,
  with `createQuantityController` and `bindQuantityInput` for a plain input.
- `QuantityField` and `QuantityRow` in `@datum-ui/react`, and `.datum-quantity` in `@datum-ui/css`.
- `Subject`, `CommitBar` and `ReferenceLink`: patterns that had lived in the Studio specimen.
- `TimeContext`, and on `ChartGroup`: `fill`, `layout="auto"` and `timeContext`.
- `kind` and `displayValue` on chart references, and `revision` on `TimeSeriesChart`.
- `unavailable` on a segmented option: it stays reachable and says why.
- Built JavaScript and declarations in every package, and `"use client"` on `@datum-ui/react`.

### Changed

- Every chart has the same two header lines, and a single series now shows its name.
- `PropertyRow` puts its value and unit on the grid's tracks, so they line up with `QuantityField`.
- Packages export `pkg/` when packed. Inside the workspace they still export source.
- `formatNumber` moved to `@datum-ui/quantity`. `@datum-ui/charts` still re-exports it.
- Single-line fields are open, a raised fill with a bottom line, and segmented controls lose their
  outer box. The full box returns on hover, pending, invalid and disabled.
- Control labels are regular, and medium is kept for headings, readings and the primary action.
- Charts draw horizontal rules only, and a series key is the plot's end mark.
- `stroke.active` is 1px, and a new `stroke.focus` holds the 2px focus ring. Chart lines are 1.25px.
  A consumer using `--datum-stroke-active` for a focus outline should use `--datum-focus-width`.

### Migration from 0.2

**Dependencies.** Replace `link:` paths with the release tarballs (`docs/integration.md`, step 1). A
pnpm consumer adds `pnpm.overrides` for all five packages. Remove `@datum-ui/*` from Next.js
`transpilePackages`.

**Hand-written markup, property rows:**

```html
<!-- 0.2 -->
<dt>Speed</dt><dd>42.0</dd><dd class="datum-unit">km/h</dd>

<!-- 0.3 -->
<dt>Speed</dt>
<dd class="datum-quantity">
  <span class="datum-quantity-value">42.0</span>
  <span class="datum-quantity-unit">km/h</span>
</dd>
```

A missing value moves `data-empty` from the `dd` to `.datum-quantity-value`.

**Hand-written markup, chart headers:**

| 0.2 | 0.3 |
| --- | --- |
| `.datum-chart-readout` with `.datum-chart-item` inside | `.datum-chart-reading`, holding a key and a value |
| `.datum-chart-references` | Items in `.datum-chart-legend`, with the series |
| `data-reference` | `data-reference="limit"`, `"target"` or `"reference"` |

**React.**

| 0.2 | 0.3 |
| --- | --- |
| `<Field unit="m" numeric value={text} onChange={…} />` | `<QuantityField def={…} value={number} draft={text} onDraftChange={…} />`, or `onCommit` |
| `reference.label: 'Limit 50'` | `label: 'Limit'`, `kind: 'limit'`, `displayValue: '50'` |
| `timeAxis` on all but the last of a stack | Leave it out: a stack does this itself |
| `height="4.5rem"` on a chart in a dock | `<ChartGroup fill layout="auto">` |
| A `selection` id in product state | Nothing changes in DATUM, but see Selection and subject in the contract |

`Field unit numeric` still renders. A quantity should move to `QuantityField`, which is where the
parsing, stepping and geometry are.

**Behaviour a person will notice.** A field at rest shows a real minus and digit groups, and opens as
plain text on focus. An out-of-range entry says so on blur or Enter, not on every keystroke. Commas
are refused. Typing no longer has `Number()`'s accidental forms: `0x10` and `1e3` are refused.

### Not verified

See "Not verified" in [`docs/designs/quantity-telemetry.md`](docs/designs/quantity-telemetry.md).

## 0.2.0

The first working system: tokens, CSS, React components, charts, the workbench and the UI agents.
