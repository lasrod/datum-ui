import { useEffect, useRef, useState } from 'react';
import { formatNumber } from '@datum-ui/quantity';
import { useThemeColors } from './theme';
import { nearestStation, ROAD_LENGTH, roadPoint, SHOULDER, type PlanPoint } from './studioRun';

type Colors = ReturnType<typeof useThemeColors>;
type Size = { w: number; h: number };

/** One thing on the plan. Its position comes from the run; identity comes from `tone`. */
export interface RoadEntity {
  id: string;
  point: PlanPoint;
  /** Compass degrees: the mark points where the object points. */
  heading: number;
  shape: 'vehicle' | 'person' | 'prop';
  /** A chart series colour ties the entity to its line (decisions/0005). */
  tone: 'data.series-1' | 'data.series-2' | 'text.secondary';
  selected?: boolean;
  /** Hidden entities, when shown, are outlined instead of filled. */
  ghost?: boolean;
}

/** Where the plan is looking: a point, held at a fraction of the width from the start edge. */
export interface PlanCamera {
  point: PlanPoint;
  anchor: number;
}

export interface RoadScene {
  laneWidth: number;
  entities: readonly RoadEntity[];
  camera: PlanCamera;
  /** The road or one lane is the selection rather than an entity on it. */
  highlight?: 'road' | 'lane';
  /** The selected object's start position, so the inspector's value can be found. */
  start?: PlanPoint;
  /** Representative clutter (buildings, cross street, traffic) for judging balance. */
  busy?: boolean;
  /** Names the selection on the viewport itself. */
  tag?: string;
}

/** Copy for the plan's reference block. Copy is a prop: pass the translation. */
export interface PlanCopy {
  north: string;
  northShort: string;
  note: string;
  start: string;
}

/** Mark sizes in metres, and the least in pixels a mark can shrink to and still be read. */
const FOOTPRINT = { vehicle: [4.6, 1.9, 20, 9], person: [0.8, 0.8, 7, 7], prop: [3, 1.5, 12, 6] } as const;

/** One scale for x and y. It fits about 150 m, so ego and its lead stay in view. */
const scaleFor = ({ w }: Size) => Math.max(3, Math.min(9, w / 150));

function project(size: Size, camera: PlanCamera) {
  const k = scaleFor(size);
  const originX = size.w * camera.anchor;
  const originY = size.h / 2;
  return {
    k,
    toScreen: ({ x, y }: PlanPoint) => ({ x: originX + (x - camera.point.x) * k, y: originY - (y - camera.point.y) * k }),
    toPlan: (sx: number, sy: number): PlanPoint => ({ x: camera.point.x + (sx - originX) / k, y: camera.point.y - (sy - originY) / k }),
  };
}

/** The stretch of road worth drawing, in s. */
function visibleRange(size: Size, camera: PlanCamera) {
  const { k, toPlan } = project(size, camera);
  const centre = nearestStation(toPlan(size.w / 2, size.h / 2));
  const reach = (size.w + size.h) / k;
  return [Math.max(0, centre - reach), Math.min(ROAD_LENGTH, centre + reach)] as const;
}

/** The longest 1, 2 or 5 × 10ⁿ metres that fits in `px` pixels. */
function scaleBar(k: number, px: number) {
  const power = 10 ** Math.floor(Math.log10(px / k));
  const metres = [5, 2, 1].map((f) => f * power).find((m) => m * k <= px) ?? power;
  return { metres, width: metres * k };
}

/**
 * Stand-in for a WebGL viewport (Babylon / map renderer), not a renderer: a plan view
 * of the run at the current time, enough to judge composition and show what is
 * selected. North is up, and road, grid and marks share one scale in metres, so the
 * scale bar and north arrow are true. Marks below a legible size become symbols: their
 * centre is calibrated, their size is not. It draws with the resolved values from
 * @datum-ui/tokens — the same path a real renderer uses, because a canvas cannot read
 * CSS custom properties.
 *
 * The backing store is sized for devicePixelRatio (DESIGN-SPEC §7).
 */
