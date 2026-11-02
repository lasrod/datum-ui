// A scrolling time-series plot for live telemetry, framework-free.
//
// The consumer owns the frame (.datum-chart in @datum-ui/css): title, unit,
// legend and values are HTML. This module owns only the plot element: it adds
// a <canvas>, draws axes, lines and the inspection cursor, and makes the plot
// keyboard-inspectable as a slider over time (docs/decisions/0006).
//
// Colours come from the DATUM custom properties on the plot element, so a chart
// follows the theme of the region it sits in, exactly like the HTML around it.
import {
  decimalsFor,
  formatClock,
  formatNumber,
  nearestIndex,
  stableDomain,
  ticksFor,
  timeStep,
} from './scale';

export interface SeriesSpec {
  /** Name shown in the legend and read out on inspection. */
  label: string;
}

/**
 * What a reference line is compared as. A limit is a constraint that belongs to
 * the domain, a target is what something was asked to do, and a plain reference
 * is any other comparison. The dash says which, so it survives forced colours.
 */
export type ReferenceKind = 'limit' | 'target' | 'reference';

export interface Reference {
  /** A fixed value worth comparing against, such as a limit. Drawn as a dashed line. */
  value: number;
  /** Names what the line is, without its number. Shown in the legend (the frame's HTML), not on the plot. */
  label: string;
  /** Default 'reference'. */
  kind?: ReferenceKind;
  /** The value as the legend shows it. Defaults to the chart's value format. */
  displayValue?: string;
}

export interface Sample {
  t: number;
  values: readonly number[];
}

export interface Inspection {
  /** Sample time under the cursor. */
  t: number;
  /** One value per series; NaN where the series has no value. */
  values: number[];
  /** Cursor position across the plot, 0 (oldest) to 1 (latest). */
  fraction: number;
}

/**
 * Where the cursor is. A pointer marks a place on the plot, so data scrolls
 * under a still mouse. The keyboard marks a moment, which stays put while data
 * scrolls: pressing ← always goes earlier.
 */
export type Cursor = { at: 'window'; fraction: number } | { at: 'time'; t: number };

const LATEST: Cursor = { at: 'window', fraction: 1 };

export interface TimeSeriesOptions {
  /** Accessible name of the plot, e.g. "Velocity". */
  label: string;
  /** At most three series per plot (docs/decisions/0005). */
  series: readonly SeriesSpec[];
  /** Unit read out with values, e.g. "km/h". */
  unit?: string;
  /** Seconds visible. Default 20. */
  window?: number;
  /** Fixed y domain. Omit to fit the data, with hysteresis. */
  domain?: readonly [number, number];
  /** Keep zero inside the fitted domain. */
  includeZero?: boolean;
  references?: readonly Reference[];
  /** Draw time tick labels. Turn off for all but the last of a stack. Default true. */
  timeAxis?: boolean;
  formatValue?: (value: number) => string;
  formatTime?: (t: number) => string;
  formatTimeTick?: (t: number) => string;
  /** Text for keyboard and screen-reader inspection. Defaults to time, then each series. */
  describe?: (inspection: Inspection) => string;
  /**
   * Called when the person moves the cursor. When given, the caller owns the
   * cursor and must call setCursor, or the keyboard does nothing. This is how a
   * stack of charts shares one.
   */
  onCursor?: (cursor: Cursor | null) => void;
  /**
   * Whether leaving this plot clears the cursor. `next` is where focus went on
   * blur. A group answers false while focus or the pointer stays inside it, so
   * Tab moves between charts at the same moment.
   */
  shouldClear?: (reason: 'blur' | 'pointerleave', next: Element | null) => boolean;
  /** Reserve at least this much for the value labels; a group passes its widest. */
  minGutter?: number;
  /** Reports this plot's own label width, so a group can line its plots up. */
  onGutter?: (width: number) => void;
  /** Spoken while there is no data. Copy is an option: pass the translation. */
  emptyLabel?: string;
  /** Spoken before the latest values when nothing is being inspected. */
  latestLabel?: string;
  /** Spoken for a series with no value at that moment. */
  missingLabel?: string;
  /** Spoken before values at a moment that is not the latest. */
  inspectingLabel?: string;
  /** Called whenever the inspected sample changes, including while data scrolls under a still cursor. */
  onInspect?: (inspection: Inspection | null) => void;
}

