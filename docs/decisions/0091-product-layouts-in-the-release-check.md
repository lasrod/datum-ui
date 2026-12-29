# 0091: A release is tried in product layouts before it is published

Status: accepted (2026-12-29). Issue #396.

## Context

`release:verify` installed the tarballs in clean projects and built them, and opened one page with one field. Two faults
reached Assurance Forge that it could not see: a control cut by a block's round corner (#378), and a dialog that
scrolled with nothing more to show (#377). Both came from a product's own layout and settings, not from DATUM's defaults.

## Decision

1. `release:verify` opens five small layouts in Chromium, from the tarballs under review: Assurance Forge's header and its
   guideline picker, with a palette that is not the default and controls of 28px; the picker again, longer than the window;
   Simulation Studio's inspector with a refused value; and the Translation Lab's editor in three languages. Four are also
   shown at a narrow width.
2. Each is shown twice: in React, built by Vite, and in plain HTML with no build. They are in `scripts/consumer/layouts/`,
   and use no product's source.
3. One function (`layout-faults.mjs`) reads the page at rest and with the focus on each control. It finds a control or its
   focus ring cut by a block's edge or round corner, content past an edge sideways, and an area that scrolls with
   nothing more to see.
4. Four layouts are then broken on purpose, each as a product or an older DATUM once was or easily could be, and the fault
   must be found. The same page repaired must be clean. So a check that stops working fails too.
5. A failure names the version and commit, the example and the state it was in.

It runs where `release:verify` did: on every pull request, and in the release before anything is published.

## Rejected

- **The products' own repositories:** a change in one would stop a DATUM release, and the check could not run alone.
- **Reference screenshots:** a deliberate change would fail them, and they do not say what is wrong. The workbench has them.

## Consequences

- Chromium alone. The workbench's checks cover Firefox and WebKit, and full device review stays under #63.
- A new product fault of this kind is added as a layout, with the mistake that causes it as its broken state.
- A property grid put straight in a panel has its focus ring cut at the panel's edge. It goes in a `Section`, which has the
  padding. The inspector's broken state is this mistake.
