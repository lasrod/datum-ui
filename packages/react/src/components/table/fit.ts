import { useCallback, useLayoutEffect, useRef, type CSSProperties, type RefObject } from 'react';
import { cssValue } from '../../internal';
import type { TableColumn } from './Table';

// What a table does when its columns do not fit (#426, decisions/0096): columns leave, then the rest scrolls sideways.

type Fits = Pick<TableColumn<unknown>, 'id' | 'width' | 'share' | 'minWidth' | 'leaves' | 'rowHeader'>;

/** The grid's column tracks: a fixed width, or a share of the rest with a minimum. */
export function tableColumns(columns: ReadonlyArray<Pick<TableColumn<unknown>, 'width' | 'share' | 'minWidth'>>): string {
  return columns.map((column) => cssValue(column.width) ?? `minmax(${cssValue(column.minWidth) ?? '6rem'}, ${column.share ?? 1}fr)`).join(' ');
}

/** The widths table-steps.css has a step at: every whole rem between these. A container query cannot read a custom property. */
export const FIRST_STEP = 12;
export const LAST_STEP = 96;
/** Between two columns, and before the first and after the last, in rem: --datum-space-16 and twice --datum-space-12. */
const GAP = 1;
const EDGES = 1.5;

/** A length in rem. One that is in neither rem nor px is taken as the default minimum: the table then scrolls where that is short. */
function inRem(length: string): number {
  const [, number, unit] = /^(\d+(?:\.\d+)?|\.\d+)(rem|px)$/.exec(length.trim()) ?? [];
  if (number === undefined) return 6;
  return unit === 'px' ? Number(number) / 16 : Number(number);
}

/** What the columns need beside each other at their minimums, in rem. */
const needed = (columns: ReadonlyArray<Fits>) => columns.reduce((sum, column) => sum + inRem(column.width ?? column.minWidth ?? '6rem'), 0)
  + GAP * (columns.length - 1) + EDGES;

export type TableFit = {
  /** The column that names the record: it never leaves, holds the values of those that did, and stays under a sideways scroll. */
  name: string | undefined;
  /** For each column that leaves, the width in rem below which its value is in the second line. */
  below: ReadonlyMap<string, number>;
  /** The table's `data-below`: every such width, the widest first. */
  steps: string | undefined;
  /** The tracks, and those below each step, as custom properties. */
  style: CSSProperties;
};

/**
 * Where each column leaves, and the tracks that remain (#426). The highest `leaves` goes first, once the columns up
 * to it no longer fit at their minimums; equal numbers go together.
 */
export function tableFit(columns: ReadonlyArray<Fits>): TableFit {
  const name = (columns.find((column) => column.rowHeader) ?? columns.find((column) => column.leaves === undefined) ?? columns[0])?.id;
  const leaving = [...new Set(columns.flatMap((column) => (column.leaves !== undefined && column.id !== name ? [column.leaves] : [])))].sort((a, b) => b - a);
  const style: Record<string, string> = { '--datum-table-columns': tableColumns(columns) };
  const below = new Map<string, number>();
  let left = columns;
  for (const order of leaving) {
    const at = Math.max(FIRST_STEP, Math.min(LAST_STEP, Math.ceil(needed(left))));
    const goes = (column: Fits) => column.leaves === order && column.id !== name;
    left.filter(goes).forEach((column) => below.set(column.id, at));
    left = left.filter((column) => !goes(column));
    style[`--datum-table-columns-${at}`] = tableColumns(left);
  }
  return { name, below, steps: below.size > 0 ? [...new Set(below.values())].join(' ') : undefined, style: style as CSSProperties };
}

/** Whether an element is in a column that has left, or in the second line while its column is there: the page has both. */
export function isAway(element: Element): boolean {
  const place = element.closest('[data-below]:not(.datum-table)');
  return !!place && getComputedStyle(place).display === 'none';
}

