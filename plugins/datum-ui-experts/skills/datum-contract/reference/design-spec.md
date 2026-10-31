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
| Structural radius | 0px for docks and continuous panels |
| Control radius | 2px |
| Overlay radius | 4px |
| Borders | 1px structural/control rules; avoid doubled shared edges |
| Active marker | 2px rule at the same logical edge within each component family |
| Minimum control height | 32px compact, 40px standard, 48px touch |
| Icons | One consistent construction grid and optical size per context |

Let text and localization increase component height. Use minimum sizes, flexible layout, and logical properties. Keep headings, field labels, values, and panel separators on shared coordinates; do not force every glyph or fluid column onto an integer grid. Optical corrections are legitimate when documented.

Choose layout breakpoints when content stops fitting, and record the observed reason. Dense engineering work can use compact controls; touch and general-purpose workflows need larger targets. Density changes space and minimum size, not the meaning or identity of controls.

## 3. Typography and quantities

Use IBM Plex Sans for language and Plex Mono selectively for identifiers, code, and instrument readings. Tabular numerals can support aligned values without making every label monospaced. This is a starting recommendation, not a claim that a particular font creates uniqueness.

| Role | Default size / line height |
| --- | --- |
| Metadata | 12 / 16px |
| Controls and compact labels | 14 / 20px |
| Prose | 16 / 24px |
| Section heading | 20 / 28px |
| Main reading | 28 / 32px or 36 / 40px |

Use a small weight vocabulary, normally regular and medium. Keep units in stable columns or baseline-aligned positions; right-align comparable numbers. Precision follows the measurement, not decoration. Reserve space for changing values so telemetry does not jump. Test minus signs, decimal separators, long identifiers, Japanese labels, fallback fonts, and missing values. Load appropriate Japanese glyph coverage where needed.

## 4. Color and tokens

The light theme uses warm chalk surfaces and moss emphasis; the dark theme uses graphite surfaces and a muted lime accent. The token files are the source of truth. Typical anchors are dark canvas `#151819`, dark text `#F0F1EB`, dark accent `#D0E88A`; light canvas `#F3F3EC`, light text `#202725`, and light accent `#435B16`.

Components consume semantic roles: canvas, panel, raised surface, primary/secondary text, subtle rule, control boundary, selected surface, selected content, focus, and action. Primitive palette values feed these roles; components should not choose arbitrary palette values directly.

An accent identifies interactive emphasis. Selection uses a stable marker plus shape/fill/text treatment; a main action may use a filled treatment. Warning, error, and success retain separate meanings. Brand accent never silently becomes “healthy.” Selected, focused, hovered, and disabled are distinct states.

Subtle separators may be quiet, but boundaries needed to recognize a control require a stronger role. Measure contrast on actual adjacent surfaces. A list of passing swatches does not prove that a composed application is accessible.

## 5. Apply it to Simulation Studio

Give the application one frame: global project navigation, a local scenario toolbar, a dominant viewport, and consistent docks. Consolidate playback state, elapsed simulation time, speed, and associated events. Clearly distinguish simulation time from environmental time or lighting.

Group Chase, Cockpit, and Free as mutually exclusive camera modes. Keep Recenter alongside them as an action. Place Stop and Restart near the state they affect, with explicit scope. The screenshot cannot establish whether the two Restart controls address the same subsystem, or whether Paused and Stop refer to scenario and ego control separately. Replace unanchored floating groups with consistent docking rules where their task permits it.

Rebuild Ego telemetry around aligned labels, values, and units. Give diagnostics a purposeful expandable work area. Separate task status and source attribution from diagnostic detail while preserving required attribution. Keep the viewport large; avoid filling the screen with oversized cards.

## 6. Interaction and cross-product identity

Every component needs documented default, hover, focus-visible, pressed, disabled, and applicable selected/loading/error states. Preserve native semantics and keyboard behavior. Never make essential actions hover-only. Distinguish reversible navigation, committing an edit, and destructive actions through wording and interaction.

Use short, restrained transitions when they explain a state change. Avoid delayed feedback, decorative startup animation, and motion on every numeric update. Respect reduced-motion preferences.

**Keep across products:** token roles, spacing relationships, type roles, icon construction, state language, focus behavior, numerical treatment, and the active-edge convention.

**Adapt by product:** navigation structure, layout, density, domain symbols, chart encodings, terminology, and the balance between content and tools. A settings application and a simulation editor should feel related without sharing an inappropriate layout.

## 7. Accessibility and rendering

Target WCAG 2.2 AA for the implemented web interface. Check ordinary text at 4.5:1, qualifying large text at 3:1, and applicable non-text UI information at 3:1. These thresholds have defined scope and exceptions; use the specification rather than reducing conformance to these numbers. The AA target-size criterion is generally 24 by 24 CSS pixels or a permitted exception; DATUM's 48px touch minimum is its own more generous design choice.

Test keyboard order, visible and unobscured focus, accessible names, text resizing, zoom/reflow, forced colors, and meaningful non-color cues. Dense two-dimensional canvases need suitable alternatives and keyboard workflows where applicable; a canvas exception does not excuse unreadable surrounding controls.

A 1px CSS border is not always one physical pixel. Browser zoom, device pixel ratio, transforms, and antialiasing affect rasterization. Avoid fractional transforms on static chrome, allocate shared borders once, and size canvas backing stores for display density. Review representative displays and zoom levels; never disable zoom to preserve geometry.

## 8. Pilot and acceptance

Implement one real end-to-end workflow first. Compare task completion and discoverability with the current interface, not just visual appeal. Then apply the shared foundations to a second product and resolve the differences explicitly.

Accept the pilot when controls align across states; labels survive realistic localization; quantities remain stable; keyboard and touch actions work; theme pairs pass the required checks; the viewport remains useful; and no essential information is lost at tested widths or zoom levels. Use visual regression checks for representative states, alongside functional and accessibility checks. Document remaining limitations before calling the system production-ready.

## Policy for future coding agents

Use existing semantic tokens and shared components first. Keep application behavior intact when changing appearance. Do not introduce new colors, radii, icons, spacing values, or interaction patterns without a documented need. Propose a reusable component when an exception repeats. Preserve keyboard behavior, accessible names, localization, and reduced-motion support. Verify the changed workflow in both themes and relevant densities. Report what was actually checked; do not equate a polished screenshot with validated usability or accessibility.

## Primary references

- [Carbon 2x Grid](https://www.carbondesignsystem.com/building-blocks/foundations/2x-grid/overview): an example of coordinated geometry; DATUM's rules are its own proposal.
- [WCAG 2.2](https://www.w3.org/TR/WCAG22/): normative accessibility criteria.
- [Design Tokens Format Module 2025.10](https://www.designtokens.org/tr/2025.10/format/): exchange format from the Design Tokens Community Group, not a W3C Recommendation.
- [IBM Plex](https://github.com/IBM/plex): font sources and licensing information.