export interface TimeSeriesChart {
  push(t: number, values: readonly number[]): void;
  setSamples(samples: readonly Sample[]): void;
  clear(): void;
  setCursor(cursor: Cursor | null): void;
  update(options: Partial<TimeSeriesOptions>): void;
  /** Re-read colours and type, e.g. after a theme change the chart could not observe. */
  refreshStyle(): void;
  destroy(): void;
}

interface Style {
  series: string[];
  grid: string;
  axis: string;
  text: string;
  cursor: string;
  surface: string;
  font: string;
  fontPx: number;
  forced: boolean;
}

const MAX_SERIES = 3;
const LINE = 1.25; // a series, thinner than a 2px rule and still clear where two cross
const DOT = 4; // end and cursor marks: about 8px across
const RING = 2; // surface ring around dots
// In forced-colours mode every line is CanvasText, so dash patterns carry identity.
// The legend keys in chart.css draw the same patterns.
const FORCED_DASH: number[][] = [[], [10, 3, 2, 3], [2, 3]];
// Reference lines, by what they mean. The legend keys in chart.css draw the same.
const REFERENCE_DASH: Record<ReferenceKind, number[]> = { limit: [4, 3], target: [8, 3], reference: [2, 3] };
// Beyond this a taller plot gains resolution, not more rules (DESIGN-SPEC §2).
const MAX_VALUE_TICKS = 7;

