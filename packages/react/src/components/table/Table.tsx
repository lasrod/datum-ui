import { memo, useCallback, useEffect, useId, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent, type PointerEvent, type ReactNode, type Ref } from 'react';
import { Tooltip as AriaTooltip, TooltipTriggerStateContext } from 'react-aria-components';
import { useOverlayRoot } from '../../DatumRoot';
import { focusRowInView, useOneOpenTip } from '../../interaction';
import { cx, ids as describedBy, isRtl } from '../../internal';
import { TOOLTIP_CLOSE_DELAY, TOOLTIP_DELAY } from '../../components/tooltip/Tooltip';
import { REASON_DELAY, Said, useSaid } from '../../components/unavailable-with-a-reason/Reason';
import { useRowWindow, WINDOW_FROM } from '../../windowing';

export type TableColumn<R> = {
  id: string;
  /** The heading, and the sort button's name. */
  header: string;
  /** The cell's content, inside its text box. */
  cell: (row: R) => ReactNode;
  /** A node before the text, such as an icon. */
  icon?: (row: R) => ReactNode;
  /** A fixed width, as a length (rem). Without one the column takes a share of the rest. */
  width?: string;
  /** The column's share of what the fixed columns leave. 1 by default. */
  share?: number;
  /** The narrowest a sharing column becomes. 6rem by default. */
  minWidth?: string;
  /** `end` for numbers that are compared: they line up on their last digit. */
  align?: 'start' | 'end';
  /** Cut to one line, for paths. Otherwise a cell wraps between words. */
  truncate?: boolean;
  /** The heading sorts by this column. */
  sortable?: boolean;
  /** This column names the record: its cell is the row's header. */
  rowHeader?: boolean;
  /** Added to the column's cells, such as `datum-mono` for identifiers. */
  className?: string;
  /**
   * Its cells hold links or buttons, such as an `ExternalLink` per address (#122), so the grid's
   * description says how to reach them (`linksHint`) whichever rows are rendered.
   */
  links?: boolean;
};

export type TableSortDirection = 'ascending' | 'descending';
export type TableSort = { column: string; direction: TableSortDirection };

type TableProps<R, K extends string> = {
  label: string;
  /** Keep them stable (module level or `useMemo`): a row renders again when they change. */
  columns: ReadonlyArray<TableColumn<R>>;
  /** In the order to show. The product sorts them. */
  rows: ReadonlyArray<R>;
  getRowId: (row: R) => K;
  /** The selected row. Selection is the application's, so it survives new data and a sort. */
  selected: K | null;
  onSelect: (id: K) => void;
  /** The column the rows are sorted by, and in which direction; null when none. */
  sort?: TableSort | null;
  /** A heading was chosen: the same column flips its direction, another sorts ascending. */
  onSortChange?: (sort: TableSort) => void;
  /** Enter on a row, or a double click: the row's own action, such as showing it. */
  onAction?: (id: K) => void;
  /** Says what Enter does, read once when the table is entered. Needed with `onAction`. */
  actionHint?: string;
  /**
   * Why a row cannot be acted on now, in a few plain words, or nothing where it can (#298), such as a record
   * already cited. The row stays selectable and in the arrow keys' order, so its reason is read: it is the row's
   * description, with `aria-disabled`, and shows in its tooltip on hover and on keyboard focus. Enter, and a
   * double click where there is `onAction`, say it and run nothing.
   */
  unavailable?: (row: R) => string | null | undefined;
  /**
   * Says how to reach the links in a row, read once when the table is entered (#122): once a cell has held one,
   * or from the start when a column is marked `links`.
   * "F2 moves to the row's links, Escape back" by default. Localise it.
   */
  linksHint?: string;
  emptyLabel?: ReactNode;
  /** The spoken result of a sort. */
  sortedLabel?: (header: string, direction: TableSortDirection) => string;
  className?: string;
  /**
   * More rows than this, and only the rows in view are rendered (decisions/0043). 200 by
   * default. `Infinity` renders every row, so a register read as a document keeps find in page
   * and a screen reader's browse mode for every row, at the cost of a slower table when it is long.
   */
  windowFrom?: number;
  ref?: Ref<TableHandle<K>>;
};

export interface TableHandle<K extends string> {
  /**
   * Scrolls a row into view, the least distance that shows it below the heading row. It moves
   * neither focus nor selection. For a selection made elsewhere, such as on a diagram.
   */
  scrollToRow: (id: K) => void;
}

const defaultSorted = (header: string, direction: TableSortDirection) => `Sorted by ${header}, ${direction}`;

/**
 * What a cell may hold that acts: links and buttons (#122). None is a Tab stop, since the grid is one; F2 on
 * a row, or Enter on a row with no action, moves to the row's first, and Escape returns to the row.
 */
export const TABLE_CELL_WIDGETS = 'a[href], button';

/** The grid's column tracks: a fixed width, or a share of the rest with a minimum. */
export function tableColumns(columns: ReadonlyArray<Pick<TableColumn<unknown>, 'width' | 'share' | 'minWidth'>>): string {
  return columns.map((column) => column.width ?? `minmax(${column.minWidth ?? '6rem'}, ${column.share ?? 1}fr)`).join(' ');
}

