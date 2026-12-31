<!-- Copied from datum-ui/docs by scripts/sync-plugin-reference.mjs. Edit the original. -->

# DATUM design specification

**Draft v0.1.0 — proposed direction, subject to implementation and user testing.**

## 1. Design intent

Make software feel constructed with the care of a measuring instrument. Recognition should come from alignment, typography, interaction, and repeated proportions. The signature is a continuous frame with shared datum lines, a restrained active-edge marker, and stable value/unit columns. Avoid decorative grids, gratuitous corner cuts, glows, and technical-looking ornament.

In the supplied screenshot, the familiar appearance comes from multiple radius conventions, scattered floating tool groups, mixed icon styles, and blue carrying many meanings. This is an observation about the displayed composition, not evidence of AI authorship. The domain-specific viewport is already distinctive; the interface around it needs a common grammar.

## 2. Construct the interface

Use a **4px module** at the default text size, with an **8px cadence** for larger divisions. These are design coordinates in CSS pixels, not promises about physical display pixels.

| Property | Initial rule |
| --- | --- |
| Spacing | 4, 8, 12, 16, 24, 32, 48, 64px; select by relationship |
| Surfaces | Regions are blocks of panel on the frame, 8px apart. Bars that belong to the frame (project bar, status bar) sit on it. The canvas is the work surface inside a region |
| Structural radius | 6px for docks, panels and the blocks they form |
| Control radius | 4px |
| Overlay radius | 8px |
| Borders | 1px structural and control rules, inside a region only: the step in surface separates regions. Where two neighbours need separating, one of them owns the rule; where space already separates them, there is no rule |
| Active marker | 1px rule at the same logical edge within each component family |
| Focus ring | 2px, stronger than any active marker |
| Minimum control height | 32px compact, 40px standard, 48px touch |
| Icons | One consistent construction grid and optical size per context |

Let text and localization increase component height. Use minimum sizes, flexible layout, and logical properties. Keep headings, field labels, values, and panel separators on shared coordinates; do not force every glyph or fluid column onto an integer grid. Optical corrections are legitimate when documented: a value off the scale is a defect only if nothing says why it is there. Record the reason in a comment beside the value, or as a named token such as `optical.offset-2`.

A rule is information. Major regions are separated by the step from frame to panel and an 8px gap, not by a rule; inside a region, one quiet rule where it says something, and spacing otherwise. Reference geometry, such as a viewport grid, stays below everything drawn on it. Control boundaries are the exception: they are required wherever a control has to be recognised, however many there are.

Choose layout breakpoints when content stops fitting, and record the observed reason. Dense engineering work can use compact controls; touch and general-purpose workflows need larger targets. Density changes space and minimum size, not the meaning or identity of controls.

**A table whose columns do not fit lets the least important leave first** (`decisions/0096-columns-that-do-not-fit.md`). A column says whether it may leave and in which order; it leaves once the columns up to it no longer fit at their minimum widths, and its value goes to a quiet second line under the row's name. The name never leaves. Where what remains still does not fit, the table scrolls sideways with the name in place, a 1px rule at the name's end once scrolled, and a chevron in the heading row while more columns lie that way. No column is cut without a sign of it. Zoom at 200 % acts as a narrow pane does.

## 3. Typography and quantities

Use IBM Plex Sans for language and Plex Mono selectively for identifiers, code, and instrument readings. Tabular numerals can support aligned values without making every label monospaced. This is a starting recommendation, not a claim that a particular font creates uniqueness.

| Role | Default size / line height |
| --- | --- |
| Metadata | 12 / 16px |
| Controls, compact labels and section headings | 14 / 20px |
| Prose | 16 / 24px |
| A region's subject | 20 / 28px |
| Main reading | 28 / 32px or 36 / 40px |

Use a small weight vocabulary: regular and medium, and semibold for the one type anchor per region. Each has a face in `@assurance-forge/datum-fonts`; a weight without one is drawn as a synthetic bold. Keep units in stable columns or baseline-aligned positions; right-align comparable numbers. In a group, labels share a start, values an end and units a column, whether a value is read-only or editable: the two are one quantity on one geometry, and no state moves a digit. Precision follows the measurement, not decoration, and display rounding never reaches a stored value. Reserve space for changing values so telemetry does not jump. Test minus signs, decimal separators, long identifiers, Japanese labels, fallback fonts, and missing values. Load appropriate Japanese glyph coverage where needed.