export function createTimeSeriesChart(plot: HTMLElement, initial: TimeSeriesOptions): TimeSeriesChart {
  let options: TimeSeriesOptions = { ...initial };
  if (options.series.length > MAX_SERIES) {
    throw new Error(`A DATUM chart plots at most ${MAX_SERIES} series; use small multiples for more.`);
  }

  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  plot.prepend(canvas);
  plot.tabIndex = 0;
  plot.setAttribute('role', 'slider');
  plot.setAttribute('aria-valuemin', '0');
  plot.setAttribute('aria-valuemax', '100');
  plot.setAttribute('aria-valuenow', '100');
  plot.setAttribute('aria-orientation', 'horizontal');
  applyLabel();

  let times: number[] = [];
  let values: number[][] = options.series.map(() => []);
  let cursor: Cursor | null = null;
  let yDomain: [number, number] | null = null;
  let style = readStyle();
  let frame = 0;
  let width = 0;
  let height = 0;
  let lastInspection: Inspection | null = null;
  let plotRect = { x0: 0, x1: 0, y0: 0, y1: 0 };
  let ownGutter = 0;
  let spokenAt = 0;

  const forcedQuery = matchMedia('(forced-colors: active)');
  const schemeQuery = matchMedia('(prefers-color-scheme: dark)');
  const onMedia = () => api.refreshStyle();
  forcedQuery.addEventListener('change', onMedia);
  schemeQuery.addEventListener('change', onMedia);

  // Follow theme switches on any enclosing DATUM root.
  const themeObserver = new MutationObserver(onMedia);
  for (let el: Element | null = plot; el; el = el.parentElement) {
    if (el.hasAttribute('data-datum')) {
      themeObserver.observe(el, { attributes: true, attributeFilter: ['data-datum-theme', 'data-datum-density'] });
    }
  }

  // Canvas text does not follow a font that arrives late, as DOM text does.
  const onFonts = () => invalidate();
  document.fonts?.addEventListener('loadingdone', onFonts);

  const resizeObserver = new ResizeObserver(() => {
    const rect = plot.getBoundingClientRect();
    width = rect.width;
    height = rect.height;
    const dpr = devicePixelRatio || 1;
    canvas.width = Math.max(1, Math.round(width * dpr));
    canvas.height = Math.max(1, Math.round(height * dpr));
    // The plot is sized in rem, so a text-size change arrives here too.
    style = readStyle();
    draw();
  });
  resizeObserver.observe(plot);

  // ---- Interaction -------------------------------------------------------

  const requestCursor = (next: Cursor | null, fromKeyboard = false) => {
    // Spoken at once, not on the next frame: the screen reader reads the value
    // as soon as focus or the key lands.
    if (fromKeyboard) speak(next);
    if (options.onCursor) options.onCursor(next);
    else api.setCursor(next);
  };

  const fractionAt = (clientX: number) => {
    const rect = plot.getBoundingClientRect();
    const span = plotRect.x1 - plotRect.x0;
    return clamp01(span > 0 ? (clientX - rect.left - plotRect.x0) / span : 1);
  };

  const onPointerMove = (event: PointerEvent) => requestCursor({ at: 'window', fraction: fractionAt(event.clientX) });
  const onPointerLeave = () => {
    const clear = options.shouldClear ? options.shouldClear('pointerleave', null) : document.activeElement !== plot;
    if (clear) requestCursor(null);
  };
  const onFocus = () => requestCursor(cursor ?? LATEST, true);
  const onBlur = (event: FocusEvent) => {
    if (options.shouldClear?.('blur', event.relatedTarget as Element | null) ?? true) requestCursor(null);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const end = times[times.length - 1];
    const span = windowSeconds();
    const current = inspect(cursor ?? LATEST)?.t ?? end ?? 0;
    const move = (seconds: number): Cursor => {
      const t = current + seconds;
      return end === undefined || t >= end ? LATEST : { at: 'time', t };
    };
    const small = span * 0.01;
    const large = span * 0.1;
    let next: Cursor | null;
    switch (event.key) {
      case 'ArrowLeft':
      case 'ArrowDown':
        next = move(event.shiftKey ? -large : -small);
        break;
      case 'ArrowRight':
      case 'ArrowUp':
        next = move(event.shiftKey ? large : small);
        break;
      case 'PageDown':
        next = move(-large);
        break;
      case 'PageUp':
        next = move(large);
        break;
      case 'Home':
        next = { at: 'time', t: (end ?? 0) - span };
        break;
      case 'End':
        next = LATEST;
        break;
      case 'Escape':
        if (cursor === null) return;
        next = null;
        break;
      default:
        return;
    }
    event.preventDefault();
    requestCursor(next, true);
  };

  plot.addEventListener('pointermove', onPointerMove);
  plot.addEventListener('pointerdown', onPointerMove);
  plot.addEventListener('pointerleave', onPointerLeave);
  plot.addEventListener('focus', onFocus);
  plot.addEventListener('blur', onBlur);
  plot.addEventListener('keydown', onKeyDown);

  // ---- Data --------------------------------------------------------------

  function windowSeconds() {
    return options.window ?? 20;
  }

  /** The sample a cursor points at, or null when there is no data. */
  function inspect(at: Cursor): Inspection | null {
    const last = times[times.length - 1];
    if (last === undefined) return null;
    const span = windowSeconds();
    const t0 = last - span;
    const wanted = at.at === 'window' ? t0 + at.fraction * span : Math.min(last, Math.max(t0, at.t));
    const index = nearestIndex(times, wanted);
    const t = times[index] as number;
    return { t, values: values.map((series) => series[index] ?? Number.NaN), fraction: clamp01((t - t0) / span) };
  }

  function trim() {
    const last = times[times.length - 1];
    if (last === undefined) return;
    // Keep one sample before the window so the line enters from the edge.
    const keepFrom = nearestIndex(times, last - windowSeconds()) - 1;
    if (keepFrom > 256) {
      times = times.slice(keepFrom);
      values = values.map((v) => v.slice(keepFrom));
    }
  }

  // ---- Drawing -----------------------------------------------------------

  function invalidate() {
    if (!frame) frame = requestAnimationFrame(() => { frame = 0; draw(); });
  }

  function draw() {
    const g = canvas.getContext('2d');
    if (!g || width === 0 || height === 0) return;
    const dpr = devicePixelRatio || 1;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, width, height);

    const last = times[times.length - 1];
    if (last === undefined) {
      emitInspection(null);
      refreshSpoken();
      return;
    }
    const span = windowSeconds();
    const t1 = last;
    const t0 = t1 - span;
    const start = Math.max(0, nearestIndex(times, t0) - 1);

    // Y domain from the visible data and the references.
    const fontPx = style.fontPx;
    const timeAxis = options.timeAxis ?? true;
    const y0 = Math.ceil(fontPx / 2) + 1;
    const y1 = height - (timeAxis ? fontPx + 6 : Math.ceil(fontPx / 2) + 1);
    const targetTicks = Math.min(MAX_VALUE_TICKS, Math.max(2, Math.floor((y1 - y0) / 28)));
    if (options.domain) {
      yDomain = [options.domain[0], options.domain[1]];
    } else {
      let lo = Infinity;
      let hi = -Infinity;
      for (const series of values) {
        for (let i = start; i < series.length; i++) {
          const v = series[i] as number;
          if (Number.isFinite(v)) { if (v < lo) lo = v; if (v > hi) hi = v; }
        }
      }
      for (const ref of options.references ?? []) { lo = Math.min(lo, ref.value); hi = Math.max(hi, ref.value); }
      if (!Number.isFinite(lo)) { lo = 0; hi = 1; }
      yDomain = stableDomain(yDomain, lo, hi, targetTicks, options.includeZero);
    }
    const [d0, d1] = yDomain;
    const allTicks = ticksFor(d0, d1, targetTicks);
    // A short plot keeps fewer rules, so labels never touch: every second tick, or third.
    const tickGap = (y1 - y0) / Math.max(1, allTicks.values.length - 1);
    const tickStride = Math.max(1, Math.ceil((fontPx + 2) / tickGap));
    const yTicks = { step: allTicks.step, values: allTicks.values.filter((_, i) => i % tickStride === 0) };
    const tickDecimals = decimalsFor(yTicks.step);

    g.font = style.font;
    g.textBaseline = 'middle';
    const tickLabels = yTicks.values.map((v) => formatNumber(v, tickDecimals));
    const natural = Math.ceil(Math.max(...tickLabels.map((s) => g.measureText(s).width))) + 8;
    if (natural !== ownGutter) {
      ownGutter = natural;
      options.onGutter?.(natural);
    }
    const x0 = Math.max(natural, options.minGutter ?? 0);
    const x1 = width - DOT - RING;
    plotRect = { x0, x1, y0, y1 };

    const xOf = (t: number) => x0 + ((t - t0) / span) * (x1 - x0);
    const yOf = (v: number) => y1 - ((v - d0) / (d1 - d0 || 1)) * (y1 - y0);
    const crisp = (n: number) => Math.round(n) + 0.5;

    // Grid: horizontal rules at value ticks only (docs/decisions/0016). Solid hairlines.
    g.lineWidth = 1;
    g.strokeStyle = style.grid;
    g.beginPath();
    for (const v of yTicks.values) { const y = crisp(yOf(v)); g.moveTo(x0, y); g.lineTo(x1, y); }
    const tStep = timeStep(span, Math.max(2, Math.floor((x1 - x0) / 72)));
    const timeTicks: number[] = [];
    for (let i = Math.ceil(t0 / tStep); i * tStep <= t1; i++) timeTicks.push(i * tStep);
    g.stroke();

    // Zero baseline, when it is inside the domain.
    if (d0 < 0 && d1 > 0) {
      g.strokeStyle = style.axis;
      g.beginPath();
      const y = crisp(yOf(0));
      g.moveTo(x0, y); g.lineTo(x1, y);
      g.stroke();
    }

    // The cursor, if someone is inspecting. Found before the time labels, which
    // give way to its own time label.
    const inspection = cursor ? inspect(cursor) : null;
    let cursorLabel: { text: string; x: number; w: number } | null = null;
    if (inspection && timeAxis) {
      const text = (options.formatTime ?? ((t: number) => formatClock(t, true)))(inspection.t);
      const w = Math.ceil(g.measureText(text).width) + 8;
      cursorLabel = { text, w, x: Math.round(Math.min(Math.max(xOf(inspection.t) - w / 2, x0), x1 - w)) };
    }

    // Tick labels.
    g.fillStyle = style.text;
    g.textAlign = 'right';
    yTicks.values.forEach((v, i) => g.fillText(tickLabels[i] as string, x0 - 6, yOf(v)));
    if (timeAxis) {
      g.textAlign = 'center';
      g.textBaseline = 'alphabetic';
      const formatTick = options.formatTimeTick ?? ((t: number) => formatClock(t));
      const baseline = height - 2;
      for (const t of timeTicks) {
        const label = formatTick(t);
        const half = g.measureText(label).width / 2;
        const x = Math.min(Math.max(xOf(t), x0 + half), x1 - half);
        if (cursorLabel && x + half > cursorLabel.x - 4 && x - half < cursorLabel.x + cursorLabel.w + 4) continue;
        g.fillText(label, x, baseline);
      }
    }

    // References: dashed, and the dash says what kind. Their labels are in the HTML
    // legend, where they cannot collide with the data.
    g.strokeStyle = style.text;
    for (const ref of options.references ?? []) {
      const y = crisp(yOf(ref.value));
      // A reference can lie on a value rule, which would fill its gaps and hide the dash.
      g.setLineDash([]);
      g.strokeStyle = style.surface;
      g.beginPath();
      g.moveTo(x0, y); g.lineTo(x1, y);
      g.stroke();
      g.strokeStyle = style.text;
      g.setLineDash(REFERENCE_DASH[ref.kind ?? 'reference']);
      g.beginPath();
      g.moveTo(x0, y); g.lineTo(x1, y);
      g.stroke();
    }
    g.setLineDash([]);

    // Lines: round joins, clipped to the plot.
    g.save();
    g.beginPath();
    g.rect(x0, y0 - DOT, x1 - x0 + DOT + RING, y1 - y0 + DOT * 2);
    g.clip();
    g.lineWidth = LINE;
    g.lineJoin = 'round';
    g.lineCap = 'round';
    const gap = span / 10;
    values.forEach((series, s) => {
      g.strokeStyle = style.series[s] as string;
      g.setLineDash(style.forced ? (FORCED_DASH[s] as number[]) : []);
      g.beginPath();
      let pen = false;
      for (let i = start; i < times.length; i++) {
        const v = series[i] as number;
        const t = times[i] as number;
        const brokenTime = i > start && t - (times[i - 1] as number) > gap;
        if (!Number.isFinite(v) || brokenTime) { pen = false; if (!Number.isFinite(v)) continue; }
        const x = xOf(t);
        const y = yOf(v);
        if (pen) g.lineTo(x, y); else g.moveTo(x, y);
        pen = true;
      }
      g.stroke();
    });
    g.setLineDash([]);

    // Latest value: an end mark with a surface ring.
    const lastIndex = times.length - 1;
    values.forEach((series, s) => {
      const v = series[lastIndex];
      if (v !== undefined && Number.isFinite(v)) dot(g, xOf(t1), yOf(v), style.series[s] as string, style.surface, s);
    });

    // Cursor: a hairline that snaps to the nearest sample, with a dot per series.
    if (inspection) {
      const x = crisp(xOf(inspection.t));
      g.strokeStyle = style.cursor;
      g.lineWidth = 1;
      g.beginPath(); g.moveTo(x, y0); g.lineTo(x, y1); g.stroke();
      inspection.values.forEach((v, s) => {
        if (Number.isFinite(v)) dot(g, xOf(inspection.t), yOf(v), style.series[s] as string, style.surface, s);
      });
    }
    g.restore();

    // Cursor time: a label on the time axis, so the header never has to reserve
    // room for it. In a stack, the chart holding the axis shows it for all.
    if (cursorLabel) {
      const h = Math.ceil(fontPx) + 4;
      const y = height - h;
      g.font = style.font;
      g.fillStyle = style.surface;
      g.fillRect(cursorLabel.x, y, cursorLabel.w, h);
      g.fillStyle = style.cursor;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(cursorLabel.text, cursorLabel.x + cursorLabel.w / 2, y + h / 2 + 0.5);
    }
    emitInspection(inspection);
    refreshSpoken();
  }

  /** A series' mark: circle, diamond, square, so it is not told apart by colour alone. */
  function dot(g: CanvasRenderingContext2D, x: number, y: number, fill: string, ring: string, shape: number) {
    const mark = (size: number) => {
      g.beginPath();
      if (shape === 0) g.arc(x, y, size, 0, Math.PI * 2);
      else if (shape === 1) { g.moveTo(x, y - size - 1); g.lineTo(x + size + 1, y); g.lineTo(x, y + size + 1); g.lineTo(x - size - 1, y); g.closePath(); }
      else g.rect(x - size, y - size, size * 2, size * 2);
    };
    mark(DOT + RING);
    g.fillStyle = ring;
    g.fill();
    mark(DOT);
    g.fillStyle = fill;
    g.fill();
  }

  function emitInspection(next: Inspection | null) {
    const same = next === lastInspection || (next && lastInspection && next.t === lastInspection.t
      && next.fraction === lastInspection.fraction && next.values.every((v, i) => Object.is(v, lastInspection!.values[i])));
    if (same) return;
    lastInspection = next;
    options.onInspect?.(next);
  }

  /**
   * Set the slider's spoken value. On a focused plot this happens only in
   * answer to the keyboard: data scrolling under a still cursor must not make a
   * screen reader talk every frame.
   */
  function speak(at: Cursor | null) {
    const inspection = at ? inspect(at) : null;
    plot.setAttribute('aria-valuenow', String(Math.round((inspection?.fraction ?? 1) * 100)));
    plot.setAttribute('aria-valuetext', spokenText(inspection));
    spokenAt = performance.now();
  }

  function spokenText(inspection: Inspection | null) {
    if (inspection) return `${inspection.fraction < 1 && options.inspectingLabel ? `${options.inspectingLabel}: ` : ''}${describe(inspection)}`;
    const latest = inspect(LATEST);
    if (!latest) return options.emptyLabel ?? 'Waiting for data';
    return `${options.latestLabel ?? 'Latest'}: ${describe(latest)}`;
  }

  /** An unfocused plot keeps its value current for browsing, about once a second. */
  function refreshSpoken() {
    if (document.activeElement !== plot && performance.now() - spokenAt > 1000) speak(cursor);
  }

  function describe(inspection: Inspection) {
    if (options.describe) return options.describe(inspection);
    const formatTime = options.formatTime ?? ((t: number) => formatClock(t, true));
    const formatValue = options.formatValue ?? ((v: number) => formatNumber(v, 2));
    const unit = options.unit ? ` ${options.unit}` : '';
    const parts = options.series.map((s, i) => {
      const v = inspection.values[i] ?? Number.NaN;
      return `${s.label} ${Number.isFinite(v) ? `${formatValue(v)}${unit}` : options.missingLabel ?? 'no value'}`;
    });
    return `${formatTime(inspection.t)}: ${parts.join(', ')}`;
  }

  function applyLabel() {
    plot.setAttribute('aria-label', options.label);
  }

  function readStyle(): Style {
    const cs = getComputedStyle(plot);
    const forced = matchMedia('(forced-colors: active)').matches;
    const v = (name: string, fallback: string) => cs.getPropertyValue(name).trim() || fallback;
    const rootPx = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    const meta = v('--datum-type-metadata-size', '0.75rem');
    const fontPx = meta.endsWith('rem') ? parseFloat(meta) * rootPx : parseFloat(meta) || 12;
    const font = `${fontPx}px ${cs.fontFamily}`;
    if (forced) {
      return {
        series: ['CanvasText', 'CanvasText', 'CanvasText'],
        grid: 'GrayText', axis: 'CanvasText', text: 'CanvasText', cursor: 'Highlight', surface: 'Canvas',
        font, fontPx, forced,
      };
    }
    return {
      series: [1, 2, 3].map((n) => v(`--datum-data-series-${n}`, '#3987E5')),
      grid: v('--datum-line-divider', '#3B4444'),
      axis: v('--datum-line-control', '#7A8580'),
      text: v('--datum-text-secondary', '#B8BFBA'),
      cursor: v('--datum-text-primary', '#F0F1EB'),
      surface: surfaceBehind(plot),
      font, fontPx, forced,
    };
  }

  const api: TimeSeriesChart = {
    push(t, sample) {
      const last = times[times.length - 1];
      if (last !== undefined && t < last) api.clear(); // time ran backwards: a restart
      if (last !== undefined && t === last) return;
      times.push(t);
      values.forEach((series, i) => series.push(sample[i] ?? Number.NaN));
      trim();
      invalidate();
    },
    setSamples(samples) {
      times = samples.map((s) => s.t);
      values = options.series.map((_, i) => samples.map((s) => s.values[i] ?? Number.NaN));
      yDomain = null;
      invalidate();
    },
    clear() {
      times = [];
      values = options.series.map(() => []);
      yDomain = null;
      invalidate();
    },
    setCursor(next) {
      cursor = next;
      invalidate();
    },
    update(next) {
      const seriesChanged = next.series && next.series.length !== options.series.length;
      options = { ...options, ...next };
      if (options.series.length > MAX_SERIES) {
        throw new Error(`A DATUM chart plots at most ${MAX_SERIES} series; use small multiples for more.`);
      }
      if (seriesChanged) api.clear();
      if (next.domain !== undefined || next.includeZero !== undefined || next.references !== undefined) yDomain = null;
      applyLabel();
      invalidate();
    },
    refreshStyle() {
      style = readStyle();
      invalidate();
    },
    destroy() {
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      themeObserver.disconnect();
      document.fonts?.removeEventListener('loadingdone', onFonts);
      forcedQuery.removeEventListener('change', onMedia);
      schemeQuery.removeEventListener('change', onMedia);
      plot.removeEventListener('pointermove', onPointerMove);
      plot.removeEventListener('pointerdown', onPointerMove);
      plot.removeEventListener('pointerleave', onPointerLeave);
      plot.removeEventListener('focus', onFocus);
      plot.removeEventListener('blur', onBlur);
      plot.removeEventListener('keydown', onKeyDown);
      for (const name of ['role', 'tabindex', 'aria-label', 'aria-valuemin', 'aria-valuemax', 'aria-valuenow', 'aria-valuetext', 'aria-orientation']) {
        plot.removeAttribute(name);
      }
      canvas.remove();
    },
  };
  speak(null);
  return api;
}

/** The first opaque background behind an element: what the dot rings must match. */
function surfaceBehind(el: Element): string {
  for (let node: Element | null = el; node; node = node.parentElement) {
    const bg = getComputedStyle(node).backgroundColor;
    if (bg && bg !== 'transparent' && !/rgba\(.*,\s*0\)$/.test(bg)) return bg;
  }
  return getComputedStyle(el).getPropertyValue('--datum-surface-canvas').trim() || '#151819';
}

function clamp01(n: number) {
  return Math.min(1, Math.max(0, n));
}
