# 0008 — Specimens adapt to their width, and run on fixtures

**Status:** accepted, 31 October 2026

## Context

The Studio specimen was a fixed grid: two side columns with hard minimums, and a viewport that
took all the shrinkage. At commit `c912e7a` its usable area was 30% of a 1600×1000 window, 88px
wide in the Both theme mode, and 0px wide at 1024 in Both.

It was also painted, not modelled. Selection changed the outliner only, the inspector always
showed Ego, lane width was permanently invalid inside a vehicle's properties, Apply and Reset
did nothing, and the status counts were written by hand. A permanently invalid field made an
error state look like the normal state, and thresholds from that mock-up were starting to read
as rules.

## Decision

1. **Tiers come from the specimen's own width, in rem.** `useTier` measures the element, so a
   comparison column gets the layout for its width, and larger text moves to a simpler tier.
   Moving regions between docks is a change of structure, so it needs more than a container
   query. Pure style changes still use container queries.
2. **Studio tiers.** Wide (≥ 70rem): outliner, viewport, inspector. Medium (≥ 44rem): viewport,
   with inspector and outliner as side tabs. Narrow: viewport over one dock holding every view
   as a tab. **The viewport's minimum is 36rem × 13rem** at the wide tier, and the width it has by
   13rem below that. On short stages the dock also gives way, down to 28% of the height, and its
   panel scrolls. Below the frame's minimums the stage scrolls, and bars are `max-content` tracks,
   because an audit found a wrapped project bar sliding under the canvas, out of a pointer's reach.
   Each tier opens on what it can least do without: telemetry where the inspector has its own
   column, the inspector where it does not.
3. **The playback strip is no longer an overlay.** It has its own row, so the viewport's size
   is what you can actually see.
4. **Telemetry stays visible, scoped to ego.** It is open in the reference state because it was
   asked for. Its tab says whose it is, because it does not follow the selection. Target 1
   appears in it only as ego's comparison line. The inspector's telemetry section is gone, which
   answers the backlog question of why it appeared twice.
5. **Mode and selection are independent.** Selection works everywhere and never changes the
   mode. Mode says what is editable; an object from another mode is read-only, with a one-click
   switch. Neither changes the other, and neither discards a draft.
6. **Edits are pending, per object.** Apply commits an object's drafts as one undo step, and
   Revert discards them. Drafts survive a change of selection, and the outliner marks the object
   as edited, in words.
7. **Draft problems and diagnostics are separate.** A draft problem blocks Apply and shows on
   the field. A diagnostic comes only from the committed scene and blocks nothing. So a lane
   width of 1.20 m cannot be applied, while 2.20 m can and then raises a warning.
8. **Every limit is fixture data,** and the UI calls it that ("Fixture range 2.00 to 5.00 m").
9. **The Fixture control lives in the workbench chrome.** It selects a reference state or a stress
   fixture, and it lives in the URL so a state can be shared and screenshotted. The startup
   screen's state switch moved there too.
10. **The inspector is 21rem at compact, not 20.** A review suggested 20 to give the viewport
    16px back. At 20 the Controller's three segments wrap, which costs more than the width.
11. **Geodata overlays stop floating when they cannot clear each other.** Below 44rem wide or
    34rem tall they join the normal flow under a 13rem map, and the stage scrolls.
12. **Specimen view.** `view=specimen` removes the workbench chrome, except for one thin strip
    with the way back. Theme, density, copy and fixture stay in the URL.

## Why not

- **Percentage panel widths.** They would fix one screenshot and break at the next size.
- **Collapsing the dock by default.** It would give the best viewport number, against an explicit
  request to keep telemetry visible.
- **Tying mode to selection.** Selecting a lane could switch to Road mode, which is simpler to
  build but surprising: a look at a property would change what your next click does.
- **A global state library.** One reducer with a context is enough for a specimen, and the rules
  stay testable without a screen.

## Limits

- The tier thresholds are judged from these specimens, not from a study of real work.
- Whether mode should gate editing in the real product is an assumption for the product owner
  to confirm against Simulation Studio's own behaviour.
- `useTier` renders the wide layout for one frame before measuring in a real browser. It runs in
  a layout effect, so this is not painted.
