import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { Table, type TableColumn, type TableSort } from '../../index';
import { FIRST_STEP, LAST_STEP, tableFit } from './fit';

// Columns that do not fit (#426, decisions/0096). jsdom has neither the CSS nor a layout: what the page holds, the
// widths it names and the keys are tested here, and what is drawn in table.checks.mjs.
type Item = { id: string; name: string; kind: string; size: string; date: string | null };
const ITEMS: Item[] = [
  { id: 'E1', name: 'Brake test report', kind: 'Report', size: '1 204 kB', date: '2026-12-03' },
  { id: 'E2', name: 'Field incident record', kind: 'Record', size: '86 kB', date: null },
];
const COLUMNS: TableColumn<Item>[] = [
  { id: 'id', header: 'Identifier', width: '4.5rem', cell: (r) => r.id, sortable: true },
  { id: 'name', header: 'Name', minWidth: '12rem', share: 2, cell: (r) => r.name, rowHeader: true, sortable: true },
  { id: 'kind', header: 'Kind', cell: (r) => r.kind, leaves: 1 },
  { id: 'size', header: 'Size', width: '80px', align: 'end', cell: (r) => <button type="button">{r.size}</button>, leaves: 2 },
  { id: 'date', header: 'Updated', width: '6.5rem', cell: (r) => r.date, leaves: 3, sortable: true },
];
function Demo({ columns = COLUMNS, onSort, rows = ITEMS }: { columns?: TableColumn<Item>[]; onSort?: (sort: TableSort) => void; rows?: Item[] }) {
  const [selected, setSelected] = useState<string | null>('E1');
  const [sort, setSort] = useState<TableSort | null>({ column: 'date', direction: 'ascending' });
  return <Table label="Evidence" columns={columns} rows={rows} getRowId={(r) => r.id} selected={selected} onSelect={setSelected}
    sort={sort} onSortChange={(next) => { setSort(next); onSort?.(next); }} />;
}
/** What the container query does below a width: the columns with it go, and their values come. */
function narrowTo(...away: number[]) {
  const style = document.createElement('style');
  style.textContent = `.datum-table-value { display: none; } ${away.map((at) => `:is(th, td)[data-below="${at}"] { display: none; } .datum-table-value[data-below="${at}"] { display: inline-flex; }`).join(' ')}`;
  document.head.append(style);
  return style;
}
afterEach(() => document.head.querySelectorAll('style').forEach((style) => style.remove()));

describe('tableFit', () => {
  it('gives each column that leaves the width the columns up to it need, the highest number first', () => {
    // 4.5 + 12 + 6 + 5 + 6.5, 1rem between two and 1.5rem at the edges: 39.5, then 32 and 26.
    const fit = tableFit(COLUMNS);
    expect([...fit.below]).toEqual([['date', 40], ['size', 32], ['kind', 26]]);
    expect(fit.steps).toBe('40 32 26');
    expect(fit.style).toEqual({
      '--datum-table-columns': '4.5rem minmax(12rem, 2fr) minmax(6rem, 1fr) 80px 6.5rem',
      '--datum-table-columns-40': '4.5rem minmax(12rem, 2fr) minmax(6rem, 1fr) 80px',
      '--datum-table-columns-32': '4.5rem minmax(12rem, 2fr) minmax(6rem, 1fr)',
      '--datum-table-columns-26': '4.5rem minmax(12rem, 2fr)',
    });
  });

  it('takes columns of one number together, and never the one that names the record', () => {
    const fit = tableFit(COLUMNS.map((column) => ({ ...column, leaves: column.id === 'id' ? undefined : 1 })));
    expect(fit.name).toBe('name');
    expect([...fit.below]).toEqual([['kind', 40], ['size', 40], ['date', 40]]);
    expect(fit.steps).toBe('40');
  });

  it('names the first column that stays where none is the row\'s header', () => {
    expect(tableFit([{ id: 'a', leaves: 1 }, { id: 'b' }]).name).toBe('b');
  });

  it('leaves a table that sets none as it was: its tracks alone', () => {
    const fit = tableFit(COLUMNS.map((column) => ({ ...column, leaves: undefined })));
    expect(fit.steps).toBeUndefined();
    expect(Object.keys(fit.style)).toEqual(['--datum-table-columns']);
  });

  it('keeps within the widths the CSS has a step at', () => {
    const wide = tableFit([{ id: 'a', width: '90rem', rowHeader: true }, { id: 'b', width: '20rem', leaves: 2 }, { id: 'c', width: '20rem', leaves: 1 }]);
    expect(wide.steps).toBe(String(LAST_STEP));
    expect((wide.style as Record<string, string>)[`--datum-table-columns-${LAST_STEP}`]).toBe('90rem');
    expect(tableFit([{ id: 'a', width: '2rem', rowHeader: true }, { id: 'b', width: '2rem', leaves: 1 }]).steps).toBe(String(FIRST_STEP));
  });
});

