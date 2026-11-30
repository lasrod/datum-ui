// A workbench stand-in for a product's diagram renderer, not a renderer: it draws plain fixture
// nodes so the diagram canvas rules (component contract, "Diagram canvas") can be seen, checked
// and compared. A product draws its own geometry; what it shares with this is the roles, the
// way it reads them (watchCanvasStyle), the bindings and the accessible structure.
import { useCallback, useEffect, useId, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type Ref } from 'react';
import { watchCanvasStyle, type CanvasStyle } from '@datum-ui/charts';
import type { ContextMenuTrigger } from '@datum-ui/react';
import { diagramOrder, type DiagramFixture, type DiagramLang, type DiagramNode } from './diagramModel';

/** Screen = diagram × zoom + (x, y), in CSS px. */
export interface DiagramView { x: number; y: number; zoom: number }
export interface DiagramSelection { ids: readonly string[]; active: string | null }

export const ZOOM_MIN = 0.1;
export const ZOOM_MAX = 4;
const FAR_PX = 7; // below this on screen, statements stop being drawn as text
const PAD_INLINE = 12;
const PAD_BLOCK = 8;
const DRAG_SLOP = 4;
/** The measured faces, in the interface's order (decisions/0021). */
const FAMILY = "'DATUM Measured Sans', 'DATUM Measured Sans JP'";
/** An identifier's face, with the others after it for a character it lacks (decisions/0027). */
const MONO = `'DATUM Measured Mono', ${FAMILY}`;

interface Box { node: DiagramNode; x0: number; y0: number; w: number; h: number; lines: string[]; statusLines: string[] }

export interface DiagramCanvasProps {
  label: string;
  fixture: DiagramFixture;
  lang: DiagramLang;
  selection: DiagramSelection;
  onSelectionChange?: (next: DiagramSelection) => void;
  view: DiagramView;
  onViewChange?: (next: DiagramView) => void;
  /** Show a state without a pointer or focus, for a matrix cell. */
  forced?: { hover?: string; focus?: boolean };
  /** A matrix cell draws only; it takes no input and no Tab stop. */
  interactive?: boolean;
  /** Reports the drawable size, so a toolbar can fit. */
  onSize?: (size: { width: number; height: number }) => void;
  /** Change it to fit the whole diagram, as Shift+1 does: for a toolbar's Fit button. */
  fitAll?: number;
  /** A context menu's handlers (`useContextMenu`): a right click, the menu key or Shift+F10. */
  contextMenu?: ContextMenuTrigger['triggerProps'];
  /** What a product asks its renderer: the node under a point, and where a node is on screen. */
  handle?: Ref<DiagramCanvasHandle>;
  className?: string;
}

