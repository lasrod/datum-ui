import { useCallback, useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState, type RefObject } from 'react';
import { flushSync } from 'react-dom';

/**
 * Rendering only the rows in view, for `Tree` and `Table` (decisions/0043). Rows stay in the
 * list's normal flow: the rows not rendered are replaced by spacers of their height, so the
 * list, its scroller and its scrollbar are as long as with every row in the page. Heights are
 * measured, not assumed: a row not yet seen is the mean of the rows that have been, and a row
 * that has been seen is its own height, so a name that wraps, a density change or zoom is
 * followed rather than clipped.
 */

/** A list of more rows than this renders only the rows in view; a shorter one renders all. */
export const WINDOW_FROM = 200;
/** Rows rendered beyond each end of the view, so a key press or a fast scroll meets rendered rows. */
export const OVERSCAN = 10;
/** The height of a row before any has been measured: the compact list row. */
const FIRST_GUESS = 32;

/** The top of each row from the first row's top, then the total: row i is offsets[i] to offsets[i + 1]. */
export function rowOffsets(count: number, heightOf: (index: number) => number): Float64Array {
  const offsets = new Float64Array(count + 1);
  for (let i = 0; i < count; i++) offsets[i + 1] = offsets[i]! + heightOf(i);
  return offsets;
}

/** The row that holds `y`: the first whose bottom is below it. `count` when `y` is past the end. */
export function rowAt(offsets: ArrayLike<number>, y: number): number {
  let low = 0;
  let high = offsets.length - 1;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (offsets[middle + 1]! > y) high = middle;
    else low = middle + 1;
  }
  return low;
}

export type RowRange = { start: number; end: number };

/** The rows from `top` to `bottom`, with `overscan` more at each end, as [start, end). */
export function windowRange(offsets: ArrayLike<number>, top: number, bottom: number, overscan: number): RowRange {
  const count = offsets.length - 1;
  if (count <= 0) return { start: 0, end: 0 };
  const first = Math.min(rowAt(offsets, top), count - 1);
  const last = Math.max(first, Math.min(rowAt(offsets, bottom), count - 1));
  return { start: Math.max(0, first - overscan), end: Math.min(count, last + 1 + overscan) };
}

/** A run of rendered rows, or a gap that a spacer stands for, as [start, end). */
export type RowSlice = { kind: 'rows' | 'gap'; start: number; end: number };

/**
 * The list in runs: the range, each kept row outside it (the focused row, the Tab stop), and
 * the gaps between them. Every row from 0 to `count` is in exactly one slice, in order.
 *
 * `ancestors` gives the rows a row is nested in, for a tree: those of the first row of each
 * run are rendered too, so every rendered row's nearest earlier rendered row of a lower level
 * is its parent, and the rendered rows are a tree of their own, whatever is left out.
 */
export function windowSlices(count: number, range: RowRange, keep: ReadonlyArray<number>, ancestors?: (index: number) => ReadonlyArray<number>): RowSlice[] {
  const runs: RowRange[] = range.end > range.start ? [{ ...range }] : [];
  for (const index of keep) if (index >= 0 && index < count) runs.push({ start: index, end: index + 1 });
  // A row's parent comes before it, inside its run or among the first row's ancestors.
  if (ancestors) for (const run of [...runs]) for (const index of ancestors(run.start)) runs.push({ start: index, end: index + 1 });
  runs.sort((a, b) => a.start - b.start);
  const slices: RowSlice[] = [];
  let at = 0;
  for (const run of runs) {
    const last = slices[slices.length - 1];
    if (last?.kind === 'rows' && run.start <= last.end) {
      last.end = Math.max(last.end, run.end);
      at = last.end;
      continue;
    }
    if (run.start > at) slices.push({ kind: 'gap', start: at, end: run.start });
    slices.push({ kind: 'rows', start: run.start, end: run.end });
    at = run.end;
  }
  if (at < count) slices.push({ kind: 'gap', start: at, end: count });
  return slices;
}

