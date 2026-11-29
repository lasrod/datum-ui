import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { Tooltip as AriaTooltip, TooltipTriggerStateContext } from 'react-aria-components';
import { useOverlayRoot } from './DatumRoot';
import { cx, isRtl } from './internal';
import { TOOLTIP_CLOSE_DELAY, TOOLTIP_DELAY } from './Overlay';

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
  emptyLabel?: ReactNode;
  /** The spoken result of a sort. */
  sortedLabel?: (header: string, direction: TableSortDirection) => string;
  className?: string;
};

const defaultSorted = (header: string, direction: TableSortDirection) => `Sorted by ${header}, ${direction}`;

/** The grid's column tracks: a fixed width, or a share of the rest with a minimum. */
export function tableColumns(columns: ReadonlyArray<Pick<TableColumn<unknown>, 'width' | 'share' | 'minWidth'>>): string {
  return columns.map((column) => column.width ?? `minmax(${column.minWidth ?? '6rem'}, ${column.share ?? 1}fr)`).join(' ');
}

/**
 * A read-only table of records (WAI-ARIA grid, `decisions/0029-table.md`): one Tab stop.
 * Up and Down move and select a row, without wrapping; Home and End go to the first and
 * last row; PageUp and PageDown move by a screenful. Up from the first row goes to the
 * headings, where Left and Right move between those that sort, Enter or Space sorts, and
 * Down returns. Enter on a row calls `onAction`, as a double click does, and bubbles when
 * there is none.
 *
 * Rows are memoised: keep `columns` stable and rows' identities between renders, and an
 * arrow key renders only the two rows whose state changed.
 */
