# 0009 — Overlays: menu, tooltip, popover, dialog

**Status:** accepted, 31 October 2026

## Context

Icon-only controls relied on `title`, which a sighted keyboard user never sees. Commands on the
selected object had nowhere to live, and a destructive action needs a confirmation. Overlays are
where hand-rolled focus and dismissal go wrong, which is why React Aria Components was adopted
(`0003-headless-library.md`).

## Decision

1. **Four components on React Aria, wrapped and not re-exported:** `Menu` (with `MenuItem`,
   `MenuSection`, `MenuSeparator`), `Tooltip`, `Popover`, `Dialog`. Every element takes a `datum-*`
   class, and states come from `:hover`, `:focus-visible` and ARIA attributes, so the CSS works on
   hand-written HTML. React Aria's `data-*` state hooks are not used.
2. **One overlay surface:** `surface.panel`, a `line.control` boundary, the overlay radius. No
   shadow: there is no shadow role, and an earlier review removed a literal shadow for that
   reason. The boundary separates the overlay from any surface. No new token. It began on
   `surface.raised`, but item hover was nearly invisible there (1.08:1 in dark, 1.05:1 in light).
3. **Overlays carry their root with them.** A portal leaves the themed tree, so an overlay opened
   from the light half of a comparison would come out in the wrong theme. `DatumRoot` publishes its
   theme, density, language and direction, and each overlay repeats them as attributes. Portalling
   into the stage instead would have clipped overlays at its scrolling edge.
4. **The scrim is derived, not new:** the theme's canvas at 72%, by `color-mix`. It is not a role,
   because nothing else may use it, and it carries no information.
5. **A destructive confirmation is an `alertdialog`** that starts on Cancel, and clicking away does
   not dismiss it. Deleting is also undoable, so the dialog says so.
6. **Tooltips replace `title`** on icon-only controls in the Studio. They close after 200ms, so a
   pointer can move onto them (WCAG 1.4.13).

## Why not

- **Native `popover` and `<dialog>` in React too.** They would unify the two consumers, but have no
  positioning that works in every target browser, and no menu keyboard behaviour.
- **A shadow token.** Worth adding only if a boundary proves insufficient over real viewport imagery.
  A notice, which arrives on its own rather than beside what opened it, has one: `shadow.floating`
  ([0033](0033-notice.md)).

## Limits

- No submenus, menu bar or context menu yet (`backlog.md`).
- The vanilla viewer gets the styles and native dismissal, not menu arrow keys.