describe('Table, columns that leave', () => {
  it('holds each value under its heading\'s name in the row\'s header too, and nothing for a record with none', () => {
    render(<Demo />);
    const first = screen.getAllByRole('rowheader')[0]!;
    expect([...first.querySelectorAll('.datum-table-value')].map((value) => value.textContent!.trim())).toEqual(['Kind: Report', 'Size: 1 204 kB', 'Updated: 2026-12-03']);
    const second = screen.getAllByRole('rowheader')[1]!;
    expect(second.textContent).not.toContain('Updated');
    // One width on a column's heading, its cells and its value: one step in the CSS draws one of the two.
    const grid = screen.getByRole('grid');
    expect([...grid.querySelectorAll('[data-column="date"]')].map((cell) => cell.getAttribute('data-below'))).toEqual(['40', '40', '40']);
    expect(grid).toHaveAttribute('data-below', '40 32 26');
    expect(grid).not.toHaveAttribute('aria-colcount');
  });

  it('is as it was where no column may leave', () => {
    render(<Demo columns={COLUMNS.map((column) => ({ ...column, leaves: undefined }))} />);
    const grid = screen.getByRole('grid');
    expect(grid).not.toHaveAttribute('data-below');
    expect(grid.querySelector('.datum-table-second, [data-below]')).toBeNull();
    expect(screen.getAllByRole('rowheader')[0]).toHaveTextContent(/^Brake test report$/);
  });

  it('gives the accessibility tree each value once, wide and narrow', () => {
    const style = narrowTo();
    render(<Demo />);
    const row = () => screen.getAllByRole('row')[1]!;
    expect(within(row()).getAllByRole('gridcell')).toHaveLength(4);
    expect(within(row()).getByRole('rowheader', { name: 'Brake test report' })).toBeInTheDocument();
    style.remove();
    narrowTo(40, 32, 26);
    expect(within(row()).getAllByRole('gridcell')).toHaveLength(1);
    expect(within(row()).getByRole('rowheader').querySelectorAll('.datum-table-value')).toHaveLength(3);
    expect(screen.getAllByRole('columnheader')).toHaveLength(2);
  });

  it('passes over the heading of a column that has left: ↑ goes to one that is there, though the sort is by the other', async () => {
    narrowTo(40);
    const user = userEvent.setup();
    render(<Demo />);
    await user.tab();
    await user.keyboard('{ArrowUp}');
    expect(screen.getByRole('button', { name: 'Identifier' })).toHaveFocus();
    await user.keyboard('{End}');
    expect(screen.getByRole('button', { name: 'Name' })).toHaveFocus();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('button', { name: 'Name' })).toHaveFocus();
  });

  it('goes to the sorted heading while its column is there', async () => {
    narrowTo();
    const user = userEvent.setup();
    render(<Demo />);
    await user.tab();
    await user.keyboard('{ArrowUp}');
    expect(screen.getByRole('button', { name: 'Updated' })).toHaveFocus();
  });

  it('F2 goes to the control that is there, in the cell or in the second line, and never to its twin', async () => {
    const style = narrowTo();
    const user = userEvent.setup();
    render(<Demo />);
    await user.tab();
    await user.keyboard('{F2}');
    expect(document.activeElement).toHaveTextContent('1 204 kB');
    expect(document.activeElement!.closest('.datum-table-second')).toBeNull();
    await user.keyboard('{ArrowRight}');
    expect(document.activeElement!.closest('.datum-table-second')).toBeNull();
    await user.keyboard('{Escape}');
    style.remove();
    narrowTo(40, 32);
    await user.keyboard('{F2}');
    expect(document.activeElement!.closest('.datum-table-second')).not.toBeNull();
    await user.keyboard('{Escape}');
    expect(screen.getAllByRole('row')[1]).toHaveFocus();
  });

  it('gives an empty table\'s Tab stop to a heading that never leaves', () => {
    render(<Demo rows={[]} columns={COLUMNS.map((column) => (column.id === 'id' ? { ...column, leaves: 4 } : column))} />);
    expect(screen.getByRole('button', { name: 'Name' })).toHaveAttribute('tabindex', '0');
    expect(screen.getByRole('button', { name: 'Identifier' })).toHaveAttribute('tabindex', '-1');
  });
});

describe('Table, scrolled sideways', () => {
  /** A pane of `room` px over columns of `width`, scrolled by `at`. The name's column is 150px wide. */
  function lay(pane: HTMLElement, room: number, width: number, at: number) {
    const rect = (left: number, wide: number) => ({ left, right: left + wide, width: wide, top: 0, bottom: 20, height: 20, x: left, y: 0, toJSON: () => ({}) }) as DOMRect;
    Object.defineProperty(pane, 'clientWidth', { value: room, configurable: true });
    Object.defineProperty(pane, 'offsetWidth', { value: room, configurable: true });
    pane.getBoundingClientRect = () => rect(0, room);
    pane.querySelector('thead')!.getBoundingClientRect = () => rect(-at, width);
    pane.querySelector('thead [data-pin]')!.getBoundingClientRect = () => rect(0, 150);
    act(() => { pane.scrollLeft = at === 0 ? 1 : 0; fireEvent.scroll(pane); });
    act(() => { pane.scrollLeft = at; fireEvent.scroll(pane); });
  }

  it('says which side the columns go on past the pane\'s edge, and that the name stays', () => {
    render(<div data-testid="pane" style={{ overflowX: 'auto' }}><Demo /></div>);
    const pane = screen.getByTestId('pane');
    const grid = screen.getByRole('grid');
    expect(grid).not.toHaveAttribute('data-more');
    lay(pane, 400, 600, 0);
    expect(grid).toHaveAttribute('data-more', 'end');
    expect(grid).toHaveAttribute('data-pinned');
    lay(pane, 400, 600, 100);
    expect(grid).toHaveAttribute('data-more', 'start end');
    lay(pane, 400, 600, 200);
    expect(grid).toHaveAttribute('data-more', 'start');
    lay(pane, 600, 600, 0);
    expect(grid).not.toHaveAttribute('data-more');
    expect(grid).not.toHaveAttribute('data-pinned');
  });

  it('lets the name scroll away where no other column has room beside it', () => {
    render(<div data-testid="pane" style={{ overflowX: 'auto' }}><Demo /></div>);
    lay(screen.getByTestId('pane'), 200, 600, 0);
    expect(screen.getByRole('grid')).toHaveAttribute('data-more', 'end');
    expect(screen.getByRole('grid')).not.toHaveAttribute('data-pinned');
  });
});