export function Viewport({ kind, label, scene, copy }: { kind: 'road' | 'map'; label: string; scene?: RoadScene; copy?: PlanCopy }) {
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
    if (kind === 'road' && scene) drawRoad(g, size, colors, scene);
    else drawMap(g, size.w, size.h, colors);
  }, [kind, colors, size, scene]);

  const plan = scene && size.w > 0 ? project(size, scene.camera) : null;
  const tagged = scene?.tag && plan ? tagPosition(scene, size, plan) : null;
  const bar = plan ? scaleBar(plan.k, 96) : null;
  const start = scene?.start && plan ? plan.toScreen(scene.start) : null;
  const startVisible = start && start.x > 24 && start.x < size.w - 64 && start.y > 16 && start.y < size.h - 16;
  return (
    <>
      <canvas ref={ref} role="img" aria-label={label} className="scr-viewport-canvas" />
      {/* Text is HTML, marks are canvas: it wraps, translates and follows the theme. */}
      {scene?.tag && tagged ? (
        <span className="scr-viewport-tag" data-above={tagged.above ? '' : undefined} aria-hidden="true" style={{ insetInlineStart: tagged.x, insetBlockStart: tagged.y }}>
          {scene.tag}
        </span>
      ) : null}
      {copy && start && startVisible ? (
        <span className="scr-viewport-start" aria-hidden="true" style={{ insetInlineStart: start.x + 8, insetBlockStart: start.y }}>{copy.start}</span>
      ) : null}
      {copy && scene && plan ? stations(scene, size, plan).map(({ s, x, y }) => (
        <span key={s} className="scr-viewport-station datum-mono" aria-hidden="true" style={{ insetInlineStart: x, insetBlockStart: y }}>s {formatNumber(s, 0)}</span>
      )) : null}
      {copy && bar ? (
        <div className="scr-viewport-key">
          <span className="scr-viewport-north"><span aria-hidden="true">{copy.northShort} ↑</span><span className="datum-visually-hidden">{copy.north}</span></span>
          <span className="scr-viewport-bar" style={{ inlineSize: bar.width }}>{formatNumber(bar.metres, 0)} m</span>
          <span>{copy.note}</span>
        </div>
      ) : null}
    </>
  );
}

/** Round stations on the road's far edge, while they are in view. */
function stations(scene: RoadScene, size: Size, plan: ReturnType<typeof project>) {
  const [from, to] = visibleRange(size, scene.camera);
  const edge = scene.laneWidth + SHOULDER;
  const found: Array<{ s: number; x: number; y: number }> = [];
  for (let s = Math.ceil(from / 100) * 100; s <= to; s += 100) {
    const { x, y } = plan.toScreen(roadPoint(s, edge));
    if (x > 8 && x < size.w - 64 && y > 24 && y < size.h - 8) found.push({ s, x, y: y - 20 });
  }
  return found;
}

function tagPosition(scene: RoadScene, size: Size, plan: ReturnType<typeof project>) {
  const entity = scene.entities.find((e) => e.selected);
  const near = nearestStation(plan.toPlan(size.w / 2, size.h / 2));
  const edge = scene.laneWidth + SHOULDER;
  const at = plan.toScreen(entity ? entity.point : roadPoint(near, scene.highlight === 'lane' ? -scene.laneWidth / 2 : edge));
  // A name pinned to the edge would claim a place: off the plan, it says nothing.
  if (at.x < 0 || at.x > size.w || at.y < 0 || at.y > size.h) return null;
  // Beside what it names: above an entity's bracket, on the lane, above the road's
  // edge. `above` hangs it from that line, so a wrapped name grows away from the mark.
  const onLane = !entity && scene.highlight === 'lane';
  const lift = entity ? 20 : onLane ? -8 : 8;
  return { x: Math.max(8, Math.min(at.x - 40, size.w - 200)), y: Math.max(8, at.y - lift), above: !onLane };
}

/** Traces the line `t` metres from the reference line, between two stations. */
function followRoad(g: CanvasRenderingContext2D, plan: ReturnType<typeof project>, from: number, to: number, t: number, move = true) {
  const stride = Math.max(2, 6 / plan.k);
  if (move) g.beginPath();
  for (let s = from, first = move; ; s += stride, first = false) {
    const clamped = Math.min(s, to);
    const { x, y } = plan.toScreen(roadPoint(clamped, t));
    if (first) g.moveTo(x, y);
    else g.lineTo(x, y);
    if (clamped === to) break;
  }
}

/** The band between two offsets from the reference line. */
function fillBand(g: CanvasRenderingContext2D, plan: ReturnType<typeof project>, from: number, to: number, t0: number, t1: number) {
  followRoad(g, plan, from, to, t0);
  const stride = Math.max(2, 6 / plan.k);
  for (let s = to; s >= from; s -= stride) {
    const { x, y } = plan.toScreen(roadPoint(s, t1));
    g.lineTo(x, y);
  }
  const { x, y } = plan.toScreen(roadPoint(from, t1));
  g.lineTo(x, y);
  g.closePath();
  g.fill();
}