/**
 * Whether most of the rows measured before have changed size at once, more than one of them: a density, zoom or
 * font change, after which the rows not rendered have changed too. `before` is each row's remembered height, or
 * undefined where it has none; `after` its height now, 0 where it is not laid out.
 */
export function mostMoved(before: ReadonlyArray<number | undefined>, after: ReadonlyArray<number>): boolean {
  let known = 0;
  let moved = 0;
  before.forEach((height, i) => {
    if (height === undefined || !(after[i]! > 0)) return;
    known += 1;
    if (Math.abs(height - after[i]!) > 0.25) moved += 1;
  });
  return moved > 1 && moved > known / 2;
}

/** A box that cuts off what overflows it, scrolling or not, so a row beyond it is out of view. */
const clips = (element: Element) => /auto|scroll|hidden|clip|overlay/.test(getComputedStyle(element).overflowY);

type WindowOptions = {
  /** The element whose children are the rows: the tree's list, the table's body. */
  list: RefObject<HTMLElement | null>;
  /** Each row's key, in order; a row's element carries it in `attribute`. */
  keys: ReadonlyArray<string>;
  attribute: string;
  /**
   * Where the rows are not the list's children carrying `attribute`, as in a table of several bodies (#425): the
   * selector that finds them from the list, each one's key, and the first row's top in the viewport, were it not
   * stuck. Keep all three stable (module level).
   */
  rows?: { select: string; keyOf: (row: Element) => string; top: (list: HTMLElement) => number };
  /** Rows rendered wherever the view is: the focused row and the Tab stop. */
  keep: ReadonlyArray<number>;
  /** For a tree: the rows a row is nested in, from its parent up. */
  ancestors?: (index: number) => ReadonlyArray<number>;
  enabled: boolean;
};

export type RowWindow = {
  /** The list in runs of rows and gaps; null when every row is rendered. */
  slices: RowSlice[] | null;
  /** The height, in pixels, of rows [start, end). */
  span: (start: number, end: number) => number;
  /**
   * Reads the view again, after something scrolled the list: renders the rows now in view. `now` renders them before
   * it returns, for a ResizeObserver, after which the browser paints; not from an effect.
   */
  update: (now?: boolean) => void;
};

