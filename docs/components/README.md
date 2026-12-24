# One page per component

For a product's engineer, a reviewer or an agent who needs everything about one component in one place (#61).
Each page has the same six parts, on the model of Open UI's and Fluent's specification templates. The rules
themselves stay where they are: in [the contract](../component-contract.md), by topic, and in the
[decisions](../decisions/) behind them. A page says what applies to its component and links to them; it does not
restate a rule in other words.

A page is named as its row in [components.json](../components.json) and its folder in each package
(`decisions/0044`): `docs/components/<name>.md`, kebab-case. How far the component is proven is on
[component-status.md](../component-status.md), not here.

## The outline

Copy this, keep the headings and their order, and leave none out: a part with nothing to say says so in one line.

```markdown
# <Component>

<One sentence: what it is for, and when to use something else instead.>

## Anatomy

<Its parts, by their class names and roles, from outside in. One line each.>

## States

<Which of the contract's states it has (rest, hover, pressed, focus, selected, open, unavailable, loading,
invalid, …), and anything its own. Link the contract's section for each look, and the state matrix's block
on the Components page.>

## Keyboard

<The keys, as a table, and the WAI-ARIA APG pattern it follows. Where focus goes when it opens, closes or
its content changes.>

## Assistive technology

<Its role, name, description and states as a screen reader meets them; live regions; what was read in
Chromium's accessibility tree and what no real screen reader has heard yet
([screen-reader-passes.md](../screen-reader-passes.md)).>

## Plain HTML

<The markup the CSS needs, with no framework: a short example, and where a full one is
(`packages/css/examples/vanilla.html` or the CSS file's header).>

## React

<The export and its props that change what is drawn or announced, with a short example. Props passed through
to the element are not listed.>

## Records

<The decisions behind it, newest first, one line each; the issues that changed it.>
```

## Pages

Pages are added family by family, as each component moves to its own folder (#60).

- [Anchored tooltip](anchored-tooltip.md)
- [Button](button.md)
- [Checkbox](checkbox.md)
- [Choice field](choice-field.md)
- [Code block](code-block.md)
- [Document block](document-block.md)
- [Disclosure list](disclosure-list.md)
- [Consequence popover](consequence-popover.md)
- [Context menu](context-menu.md)
- [Dialog](dialog.md)
- [Download link](download-link.md)
- [External link](external-link.md)
- [Field](field.md)
- [List](list.md)
- [Menu](menu.md)
- [Menu bar](menu-bar.md)
- [Notice](notice.md)
- [Panel and section](panel-and-section.md)
- [Popover](popover.md)
- [Progress bar](progress-bar.md)
- [Property grid](property-grid.md)
- [Quantity](quantity.md)
- [Radio](radio.md)
- [Segmented control](segmented-control.md)
- [Select](select.md)
- [Splitter and rail](splitter-and-rail.md)
- [Status](status.md)
- [Status bar](status-bar.md)
- [Status-bar button](status-bar-button.md)
- [Status-bar message](status-bar-message.md)
- [Steps](steps.md)
- [Subject, commit and reference](subject-commit-and-reference.md)
- [Table](table.md)
- [Tabs](tabs.md)
- [Time-series chart](time-series-chart.md)
- [Toggletip](toggletip.md)
- [Toolbar](toolbar.md)
- [Tooltip](tooltip.md)
- [Tree](tree.md)
- [Unavailable, with a reason](unavailable-with-a-reason.md)
- [Workspace](workspace.md)
