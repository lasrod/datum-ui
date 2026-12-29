# Workspace

A centre surface with docks at its start, end and bottom, each resized on its seam, closed from its own header and
reopened from a rail, for any product that has docks. Use it rather than composing `Panel`, `Splitter` and `Rail`
again; for one panel beside content with no docks, a panel is enough.

## Anatomy

- `.datum-workspace`: the grid, with `data-tier`, `data-bottom-span`, and `data-start`, `data-end` and
  `data-bottom` (`open` or `closed`); sizes are custom properties on it, in rem.
- `.datum-workspace-dock` (`data-dock`): a block on the frame. One view is a `.datum-panel` with Hide among its
  actions; several are `.datum-workspace-tabs` with Hide at the end of the tab row.
- A stacked dock (`data-arrangement="stacked"`): a `.datum-workspace-stack` (`data-axis`) of
  `.datum-workspace-stack-view`s, each a panel with its own Hide, a `.datum-splitter` on each seam between two, and a
  `.datum-rail` with one button where a view is hidden.
- `.datum-splitter` (`data-dock`): on each open dock's seam.
- `.datum-rail` (`data-dock`): what a closed dock leaves, a group named after the dock with a button per view; a
  closed bottom dock's also has Show.
- `.datum-workspace-centre`: a `<section>` named by `centreLabel`, holding an optional
  `.datum-workspace-centre-header`, the `.datum-workspace-surface`, and an optional `.datum-workspace-centre-footer`.

## States

