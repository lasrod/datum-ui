import { useEffect, useRef, useState } from 'react';
import { useThemeColors } from './theme';

type Colors = ReturnType<typeof useThemeColors>;
type Size = { w: number; h: number };

/** One thing on the road, in road coordinates. Identity comes from `tone`. */
export interface RoadEntity {
  id: string;
  /** Position along the visible road, 0 to 1. */
  along: number;
  /** Metres from the centre line; negative is the near side. */
  offset: number;
  /** Compass degrees: the mark points where the object points. */
  heading: number;
  shape: 'vehicle' | 'person' | 'prop';
  /** A chart series colour ties the entity to its line (decisions/0005). */
  tone: 'data.series-1' | 'data.series-2' | 'text.secondary';
  selected?: boolean;
  /** Hidden entities, when shown, are outlined instead of filled. */
  ghost?: boolean;
}

export interface RoadScene {
  laneWidth: number;
  entities: readonly RoadEntity[];
  /** The road or one lane is the selection rather than an entity on it. */
  highlight?: 'road' | 'lane';
  /** Representative clutter (buildings, cross street, traffic) for judging balance. */
  busy?: boolean;
  /** Names the selection on the viewport itself. */
  tag?: string;
}

const PX_PER_METRE = 14;
/** Selection on the canvas: the same weight as a chart line. */
const SELECTED_LINE = 1.25;

/** The road's centre line: the same curve at every size, proportional to the canvas. */
function centre(u: number, { w, h }: Size) {
  const y0 = h * 0.55;
  const v = 1 - u;
  const p = [0, 0.35 * w, 0.65 * w, w];
  const q = [y0, y0 - 50, y0 + 50, y0 + 10];
  const at = (c: number[]) => v * v * v * c[0]! + 3 * v * v * u * c[1]! + 3 * v * u * u * c[2]! + u * u * u * c[3]!;
  const slope = (c: number[]) => 3 * v * v * (c[1]! - c[0]!) + 6 * v * u * (c[2]! - c[1]!) + 3 * u * u * (c[3]! - c[2]!);
  const dx = slope(p);
  const dy = slope(q);
  const length = Math.hypot(dx, dy) || 1;
  return { x: at(p), y: at(q), angle: Math.atan2(dy, dx), nx: -dy / length, ny: dx / length };
}

/** Screen position of a point `offset` metres from the centre line. */
function place(along: number, offset: number, size: Size) {
  const c = centre(along, size);
  return { x: c.x + c.nx * -offset * PX_PER_METRE, y: c.y + c.ny * -offset * PX_PER_METRE, angle: c.angle };
}

/**
 * Stand-in for a WebGL viewport (Babylon / map renderer), not a renderer: a schematic
 * of the committed start positions, not to scale, enough to judge composition and show
 * what is selected. `note` says so on the viewport itself. It draws with the resolved
 * values from @assurance-forge/datum-tokens — the same path a real renderer uses, because a
 * canvas cannot read CSS custom properties.
 *
 * The backing store is sized for devicePixelRatio (DESIGN-SPEC §7).
 */
export function Viewport({ kind, label, scene, note }: { kind: 'road' | 'map'; label: string; scene?: RoadScene; note?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const colors = useThemeColors();
  const [size, setSize] = useState<Size>({ w: 0, h: 0 });

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const measure = () => {
      const { width, height } = canvas.getBoundingClientRect();
      setSize({ w: width, h: height });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || size.w === 0) return;
    const dpr = devicePixelRatio || 1;
    canvas.width = Math.round(size.w * dpr);
    canvas.height = Math.round(size.h * dpr);
    const g = canvas.getContext('2d');
    if (!g) return;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (kind === 'road') drawRoad(g, size, colors, scene);
    else drawMap(g, size.w, size.h, colors);
  }, [kind, colors, size, scene]);

  const tagged = scene?.tag ? tagPosition(scene, size) : null;
  return (
    <>
      <canvas ref={ref} role="img" aria-label={label} className="scr-viewport-canvas" />
      {/* Text is HTML, marks are canvas: it wraps, translates and follows the theme. */}
      {scene?.tag && tagged ? (
        <span className="scr-viewport-tag" data-above={tagged.above ? '' : undefined} aria-hidden="true" style={{ insetInlineStart: tagged.x, insetBlockStart: tagged.y }}>
          {scene.tag}
        </span>
      ) : null}
      {note ? <span className="scr-viewport-key">{note}</span> : null}
    </>
  );
}