export function Table<R, K extends string>({
  label, columns, rows, getRowId, selected, onSelect, sort = null, onSortChange, onAction, actionHint,
  emptyLabel = 'Nothing to list', sortedLabel = defaultSorted, className,
}: TableProps<R, K>) {
  const ref = useRef<HTMLTableElement>(null);
  const head = useRef<HTMLTableSectionElement>(null);
  const ids = useMemo(() => rows.map(getRowId), [rows, getRowId]);
  const indexOf = useMemo(() => new Map(ids.map((id, index) => [id, index])), [ids]);
  const sortable = useMemo(() => columns.filter((column) => column.sortable && onSortChange), [columns, onSortChange]);
  const tracks = useMemo(() => tableColumns(columns), [columns]);

  // While focus is in the table, the focused row or heading keeps the Tab stop, so Tab leaves
  // from where it is. Otherwise the stop shows the selection, else the first row; an empty
  // table's stop is its first heading that sorts.
  const [within, setWithin] = useState<{ row: K } | { column: string } | null>(null);
  const withinRow = within && 'row' in within && indexOf.has(within.row) ? within.row : null;
  const withinColumn = within && 'column' in within && sortable.some((c) => c.id === within.column) ? within.column : null;
  const rowStop = withinColumn !== null ? null : withinRow ?? (selected !== null && indexOf.has(selected) ? selected : ids[0] ?? null);
  const headingStop = withinColumn ?? (rowStop === null ? sortable[0]?.id ?? null : null);
  // The heading Up goes to: the sorted column's, else the last one used, else the first.
  const lastHeading = useRef<string | null>(null);

  const latest = useRef({ onSelect, onAction });
  latest.current = { onSelect, onAction };
  const select = useCallback((id: K) => latest.current.onSelect(id), []);
  const act = useCallback((id: K) => {
    latest.current.onSelect(id);
    latest.current.onAction?.(id);
  }, []);

  const rowElement = (id: K) => ref.current?.querySelector<HTMLElement>(`[role="row"][data-id="${CSS.escape(id)}"]`);
  const headingButton = (column: string) => head.current?.querySelector<HTMLElement>(`[data-column="${CSS.escape(column)}"] button`);

  // If new data or a sort removed the focused row, focus moves to the Tab stop. Never to <body>.
  const focused = useRef<K | null>(null);
  useLayoutEffect(() => {
    const id = focused.current;
    if (id === null || indexOf.has(id)) return;
    const active = document.activeElement;
    if (active && active !== document.body && ref.current?.contains(active)) return;
    if (active && active !== document.body) { focused.current = null; return; }
    focused.current = rowStop;
    if (rowStop !== null) rowElement(rowStop)?.focus();
    else if (headingStop !== null) headingButton(headingStop)?.focus();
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
    rowElement(id)?.focus();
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

  const onKeyDown = (event: KeyboardEvent<HTMLTableElement>) => {
    if (event.key === 'Escape' && tip) {
      event.preventDefault();
      hide(true);
      return;
    }
    if (event.altKey || event.metaKey) return;
    const target = event.target as HTMLElement;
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
        if (stop !== undefined && stop !== null) { focused.current = stop; rowElement(stop)?.focus(); }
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
    else if (event.key === 'ArrowUp') {
      if (current > 0) moveTo(current - 1);
      else toHeading(sort && sortable.some((c) => c.id === sort.column) ? sort.column : lastHeading.current ?? sortable[0]?.id);
    } else if (event.key === 'Home') moveTo(0);
    else if (event.key === 'End') moveTo(ids.length - 1);
    else if (event.key === 'PageDown') moveTo(current + pageRows(current));
    else if (event.key === 'PageUp') moveTo(current - pageRows(current));
    else if (event.key === ' ') {
      if (!event.repeat && ids[current] !== selected) onSelect(ids[current]!);
    } else if (event.key === 'Enter') {
      if (event.repeat) return;
      if (onAction) act(ids[current]!);
      else {
        if (ids[current] !== selected) onSelect(ids[current]!);
        handled = false;
      }
    } else handled = false;
    if (handled) event.preventDefault();
  };

  // A sort's result is said once, in a region mounted from the start.
  const [said, setSaid] = useState('');
  const chooseSort = (column: TableColumn<R>) => {
    if (!onSortChange) return;
    const direction: TableSortDirection = sort?.column === column.id && sort.direction === 'ascending' ? 'descending' : 'ascending';
    lastHeading.current = column.id;
    onSortChange({ column: column.id, direction });
    setSaid(sortedLabel(column.header, direction));
  };

  const hintId = useRef(`datum-table-hint-${Math.random().toString(36).slice(2)}`).current;

  // The full text of a truncated cell that is cut (decisions/0029): on hover of the cell, and
  // on the row that has keyboard focus, one line per cut cell. It opens after the tooltip
  // delay, stays while the pointer is on it, and Escape closes it.
  const root = useOverlayRoot();
  const [tip, setTip] = useState<{ anchor: HTMLElement; lines: string[] } | null>(null);
  const anchor = useRef<HTMLElement | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const later = (ms: number, then: () => void) => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(then, ms);
  };
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const cut = (cell: Element) => {
    const text = cell.querySelector<HTMLElement>('.datum-table-cell-text');
    return text !== null && text.scrollWidth > text.clientWidth;
  };
  const show = (at: HTMLElement, cells: HTMLElement[], labelled: boolean) => {
    const lines = cells.filter(cut).map((cell) => {
      const text = cell.querySelector('.datum-table-cell-text')?.textContent ?? '';
      const header = columns.find((column) => column.id === cell.dataset.column)?.header;
      return labelled && header ? `${header}: ${text}` : text;
    });
    if (lines.length === 0) return;
    later(TOOLTIP_DELAY, () => {
      anchor.current = at;
      setTip({ anchor: at, lines });
    });
  };
  const hide = (now = false) => {
    if (now) {
      window.clearTimeout(timer.current);
      setTip(null);
    } else later(TOOLTIP_CLOSE_DELAY, () => setTip(null));
  };
  const onPointerOver = (event: PointerEvent<HTMLTableElement>) => {
    const cell = (event.target as HTMLElement).closest<HTMLElement>('[data-truncate]');
    if (!cell || cell === tip?.anchor) {
      if (cell) window.clearTimeout(timer.current);
      return;
    }
    show(cell, [cell], false);
  };
  const onPointerOut = (event: PointerEvent<HTMLTableElement>) => {
    const cell = (event.target as HTMLElement).closest('[data-truncate]');
    if (cell && !cell.contains(event.relatedTarget as Node)) hide();
  };
  const tipState = { isOpen: tip !== null, shouldSkipAnimation: true, open: () => {}, close: () => hide(true) };
  // A row that has keyboard focus shows its cut cells, labelled by their headings.
  const tipRow = (row: HTMLElement) => {
    if (!row.matches(':focus-visible')) return;
    const cells = [...row.querySelectorAll<HTMLElement>('[data-truncate]')];
    const first = cells.find(cut);
    if (first) show(first, cells, cells.filter(cut).length > 1);
    else hide(true);
  };

  return (
    <>
      <table ref={ref} role="grid" aria-label={label} aria-describedby={onAction && actionHint ? hintId : undefined}
        className={cx('datum-table', className)} style={{ '--datum-table-columns': tracks } as CSSProperties}
        onKeyDown={onKeyDown}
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
            if (tip && !row.contains(tip.anchor)) hide(true);
            tipRow(row);
          }
        }}
        onBlur={(event) => {
          if (tip && !(event.relatedTarget instanceof Node && tip.anchor.closest('[role="row"]')?.contains(event.relatedTarget))) hide(true);
          if (event.relatedTarget && !ref.current?.contains(event.relatedTarget as Node)) {
            focused.current = null;
            setWithin(null);
          }
        }}>
        <thead ref={head} className="datum-table-head" role="rowgroup">
          <tr className="datum-table-row" role="row">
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
        <tbody className="datum-table-body" role="rowgroup">
          {rows.length === 0 ? (
            <tr className="datum-table-row datum-table-empty" role="row">
              <td className="datum-table-cell" role="gridcell" aria-colspan={columns.length}>{emptyLabel}</td>
            </tr>
          ) : rows.map((row, index) => {
            const id = ids[index]!;
            return (
              <TableRow key={id} id={id} row={row} columns={columns} selected={id === selected}
                tabbable={id === rowStop} onSelect={select} onAction={onAction ? act : undefined} />
            );
          })}
        </tbody>
      </table>
      {/* A tooltip with no trigger of its own: the state a TooltipTrigger would give it is the table's. */}
      <TooltipTriggerStateContext.Provider value={tipState}>
        <AriaTooltip {...root} className="datum-tooltip datum-table-tooltip" triggerRef={anchor} placement="bottom start" offset={4}
          onPointerEnter={() => window.clearTimeout(timer.current)} onPointerLeave={() => hide()}>
          {tip?.lines.map((line, index) => <div key={index}>{line}</div>)}
        </AriaTooltip>
      </TooltipTriggerStateContext.Provider>
      <span className="datum-visually-hidden" role="status">{said}</span>
      {onAction && actionHint ? <span className="datum-visually-hidden" id={hintId}>{actionHint}</span> : null}
    </>
  );
}

type TableRowProps<R, K extends string> = {
  id: K;
  row: R;
  columns: ReadonlyArray<TableColumn<R>>;
  selected: boolean;
  tabbable: boolean;
  onSelect: (id: K) => void;
  onAction?: (id: K) => void;
};

const TableRow = memo(function TableRow<R, K extends string>({ id, row, columns, selected, tabbable, onSelect, onAction }: TableRowProps<R, K>) {
  return (
    <tr className="datum-table-row" role="row" data-id={id} aria-selected={selected} tabIndex={tabbable ? 0 : -1}
      onClick={() => onSelect(id)} onDoubleClick={onAction ? () => onAction(id) : undefined}>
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
  a.id === b.id && a.row === b.row && a.columns === b.columns && a.selected === b.selected && a.tabbable === b.tabbable &&
  a.onSelect === b.onSelect && a.onAction === b.onAction,
) as <R, K extends string>(props: TableRowProps<R, K>) => ReactNode;