## 4. Color and tokens

The light theme uses warm chalk surfaces and moss emphasis; the dark theme uses graphite surfaces and a muted lime accent. The token files are the source of truth. Typical anchors are dark canvas `#151819`, dark text `#F0F1EB`, dark accent `#D0E88A`; light canvas `#F3F3EC`, light text `#202725`, and light accent `#435B16`.

A product has a palette (`decisions/0063`). `moss`, described above, is the default; `blue` has a blue accent on greys of the same lightness, tinted towards it. A palette's greys belong with its accent, so the two change together. Type, geometry, the state language and the meaning of status colours are the same in every palette, and neither accent ever means "information".

Components consume semantic roles: frame, canvas, panel, raised surface, primary/secondary text, subtle rule, control boundary, selected surface, selected content, focus, and action. The frame is the floor the regions sit on; selected content is the accent at rest (`decisions/0018`). Primitive palette values feed these roles; components should not choose arbitrary palette values directly.

An accent identifies interactive emphasis. Selection uses a stable marker plus shape/fill/text treatment; a main action may use a filled treatment. Warning, error, and success retain separate meanings. Brand accent never silently becomes “healthy.” Selected, focused, hovered, and disabled are distinct states.

Persistent selection stays recognizable without every selected group shouting at once. The object being worked on takes the full treatment: selected surface, edge, and text. A setting or a view, such as a mode, tab, or toggle, takes the edge and text only, because a screen has one object but many settings. Keyboard focus is geometry, not more colour: on a selected item the ring stays on the outline and the active edge shows just inside it, so the two read as one clean rectangle, still marked as selected.

Subtle separators may be quiet, but boundaries needed to recognize a control require a stronger role. That boundary need not be a box: a field can be a fill with a bottom line at the required contrast. Measure contrast on actual adjacent surfaces. A list of passing swatches does not prove that a composed application is accessible.

## 5. Apply it to Simulation Studio

Give the application one frame: global project navigation, a local scenario toolbar, a dominant viewport, and consistent docks. Consolidate playback state, elapsed simulation time, speed, and associated events. Clearly distinguish simulation time from environmental time or lighting.

The viewport is the work surface. It has a stated minimum area, and supporting panels are sized to their content; they resize, collapse, or move into tabs before the viewport drops below that minimum, without losing any function. People can resize and close docks themselves: closing should be one click from the panel, and reopening one click from the rail it leaves at the same edge. Editing mode and selection are independent: selection says what you are looking at and works in every mode, mode says what you can change. Road and lane geometry belongs to the road and lane objects. A vehicle shows a reference to them, and a vehicle-specific override, if one exists, says so in its label.

Group Chase, Cockpit, and Free as mutually exclusive camera modes. Keep Recenter alongside them as an action. Place Stop and Restart near the state they affect, with explicit scope. The screenshot cannot establish whether the two Restart controls address the same subsystem, or whether Paused and Stop refer to scenario and ego control separately. Replace unanchored floating groups with consistent docking rules where their task permits it.

Rebuild Ego telemetry around aligned labels, values, and units. Give diagnostics a purposeful expandable work area. Separate task status and source attribution from diagnostic detail while preserving required attribution. Keep the viewport large; avoid filling the screen with oversized cards.

## 6. Interaction and cross-product identity

Every component needs documented default, hover, focus-visible, pressed, disabled, and applicable selected/loading/error states. Preserve native semantics and keyboard behavior. Never make essential actions hover-only. Distinguish reversible navigation, committing an edit, and destructive actions through wording and interaction.

Every number on a screen is one kind of thing: a configuration, a pending edit, a request, an observation, a domain constraint, or a value at an inspected moment. Say which, once, near it. A configured value and an observed one can legitimately differ, so explain that rather than forcing them to agree. Say when an edit takes effect.

State whether an edit is immediate or pending. A pending edit is a draft until it is committed. A problem with a draft belongs on its field, blocks the commit, and says what to enter. A problem with the committed state is a diagnostic, stays in the diagnostics view, and blocks nothing. Keep the two apart, and derive both from the data rather than writing them into a screen. Thresholds in a mock-up are fixture data, not product rules, unless a product requirement backs them.