function tagPosition(scene: RoadScene, size: Size) {
  if (size.w === 0) return null;
  const entity = scene.entities.find((e) => e.selected);
  const at = entity ? place(entity.along, entity.offset, size) : place(0.5, 0, size);
  // Beside what it names: above an entity's bracket, on the lane, above the road's
  // edge. `above` hangs it from that line, so a wrapped name grows away from the mark.
  const onLane = !entity && scene.highlight === 'lane';
  const lift = entity ? 24 : onLane ? -8 : halfWidth(scene) + 8;
  return { x: Math.max(8, Math.min(at.x - 40, size.w - 200)), y: Math.max(8, at.y - lift), above: !onLane };
}

const halfWidth = (scene: RoadScene) => scene.laneWidth * PX_PER_METRE * 1.75;

/** Traces a path at a fixed offset from the centre line, past both canvas edges. */
function followRoad(g: CanvasRenderingContext2D, size: Size, offsetPx: number) {
  g.beginPath();
  for (let i = -6; i <= 54; i++) {
    const c = centre(i / 48, size);
    if (i === -6) g.moveTo(c.x + c.nx * offsetPx, c.y + c.ny * offsetPx);
    else g.lineTo(c.x + c.nx * offsetPx, c.y + c.ny * offsetPx);
  }
}

function drawGrid(g: CanvasRenderingContext2D, { w, h }: Size, c: Colors) {
  // The grid is reference geometry: it has to stay findable, and must never compete
  // with the road. Minor lines sit well below the divider, every fifth one at it.
  const cell = 48;
  g.strokeStyle = c['line.divider'];
  g.lineWidth = 1;
  const lines = (major: boolean) => {
    g.beginPath();
    for (let i = 0; i * cell < w; i++) {
      if ((i % 5 === 0) !== major) continue;
      g.moveTo(i * cell + 0.5, 0);
      g.lineTo(i * cell + 0.5, h);
    }
    for (let i = 0; i * cell < h; i++) {
      if ((i % 5 === 0) !== major) continue;
      g.moveTo(0, i * cell + 0.5);
      g.lineTo(w, i * cell + 0.5);
    }
    g.stroke();
  };
  g.globalAlpha = 0.28;
  lines(false);
  g.globalAlpha = 0.7;
  lines(true);
  g.globalAlpha = 1;
}

function drawClutter(g: CanvasRenderingContext2D, size: Size, c: Colors) {
  const { w, h } = size;
  // Building footprints either side of the road, on a fixed lattice.
  g.fillStyle = c['surface.panel'];
  g.strokeStyle = c['line.divider'];
  g.lineWidth = 1;
  for (let i = 0; i < 9; i++) {
    for (const row of [0, 1, 2]) {
      const x = 16 + (i * w) / 9;
      const near = row === 2;
      const y = near ? h * 0.82 + (i % 2) * 12 : 16 + row * h * 0.14 + ((i * 7) % 3) * 8;
      const bw = (w / 9) * (0.6 + ((i * 3 + row) % 3) * 0.1);
      const bh = h * (near ? 0.12 : 0.1);
      g.fillRect(Math.round(x), Math.round(y), Math.round(bw), Math.round(bh));
      g.strokeRect(Math.round(x) + 0.5, Math.round(y) + 0.5, Math.round(bw), Math.round(bh));
    }
  }
  // A cross street.
  g.fillStyle = c['surface.raised'];
  g.beginPath();
  g.moveTo(w * 0.7, 0); g.lineTo(w * 0.77, 0); g.lineTo(w * 0.73, h); g.lineTo(w * 0.66, h);
  g.closePath(); g.fill();
}

function drawEntity(g: CanvasRenderingContext2D, e: RoadEntity, size: Size, c: Colors) {
  const { x, y } = place(e.along, e.offset, size);
  const [length, width] = e.shape === 'vehicle' ? [36, 16] : e.shape === 'person' ? [8, 8] : [20, 10];
  g.save();
  g.translate(x, y);
  // Compass heading: 90° is east, which is right on the schematic.
  g.rotate(((e.heading - 90) * Math.PI) / 180);
  if (e.ghost) {
    g.strokeStyle = c[e.tone];
    g.lineWidth = 1;
    g.setLineDash([3, 3]);
    g.strokeRect(-length / 2 + 0.5, -width / 2 + 0.5, length, width);
    g.setLineDash([]);
  } else {
    g.fillStyle = c[e.tone];
    g.fillRect(-length / 2, -width / 2, length, width);
    if (e.shape === 'vehicle') {
      // The nose, so a heading can be read from the mark.
      g.fillStyle = c['surface.canvas'];
      g.fillRect(length / 2 - 5, -width / 2 + 2, 2, width - 4);
    }
  }
  if (e.selected) {
    // Corner brackets: selection is geometry, so it survives any entity colour.
    const pad = 6;
    const arm = 8;
    const left = -length / 2 - pad;
    const top = -width / 2 - pad;
    const right = length / 2 + pad;
    const bottom = width / 2 + pad;
    g.strokeStyle = c['selection.indicator'];
    g.lineWidth = SELECTED_LINE;
    g.beginPath();
    for (const [px, py, dx, dy] of [[left, top, 1, 1], [right, top, -1, 1], [right, bottom, -1, -1], [left, bottom, 1, -1]] as const) {
      g.moveTo(px + dx * arm, py);
      g.lineTo(px, py);
      g.lineTo(px, py + dy * arm);
    }
    g.stroke();
  }
  g.restore();
}

