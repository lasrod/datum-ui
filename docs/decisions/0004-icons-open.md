# 0004 — Icon construction: open

**Status:** open

DESIGN-SPEC §2 requires one icon construction grid and optical size per context. The
workbench uses Lucide (ISC licence, 24px grid, drawn at a 1.5 stroke) as a **placeholder only**.
Lucide's outline square reads as a checkbox at 16px; the Stop icon is filled to avoid this.
Domain symbols (road, junction, signal, ego, sensor) will need custom drawings on the same
grid whatever base set is chosen.

Decide: adopt Lucide plus custom domain icons on its grid, or commission a set. Then add an
icon component to `@datum-ui/react` and SVG sprites for the vanilla consumers.