What the workspace draws, its tiers, its bounds and where focus goes are the contract's
[Workspace](../component-contract.md#workspace); its seams and rails are [Panels](../component-contract.md#panels).
Its own:

- **Open and closed** docks, each with its rail when closed.
- **Tabs or stacked** views in a dock; in a stacked one, a view **sized** (`data-sized`) or taking an equal share,
  and **hidden** to a rail.
- **Tiers:** `wide` (both side docks), `medium` (one side dock of tabs at the end), `narrow` (every view in the dock
  below); nothing is removed. Below the wide tier stacked views are tabs.
- **Bottom span:** `centre` (default) between the side docks, or `full` under them.
- **Short:** in a host that is a size container and scrolls, the dock below takes its content's height and the
  surface what is left, down to its minimum.

Its docks' states are their parts': Panel, Tabs, and [Splitter and rail](splitter-and-rail.md). The Workspace block
on the Components page has workspaces at each tier, with tabs and stacked docks, open and closed, short and narrow.
The Simulation Studio screen and the Diagram workspace on the Compositions page use it.

## Keyboard

No pattern of its own: its parts' patterns, the WAI-ARIA window splitter on each seam and tabs in a dock of several.

| Key | Does |
| --- | --- |
| Tab | Reaches each dock's tabs or Hide and its controls, each splitter and each rail button |
| ← → or ↑ ↓, with Shift, Home, End | On a seam, resize the dock or the view within what the centre or the next view can give up |
| Enter on a seam | Closes the dock, or hides the view, and focus goes to its rail button |
| Enter, Space on Hide | Closes the dock or hides the view; focus goes to the rail button of the view that was on |
| Enter, Space on a rail button | Opens the dock on that view, or shows it; focus goes to its tab or Hide |

A tier change keeps focus in its view, on the same control, with a text's caret or selection (#153, #200), and each
`Section` open or closed as it was, known by its title (#386). What is typed is kept where the product holds it. `ref.focus(dock)` moves focus into a dock
the application opened; `ref.showView` and `ref.hideView` move none. `WorkspaceSizes` is the route that needs no
dragging: steppers the product hosts in its own dialog or menu.

## Assistive technology

- **Regions:** the centre is a region named by `centreLabel`; each dock's panel is a region named by its title, or
  by `regionLabel` where the title is a subject.
- **Buttons:** Hide is an icon-only button named "Hide <name>", with `aria-expanded`; a rail button is named by its
  view's label alone, with `aria-expanded="false"` (#100); a splitter is named "Resize <name>". These words are
  `copy`.
- **Checked so far:** in jsdom, the regions and headers, closing and reopening with focus, the splitters' keys,
  bounds and measures, the tiers, stacked docks, the View menu's handle, `WorkspaceSizes`, and focus across a tier
  change (`Workspace.test.tsx`). In Chromium, `interact.mjs` resizes, closes and reopens by key and by drag, and holds a
  stacked dock's End and Home to its views' minimums; `workspace.checks.mjs` measures short and narrow hosts at each
  density, in the specimen and the Studio screen; axe runs on the Components page. No real screen reader has heard it
  ([screen-reader-passes.md](../screen-reader-passes.md)).
- **Open** (`docs/backlog.md`): a view's default size from CSS in a stacked dock. Neither Simulation Studio nor
  Assurance Forge uses it yet ([pilots.md](../pilots.md)).

## Who does what

Where a rule has failed in use, the issue shows how.

| Rule | React | Plain HTML | Failed in | Held by |
| --- | --- | --- | --- | --- |
| Which docks are open, their sizes, and keeping them between sessions | the page | the page | | "only reports a close: the application decides", `Workspace.test.tsx` |
| Which dock holds a view at each width | the component | the page | #153 | `arrangement.test.ts` |
| Focus and caret stay in the view as the layout changes | the component | the page | #153, #200, #386 | "focus across a tier change", `Workspace.test.tsx` |
| Sections stay open or closed as the layout changes | the component, by title | the page | #386 | "sections across a tier change", `Workspace.test.tsx` |
| A dock that cannot be sized says why | the component | the page | #353 | "says why a dock that takes its content's height cannot be sized", `Workspace.test.tsx` |
| Padding round a bar of the product's own, so the centre's round edge cuts no control: 4px above and below, 12px at the ends | the page; `Toolbar` has its own | the page; `.datum-toolbar` has its own | #378 | "a control at a block's corner", `toolbar.checks.mjs`, with a bar that has none as its negative case |
| Each control's outline, its square inner dividers and its focus ring, at most 4px outside it | the component | the CSS | | the same check, against the control where nothing clips |

## Plain HTML

```html
<div class="datum-workspace" data-tier="wide" data-start="open" data-end="closed"
     style="--datum-workspace-start-min: 11rem; --datum-workspace-end-min: 17rem">
  <div class="datum-workspace-dock" data-dock="start" id="ws-start">
    <section class="datum-panel" aria-labelledby="ws-start-title">…Outliner, with Hide…</section>
  </div>
  <div class="datum-splitter" role="separator" tabindex="0" data-dock="start" data-orientation="vertical"
       aria-orientation="vertical" aria-controls="ws-start" aria-label="Resize Outliner"
       aria-valuenow="14" aria-valuemin="11" aria-valuemax="30"></div>
  <section class="datum-workspace-centre" aria-label="Viewport">
    <div class="datum-workspace-surface">…</div>
  </section>
  <div class="datum-rail" role="group" aria-label="Inspector" data-dock="end" data-orientation="vertical">
    <button class="datum-button" data-variant="ghost" aria-expanded="false">Inspector</button>
  </div>
</div>
```

Measuring the tier and moving views between docks, dragging, the keys and focus are the page's. The full recipe,
with tabs, a stacked dock and every custom property, is the header of
`packages/css/src/components/workspace/workspace.css`; `packages/css/examples/workspace.html` is a working page.

## React

`Workspace` and `WorkspaceSizes`, from `@assurance-forge/datum-react`:

| Prop | What it changes |
| --- | --- |
| `centreLabel`, `children` | The centre region's name; the surface |
| `centreHeader`, `centreFooter` | Bars above and below the surface, in the same block. A bar of the product's own is padded as a toolbar, `--datum-space-4` by `--datum-space-12`: the block's edge is round and clips, and cuts the corner and the focus ring of a control against it (#378) |
| `start`, `end`, `bottom` | Each dock: `name`, `views`, `arrangement`, `activeView`, `min` and its Hide and Show `icons` |
| `layout`, `onLayoutChange` | Which docks are open, their sizes, hidden views and view sizes; every change, with its dock and view |
| `bottomSpan` | `centre` (default) or `full` |
| `centreMin`, `stackedMin`, `tiers` | The centre's minimum, the narrow tier's bottom dock, and the tier widths, in rem |
| `onMeasure`, `onCentreSize` | Each dock's bounds and views at this tier, and `fitsContent` where it cannot be sized; the surface's pixels and pixel ratio |
| `copy` | Hide, Show, Resize, the splitter's hint and the side dock's name (copy) |
| `ref` | `focus(dock)`, `showView(id)`, `hideView(id)` |
| `WorkspaceSizes` `measure`, `layout`, `onLayoutChange`, `step`, `icons`, `copy` | Steppers for each open dock and view |

A view (`WorkspaceView`) gives `label` (its tab and rail button), and optionally `title`, `regionLabel`, `actions`,
`footer` and `min`.

```tsx
<Workspace centreLabel="Viewport" layout={layout} onLayoutChange={setLayout}
  start={{ name: 'Outliner', min: 11, icons, views: [{ id: 'outliner', label: 'Outliner', content: outliner }] }}>
  <canvas />
</Workspace>
```

## Records

- `decisions/0026`: which dock holds a view, and showing or hiding one from a View menu.
- `decisions/0024`: a dock that stacks its views.
- `decisions/0022`: docks around a centre surface, shared.
- #200 and #153: focus across a tier change. #100: a rail button named by its label alone.