function drawRoad(g: CanvasRenderingContext2D, size: Size, c: Colors, scene: RoadScene = { laneWidth: 3.5, entities: [] }) {
  const { w, h } = size;
  g.fillStyle = c['surface.canvas'];
  g.fillRect(0, 0, w, h);
  drawGrid(g, size, c);
  if (scene.busy) drawClutter(g, size, c);

  const half = halfWidth(scene);
  const lane = scene.laneWidth * PX_PER_METRE;
  g.strokeStyle = c['surface.raised'];
  g.lineWidth = half * 2;
  g.lineCap = 'butt';
  followRoad(g, size, 0);
  g.stroke();

  if (scene.highlight === 'lane') {
    // Lane −1: the near side of the centre line.
    g.strokeStyle = c['selection.surface'];
    g.lineWidth = lane;
    followRoad(g, size, lane / 2);
    g.stroke();
  }

  // Road edges carry the geometry; they read as the road, the grid as background.
  const selected = scene.highlight === 'road';
  g.strokeStyle = selected ? c['selection.indicator'] : c['line.control'];
  g.lineWidth = selected ? SELECTED_LINE : 1;
  followRoad(g, size, half);
  g.stroke();
  followRoad(g, size, -half);
  g.stroke();
  if (scene.highlight === 'lane') {
    g.strokeStyle = c['selection.indicator'];
    g.lineWidth = SELECTED_LINE;
    followRoad(g, size, 0);
    g.stroke();
    followRoad(g, size, lane);
    g.stroke();
  }

  g.strokeStyle = c['text.secondary'];
  g.lineWidth = 1;
  g.setLineDash([14, 12]);
  followRoad(g, size, 0);
  g.stroke();
  g.setLineDash([]);

  const order = [...scene.entities].sort((a, b) => Number(a.selected ?? false) - Number(b.selected ?? false));
  for (const entity of order) drawEntity(g, entity, size, c);
}

function drawMap(g: CanvasRenderingContext2D, w: number, h: number, c: Colors) {
  g.fillStyle = c['surface.canvas'];
  g.fillRect(0, 0, w, h);
  // Pseudo-terrain contours.
  g.strokeStyle = c['line.divider'];
  g.lineWidth = 1;
  g.globalAlpha = 0.7;
  for (let i = 1; i < 14; i++) {
    g.beginPath();
    for (let x = 0; x <= w; x += 8) {
      const y = h * (i / 14) + Math.sin(x / 140 + i * 0.9) * 22 + Math.cos(x / 61 + i) * 6;
      if (x === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.stroke();
  }
  g.globalAlpha = 1;
  // Coast.
  g.fillStyle = c['surface.raised'];
  g.beginPath();
  g.moveTo(w, 0); g.lineTo(w * 0.72, 0);
  for (let y = 0; y <= h; y += 10) g.lineTo(w * 0.72 + Math.sin(y / 50) * 30 + y * 0.06, y);
  g.lineTo(w, h); g.closePath(); g.fill();
  // Roads.
  g.strokeStyle = c['text.secondary'];
  g.lineWidth = 2;
  g.beginPath(); g.moveTo(0, h * 0.3); g.bezierCurveTo(w * 0.3, h * 0.35, w * 0.4, h * 0.7, w * 0.7, h * 0.65); g.stroke();
  g.lineWidth = 1;
  g.beginPath(); g.moveTo(w * 0.2, h); g.bezierCurveTo(w * 0.25, h * 0.6, w * 0.5, h * 0.4, w * 0.55, 0); g.stroke();
  // Marked area.
  g.strokeStyle = c['selection.indicator'];
  g.lineWidth = SELECTED_LINE;
  g.strokeRect(w * 0.38, h * 0.42, w * 0.12, h * 0.14);
}
