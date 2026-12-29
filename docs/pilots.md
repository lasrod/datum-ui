# Product pilots

What each product has still to do with DATUM, and what it has asked for in its own screens. DATUM's own defects and
gaps are in [backlog.md](backlog.md), and what a product can use is in [integration.md](integration.md).

A request here becomes work on DATUM only when it would serve any product. It then moves to the backlog or an issue,
with a decision where it adds a pattern.

These notes were moved from the backlog on 2026-12-29 (#393). They say what was known when each was written: no
product's repository was read again for them.

## Simulation Studio

- **Rewrite the pilot's adapter on `QuantityField`'s owner props** (`decisions/0017`). Most of it should go away, which
  is what would show that the props are right.
- **One complete workflow, migrated** (`design-spec.md` §8). The inspector and the playback strip are the suggested
  first.
- **Docks on `Workspace`:** `decisions/0022` lists what Studio changes. The product keeps the panel sizes between
  sessions; the workbench resets them on purpose, so its screenshots repeat.
- **Charts in a real run** have not been tried. `TimeSeriesChart` would not fit its telemetry as it is: `sample` is a
  React prop for each step, against its ADR-0044; more than three series throws; a plot takes one unit, where its default
  plots mix them; and there is no playhead, and no pause off screen.
- **A context menu** on the outliner and the viewport (`decisions/0028`).
- **Its tables** wait on a control in a table cell, which is in the backlog.
- **Startup:** the steps and timings in the workbench are placeholders. Confirm them against the product.

## Assurance Forge

- **`Workspace`** (`decisions/0022`), where it still lays out its own docks.
- **Diagram selection** (#290, `decisions/0023`): its choice's 2px ring becomes the 1px `selection.indicator` line, 1px
  outside the diamond, and its problem mark gets the 1px halo.
- **Use pattern** (`decisions/0040`): from `value=''` to `value={null}`, with `required` and `aria-describedby`, and
  without the box it drew.
- **Standing hints** go behind marks (`decisions/0036`), and the (?) inside a problem row into the menu or the details
  (`decisions/0067`).
- **Status bar** (`decisions/0037`): its four buttons and `StatusAction`.
- **Its axe gate** leaves `.datum-list-item[role="option"]:has(.datum-list-item-description)` out of
  `label-content-name-mismatch` ([list.md](components/list.md)).
- **Its ImGui header** has not been reviewed in the running product.
- **Its corner fix** (#378) is made in its own repository.

## Geodata viewer

- **It has no React,** so the page writes each composite's keys itself (`decisions/0003`). A table's links need F2 and
  Escape there.
- **One rule for overlays:** its overlays have a border where the Studio's camera dock has none.
- **The selected area** is named in its readout and not on the map.

## Structured Translation Lab

- **The segment editor** sets its own size over the shared text area: two lines, a 4px inset and a vertical grip. Move it
  to `Field multiline`, or record why a table's cell differs (`decisions/0042`).
- **Its panels** neither resize nor close to rails. It could be a `Workspace` with an end dock.