export interface DiagramCanvasHandle {
  /** The node under a point in client pixels, or null for the ground. */
  nodeAt(clientX: number, clientY: number): string | null;
  /** A node's box in client pixels, as drawn now. */
  nodeBox(id: string): DOMRect | null;
  /** The canvas's own box in client pixels. */
  box(): DOMRect | null;
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/** The view that shows `boxes` whole, centred, with a margin. */
export function fitView(boxes: ReadonlyArray<{ x0: number; y0: number; w: number; h: number }>, width: number, height: number, margin = 32): DiagramView {
  if (!boxes.length || !width || !height) return { x: 0, y: 0, zoom: 1 };
  const x0 = Math.min(...boxes.map((b) => b.x0));
  const y0 = Math.min(...boxes.map((b) => b.y0));
  const x1 = Math.max(...boxes.map((b) => b.x0 + b.w));
  const y1 = Math.max(...boxes.map((b) => b.y0 + b.h));
  const zoom = clamp(Math.min((width - 2 * margin) / (x1 - x0), (height - 2 * margin) / (y1 - y0)), ZOOM_MIN, 1);
  return { zoom, x: (width - (x1 - x0) * zoom) / 2 - x0 * zoom, y: (height - (y1 - y0) * zoom) / 2 - y0 * zoom };
}

/** Zoom about a screen point, which stays under the pointer. */
export function zoomAbout(view: DiagramView, factor: number, px: number, py: number): DiagramView {
  const zoom = clamp(view.zoom * factor, ZOOM_MIN, ZOOM_MAX);
  const k = zoom / view.zoom;
  return { zoom, x: px - (px - view.x) * k, y: py - (py - view.y) * k };
}

export function DiagramCanvas(props: DiagramCanvasProps) {
  const { label, fixture, lang, selection, onSelectionChange, view, onViewChange, forced, interactive = true, onSize, fitAll, contextMenu, handle, className } = props;
  const hostRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [style, setStyle] = useState<CanvasStyle | null>(null);
  const [fontEpoch, setFontEpoch] = useState(0);
  const [hover, setHover] = useState<string | null>(null);
  const [focused, setFocused] = useState(false);
  const order = useMemo(() => diagramOrder(fixture), [fixture]);
  const idBase = useId();

  // Style and the moments to draw again.
  useLayoutEffect(() => {
    const host = hostRef.current!;
    const watch = watchCanvasStyle(host, (next, causes) => {
      setStyle(next);
      if (causes.has('fonts')) setFontEpoch((n) => n + 1);
    });
    setStyle(watch.style);
    // Settled, not all: one face that fails to load must not keep the others from being laid out.
    Promise.allSettled([...['400', '600'].map((w) => document.fonts.load(`${w} 14px ${FAMILY}`, 'Aa安全')), document.fonts.load(`400 12px ${MONO}`, 'G1')]).then(() => setFontEpoch((n) => n + 1));
    return () => watch.dispose();
  }, []);

  useLayoutEffect(() => {
    const host = hostRef.current!;
    const observer = new ResizeObserver(() => {
      const next = { width: host.clientWidth, height: host.clientHeight };
      setSize(next);
      onSize?.(next);
    });
    observer.observe(host);
    return () => observer.disconnect();
  }, [onSize]);

  const type = useMemo(() => {
    if (!style) return null;
    return {
      size: style.px('type.control.size'),
      line: style.px('type.control.line-height'),
      metaSize: style.px('type.metadata.size'),
      metaLine: style.px('type.metadata.line-height'),
    };
  }, [style]);

  // The layout a product would compute: wrapped once at 100%, then only drawn at other zooms.
  const boxes = useMemo<Box[]>(() => {
    if (!type) return [];
    const g = document.createElement('canvas').getContext('2d')!;
    g.font = `400 ${type.size}px ${FAMILY}`;
    const wrap = (text: string, width: number) => {
      const out: string[] = [];
      let line = '';
      // Break between words, and anywhere between CJK characters (UAX #14, roughly).
      const tokens = text.match(/[　-ヿ㐀-鿿＀-￯][）」、。]?|[^\s　-ヿ㐀-鿿＀-￯]+\s*|\s+/g) ?? [text];
      for (const token of tokens) {
        const next = line + token;
        if (line && g.measureText(next.trimEnd()).width > width) { out.push(line.trimEnd()); line = token.trimStart(); }
        else line = next;
      }
      if (line.trim()) out.push(line.trimEnd());
      return out;
    };
    return fixture.nodes.map((node) => {
      const inner = node.width - 2 * PAD_INLINE - (node.shape === 'slant' ? 24 : 0);
      const lines = wrap(node.text[lang], inner);
      const statusLines = node.status ? wrap(node.status[lang], inner - type.metaLine - 4) : [];
      let h = 2 * PAD_BLOCK + type.metaLine + lines.length * type.line + statusLines.length * type.line;
      if (node.shape === 'round') h += 16;
      return { node, x0: node.x - node.width / 2, y0: node.y, w: node.width, h, lines, statusLines };
    });
    // fontEpoch: widths change when a face finishes loading.
  }, [fixture, lang, type, fontEpoch]); // eslint-disable-line react-hooks/exhaustive-deps
  const byId = useMemo(() => new Map(boxes.map((b) => [b.node.id, b])), [boxes]);

  const hovered = forced?.hover ?? hover;
  const showFocus = forced?.focus ?? focused;

  // ---- Drawing -------------------------------------------------------------------
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !style || !type || !size.width) return;
    const dpr = style.dpr;
    canvas.width = Math.round(size.width * dpr);
    canvas.height = Math.round(size.height * dpr);
    const g = canvas.getContext('2d')!;
    const f = style.forced;
    const c = (token: string, system: string) => (f ? system : style.color(token));
    const ground = c('surface.canvas', 'Canvas');
    const fill = ground; // the outline does the work
    const line = c('line.control', 'CanvasText');
    const text = c('text.primary', 'CanvasText');
    const secondary = c('text.secondary', 'CanvasText');
    const accent = c('selection.indicator', 'Highlight');
    const selectedFill = c('selection.surface', 'Canvas');
    const hoverFill = c('surface.hover', 'Canvas');
    const ring = c('focus.ring', 'CanvasText');
    const warning = c('status.warning', 'CanvasText');
    const { x: tx, y: ty, zoom } = view;
    const sx = (x: number) => x * zoom + tx;
    const sy = (y: number) => y * zoom + ty;
    const contentWidth = 1; // lines keep their screen width; shapes, text and arrowheads scale
    // Snap a coordinate so a line of `w` CSS px falls on whole device pixels.
    const snap = (v: number, w: number) => {
      const dev = Math.max(1, Math.round(w * dpr));
      return (Math.round(v * dpr - (dev % 2 ? 0.5 : 0)) + (dev % 2 ? 0.5 : 0)) / dpr;
    };

    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = ground;
    g.fillRect(0, 0, size.width, size.height);