/** The rows in view of a list that renders only those (decisions/0043). */
export function useRowWindow({ list, keys, attribute, rows: found, keep, ancestors, enabled }: WindowOptions): RowWindow {
  // Each measured row's height, and their total. A row not yet measured is taken as the mean
  // of those that are, so the list's length, and its scrollbar, allow for rows that wrap.
  const heights = useRef(new Map<string, number>());
  const total = useRef(0);
  const [measured, remeasured] = useReducer((n: number) => n + 1, 0);
  const offsets = useMemo(() => {
    if (!enabled) return null;
    const guess = heights.current.size ? total.current / heights.current.size : FIRST_GUESS;
    return rowOffsets(keys.length, (i) => heights.current.get(keys[i]!) ?? guess);
  }, [enabled, keys, measured]); // eslint-disable-line react-hooks/exhaustive-deps
  const forget = () => {
    heights.current.clear();
    total.current = 0;
  };
  // The view, from the first row's top: where the list's clipping ancestors and the window
  // leave it visible. Kept in pixels, so new heights move the range without a scroll.
  const [view, setView] = useState({ top: 0, bottom: 0 });
  const range = useMemo(() => (offsets ? windowRange(offsets, view.top, view.bottom, OVERSCAN) : null), [offsets, view]);
  const keepKey = keep.join(',');
  const slices = useMemo(
    () => (range ? windowSlices(keys.length, range, keep, ancestors) : null),
    [range, keys.length, keepKey, ancestors], // eslint-disable-line react-hooks/exhaustive-deps
  );

  const latest = useRef({ offsets, range, enabled });
  latest.current = { offsets, range, enabled };

  const read = useCallback((sync: boolean) => {
    const element = list.current;
    const { offsets: current, range: shown, enabled: on } = latest.current;
    if (!element || !current || !on) return;
    const origin = found ? found.top(element)
      : element.getBoundingClientRect().top + element.clientTop + parseFloat(getComputedStyle(element).paddingTop || '0');
    let top = 0;
    let bottom = document.documentElement.clientHeight || window.innerHeight;
    for (let parent = element.parentElement; parent; parent = parent.parentElement) {
      if (parent === document.body || parent === document.documentElement || !clips(parent)) continue;
      const clip = parent.getBoundingClientRect();
      top = Math.max(top, clip.top + parent.clientTop);
      bottom = Math.min(bottom, clip.top + parent.clientTop + parent.clientHeight);
    }
    const next = { top: top - origin, bottom: Math.max(top, bottom) - origin };
    const wanted = windowRange(current, next.top, next.bottom, OVERSCAN);
    if (shown && wanted.start === shown.start && wanted.end === shown.end) return;
    if (sync) flushSync(() => setView(next));
    else setView(next);
  }, [list, found]);

  // Each row rendered is measured, and again whenever it changes size. Where most of the rendered rows
  // measured before have changed size at once (density, zoom, fonts), every height is forgotten, since the
  // rows not rendered changed too. Not where the most common height of the rows now rendered differs from
  // before: in a list whose rows are of several heights in like numbers, that flips as the view moves (#261).
  const observer = useRef<ResizeObserver | null>(null);
  const observed = useRef(new Set<Element>());
  const width = useRef(0);
  const measure = useCallback(() => {
    const element = list.current;
    // A list that is not laid out (a hidden tab, a closed dock) has nothing to measure.
    if (!element || !latest.current.enabled || element.getClientRects().length === 0) return false;
    const rows = [...element.querySelectorAll<HTMLElement>(found?.select ?? `:scope > [${attribute}]`)];
    const keyOf = found?.keyOf ?? ((row: Element) => row.getAttribute(attribute)!);
    const sizes = rows.map((row) => row.getBoundingClientRect().height);
    if (!sizes.some((size) => size > 0)) return false;
    let changed = false;
    if (mostMoved(rows.map((row) => heights.current.get(keyOf(row))), sizes)) {
      forget();
      changed = true;
    }
    rows.forEach((row, i) => {
      const key = keyOf(row);
      const before = heights.current.get(key);
      if (sizes[i]! > 0 && before !== sizes[i]) {
        total.current += sizes[i]! - (before ?? 0);
        heights.current.set(key, sizes[i]!);
        changed = true;
      }
      if (!observed.current.has(row)) {
        observed.current.add(row);
        observer.current?.observe(row);
      }
    });
    for (const row of observed.current) {
      if (row.isConnected) continue;
      observed.current.delete(row);
      observer.current?.unobserve(row);
    }
    return changed;
  }, [list, attribute, found]);

  useEffect(() => {
    const seen = observed.current;
    const element = list.current;
    if (!enabled || !element) return;
    const onScroll = () => read(true);
    window.addEventListener('scroll', onScroll, { capture: true, passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    let resize: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      // A new width rewraps names: every height not measured since is forgotten.
      resize = new ResizeObserver((entries) => {
        const list = entries.find((entry) => entry.target === element);
        if (list && Math.abs(list.contentRect.width - width.current) > 0.5) {
          if (width.current) forget();
          width.current = list.contentRect.width;
        }
        if (measure()) remeasured();
        read(false);
      });
      observer.current = resize;
      resize.observe(element);
      for (let parent = element.parentElement; parent; parent = parent.parentElement) {
        if (parent !== document.body && parent !== document.documentElement && clips(parent)) {
          resize.observe(parent);
          break;
        }
      }
    }
    return () => {
      window.removeEventListener('scroll', onScroll, { capture: true });
      window.removeEventListener('resize', onScroll);
      resize?.disconnect();
      observer.current = null;
      seen.clear();
    };
  }, [enabled, list, read, measure]);

  // After each render: measure what it drew, and read the view. Both re-render before paint.
  useLayoutEffect(() => {
    if (!enabled) return;
    if (measure()) remeasured();
    read(false);
  });

  const span = useCallback((start: number, end: number) => (offsets ? offsets[end]! - offsets[start]! : 0), [offsets]);
  const update = useCallback((now = false) => read(now), [read]);
  return { slices, span, update };
}
