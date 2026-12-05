# 0007 — Quieter selection and fewer rules

**Status:** accepted, 31 October 2026. Decision 5 (section heading size) and the rules between regions
are superseded by [0018](0018-surface-stack.md).

## Context

Every part of the Simulation Studio specimen passed its own rules, and the screen still did
not read. At commit `c912e7a` (1600×1000, dark, compact, English) seven groups carried the
same accent treatment at once: theme, density, copy, mode, camera, speed and the outliner.
The accent was also the focus ring and the fill of two primary buttons. Panel titles and
section headings had the same size and weight. A panel header rule sat directly above a tab
list rule, which sat above section rules, and a rule divided every toolbar group.

The wording of the contract caused some of this. "One 1px rule between neighbours" reads as a
rule between every neighbour, and "selected surface + indicator + text" gave a playback speed
the same emphasis as the object being edited.

## Decision

1. **Emphasis follows the role, not the family.** The object being worked on (a list or
   outliner) keeps `selection.surface`, the inline-start edge and selected text. Settings and
   views (segmented, tabs, toggles) use the block-end edge and selected text, with
   `surface.raised` where a segment needs to read as lifted. No new variant and no new token.
2. **`selection.surface` is kept for the object.** A screen now has one tinted selection.
3. **Selected-plus-focused keeps both cues, in one rectangle.** The ring stays on the outline,
   and the active edge doubles to 4px inside it (3px since `0014`). The first version moved the ring in by one ring
   width to keep the edge outside it. That left the edge projecting past the ring as a T-shaped
   spur, in the same colour. Every check passed it, because they measured the offset; it was
   caught by a person looking at it at real size.
4. **A rule needs a reason.** One element owns a needed rule, and spacing does the rest.
   Toolbar groups are separated by space; panel headers have no rule; a later section owns the
   rule between sections, so the last section has none. Control boundaries are untouched.
5. **Hierarchy inside a panel.** An object's name takes the prose size in the title, with its
   kind as metadata. Section headings drop to metadata size and stay in medium weight and primary
   text. Secondary text was tried first, and review showed the headings then ranked below the
   labels they head.
6. **The main action is not always filled.** At most one primary per task group, and none
   where no action leads. Play became secondary, because playback is not a commit. An
   unavailable Apply has no fill, so the reference state has no filled action, and a pending
   edit makes Apply the only fill on the screen.
7. **Workbench chrome is quieter than a specimen.** It scopes `selection.indicator` to a neutral
   value inside its own bar and page list, leaving the accent to the product.
8. **Toolbars, tabs and status bars wrap instead of scrolling invisibly.** The old toolbar
   `overflow-x: auto` with a hidden scrollbar could hide the simulation time with no sign that it
   existed.
9. **One frame inset.** Review measured three datum lines within 8px of each other. Every region
   now uses `space.12`, which is the shared line the design intent asks for.
10. **The accent means selected in a property panel.** Links there keep the text colour and an
    underline. In the first pass they used `text.link`, and read as selected values.

## Why not

- **A new "quiet" selection token or variant.** It would make every author choose between two
  looks, and the choice would drift. The role already decides.
- **A lighter `line.divider`.** The problem was how many rules there were, not their colour, and
  lowering it would also hurt the rules that are needed.
- **Dropping the edge on settings.** The edge is the cue that does not depend on a surface
  difference, which is below 3:1. New contrast pairs check `selection.indicator` and
  `selection.text` on `surface.raised` in both themes.

## Consequences

- `packages/tokens/scripts/build.py` checks four more pairs (154).
- The dropped tint changes how selected segments and toggles look in every consumer. Products
  already on `@assurance-forge/datum-css` get this on update.
- The Assurance Forge ImGui header is unaffected: it maps roles, and no role changed.
- Measured on the same screen, state and size, see `docs/designs/studio-refinement.md`.