Use short, restrained transitions when they explain a state change. Avoid delayed feedback, decorative startup animation, and motion on every numeric update. Respect reduced-motion preferences. The one exception is a product's own mark, within limits: an intro once per start, under a second, that delays nothing; a busy state that stands in for an indeterminate progress indicator, with the state also in text; motion on pointing or focus only where the mark is a link or a button. It takes the motion tokens, stops under reduced motion, and stays identity, never status (`decisions/0031-product-mark-motion.md`).

**Keep across products:** token roles, spacing relationships, type roles, icon construction, state language, focus behavior, numerical treatment, and the active-edge convention.

**Adapt by product:** navigation structure, layout, density, domain symbols, chart encodings, terminology, and the balance between content and tools. A settings application and a simulation editor should feel related without sharing an inappropriate layout.

## 7. Accessibility and rendering

Target WCAG 2.2 AA for the implemented web interface. Check ordinary text at 4.5:1, qualifying large text at 3:1, and applicable non-text UI information at 3:1. These thresholds have defined scope and exceptions; use the specification rather than reducing conformance to these numbers. The AA target-size criterion is generally 24 by 24 CSS pixels or a permitted exception; DATUM's 48px touch minimum is its own more generous design choice.

Test keyboard order, visible and unobscured focus, accessible names, text resizing, zoom/reflow, forced colors, and meaningful non-color cues. Dense two-dimensional canvases need suitable alternatives and keyboard workflows where applicable; a canvas exception does not excuse unreadable surrounding controls.

A 1px CSS border is not always one physical pixel. Browser zoom, device pixel ratio, transforms, and antialiasing affect rasterization. Avoid fractional transforms on static chrome, allocate shared borders once, and size canvas backing stores for display density. Review representative displays and zoom levels; never disable zoom to preserve geometry.

## 8. Pilot and acceptance

Implement one real end-to-end workflow first. Compare task completion and discoverability with the current interface, not just visual appeal. Then apply the shared foundations to a second product and resolve the differences explicitly.

Accept the pilot when controls align across states; labels survive realistic localization; quantities remain stable; keyboard and touch actions work; theme pairs pass the required checks; the viewport remains useful; and no essential information is lost at tested widths or zoom levels. Use visual regression checks for representative states, alongside functional and accessibility checks. Document remaining limitations before calling the system production-ready.

Judge the complete screen, not only its parts. Components can each be correct and still compete. A screen is accepted on all four of these, in its normal reference state:

- **Useful work-surface area.** The main surface is the largest region and meets its stated minimum, measured net of whatever covers it.
- **Cumulative border density.** Surface steps and gaps mark major regions; no rule repeats what a surface, spacing or a neighbouring rule already says.
- **Typography hierarchy.** At a glance: the subject, then the region titles, then sections, then labels and values. Size, weight, and colour agree on that order, with one semibold anchor per region.
- **Competing selected states.** One object reads as selected; settings stay secondary to it. There is at most one filled action in a task group, and none where no action leads.

Two kinds of screen are not the same evidence. A **reference state** is the normal, internally consistent working screen: nothing is invalid by accident, and panels are open only as the task needs them. A **stress fixture** is deliberately overfull: every panel open, long names, invalid fields, busy content. Stress fixtures prove resilience, so they are judged on whether anything breaks, not on hierarchy. Never make a stressed screen the reference, and keep an error fixture out of the normal state.

## Policy for future coding agents

Use existing semantic tokens and shared components first. Keep application behavior intact when changing appearance. Do not introduce new colors, radii, icons, spacing values, or interaction patterns without a documented need. Propose a reusable component when an exception repeats. Keep each fix in its layer: workbench chrome, shared component, product composition, or demonstration data. A composition's grid is ordinary layout CSS while one product has it; an arrangement a second product needs becomes a shared component, as docks around a centre became `Workspace`. Restyling a shared control from a screen is the thing to avoid. Preserve keyboard behavior, accessible names, localization, and reduced-motion support. Verify the changed workflow in both themes and relevant densities. Report what was actually checked; do not equate a polished screenshot with validated usability or accessibility.

## Primary references

- [Carbon 2x Grid](https://www.carbondesignsystem.com/building-blocks/foundations/2x-grid/overview): an example of coordinated geometry; DATUM's rules are its own proposal.
- [WCAG 2.2](https://www.w3.org/TR/WCAG22/): normative accessibility criteria.
- [Design Tokens Format Module 2025.10](https://www.designtokens.org/tr/2025.10/format/): exchange format from the Design Tokens Community Group, not a W3C Recommendation.
- [IBM Plex](https://github.com/IBM/plex): font sources and licensing information.