    const shapePath = (b: Box, grow: number, w: number) => {
      const x0 = snap(sx(b.x0) - grow, w);
      const y0 = snap(sy(b.y0) - grow, w);
      const x1 = snap(sx(b.x0 + b.w) + grow, w);
      const y1 = snap(sy(b.y0 + b.h) + grow, w);
      g.beginPath();
      if (b.node.shape === 'box') g.rect(x0, y0, x1 - x0, y1 - y0);
      else if (b.node.shape === 'slant') {
        const k = 12 * zoom;
        g.moveTo(x0 + k, y0); g.lineTo(x1, y0); g.lineTo(x1 - k, y1); g.lineTo(x0, y1); g.closePath();
      } else if (b.node.shape === 'rounded') g.roundRect(x0, y0, x1 - x0, y1 - y0, Math.min(12 * zoom + grow, (y1 - y0) / 2));
      else g.ellipse((x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2, (y1 - y0) / 2, 0, 0, Math.PI * 2);
    };

    // Connectors under the nodes.
    g.strokeStyle = line;
    g.fillStyle = line;
    g.lineWidth = contentWidth;
    const visible = (b: Box) => sx(b.x0 + b.w) > -40 && sx(b.x0) < size.width + 40 && sy(b.y0 + b.h) > -40 && sy(b.y0) < size.height + 40;
    for (const e of fixture.edges) {
      const a = byId.get(e.from);
      const b = byId.get(e.to);
      if (!a || !b || (!visible(a) && !visible(b))) continue;
      g.beginPath();
      let end: [number, number];
      let dir: [number, number];
      if (b.y0 >= a.y0 + a.h) {
        const x0 = snap(sx(a.node.x), contentWidth);
        const x1 = snap(sx(b.node.x), contentWidth);
        const mid = snap(sy((a.y0 + a.h + b.y0) / 2), contentWidth);
        g.moveTo(x0, sy(a.y0 + a.h)); g.lineTo(x0, mid); g.lineTo(x1, mid); g.lineTo(x1, sy(b.y0));
        end = [x1, sy(b.y0)]; dir = [0, 1];
      } else {
        const y = snap(sy(a.y0 + Math.min(a.h, b.h) / 2), contentWidth);
        g.moveTo(sx(a.x0 + a.w), y); g.lineTo(sx(b.x0), y);
        end = [sx(b.x0), y]; dir = [1, 0];
      }
      g.stroke();
      const len = 8 * zoom;
      const half = 4 * zoom;
      g.beginPath();
      g.moveTo(end[0], end[1]);
      g.lineTo(end[0] - dir[0] * len - dir[1] * half, end[1] - dir[1] * len - dir[0] * half);
      g.lineTo(end[0] - dir[0] * len + dir[1] * half, end[1] - dir[1] * len + dir[0] * half);
      g.closePath();
      if (e.head === 'filled') g.fill();
      else { g.save(); g.fillStyle = ground; g.fill(); g.stroke(); g.restore(); }
    }

    const selected = new Set(selection.ids);
    const far = type.size * zoom < FAR_PX;
    for (const b of boxes) {
      if (!visible(b)) continue;
      const isSelected = selected.has(b.node.id);
      const isHover = hovered === b.node.id;
      const surface = isSelected ? selectedFill : isHover ? hoverFill : fill;
      shapePath(b, 0, contentWidth);
      g.fillStyle = surface;
      g.fill();
      g.strokeStyle = isSelected ? accent : line;
      // Forced colours draw no fill, so a selection there needs a heavier outline.
      g.lineWidth = isSelected && f ? 2 : contentWidth;
      g.stroke();

      // Text, in diagram units: the layout's widths scale with the zoom.
      const inset = b.node.shape === 'slant' ? 12 : 0;
      if (!far) {
        g.save();
        g.setTransform(dpr * zoom, 0, 0, dpr * zoom, dpr * tx, dpr * ty);
        const baseline = (top: number, lineHeight: number) => {
          const m = g.measureText('Hg');
          const asc = m.fontBoundingBoxAscent;
          const desc = m.fontBoundingBoxDescent;
          return top + (lineHeight - (asc + desc)) / 2 + asc;
        };
        let top = b.y0 + PAD_BLOCK + (b.node.shape === 'round' ? 8 : 0);
        const x = b.x0 + PAD_INLINE + inset;
        g.font = `400 ${type.metaSize}px ${MONO}`;
        g.fillStyle = secondary;
        g.fillText(b.node.ident, x, baseline(top, type.metaLine));
        top += type.metaLine;
        g.font = `400 ${type.size}px ${FAMILY}`;
        g.fillStyle = text;
        for (const l of b.lines) { g.fillText(l, x, baseline(top, type.line)); top += type.line; }
        if (b.node.status) {
          // Status is a shape and words, never a recoloured outline.
          const s = type.metaLine * 0.75;
          const gy = top + (type.line - s) / 2;
          g.fillStyle = warning;
          g.beginPath(); g.moveTo(x + s / 2, gy); g.lineTo(x + s, gy + s); g.lineTo(x, gy + s); g.closePath(); g.fill();
          g.fillStyle = secondary;
          for (const l of b.statusLines) { g.fillText(l, x + s + 4, baseline(top, type.line)); top += type.line; }
        }
        g.restore();
      } else {
        // Only the identifier, at metadata size on screen, where it fits inside the node.
        g.font = `400 ${type.metaSize}px ${MONO}`;
        const w = g.measureText(b.node.ident).width;
        if (w + 4 < b.w * zoom && type.metaSize <= b.h * zoom) {
          g.fillStyle = secondary;
          g.textBaseline = 'middle';
          g.fillText(b.node.ident, sx(b.node.x) - w / 2, sy(b.y0 + b.h / 2));
          g.textBaseline = 'alphabetic';
        }
      }
    }

    // Keyboard focus: a ring outside the shape, the same width at every zoom.
    const active = selection.active ? byId.get(selection.active) : undefined;
    if (showFocus && active) {
      g.strokeStyle = ring;
      if (f) {
        g.lineWidth = 1;
        shapePath(active, 3, 1); g.stroke();
        shapePath(active, 6, 1); g.stroke();
      } else {
        g.lineWidth = 2;
        shapePath(active, 4, 2); // 3px of space, then the 2px ring
        g.stroke();
      }
    }
  }, [style, type, size, view, boxes, byId, fixture.edges, selection, hovered, showFocus]);

  // ---- Input ----------------------------------------------------------------------
  const viewRef = useRef(view);
  viewRef.current = view;
  const setView = useCallback((next: DiagramView) => onViewChange?.(next), [onViewChange]);

  const hit = useCallback((px: number, py: number) => {
    const { x, y, zoom } = viewRef.current;
    const wx = (px - x) / zoom;
    const wy = (py - y) / zoom;
    for (let i = boxes.length - 1; i >= 0; i--) {
      const b = boxes[i]!;
      if (wx >= b.x0 && wx <= b.x0 + b.w && wy >= b.y0 && wy <= b.y0 + b.h) return b.node.id;
    }
    return null;
  }, [boxes]);

  // Scroll pans, on both axes; Ctrl or ⌘ with the wheel, and a touchpad pinch, zoom.
  useEffect(() => {
    const host = hostRef.current;
    if (!host || !interactive) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? host.clientHeight : 1;
      const rect = host.getBoundingClientRect();
      const v = viewRef.current;
      if (e.ctrlKey || e.metaKey) {
        const dy = clamp(e.deltaY * unit, -50, 50);
        setView(zoomAbout(v, Math.exp(-dy * 0.01), e.clientX - rect.left, e.clientY - rect.top));
      } else {
        let dx = e.deltaX * unit;
        let dy = e.deltaY * unit;
        if (e.shiftKey && dx === 0) { dx = dy; dy = 0; }
        setView({ ...v, x: v.x - dx, y: v.y - dy });
      }
    };
    host.addEventListener('wheel', onWheel, { passive: false });
    return () => host.removeEventListener('wheel', onWheel);
  }, [interactive, setView]);

  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ startX: number; startY: number; panning: boolean; view: DiagramView; pinch?: { d: number; mx: number; my: number } } | null>(null);
  const local = (e: React.PointerEvent) => {
    const rect = hostRef.current!.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };
  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!interactive || (e.button !== 0 && e.button !== 1)) return;
    if (e.button === 1) e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = local(e);
    pointers.current.set(e.pointerId, p);
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()] as [{ x: number; y: number }, { x: number; y: number }];
      gesture.current = { startX: p.x, startY: p.y, panning: true, view: viewRef.current, pinch: { d: Math.hypot(a.x - b.x, a.y - b.y), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 } };
    } else {
      gesture.current = { startX: p.x, startY: p.y, panning: e.button === 1, view: viewRef.current };
    }
  };
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!interactive) return;
    const p = local(e);
    const g = gesture.current;
    if (!g) { setHover(hit(p.x, p.y)); return; }
    pointers.current.set(e.pointerId, p);
    if (g.pinch && pointers.current.size >= 2) {
      const [a, b] = [...pointers.current.values()] as [{ x: number; y: number }, { x: number; y: number }];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2;
      const zoomed = zoomAbout(g.view, d / g.pinch.d, g.pinch.mx, g.pinch.my);
      setView({ ...zoomed, x: zoomed.x + mx - g.pinch.mx, y: zoomed.y + my - g.pinch.my });
      return;
    }
    if (!g.panning && Math.hypot(p.x - g.startX, p.y - g.startY) > DRAG_SLOP) g.panning = true;
    if (g.panning) setView({ ...g.view, x: g.view.x + p.x - g.startX, y: g.view.y + p.y - g.startY });
  };
  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!interactive) return;
    const g = gesture.current;
    pointers.current.delete(e.pointerId);
    if (pointers.current.size > 0) return;
    gesture.current = null;
    if (!g || g.panning || g.pinch || e.button !== 0) return;
    // A press that did not move is a click: it selects, and Ctrl or ⌘ adds or removes.
    const p = local(e);
    const id = hit(p.x, p.y);
    if (!id) { onSelectionChange?.({ ids: [], active: null }); return; }
    if (e.ctrlKey || e.metaKey) {
      const has = selection.ids.includes(id);
      const ids = has ? selection.ids.filter((x) => x !== id) : [...selection.ids, id];
      onSelectionChange?.({ ids, active: has ? ids[ids.length - 1] ?? null : id });
    } else onSelectionChange?.({ ids: [id], active: id });
  };

  useImperativeHandle(handle, () => ({
    nodeAt(clientX, clientY) {
      const rect = hostRef.current?.getBoundingClientRect();
      return rect ? hit(clientX - rect.left, clientY - rect.top) : null;
    },
    nodeBox(id) {
      const rect = hostRef.current?.getBoundingClientRect();
      const b = byId.get(id);
      if (!rect || !b) return null;
      const { x, y, zoom } = viewRef.current;
      return new DOMRect(rect.left + b.x0 * zoom + x, rect.top + b.y0 * zoom + y, b.w * zoom, b.h * zoom);
    },
    box: () => hostRef.current?.getBoundingClientRect() ?? null,
  }), [hit, byId]);

  useEffect(() => {
    if (fitAll) setView(fitView(boxes, size.width, size.height));
  }, [fitAll]); // eslint-disable-line react-hooks/exhaustive-deps

  // Keep the active node in view when the keyboard moves to it.
  const reveal = (id: string) => {
    const b = byId.get(id);
    if (!b) return;
    const v = viewRef.current;
    const m = 24;
    let { x, y } = v;
    const l = b.x0 * v.zoom + x;
    const r = (b.x0 + b.w) * v.zoom + x;
    const t = b.y0 * v.zoom + y;
    const btm = (b.y0 + b.h) * v.zoom + y;
    if (l < m) x += m - l; else if (r > size.width - m) x -= Math.min(r - (size.width - m), l - m);
    if (t < m) y += m - t; else if (btm > size.height - m) y -= Math.min(btm - (size.height - m), t - m);
    if (x !== v.x || y !== v.y) setView({ ...v, x, y });
  };
  const typed = useRef({ text: '', at: 0 });
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!interactive) return;
    // The menu key and Shift+F10 open the context menu; the canvas's own keys come after.
    contextMenu?.onKeyDown(e);
    if (e.defaultPrevented) return;
    const index = order.findIndex((r) => r.node.id === selection.active);
    const row = order[index];
    const go = (id: string | undefined | null) => {
      if (!id) return;
      onSelectionChange?.({ ids: [id], active: id });
      reveal(id);
    };
    const centre = (factor: number) => setView(zoomAbout(viewRef.current, factor, size.width / 2, size.height / 2));
    // Shift with 1, 2 or 0, by key position, so it is the same on every layout.
    if (e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey && (e.code === 'Digit1' || e.code === 'Digit2' || e.code === 'Digit0')) {
      e.preventDefault();
      if (e.code === 'Digit0') { const v = viewRef.current; setView(zoomAbout(v, 1 / v.zoom, size.width / 2, size.height / 2)); return; }
      const ids = e.code === 'Digit2' && selection.ids.length ? new Set(selection.ids) : null;
      setView(fitView(boxes.filter((b) => !ids || ids.has(b.node.id)), size.width, size.height));
      return;
    }
    switch (e.key) {
      case 'ArrowDown': go(order[index < 0 ? 0 : Math.min(index + 1, order.length - 1)]?.node.id); break;
      case 'ArrowUp': go(order[index < 0 ? 0 : Math.max(index - 1, 0)]?.node.id); break;
      case 'ArrowRight': go(row?.node.children?.[0] ?? (index < 0 ? order[0]?.node.id : null)); break;
      case 'ArrowLeft': go(row?.parent ?? null); break;
      case 'Home': go(order[0]?.node.id); break;
      case 'End': go(order[order.length - 1]?.node.id); break;
      case '+': case '=': centre(1.25); break;
      case '-': centre(1 / 1.25); break;
      default: {
        if (e.key.length !== 1 || e.ctrlKey || e.metaKey || e.altKey || e.key === ' ') return;
        const now = performance.now();
        typed.current = { text: (now - typed.current.at > 600 ? '' : typed.current.text) + e.key.toLowerCase(), at: now };
        const q = typed.current.text;
        const start = Math.max(0, index);
        const found = [...order.slice(start + (q.length === 1 ? 1 : 0)), ...order.slice(0, start + 1)]
          .find((r) => r.node.ident.toLowerCase().startsWith(q) || r.node.text[lang].toLowerCase().startsWith(q));
        go(found?.node.id);
        break;
      }
    }
    e.preventDefault();
  };

  const selected = new Set(selection.ids);
  return (
    <div
      ref={hostRef}
      className={`wb-diagram${className ? ` ${className}` : ''}`}
      role="tree"
      aria-label={label}
      aria-multiselectable="true"
      aria-activedescendant={interactive && selection.active ? `${idBase}-${selection.active}` : undefined}
      tabIndex={interactive ? 0 : undefined}
      data-active={selection.active ? '' : undefined}
      onKeyDown={onKeyDown}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onPointerLeave={() => setHover(null)}
      onAuxClick={(e) => e.preventDefault()}
      onContextMenu={interactive ? contextMenu?.onContextMenu : undefined}
      style={{ cursor: gesture.current?.panning ? 'grabbing' : hovered && interactive ? 'pointer' : undefined }}
    >
      <canvas ref={canvasRef} aria-hidden="true" />
      {/* The accessible structure: one item per node, over the node, so a screen reader names it
          and a magnifier follows it. It draws nothing. */}
      <div className="wb-diagram-world" style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.zoom})` }}>
        {order.map(({ node, level, posinset, setsize }) => {
          const b = byId.get(node.id);
          return (
            <div
              key={node.id}
              id={`${idBase}-${node.id}`}
              role="treeitem"
              aria-level={level}
              aria-posinset={posinset}
              aria-setsize={setsize}
              aria-selected={selected.has(node.id)}
              aria-expanded={node.children?.length ? true : undefined}
              aria-label={`${node.text[lang]}, ${node.kind[lang]} ${node.ident}${node.status ? `. ${node.status[lang]}` : ''}`}
              style={b ? { left: b.x0, top: b.y0, width: b.w, height: b.h } : undefined}
            />
          );
        })}
      </div>
    </div>
  );
}