function drawGrid(g: CanvasRenderingContext2D, size: Size, c: Colors, plan: ReturnType<typeof project>) {
  // The grid is reference geometry at a stated size: 10 m, with every fifth line at
  // 50 m. It has to stay findable, and must never compete with the road.
  const { w, h } = size;
  const north = plan.toPlan(0, 0);
  const south = plan.toPlan(w, h);
  g.strokeStyle = c['line.divider'];
  g.lineWidth = 1;
  const lines = (major: boolean) => {
    g.beginPath();
    for (let x = Math.ceil(north.x / 10) * 10; x <= south.x; x += 10) {
      if ((x % 50 === 0) !== major) continue;
      const sx = Math.round(plan.toScreen({ x, y: 0 }).x) + 0.5;
      g.moveTo(sx, 0);
      g.lineTo(sx, h);
    }
    for (let y = Math.ceil(south.y / 10) * 10; y <= north.y; y += 10) {
      if ((y % 50 === 0) !== major) continue;
      const sy = Math.round(plan.toScreen({ x: 0, y }).y) + 0.5;
      g.moveTo(0, sy);
      g.lineTo(w, sy);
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

function drawEntity(g: CanvasRenderingContext2D, e: RoadEntity, c: Colors, plan: ReturnType<typeof project>) {
  const { x, y } = plan.toScreen(e.point);
  const [metresLong, metresWide, minLong, minWide] = FOOTPRINT[e.shape];
  const length = Math.max(metresLong * plan.k, minLong);
  const width = Math.max(metresWide * plan.k, minWide);
  g.save();
  g.translate(x, y);
  // Compass heading: 90° is east, which is along +x on a north-up plan.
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
      g.fillRect(length / 2 - 4, -width / 2 + 2, 2, width - 4);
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
    g.lineWidth = 2;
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

function drawRoad(g: CanvasRenderingContext2D, size: Size, c: Colors, scene: RoadScene) {
  const { w, h } = size;
  const plan = project(size, scene.camera);
  g.fillStyle = c['surface.canvas'];
  g.fillRect(0, 0, w, h);
  drawGrid(g, size, c, plan);
  if (scene.busy) drawClutter(g, size, c);

  const [from, to] = visibleRange(size, scene.camera);
  const lane = scene.laneWidth;
  const edge = lane + SHOULDER;
  g.fillStyle = c['surface.raised'];
  fillBand(g, plan, from, to, -edge, edge);

  if (scene.highlight === 'lane') {
    // Lane −1: right of the reference line.
    g.fillStyle = c['selection.surface'];
    fillBand(g, plan, from, to, -lane, 0);
  }

  // Lane edges are quieter than the road's: they say where a lane is, not where it ends.
  g.strokeStyle = c['line.divider'];
  g.lineWidth = 1;
  followRoad(g, plan, from, to, lane);
  g.stroke();
  followRoad(g, plan, from, to, -lane);
  g.stroke();

  // Road edges carry the geometry; they read as the road, the grid as background.
  const selected = scene.highlight === 'road';
  g.strokeStyle = selected ? c['selection.indicator'] : c['line.control'];
  g.lineWidth = selected ? 2 : 1;
  followRoad(g, plan, from, to, edge);
  g.stroke();
  followRoad(g, plan, from, to, -edge);
  g.stroke();
  if (scene.highlight === 'lane') {
    g.strokeStyle = c['selection.indicator'];
    g.lineWidth = 2;
    followRoad(g, plan, from, to, 0);
    g.stroke();
    followRoad(g, plan, from, to, -lane);
    g.stroke();
  }

  // The reference line: dashes fixed to the road, 3 m in every 12 m, so they pass as
  // the camera moves. Starting on a whole dash keeps them from crawling.
  g.strokeStyle = c['text.secondary'];
  g.lineWidth = 1;
  g.setLineDash([3 * plan.k, 9 * plan.k]);
  followRoad(g, plan, Math.floor(from / 12) * 12, to, 0);
  g.stroke();
  g.setLineDash([]);

  // Stations: a short tick across the far edge, labelled in HTML.
  g.strokeStyle = c['text.secondary'];
  g.beginPath();
  for (let s = Math.ceil(from / 100) * 100; s <= to; s += 100) {
    const a = plan.toScreen(roadPoint(s, edge));
    const b = plan.toScreen(roadPoint(s, edge + 2));
    g.moveTo(a.x, a.y);
    g.lineTo(b.x, b.y);
  }
  g.stroke();

  if (scene.start) {
    // Where the selected object was told to start: a ring, because a dash means hidden.
    const { x, y } = plan.toScreen(scene.start);
    g.strokeStyle = c['selection.indicator'];
    g.lineWidth = 1;
    g.beginPath();
    g.arc(x, y, 4, 0, Math.PI * 2);
    g.moveTo(x - 7, y);
    g.lineTo(x + 7, y);
    g.moveTo(x, y - 7);
    g.lineTo(x, y + 7);
    g.stroke();
  }

  const order = [...scene.entities].sort((a, b) => Number(a.selected ?? false) - Number(b.selected ?? false));
  for (const entity of order) drawEntity(g, entity, c, plan);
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
  g.lineWidth = 2;
  g.strokeRect(w * 0.38, h * 0.42, w * 0.12, h * 0.14);
}
