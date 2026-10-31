import { useEffect, useRef } from 'react';
import { useThemeColors } from './theme';

type Kind = 'road' | 'map';

/**
 * Stand-in for a WebGL viewport (Babylon / map renderer). It draws with the
 * resolved values from @datum-ui/tokens — the same path a real renderer uses,
 * because a canvas cannot read CSS custom properties.
 *
 * The backing store is sized for devicePixelRatio (DESIGN-SPEC §7).
 */
export function Viewport({ kind, label }: { kind: Kind; label: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const colors = useThemeColors();

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const draw = () => {
      const dpr = devicePixelRatio || 1;
      const { width, height } = canvas.getBoundingClientRect();
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      const g = canvas.getContext('2d');
      if (!g) return;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (kind === 'road') drawRoad(g, width, height, colors);
      else drawMap(g, width, height, colors);
    };
    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [kind, colors]);

  return <canvas ref={ref} role="img" aria-label={label} style={{ display: 'block', inlineSize: '100%', blockSize: '100%' }} />;
}

type Colors = ReturnType<typeof useThemeColors>;

function drawRoad(g: CanvasRenderingContext2D, w: number, h: number, c: Colors) {
  g.fillStyle = c['surface.canvas'];
  g.fillRect(0, 0, w, h);
  // Ground grid.
  g.strokeStyle = c['line.divider'];
  g.lineWidth = 1;
  for (let x = 0.5; x < w; x += 48) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
  for (let y = 0.5; y < h; y += 48) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  // Road band with lanes.
  const cy = h * 0.55;
  g.save();
  g.translate(0, cy);
  g.fillStyle = c['surface.raised'];
  g.beginPath();
  g.moveTo(0, -60); g.bezierCurveTo(w * 0.35, -90, w * 0.65, 10, w, -30);
  g.lineTo(w, 50); g.bezierCurveTo(w * 0.65, 90, w * 0.35, -10, 0, 60);
  g.closePath(); g.fill();
  g.strokeStyle = c['text.secondary'];
  g.setLineDash([14, 12]);
  g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(w * 0.35, -50, w * 0.65, 50, w, 10); g.stroke();
  g.setLineDash([]);
  // Selected entity: selection indicator, the same role the UI uses.
  g.fillStyle = c['selection.indicator'];
  g.fillRect(w * 0.42, 6, 34, 16);
  g.fillStyle = c['data.series-2'];
  g.fillRect(w * 0.62, -32, 34, 16);
  g.restore();
}

function drawMap(g: CanvasRenderingContext2D, w: number, h: number, c: Colors) {
  g.fillStyle = c['surface.canvas'];
  g.fillRect(0, 0, w, h);
  // Pseudo-terrain contours.
  g.strokeStyle = c['line.divider'];
  g.lineWidth = 1;
  for (let i = 1; i < 14; i++) {
    g.beginPath();
    for (let x = 0; x <= w; x += 8) {
      const y = h * (i / 14) + Math.sin(x / 140 + i * 0.9) * 22 + Math.cos(x / 61 + i) * 6;
      if (x === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.stroke();
  }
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