/**
 * A read-only table of records (WAI-ARIA grid, `decisions/0029-table.md`): one Tab stop.
 * Up and Down move and select a row, without wrapping; Home and End go to the first and
 * last row; PageUp and PageDown move by a screenful. Up from the first row goes to the
 * headings, where Left and Right move between those that sort, Enter or Space sorts, and
 * Down returns. Enter on a row calls `onAction`, as a double click does; with none, it moves to the
 * row's first link or button, and bubbles when the row holds none. A row that is `unavailable` stays
 * selectable; Enter there says why, and does nothing else.
 *
 * A cell may hold links, such as an `ExternalLink` (#122). They are not Tab stops: F2 on a row, or Enter
 * on a row with no `onAction`, moves to the row's first, ← and → move along them, and Escape or F2
 * returns to the row. A click on one selects its row and opens it; a double click opens it once and
 * is not the row's action. A truncated cell's tooltip shows its text as seen.
 *
 * Rows are memoised: keep `columns` stable and rows' identities between renders, and an
 * arrow key renders only the two rows whose state changed. A table of more than `windowFrom`
 * (200) rows renders only those in view, and spacers for the rest, with `aria-rowcount` and
 * `aria-rowindex`; the focused row and the Tab stop are always rendered (decisions/0043). Find
 * in page and a screen reader's browse mode then reach only the rendered rows; its focus mode,
 * in the grid, reaches every row.
 */