/** The nearest scroller, which is what a sticky cell sticks to; the page's own where none is nearer. */
export function paneOf(table: HTMLElement): Element {
  // The body scrolls the page, and is no pane of its own, unless the root element says how it overflows itself.
  const end = getComputedStyle(document.documentElement).overflowX === 'visible' ? document.body : document.documentElement;
  for (let parent = table.parentElement; parent && parent !== end && parent !== document.documentElement; parent = parent.parentElement) {
    if (/auto|scroll|hidden|overlay/.test(getComputedStyle(parent).overflowX)) return parent;
  }
  return document.scrollingElement ?? document.documentElement;
}

/** The least room beside the column that stays for it to stay, in rem: a column's default minimum. */
const ROOM = 6;

/**
 * Says on the table which side its columns go on past the pane's edge: `data-more` is "start", "end" or both, and is
 * not there while they fit. `data-pinned` says the name column stays, which it does where another column has room
 * beside it, and `--datum-table-pin-size` is its width, so a control brought into view stops clear of it.
 */
export function useSideways(table: RefObject<HTMLTableElement | null>, head: RefObject<HTMLTableSectionElement | null>, fit: TableFit, onStep: (resized: boolean) => void) {
  const seen = useRef<{ pane: Element; at: number } | null>(null);
  const step = useRef(onStep);
  step.current = onStep;
  const measure = useCallback(() => {
    const element = table.current;
    const heading = head.current;
    if (!element || !heading) return;
    const pane = paneOf(element);
    seen.current = { pane, at: pane.scrollLeft };
    const box = heading.getBoundingClientRect();
    const root = pane === document.scrollingElement;
    const outer = pane.getBoundingClientRect();
    // Under a transform or a zoom the drawn size is not the element's own.
    const scale = root || !(pane as HTMLElement).offsetWidth ? 1 : outer.width / (pane as HTMLElement).offsetWidth;
    const from = root ? 0 : outer.left + pane.clientLeft * scale;
    const to = from + pane.clientWidth * scale;
    const left = from - box.left > 1;
    const right = box.right - to > 1;
    const rtl = getComputedStyle(element).direction === 'rtl';
    const sides = [(rtl ? right : left) && 'start', (rtl ? left : right) && 'end'].filter(Boolean).join(' ');
    if (!sides) {
      element.removeAttribute('data-more');
      element.removeAttribute('data-pinned');
      return;
    }
    if (element.getAttribute('data-more') !== sides) element.setAttribute('data-more', sides);
    const name = heading.querySelector('[data-pin]');
    const width = () => (name?.getBoundingClientRect().width ?? 0) / scale;
    // Its width without the room at each side that it takes while it stays, or staying would decide against itself.
    const taken = (margin: string) => Math.min(0, parseFloat(margin) || 0);
    const style = name ? getComputedStyle(name) : null;
    const pin = style ? width() + taken(style.marginInlineStart) + taken(style.marginInlineEnd) : 0;
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    element.toggleAttribute('data-pinned', pin > 0 && pane.clientWidth - pin >= ROOM * rem);
    element.style.setProperty('--datum-table-pin-size', `${width()}px`);
  }, [table, head]);

  // New columns can take the focused one away at the same width.
  useLayoutEffect(() => { measure(); step.current(false); }, [measure, fit]);
  useLayoutEffect(() => {
    const element = table.current;
    const heading = head.current;
    if (!element || !heading) return;
    // Up and down the page costs nothing: only a scroll sideways changes what lies past an edge.
    const onScroll = (event: Event) => {
      const last = seen.current;
      if (!last || (event.target !== last.pane && event.target !== document) || last.pane.scrollLeft === last.at) return;
      measure();
    };
    window.addEventListener('scroll', onScroll, { capture: true, passive: true });
    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => { measure(); step.current(true); });
      observer.observe(heading);
      observer.observe(paneOf(element));
    }
    return () => {
      window.removeEventListener('scroll', onScroll, { capture: true });
      observer?.disconnect();
    };
  }, [measure, table, head]);
}
