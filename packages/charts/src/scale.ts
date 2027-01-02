// Pure helpers for axes and lookup. No DOM, so they are unit-tested directly.
import { formatNumber } from '@assurance-forge/datum-quantity';

export { formatNumber };

/** The 1, 2, 5 × 10ⁿ step nearest to `rough`. */
export function niceStep(rough: number): number {
  if (!(rough > 0) || !Number.isFinite(rough)) return 1;
  const power = 10 ** Math.floor(Math.log10(rough));
  const f = rough / power;
  return (f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10) * power;
}

/** Widen [lo, hi] outwards to whole steps, aiming for about `ticks` intervals. */
export function niceDomain(lo: number, hi: number, ticks: number): [number, number] {
  if (lo === hi) {
    const pad = Math.abs(lo) * 0.1 || 1;
    lo -= pad;
    hi += pad;
  }
  const step = niceStep((hi - lo) / Math.max(1, ticks));
  return [roundTo(Math.floor(lo / step + 1e-9) * step, step), roundTo(Math.ceil(hi / step - 1e-9) * step, step)];
}

/**
 * A y domain that does not breathe with every sample. It expands as soon as the
 * data leaves it, but only shrinks once the data uses less than 40% of it — so a
 * live line does not make the axis rescale every frame.
 */
export function stableDomain(
  previous: readonly [number, number] | null,
  lo: number,
  hi: number,
  ticks: number,
  includeZero = false,
): [number, number] {
  if (includeZero) {
    lo = Math.min(lo, 0);
    hi = Math.max(hi, 0);
  }
  if (previous) {
    const [p0, p1] = previous;
    const fits = lo >= p0 && hi <= p1;
    const usesEnough = hi - lo >= 0.4 * (p1 - p0);
    if (fits && usesEnough) return [p0, p1];
  }
  return niceDomain(lo, hi, ticks);
}

/** The next 1-2-5 step below `step` (10 → 5 → 2 → 1 → 0.5 …). */
function smallerStep(step: number): number {
  const power = 10 ** Math.floor(Math.log10(step) + 1e-9);
  const f = Math.round(step / power);
  return (f === 1 ? 0.5 : f === 2 ? 1 : 2) * power;
}

const onStep = (value: number, step: number) => Math.abs(value / step - Math.round(value / step)) < 1e-6;

/** More than any plot has room for. */
const MOST_STEPS = 1000;

/**
 * The multiples of `step` inside [lo, hi], and a hair outside with `slack`. None where there are too many to draw, or
 * the numbers are too large to step through: past 2^53 adding 1 changes nothing, and a loop would never end.
 */
export function stepsIn(lo: number, hi: number, step: number, slack = 0): number[] {
  const first = Math.ceil(lo / step - slack);
  const last = Math.floor(hi / step + slack);
  if (!Number.isSafeInteger(first) || !Number.isSafeInteger(last) || last - first >= MOST_STEPS) return [];
  // From the index, so floating-point error does not accumulate.
  return Array.from({ length: Math.max(0, last - first + 1) }, (_, i) => (first + i) * step);
}

/**
 * Multiples of a nice step inside [lo, hi], with the step used. When the ends
 * are whole steps of a finer scale (a fitted domain is), the step shrinks until
 * both ends get a tick — so no stretch of the plot is left without a rule.
 */
export function ticksFor(lo: number, hi: number, ticks: number): { values: number[]; step: number } {
  const base = niceStep((hi - lo) / Math.max(1, ticks));
  const endsOn = (step: number) => onStep(lo, step) && onStep(hi, step);
  let step = base;
  // At most about twice the asked-for density; an odd fixed domain keeps the base step.
  while (!endsOn(step) && (hi - lo) / smallerStep(step) <= ticks * 2) step = smallerStep(step);
  if (!endsOn(step)) step = base;
  return { values: stepsIn(lo, hi, step, 1e-9).map((value) => roundTo(value, step)), step };
}

/** Time ticks: whole seconds or minutes, at most about `ticks` of them. */
export function timeStep(span: number, ticks: number): number {
  const rough = span / Math.max(1, ticks);
  const steps = [0.1, 0.2, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 900, 1800, 3600];
  return steps.find((s) => s >= rough) ?? 3600;
}

/** Decimal places needed to show values that differ by `step`. */
export function decimalsFor(step: number): number {
  return Math.max(0, Math.min(6, -Math.floor(Math.log10(step) + 1e-9)));
}

/** Index of the sample time nearest `t` in an ascending array; -1 when empty. */
export function nearestIndex(times: ArrayLike<number>, t: number): number {
  const n = times.length;
  if (n === 0) return -1;
  let lo = 0;
  let hi = n - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if ((times[mid] as number) < t) lo = mid + 1;
    else hi = mid;
  }
  if (lo > 0 && t - (times[lo - 1] as number) <= (times[lo] as number) - t) return lo - 1;
  return lo;
}

/** mm:ss, or mm:ss.ss with `fraction`, with a real minus sign before zero. */
export function formatClock(seconds: number, fraction = false): string {
  // Round once, before splitting, so 59.999 s becomes 01:00.00 rather than 00:60.00.
  const abs = fraction ? Math.round(Math.abs(seconds) * 100) / 100 : Math.floor(Math.abs(seconds) + 1e-6);
  const sign = seconds < 0 && abs > 0 ? '−' : '';
  const m = Math.floor(abs / 60);
  const s = abs - m * 60;
  const ss = fraction ? s.toFixed(2).padStart(5, '0') : String(s).padStart(2, '0');
  return `${sign}${String(m).padStart(2, '0')}:${ss}`;
}

function roundTo(value: number, step: number) {
  const d = decimalsFor(step);
  return Number(value.toFixed(d));
}