export function Table<R, K extends string>({
  label, columns, rows, getRowId, selected, onSelect, sort = null, onSortChange, onAction, actionHint, unavailable,
  linksHint = 'F2 moves to the row\'s links, Escape back', emptyLabel = 'Nothing to list', sortedLabel = defaultSorted, className, windowFrom = WINDOW_FROM, ref: handle,
}: TableProps<R, K>) {
  const ref = useRef<HTMLTableElement>(null);
  const head = useRef<HTMLTableSectionElement>(null);
  const body = useRef<HTMLTableSectionElement>(null);
  const ids = useMemo(() => rows.map(getRowId), [rows, getRowId]);
  const indexOf = useMemo(() => new Map(ids.map((id, index) => [id, index])), [ids]);
  const sortable = useMemo(() => columns.filter((column) => column.sortable && onSortChange), [columns, onSortChange]);
  const tracks = useMemo(() => tableColumns(columns), [columns]);
  // Each unavailable row's reason, by its id (#298).
  const reasons = useMemo(() => {
    const found = new Map<K, string>();
    if (unavailable) rows.forEach((row, index) => { const why = unavailable(row); if (why) found.set(ids[index]!, why); });
    return found;
  }, [rows, ids, unavailable]);

  // While focus is in the table, the focused row or heading keeps the Tab stop, so Tab leaves
  // from where it is. Otherwise the stop shows the selection, else the first row; an empty
  // table's stop is its first heading that sorts.
  const [within, setWithin] = useState<{ row: K } | { column: string } | null>(null);
  const withinRow = within && 'row' in within && indexOf.has(within.row) ? within.row : null;
  const withinColumn = within && 'column' in within && sortable.some((c) => c.id === within.column) ? within.column : null;
  const rowStop = withinColumn !== null ? null : withinRow ?? (selected !== null && indexOf.has(selected) ? selected : ids[0] ?? null);
  const headingStop = withinColumn ?? (rowStop === null ? sortable[0]?.id ?? null : null);
  // An empty table with no heading that sorts: its one row, which says so, is the stop.
  const emptyStop = ids.length === 0 && headingStop === null;
  const emptyRow = useRef<HTMLTableRowElement>(null);
  // The heading Up goes to: the sorted column's, else the last one used, else the first.
  const lastHeading = useRef<string | null>(null);

  const latest = useRef({ onSelect, onAction, selected });
  latest.current = { onSelect, onAction, selected };
  const select = useCallback((id: K) => latest.current.onSelect(id), []);
  const act = useCallback((id: K) => {
    latest.current.onSelect(id);
    latest.current.onAction?.(id);
  }, []);

  const rowElement = (id: K) => ref.current?.querySelector<HTMLElement>(`[role="row"][data-id="${CSS.escape(id)}"]`);
  const headingButton = (column: string) => head.current?.querySelector<HTMLElement>(`[data-column="${CSS.escape(column)}"] button`);

  // A row to focus or bring into view that is not rendered yet: it is rendered, then reached.
  const [target, setTarget] = useState<{ id: K; focus: boolean } | null>(null);
  const keep = [rowStop, target?.id].flatMap((id) => (id != null && indexOf.has(id) ? [indexOf.get(id)!] : []));
  const view = useRowWindow({ list: body, keys: ids, attribute: 'data-id', keep, enabled: rows.length > windowFrom });
  const reach = (id: K, focus: boolean) => {
    const element = rowElement(id);
    if (!element) return false;
    if (focus) focusRowInView(element);
    else element.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    view.update();
    return true;
  };
  const focusRow = (id: K) => {
    if (!reach(id, true)) setTarget({ id, focus: true });
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps -- runs after every render on purpose, and sets state only behind its guard
  useLayoutEffect(() => {
    if (!target) return;
    setTarget(null);
    reach(target.id, target.focus);
  });
  // One handle for the table's life, so a `ref` that keeps it in state is set once. Its method is the latest.
  const methods = useRef<TableHandle<K>>(null);
  methods.current = {
    scrollToRow: (id) => {
      if (indexOf.has(id) && !reach(id, false)) setTarget({ id, focus: false });
    },
  };
  // The same object for a `ref` that changes too: React makes the handle again for each new `ref`, as an inline one is.
  const [stable] = useState<TableHandle<K>>(() => ({ scrollToRow: (id) => methods.current?.scrollToRow(id) }));
  useImperativeHandle(handle, () => stable, [stable]);

  // If new data removed the focused row, focus moves to the nearest row that remains, after it
  // and then before it, as they were drawn; else to the Tab stop. Never to <body>.
  const focused = useRef<K | null>(null);
  const previousIds = useRef(ids);
  useLayoutEffect(() => {
    const id = focused.current;
    if (id === null || indexOf.has(id)) return;
    const active = document.activeElement;
    if (active && active !== document.body && ref.current?.contains(active)) return;
    if (active && active !== document.body) { focused.current = null; return; }
    const before = previousIds.current;
    const at = before.indexOf(id);
    let nearest: K | null = null;
    for (let i = at + 1; at >= 0 && i < before.length && nearest === null; i++) if (indexOf.has(before[i]!)) nearest = before[i]!;
    for (let i = at - 1; i >= 0 && nearest === null; i--) if (indexOf.has(before[i]!)) nearest = before[i]!;
    const stop = nearest ?? rowStop;
    focused.current = stop;
    if (stop !== null) focusRow(stop);
    else if (headingStop !== null) headingButton(headingStop)?.focus();
    else emptyRow.current?.focus();
  });
  // What the rows were, for the rescue above when new data has removed the focused one.
  useLayoutEffect(() => {
    previousIds.current = ids;
  });

  // A row brought into view stops below the heading row, however its headings wrap.
  useLayoutEffect(() => {
    const element = head.current;
    const table = ref.current;
    if (!element || !table || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => table.style.setProperty('--datum-table-head-size', `${element.offsetHeight}px`));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const moveTo = (index: number) => {
    const id = ids[Math.max(0, Math.min(ids.length - 1, index))];
    if (id === undefined) return;
    onSelect(id);
    focused.current = id;
    focusRow(id);
  };

  const toHeading = (column: string | undefined) => {
    if (column === undefined) return;
    lastHeading.current = column;
    headingButton(column)?.focus();
  };

  // The rows a screenful holds: the nearest scroller's height below the heading row, by the
  // focused row's height, less one so a row stays in view across the move.
  const pageRows = (from: number) => {
    let box: HTMLElement | null = ref.current?.parentElement ?? null;
    while (box && box.scrollHeight <= box.clientHeight) box = box.parentElement;
    const height = box?.clientHeight ?? window.innerHeight;
    const row = rowElement(ids[from]!)?.offsetHeight || 1;
    return Math.max(1, Math.floor((height - (head.current?.offsetHeight ?? 0)) / row) - 1);
  };

  // Up a row; from the first, to the sorted heading, else the last one chosen, else the first that sorts.
  const up = (current: number) => {
    if (current > 0) moveTo(current - 1);
    else toHeading(sort && sortable.some((c) => c.id === sort.column) ? sort.column : lastHeading.current ?? sortable[0]?.id);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTableElement>) => {
    // Escape closes the tooltip, and stops one that is waiting to open. Only a tooltip that
    // shows takes the key; otherwise it goes on to do what it does.
    if (event.key === 'Escape' && pending.current) {
      const shown = tip !== null;
      hide(true);
      if (shown) {
        // Not on to an enclosing dialog or popover: this Escape was the tooltip's.
        event.preventDefault();
        event.stopPropagation();
        return;
      }
    }
    if (event.altKey || event.metaKey) return;
    const target = event.target as HTMLElement;
    // A link or button in a cell: its own keys, but for the grid's way back and along the row (#122).
    const widgetRow = target.matches(TABLE_CELL_WIDGETS) ? target.closest<HTMLElement>('.datum-table-body [role="row"]') : null;
    if (widgetRow) {
      onWidgetKey(event, widgetRow, target);
      return;
    }
    const heading = target.closest<HTMLElement>('[role="columnheader"]');
    if (heading) {
      if (event.ctrlKey) {
        if (event.key === 'Home') { event.preventDefault(); moveTo(0); }
        else if (event.key === 'End') { event.preventDefault(); moveTo(ids.length - 1); }
        return;
      }
      const at = sortable.findIndex((column) => column.id === heading.dataset.column);
      const rtl = isRtl(ref.current);
      const key = rtl && event.key === 'ArrowRight' ? 'ArrowLeft' : rtl && event.key === 'ArrowLeft' ? 'ArrowRight' : event.key;
      let handled = true;
      if (key === 'ArrowDown') {
        const stop = rowStop ?? (selected !== null && indexOf.has(selected) ? selected : ids[0]);
        if (stop !== undefined && stop !== null) { focused.current = stop; focusRow(stop); }
      } else if (key === 'ArrowRight') toHeading(sortable[at + 1]?.id);
      else if (key === 'ArrowLeft') toHeading(sortable[at - 1]?.id);
      else if (key === 'Home') toHeading(sortable[0]?.id);
      else if (key === 'End') toHeading(sortable[sortable.length - 1]?.id);
      else handled = key === 'ArrowUp';
      if (handled) event.preventDefault();
      return;
    }
    const row = target.closest<HTMLElement>('[role="row"]');
    const current = row ? indexOf.get(row.dataset.id as K) : undefined;
    if (current === undefined) return;
    let handled = true;
    if (event.ctrlKey) {
      if (event.key === 'Home') moveTo(0);
      else if (event.key === 'End') moveTo(ids.length - 1);
      else handled = false;
    } else if (event.key === 'ArrowDown') moveTo(current + 1);
    else if (event.key === 'ArrowUp') up(current); else if (event.key === 'Home') moveTo(0);
    else if (event.key === 'End') moveTo(ids.length - 1);
    else if (event.key === 'PageDown') moveTo(current + pageRows(current));
    else if (event.key === 'PageUp') moveTo(current - pageRows(current));
    else if (event.key === ' ') {
      if (!event.repeat && ids[current] !== selected) onSelect(ids[current]!);
    } else if (event.key === 'F2') {
      // Into the row's links and buttons, the APG grid's way into a cell's widgets.
      const first = row!.querySelector<HTMLElement>(TABLE_CELL_WIDGETS);
      if (first) first.focus();
      else handled = false;
    } else if (event.key === 'Enter') {
      if (event.repeat) return;
      // An unavailable row says why, and nothing else: neither the row's action nor, with none, a
      // default button of a dialog the table is in.
      // With no action, Enter still goes into the row's links and buttons, as on any row.
      const first = onAction ? null : row!.querySelector<HTMLElement>(TABLE_CELL_WIDGETS);
      if (reasons.has(ids[current]!) && !first) { explain(ids[current]!); event.preventDefault(); return; }
      if (onAction) act(ids[current]!);
      else if (first) first.focus();
      else {
        if (ids[current] !== selected) onSelect(ids[current]!);
        handled = false;
      }
    } else handled = false;
    if (handled) event.preventDefault();
  };

  // In a row's links and buttons: Escape or F2 goes back to the row; ← and → (mirrored in RTL), Home and End
  // move along the row's widgets, without wrapping; ↑ and ↓ go back to the rows and move, as on the row. Enter,
  // Space and Tab are the widget's own: Tab leaves the table, Shift+Tab returns to the row.
  const onWidgetKey = (event: KeyboardEvent<HTMLTableElement>, row: HTMLElement, widget: HTMLElement) => {
    const widgets = [...row.querySelectorAll<HTMLElement>(TABLE_CELL_WIDGETS)];
    const at = widgets.indexOf(widget);
    const rtl = isRtl(ref.current);
    const key = rtl && event.key === 'ArrowRight' ? 'ArrowLeft' : rtl && event.key === 'ArrowLeft' ? 'ArrowRight' : event.key;
    const current = indexOf.get(row.dataset.id as K);
    let handled = true;
    if (key === 'Escape' || key === 'F2') focusRowInView(row);
    else if (key === 'ArrowRight') widgets[Math.min(widgets.length - 1, at + 1)]?.focus();
    else if (key === 'ArrowLeft') widgets[Math.max(0, at - 1)]?.focus();
    else if (key === 'Home') widgets[0]?.focus();
    else if (key === 'End') widgets[widgets.length - 1]?.focus();
    else if (key === 'ArrowDown' && current !== undefined && !event.ctrlKey) moveTo(current + 1);
    else if (key === 'ArrowUp' && current !== undefined && !event.ctrlKey) up(current);
    else handled = false;
    // Handled here, the key goes no further: an Escape back to the row must not also close a dialog or
    // popover the table sits in.
    if (handled) {
      event.preventDefault();
      event.stopPropagation();
    }
  };

  const chooseSort = (column: TableColumn<R>) => {
    if (!onSortChange) return;
    const direction: TableSortDirection = sort?.column === column.id && sort.direction === 'ascending' ? 'descending' : 'ascending';
    lastHeading.current = column.id;
    onSortChange({ column: column.id, direction });
  };

  // A sort is said once it is made: when `sort` changes, not when a heading asks, since the
  // product may not sort. In a region mounted from the start.
  const [said, setSaid] = useState('');
  const spoken = useRef({ columns, sortedLabel });
  spoken.current = { columns, sortedLabel };
  const previousSort = useRef(sort);
  useEffect(() => {
    const before = previousSort.current;
    previousSort.current = sort;
    if (!sort || (before?.column === sort.column && before.direction === sort.direction)) return;
    const header = spoken.current.columns.find((column) => column.id === sort.column)?.header;
    if (header) setSaid(spoken.current.sortedLabel(header, sort.direction));
  }, [sort?.column, sort?.direction]); // eslint-disable-line react-hooks/exhaustive-deps

  const hintId = `${useId()}-hint`;
  const linksHintId = `${hintId}-links`;
  // Whether a cell holds a link or a button, so the way to reach them is said: a column that says so, or
  // one seen in the body. Once seen it stays, so the hint does not come and go as a windowed table's
  // rows are rendered. The body is watched, since a cell may add a link after its row rendered (rows are
  // memoised), and each link or button is taken out of the Tab order: the grid is one Tab stop.
  const [seenWidgets, setSeenWidgets] = useState(false);
  const hasWidgets = seenWidgets || columns.some((column) => column.links);
  const settleWidgets = useCallback(() => {
    const widgets = body.current?.querySelectorAll<HTMLElement>(TABLE_CELL_WIDGETS) ?? [];
    widgets.forEach((widget) => { if (widget.tabIndex !== -1) widget.tabIndex = -1; });
    if (widgets.length > 0) setSeenWidgets(true);
  }, []);
  // After each render, and after any change in the body between them.
  useLayoutEffect(settleWidgets);
  useLayoutEffect(() => {
    const element = body.current;
    if (!element || typeof MutationObserver === 'undefined') return;
    const observer = new MutationObserver(settleWidgets);
    observer.observe(element, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [settleWidgets]);

  // The full text of a truncated cell that is cut (decisions/0029): on hover of the cell, and
  // on the row that has keyboard focus, one line per cut cell. It opens after the tooltip
  // delay, stays while the pointer is on it, and Escape closes it.
  const root = useOverlayRoot();
  const [tip, setTip] = useState<{ anchor: HTMLElement; lines: TipRun[][]; reason: boolean } | null>(null);
  const anchor = useRef<HTMLElement | null>(null);
  const timer = useRef<number | undefined>(undefined);
  // The tooltip shown or waiting to show: its cell, and whether the pointer or the focus asked.
  const pending = useRef<{ anchor: HTMLElement; source: 'hover' | 'focus' } | null>(null);
  const later = (ms: number, then: () => void) => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(then, ms);
  };
  useEffect(() => () => window.clearTimeout(timer.current), []);
  // A list's items are cut each on its own line, inside a text box that is not (#261), and so may their references (#330).
  const cut = (cell: Element) => [...cell.querySelectorAll<HTMLElement>('.datum-table-cell-text, .datum-table-list-text, .datum-table-list-item > .datum-reference')]
    .some((text) => text.scrollWidth > text.clientWidth);
  const show = (at: HTMLElement, cells: HTMLElement[], labelled: boolean, source: 'hover' | 'focus',
    { link = null, reason, delay = TOOLTIP_DELAY }: { link?: Element | null; reason?: string; delay?: number } = {}) => {
    // An unavailable row's reason comes first, in the tooltip's own language: it is the product's words (#298).
    const lines: TipRun[][] = reason ? [[{ text: reason }]] : [];
    lines.push(...cells.filter(cut).flatMap((cell) => {
      const box = cell.querySelector('.datum-table-cell-text');
      // A list in the cell is a line per item (#261).
      const items = box ? [...box.querySelectorAll('.datum-table-list-item')] : [];
      const cellLines = items.length > 0 ? items.map((item) => itemRuns(item, link, root.lang)) : [box ? runsOf(box, link, root.lang) : []];
      const header = columns.find((column) => column.id === cell.dataset.column)?.header;
      if (labelled && header) cellLines[0] = [{ text: `${header}: `, lang: langAt(cell.closest('table'), root.lang) }, ...cellLines[0]!];
      return cellLines;
    }));
    if (lines.length === 0) return;
    pending.current = { anchor: at, source };
    const open = () => {
      anchor.current = at;
      setTip({ anchor: at, lines, reason: !!reason });
    };
    // From link to link in the cell whose tooltip shows: it stays, and marks the other at once. A reason
    // asked for by Enter shows at once.
    if ((link && tip?.anchor === at) || delay === 0) {
      window.clearTimeout(timer.current);
      open();
    } else later(delay, open);
  };
  // An unavailable row's tooltip (#298): its reason, then its cut cells, each labelled by its heading, under the
  // cell that names the row, so it stays put as the pointer crosses the row.
  const nameCell = (row: HTMLElement) => row.querySelector<HTMLElement>('[role="rowheader"]') ?? row.querySelector<HTMLElement>('[role="gridcell"]');
  const showReason = (row: HTMLElement, source: 'hover' | 'focus', delay: number) => {
    const reason = reasons.get(row.dataset.id as K);
    const at = nameCell(row);
    if (!reason || !at) return;
    show(at, [...row.querySelectorAll<HTMLElement>('[data-truncate]')], true, source, { reason, delay });
  };
  const hide = (now = false) => {
    const close = () => {
      pending.current = null;
      setTip(null);
      // A reason said is not left in the page once it closes (Said's contract).
      say(null);
    };
    if (now) {
      window.clearTimeout(timer.current);
      close();
    } else later(TOOLTIP_CLOSE_DELAY, close);
  };
  // A tooltip the pointer opened is not the focus's: Escape closes it wherever the focus is, and
  // from the moment it is drawn (#152): a layout effect.
  useLayoutEffect(() => {
    if (!tip) return;
    const onEscape = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented) hide(true);
    };
    document.addEventListener('keydown', onEscape);
    return () => document.removeEventListener('keydown', onEscape);
  }, [tip]); // eslint-disable-line react-hooks/exhaustive-deps
  const onPointerOver = (event: PointerEvent<HTMLTableElement>) => {
    const over = (event.target as HTMLElement).closest<HTMLElement>('.datum-table-body > [role="row"]');
    if (over && reasons.has(over.dataset.id as K)) {
      const at = nameCell(over);
      // Its tooltip shows, or waits to: across the row it stays.
      if (at && at === tip?.anchor) { window.clearTimeout(timer.current); return; }
      if (at && at === pending.current?.anchor) return;
      if (pending.current?.source === 'focus') return;
      showReason(over, 'hover', REASON_DELAY);
      return;
    }
    const cell = (event.target as HTMLElement).closest<HTMLElement>('[data-truncate]');
    if (!cell || cell === tip?.anchor) {
      if (cell) window.clearTimeout(timer.current);
      return;
    }
    // The focused row's tooltip stays while the pointer passes over other cells.
    if (pending.current?.source === 'focus') return;
    show(cell, [cell], false, 'hover');
  };
  // Leaving the cell the pointer opened a tooltip for closes it, shown or waiting.
  const onPointerOut = (event: PointerEvent<HTMLTableElement>) => {
    const left = (event.target as HTMLElement).closest<HTMLElement>('.datum-table-body > [role="row"]');
    if (left && reasons.has(left.dataset.id as K) && !left.contains(event.relatedTarget as Node)
      && pending.current?.source === 'hover' && left.contains(pending.current.anchor)) {
      hide();
      return;
    }
    const cell = (event.target as HTMLElement).closest('[data-truncate]');
    if (cell && !cell.contains(event.relatedTarget as Node) && pending.current?.source === 'hover' && pending.current.anchor === cell) hide();
  };
  const tipState = { isOpen: tip !== null, shouldSkipAnimation: true, open: () => {}, close: () => hide(true) };
  // A row that has keyboard focus shows its cut cells, labelled by their headings.
  const tipRow = (row: HTMLElement) => {
    if (!row.matches(':focus-visible')) return;
    if (reasons.has(row.dataset.id as K)) { showReason(row, 'focus', REASON_DELAY); return; }
    const cells = [...row.querySelectorAll<HTMLElement>('[data-truncate]')];
    const first = cells.find(cut);
    if (first) show(first, cells, cells.filter(cut).length > 1, 'focus');
    else hide(true);
  };

  // One tip open at a time while it shows a reason, as an unavailable control's does (decisions/0038).
  useOneOpenTip(!!tip?.reason, () => hide(true));

  // Enter on an unavailable row, or a double click where the rows have an action (#298): the row is selected, its
  // reason shows at once and is said in the polite region, since its description is not read again; nothing runs.
  const [reasonSaid, say] = useSaid();
  const explainLatest = useRef<(id: K, source: 'hover' | 'focus') => void>(() => {});
  explainLatest.current = (id: K, source: 'hover' | 'focus') => {
    const reason = reasons.get(id);
    if (!reason) return;
    if (id !== latest.current.selected) latest.current.onSelect(id);
    say(reason);
    const element = rowElement(id);
    if (element) showReason(element, source, 0);
  };
  // Enter's reason is the focus's; a double click's the pointer's, so moving away closes it.
  const explain = useCallback((id: K, source: 'hover' | 'focus' = 'focus') => explainLatest.current(id, source), []);
  // The description of each unavailable row that is rendered, outside the table, where a cell would read it.
  const described: ReactNode[] = [];
  const reasonIdBase = `${hintId}-why`;

  return (
    <>
      <table ref={ref} role="grid" aria-label={label} aria-describedby={describedBy(onAction && actionHint && hintId, hasWidgets && linksHint && linksHintId)}
        aria-rowcount={view.slices ? rows.length + 1 : undefined}
        className={cx('datum-table', className)} style={{ '--datum-table-columns': tracks } as CSSProperties}
        onKeyDown={onKeyDown}
        // The second click of a double click on a link opens nothing more: the first opened it (#122).
        onClickCapture={(event) => {
          if (event.detail > 1 && (event.target as Element).closest?.(TABLE_CELL_WIDGETS)) event.preventDefault();
        }}
        onPointerOver={onPointerOver}
        onPointerOut={onPointerOut}
        onFocus={(event) => {
          const target = event.target as HTMLElement;
          const heading = target.closest<HTMLElement>('[role="columnheader"]');
          if (heading?.dataset.column) { focused.current = null; setWithin({ column: heading.dataset.column }); return; }
          const row = target.closest<HTMLElement>('[role="row"]');
          if (row?.dataset.id) {
            focused.current = row.dataset.id as K;
            setWithin({ row: row.dataset.id as K });
            if (pending.current && !row.contains(pending.current.anchor)) hide(true);
            // A link that has keyboard focus in a cut cell shows the cell's whole text, so the address is seen
            // before Enter opens it (#122); back on the row, the row's cut cells show again.
            const cell = target !== row && target.matches(TABLE_CELL_WIDGETS) ? target.closest<HTMLElement>('[data-truncate]') : null;
            // A cut cell scrolled to show a focused link goes back to its start, and to its ellipsis, once the
            // focus is elsewhere in the row.
            row.querySelectorAll<HTMLElement>('[data-truncate] > .datum-table-cell-text').forEach((box) => { if (!box.contains(target)) box.scrollLeft = 0; });
            if (!cell) tipRow(row);
            else if (target.matches(':focus-visible') && cut(cell)) {
              revealLink(target.closest<HTMLElement>('.datum-table-cell-text') ?? cell, target);
              show(cell, [cell], false, 'focus', { link: target });
            }
            else hide(true);
          }
        }}
        onBlur={(event) => {
          const next = event.relatedTarget instanceof Node ? event.relatedTarget : null;
          // The focused row's tooltip, shown or waiting, goes with the focus.
          const own = pending.current;
          if (own?.source === 'focus' && !(next && own.anchor.closest('[role="row"]')?.contains(next))) hide(true);
          // Leaving a row from one of its links: a cut cell scrolled to show the link goes back to its start.
          const left = (event.target as HTMLElement).closest<HTMLElement>('.datum-table-body [role="row"]');
          if (left && !(next && left.contains(next))) left.querySelectorAll<HTMLElement>('[data-truncate] > .datum-table-cell-text').forEach((box) => { box.scrollLeft = 0; });
          // Focus that leaves the table forgets the row it was on, so the Tab stop shows the
          // selection again. A row removed with the focus on it is not left: the rescue above
          // moves the focus to the Tab stop.
          if (next ? !ref.current?.contains(next) : (event.target as Element).isConnected) {
            focused.current = null;
            setWithin(null);
          }
        }}>
        <thead ref={head} className="datum-table-head" role="rowgroup">
          <tr className="datum-table-row" role="row" aria-rowindex={view.slices ? 1 : undefined}>
            {columns.map((column) => {
              const sorts = !!column.sortable && !!onSortChange;
              const direction = sort?.column === column.id ? sort.direction : 'none';
              return (
                <th key={column.id} className="datum-table-heading" role="columnheader" data-column={column.id}
                  data-align={column.align === 'end' ? 'end' : undefined} aria-sort={sorts ? direction : undefined}>
                  {sorts ? (
                    <button type="button" className="datum-table-sort" tabIndex={column.id === headingStop ? 0 : -1}
                      onClick={() => chooseSort(column)}>
                      {column.header}<span className="datum-table-sort-mark" aria-hidden="true" />
                    </button>
                  ) : column.header}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody ref={body} className="datum-table-body" role="rowgroup" data-windowed={view.slices ? '' : undefined}>
          {rows.length === 0 ? (
            <tr ref={emptyRow} className="datum-table-row datum-table-empty" role="row" tabIndex={emptyStop ? 0 : undefined}>
              <td className="datum-table-cell" role="gridcell" aria-colspan={columns.length}>{emptyLabel}</td>
            </tr>
          ) : (view.slices ?? [{ kind: 'rows', start: 0, end: rows.length }]).flatMap((slice) => slice.kind === 'gap'
            // One flat list of keyed rows and spacers, so a row keeps its element, and the focus, as the view moves.
            ? [<tr key={`s${slice.start}`} className="datum-table-spacer" aria-hidden="true"
              style={{ '--datum-table-spacer-size': `${view.span(slice.start, slice.end)}px` } as CSSProperties} />]
            : rows.slice(slice.start, slice.end).map((row, offset) => {
              const index = slice.start + offset;
              const id = ids[index]!;
              const reason = reasons.get(id);
              const reasonId = reason ? `${reasonIdBase}-${index}` : undefined;
              // Hidden, and read only as the row's description: not stray text after the table in browse mode.
              if (reason) described.push(<span key={reasonId} id={reasonId} hidden>{reason}</span>);
              return (
                <TableRow key={`r${id}`} id={id} row={row} columns={columns} selected={id === selected}
                  tabbable={id === rowStop} rowIndex={view.slices ? index + 2 : undefined} onSelect={select} onAction={onAction ? act : undefined}
                  reason={reason} reasonId={reasonId} onExplain={explain} />
              );
            }))}
        </tbody>
      </table>
      {/* A tooltip with no trigger of its own: the state a TooltipTrigger would give it is the table's. */}
      <TooltipTriggerStateContext.Provider value={tipState}>
        <AriaTooltip {...root} className="datum-tooltip datum-table-tooltip" triggerRef={anchor} placement="bottom start" offset={4}
          onPointerEnter={() => window.clearTimeout(timer.current)}
          onPointerLeave={() => { if (pending.current?.source === 'hover') hide(); }}>
          {tip?.lines.map((line, index) => (
            <div key={index}>
              {line.map((run, at) => (run.current || run.lang !== undefined
                ? <span key={at} lang={run.lang} className={run.current ? 'datum-table-tooltip-current' : undefined}>{run.text}</span>
                : run.text))}
            </div>
          ))}
        </AriaTooltip>
      </TooltipTriggerStateContext.Provider>
      <span className="datum-visually-hidden" role="status">{said}</span>
      {/* In the page, empty, from the start wherever rows may be unavailable, so the first reason said is heard. */}
      {unavailable ? <Said said={reasonSaid} /> : null}
      {described}
      {onAction && actionHint ? <span className="datum-visually-hidden" id={hintId}>{actionHint}</span> : null}
      {hasWidgets && linksHint ? <span className="datum-visually-hidden" id={linksHintId}>{linksHint}</span> : null}
    </>
  );
}

/**
 * A stretch of a cut cell's line in the tooltip. `lang` is its language where that is not the tooltip's own, so it
 * is read in it there too (#212); `current` says it is in the link that has focus, where the line holds more than it.
 */
type TipRun = { text: string; lang?: string; current?: boolean };

/** The language an element is in, where it is not the one the tooltip has from the root. */
function langAt(element: Element | null, own: string | undefined): string | undefined {
  const lang = element?.closest('[lang]')?.getAttribute('lang') ?? undefined;
  return lang === own ? undefined : lang;
}

/** A cell's text as seen, without a link's hidden words, in runs of one language and one side of the focused link. */
function runsOf(box: Element, link: Element | null, own: string | undefined, whole = true): TipRun[] {
  const runs: TipRun[] = [];
  const texts = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
  while (texts.nextNode()) {
    const { parentElement, data } = texts.currentNode as Text;
    if (parentElement?.closest('.datum-visually-hidden')) continue;
    const lang = langAt(parentElement, own);
    const current = !!link?.contains(parentElement);
    const last = runs.at(-1);
    if (last && last.lang === lang && last.current === current) last.text += data;
    else runs.push({ text: data, lang, current });
  }
  // A link that is all of it is not marked. A part of a list's item is not all of its line.
  return !whole || runs.some((run) => !run.current && run.text.trim()) ? runs : runs.map((run) => ({ ...run, current: false }));
}

/** A list item's line: its parts' text as seen, a space between them, where the page has only the grid's columns. */
function itemRuns(item: Element, link: Element | null, own: string | undefined): TipRun[] {
  const runs: TipRun[] = [];
  for (const part of item.children) {
    const text = runsOf(part, link, own, false);
    if (!text.some((run) => run.text.trim())) continue;
    if (runs.length > 0) runs.push({ text: ' ' });
    runs.push(...text);
  }
  // Of one language and one side of the focused reference, a run, as in runsOf.
  const merged = runs.reduce<TipRun[]>((all, run) => {
    const last = all.at(-1);
    if (last && last.lang === run.lang && !!last.current === !!run.current) last.text += run.text;
    else all.push({ ...run, current: !!run.current });
    return all;
  }, []);
  return merged;
}

const RTL_TEXT = /[\p{Script=Arabic}\p{Script=Hebrew}]/u;

/**
 * Scrolls a cut cell so a focused link is read from its start: not at all where the link is whole at the cell's
 * start, else to the link's own start (#135). The browser's own scroll goes to whichever edge is nearer.
 */
function revealLink(box: HTMLElement, link: Element) {
  box.scrollLeft = 0;
  const style = getComputedStyle(box);
  const outer = box.getBoundingClientRect();
  const left = outer.left + (parseFloat(style.paddingLeft) || 0);
  const right = outer.right - (parseFloat(style.paddingRight) || 0);
  // Its text's own box: in mixed directions the room for a link's arrow can be a box apart from it.
  const at = [...link.getClientRects()].reduce((widest, rect) => (rect.width > widest.width ? rect : widest), new DOMRect());
  if (at.left >= left - 0.5 && at.right <= right + 0.5) return;
  // An address is read from its left in a right-to-left table too; a name in a right-to-left script is not.
  box.scrollLeft += RTL_TEXT.test(link.textContent ?? '') ? at.right - right : at.left - left;
}

type TableRowProps<R, K extends string> = {
  id: K;
  row: R;
  columns: ReadonlyArray<TableColumn<R>>;
  selected: boolean;
  tabbable: boolean;
  /** 1-based, counting the heading row, when not every row is rendered. */
  rowIndex?: number;
  onSelect: (id: K) => void;
  onAction?: (id: K) => void;
  /** Why the row cannot be acted on now (#298), and the id of the element that holds it. */
  reason?: string;
  reasonId?: string;
  /** Says the reason: Enter, or a double click, on an unavailable row. */
  onExplain: (id: K, source?: 'hover' | 'focus') => void;
};

/** Whether an event began in the row, not in what a control in it drew elsewhere in the page: React passes it on from there too. */
const inRow = (event: MouseEvent<HTMLElement>) => event.currentTarget.contains(event.target as Node);

const TableRow = memo(function TableRow<R, K extends string>({ id, row, columns, selected, tabbable, rowIndex, onSelect, onAction, reason, reasonId, onExplain }: TableRowProps<R, K>) {
  // aria-disabled on a row reaches everything in it, so its links and buttons, which still open what they
  // name, say they are not disabled (#298).
  const own = useRef<HTMLTableRowElement>(null);
  useLayoutEffect(() => {
    if (!reason) return;
    own.current?.querySelectorAll(TABLE_CELL_WIDGETS).forEach((widget) => {
      if (!widget.hasAttribute('aria-disabled')) widget.setAttribute('aria-disabled', 'false');
    });
  });
  return (
    <tr ref={own} className="datum-table-row" role="row" data-id={id} aria-rowindex={rowIndex} aria-selected={selected} tabIndex={tabbable ? 0 : -1}
      aria-disabled={reason ? true : undefined} aria-describedby={reasonId}
      // A click on a link selects the row and opens the link; a double click on one is not the row's action.
      onClick={(event) => { if (inRow(event)) onSelect(id); }}
      // An unavailable row's double click says why instead (#298).
      onDoubleClick={onAction ? (event) => {
        if (!inRow(event) || (event.target as Element).closest?.(TABLE_CELL_WIDGETS)) return;
        if (reason) onExplain(id, 'hover');
        else onAction(id);
      } : undefined}>
      {columns.map((column) => {
        const Cell = column.rowHeader ? 'th' : 'td';
        return (
          <Cell key={column.id} className={cx('datum-table-cell', column.className)} role={column.rowHeader ? 'rowheader' : 'gridcell'}
            scope={column.rowHeader ? 'row' : undefined} data-column={column.id} data-align={column.align === 'end' ? 'end' : undefined}
            data-truncate={column.truncate ? '' : undefined}>
            {column.icon?.(row)}
            <span className="datum-table-cell-text">{column.cell(row)}</span>
          </Cell>
        );
      })}
    </tr>
  );
}, (a, b) =>
  a.id === b.id && a.row === b.row && a.columns === b.columns && a.selected === b.selected && a.tabbable === b.tabbable && a.rowIndex === b.rowIndex &&
  a.onSelect === b.onSelect && a.onAction === b.onAction && a.reason === b.reason && a.reasonId === b.reasonId && a.onExplain === b.onExplain,
) as <R, K extends string>(props: TableRowProps<R, K>) => ReactNode;
