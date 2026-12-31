import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef, useState, type Ref } from 'react';
import { Table, type TableColumn, type TableGroup, type TableHandle } from '../../index';
import { OVERSCAN } from '../../windowing';

// Rows in groups (#425, decisions/0095). Plain demonstration data.
type Unit = { id: string; text: string; verdict: string };
const GROUPS: TableGroup<Unit>[] = [
  { id: 'cov', heading: 'ATE_COV.2 Analysis of coverage', count: '2 of 4 decided', rows: [
    { id: 'c1', text: 'Every interface is named', verdict: 'Pass' },
    { id: 'c2', text: 'Each interface has a test', verdict: 'Pass' },
    { id: 'c3', text: 'The tests match the documentation', verdict: 'Not decided' },
    { id: 'c4', text: 'The analysis is complete', verdict: 'Not decided' },
  ] },
  { id: 'ind', heading: 'ATE_IND.2 Independent testing', count: '0 of 0 decided', rows: [] },
  { id: 'fun', heading: 'ATE_FUN.1 Functional testing', count: '1 of 2 decided', rows: [
    { id: 'f1', text: 'The plans say how each test is run', verdict: 'Pass' },
    { id: 'f2', text: 'The results agree', verdict: 'Not decided' },
  ] },
];
const COLUMNS: TableColumn<Unit>[] = [
  { id: 'id', header: 'Identifier', cell: (r) => r.id, width: '4rem', sortable: true },
  { id: 'text', header: 'Work unit', cell: (r) => r.text, rowHeader: true },
  { id: 'verdict', header: 'Verdict', cell: (r) => r.verdict },
];

function Demo({ start = 'c2', groups = GROUPS, onSelect, onAction, handle, sortable = false }: {
  start?: string | null; groups?: TableGroup<Unit>[]; onSelect?: (id: string) => void; onAction?: (id: string) => void;
  handle?: Ref<TableHandle<string>>; sortable?: boolean;
}) {
  const [selected, setSelected] = useState<string | null>(start);
  return (
    <Table ref={handle} label="Work units" columns={COLUMNS} groups={groups} getRowId={(r) => r.id} selected={selected}
      onSelect={(id) => { setSelected(id); onSelect?.(id); }} onAction={onAction} actionHint={onAction ? 'Enter opens the work unit' : undefined}
      sort={sortable ? { column: 'id', direction: 'ascending' } : null} onSortChange={sortable ? () => {} : undefined} />
  );
}

const row = (name: RegExp) => screen.getByRole('row', { name });
const selectedIds = () => screen.getAllByRole('row').filter((r) => r.getAttribute('aria-selected') === 'true').map((r) => r.dataset.id);
const stops = () => [...screen.getByRole('grid').querySelectorAll<HTMLElement>('[tabindex]')].filter((el) => el.tabIndex === 0);

describe('Table, rows in groups', () => {
  it('is one grid with one heading row, and a row group per group, named by its heading and count', () => {
    render(<Demo />);
    const grid = screen.getByRole('grid', { name: 'Work units' });
    expect(within(grid).getAllByRole('columnheader')).toHaveLength(3);
    const bodies = within(grid).getAllByRole('rowgroup').slice(1);
    expect(bodies.map((body) => body.tagName)).toEqual(['TBODY', 'TBODY', 'TBODY']);
    expect(screen.getByRole('rowgroup', { name: 'ATE_COV.2 Analysis of coverage 2 of 4 decided' })).toBe(bodies[0]);
    expect(within(bodies[0]!).getAllByRole('row')).toHaveLength(5);
    // A group with no records is kept, as its heading alone.
    expect(screen.getByRole('rowgroup', { name: 'ATE_IND.2 Independent testing 0 of 0 decided' })).toBe(bodies[1]);
    expect(within(bodies[1]!).getAllByRole('row')).toHaveLength(1);
  });

  it('draws a group as a row with one row header across the columns, its heading and count apart, never selected', () => {
    render(<Demo />);
    const group = row(/^ATE_COV\.2/);
    expect(group).toHaveClass('datum-table-row', 'datum-table-group');
    expect(group).not.toHaveAttribute('aria-selected');
    expect(group).toHaveAttribute('tabindex', '-1');
    const cells = [...group.children];
    expect(cells).toHaveLength(1);
    expect(cells[0]).toBe(within(group).getByRole('rowheader'));
    expect(cells[0]).toHaveAttribute('aria-colspan', '3');
    expect(cells[0]).toHaveAttribute('scope', 'rowgroup');
    // A real space between the two, so the row reads with them apart.
    expect(group.textContent).toBe('ATE_COV.2 Analysis of coverage 2 of 4 decided');
    expect(group).toHaveAccessibleName('ATE_COV.2 Analysis of coverage 2 of 4 decided');
  });

  it('leaves the count out when there is none', () => {
    render(<Demo groups={[{ id: 'g', heading: 'Group', rows: [] }]} start={null} />);
    expect(row(/^Group$/).querySelector('.datum-table-group-count')).toBeNull();
    expect(row(/^Group$/).textContent).toBe('Group');
  });

  it('has one Tab stop: the selected record', async () => {
    const user = userEvent.setup();
    render(<><Demo /><button type="button">After</button></>);
    expect(stops()).toEqual([row(/^c2/)]);
    await user.tab();
    expect(row(/^c2/)).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'After' })).toHaveFocus();
  });

  it('with nothing selected, the Tab stop is the first row, which is the first group\'s', async () => {
    const user = userEvent.setup();
    render(<Demo start={null} />);
    expect(stops()).toEqual([row(/^ATE_COV\.2/)]);
    await user.tab();
    expect(row(/^ATE_COV\.2/)).toHaveFocus();
    expect(selectedIds()).toEqual([]);
  });

  it('moves through every group with the arrows: a group\'s row takes the focus and leaves the selection where it was', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(<Demo start="c4" onSelect={onSelect} />);
    await user.tab();
    await user.keyboard('{ArrowDown}');
    // The empty group's row is reached.
    expect(row(/^ATE_IND\.2/)).toHaveFocus();
    expect(selectedIds()).toEqual(['c4']);
    expect(onSelect).not.toHaveBeenCalled();
    // While the focus is on it, it is the Tab stop, so Tab leaves from there.
    expect(stops()).toEqual([row(/^ATE_IND\.2/)]);
    await user.keyboard('{ArrowDown}');
    expect(row(/^ATE_FUN\.1/)).toHaveFocus();
    expect(selectedIds()).toEqual(['c4']);
    await user.keyboard('{ArrowDown}');
    expect(row(/^f1/)).toHaveFocus();
    expect(selectedIds()).toEqual(['f1']);
    await user.keyboard('{ArrowUp}{ArrowUp}{ArrowUp}');
    expect(row(/^c4/)).toHaveFocus();
    expect(selectedIds()).toEqual(['c4']);
    expect(onSelect.mock.calls.map(([id]) => id)).toEqual(['f1', 'c4']);
  });

  it('goes to the first and the last row of any kind with Home and End, and by a screenful with PageUp and PageDown', async () => {
    const user = userEvent.setup();
    render(<Demo />);
    await user.tab();
    await user.keyboard('{Home}');
    expect(row(/^ATE_COV\.2/)).toHaveFocus();
    expect(selectedIds()).toEqual(['c2']);
    await user.keyboard('{End}');
    expect(row(/^f2/)).toHaveFocus();
    expect(selectedIds()).toEqual(['f2']);
    await user.keyboard('{Control>}{Home}{/Control}');
    expect(row(/^ATE_COV\.2/)).toHaveFocus();
    // jsdom lays nothing out, so a screenful is every row: the ends.
    await user.keyboard('{PageDown}');
    expect(row(/^f2/)).toHaveFocus();
    await user.keyboard('{PageUp}');
    expect(row(/^ATE_COV\.2/)).toHaveFocus();
    expect(selectedIds()).toEqual(['f2']);
  });

  it('ends on the row of a last group that is empty', async () => {
    const user = userEvent.setup();
    render(<Demo groups={[...GROUPS, { id: 'last', heading: 'ATE_VAN.1 Vulnerability survey', count: 'None', rows: [] }]} />);
    await user.tab();
    await user.keyboard('{End}');
    expect(row(/^ATE_VAN\.1/)).toHaveFocus();
    expect(selectedIds()).toEqual(['c2']);
  });

  it('does nothing on Space and Enter on a group\'s row, and lets neither go further', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    const onAction = vi.fn();
    const submitted = vi.fn((event: { preventDefault: () => void }) => event.preventDefault());
    render(<form onSubmit={submitted}><Demo onSelect={onSelect} onAction={onAction} /><button type="submit">Save</button></form>);
    await user.tab();
    await user.keyboard('{Home}');
    const group = row(/^ATE_COV\.2/);
    expect(group).toHaveFocus();
    expect(fireEvent.keyDown(group, { key: ' ' })).toBe(false);
    expect(fireEvent.keyDown(group, { key: 'Enter' })).toBe(false);
    await user.keyboard(' {Enter}');
    fireEvent.click(group);
    fireEvent.doubleClick(group);
    expect(onSelect).not.toHaveBeenCalled();
    expect(onAction).not.toHaveBeenCalled();
    expect(submitted).not.toHaveBeenCalled();
    expect(selectedIds()).toEqual(['c2']);
    // On a record they do what they did.
    await user.keyboard('{ArrowDown}{Enter}');
    expect(onAction).toHaveBeenCalledWith('c1');
  });

  it('goes up from the first group\'s row to the headings, and down again to the Tab stop', async () => {
    const user = userEvent.setup();
    render(<Demo sortable />);
    await user.tab();
    await user.keyboard('{Home}{ArrowUp}');
    expect(screen.getByRole('button', { name: 'Identifier' })).toHaveFocus();
    await user.keyboard('{ArrowDown}');
    expect(row(/^c2/)).toHaveFocus();
  });

  it('selects a record on a click, in any group', async () => {
    const user = userEvent.setup();
    render(<Demo />);
    await user.click(row(/^f1/));
    expect(selectedIds()).toEqual(['f1']);
  });

  it('gives the Tab stop back to the selection when the focus leaves a group\'s row', async () => {
    const user = userEvent.setup();
    render(<><Demo /><button type="button">After</button></>);
    await user.tab();
    await user.keyboard('{Home}');
    await user.tab();
    expect(screen.getByRole('button', { name: 'After' })).toHaveFocus();
    expect(stops()).toEqual([row(/^c2/)]);
  });

  it('moves the focus to the nearest row that remains when new data removes the focused group', () => {
    const props = { label: 'Work units', columns: COLUMNS, getRowId: (r: Unit) => r.id, selected: null, onSelect: () => {} };
    const { rerender } = render(<Table {...props} groups={GROUPS} />);
    act(() => row(/^ATE_IND\.2/).focus());
    rerender(<Table {...props} groups={GROUPS.filter((group) => group.id !== 'ind')} />);
    expect(row(/^ATE_FUN\.1/)).toHaveFocus();
  });

  it('shows the empty row when there are no groups at all', () => {
    render(<Table label="Work units" columns={COLUMNS} groups={[]} getRowId={(r) => r.id} selected={null} onSelect={() => {}} emptyLabel="No work units" />);
    expect(screen.getByRole('row', { name: 'No work units' })).toHaveAttribute('tabindex', '0');
  });

  it('scrolls a record of any group into view on request, without moving focus or selection', () => {
    const scrolled = vi.fn();
    const original = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = scrolled;
    try {
      const handle = createRef<TableHandle<string>>();
      render(<Demo handle={handle} />);
      act(() => handle.current!.scrollToRow('f2'));
      expect(scrolled.mock.contexts.at(-1)).toBe(row(/^f2/));
      expect(scrolled).toHaveBeenLastCalledWith({ block: 'nearest', inline: 'nearest' });
      expect(selectedIds()).toEqual(['c2']);
      expect(document.body).toHaveFocus();
    } finally {
      Element.prototype.scrollIntoView = original;
    }
  });
});

// jsdom lays nothing out: the view is the window's height, every row the first guess, 32px.
const VIEW_ROWS = Math.floor(window.innerHeight / 32) + 1;
/** 30 groups of 20 records, and one with none after the tenth: 631 rows with the groups' own. */
const MANY: TableGroup<Unit>[] = Array.from({ length: 30 }, (_, g) => ({
  id: `g${g}`, heading: `Group ${g + 1}`, count: '0 of 20 decided',
  rows: Array.from({ length: 20 }, (_, r) => ({ id: `g${g}r${r}`, text: `Unit ${g + 1}.${r + 1}`, verdict: 'Not decided' })),
}));
MANY.splice(10, 0, { id: 'none', heading: 'Group with none', count: '0 of 0 decided', rows: [] });
const TOTAL = 31 + 600;
/** Where a row is among every row, counting the heading row, as aria-rowindex says it. */
const rowIndexOf = (group: number, record?: number) => 2 + group * 21 + (group > 10 ? -20 : 0) + (record === undefined ? 0 : record + 1);

const atRow = (element: HTMLElement, at: number) => {
  element.getBoundingClientRect = () => ({ top: -at * 32, bottom: 0, left: 0, right: 0, width: 0, height: 0, x: 0, y: -at * 32, toJSON: () => ({}) });
  act(() => { fireEvent.scroll(window); });
};

describe('Table, rows in groups, windowed', () => {
  it('renders the rows in view in their groups, and one hidden body for the groups left out', () => {
    const { container } = render(<Demo groups={MANY} start={null} />);
    const grid = screen.getByRole('grid');
    expect(grid).toHaveAttribute('aria-rowcount', String(TOTAL + 1));
    const rows = screen.getAllByRole('row');
    expect(rows).toHaveLength(1 + VIEW_ROWS + OVERSCAN);
    expect(rows[1]).toBe(row(/^Group 1 /));
    expect(rows[1]).toHaveAttribute('aria-rowindex', '2');
    expect(rows[2]).toHaveAttribute('aria-rowindex', '3');
    // The group cut by the end of the view has a spacer of its own; the groups after it are one hidden body.
    const shown = VIEW_ROWS + OVERSCAN;
    const groupsShown = Math.ceil(shown / 21);
    expect(screen.getAllByRole('rowgroup')).toHaveLength(1 + groupsShown);
    const bodies = [...container.querySelectorAll('tbody')];
    expect(bodies).toHaveLength(groupsShown + 1);
    const rest = bodies.at(-1)!;
    expect(rest).toHaveAttribute('aria-hidden', 'true');
    expect(rest.children).toHaveLength(1);
    const sizes = [...container.querySelectorAll<HTMLElement>('.datum-table-spacer')].map((spacer) => parseFloat(spacer.style.getPropertyValue('--datum-table-spacer-size')));
    expect(sizes.reduce((sum, size) => sum + size, 0)).toBe((TOTAL - shown) * 32);
    expect(container.querySelectorAll('.datum-table-spacer:not([aria-hidden="true"])')).toHaveLength(0);
  });

  it('keeps the row of the group in view in the page, though it is far above: it is the one that sticks', () => {
    const groups = [{ ...MANY[0]!, rows: Array.from({ length: 400 }, (_, r) => ({ id: `long${r}`, text: `Unit ${r + 1}`, verdict: 'Not decided' })) }, ...MANY.slice(1)];
    render(<Demo groups={groups} start={null} />);
    atRow(screen.getByRole('grid'), 200);
    const rows = screen.getAllByRole('row');
    // The heading row, the group's row, then the rows from 10 above the view.
    expect(rows[1]).toBe(row(/^Group 1 /));
    expect(rows[1]).toHaveAttribute('aria-rowindex', '2');
    expect(rows[2]).toHaveAttribute('aria-rowindex', String(2 + 200 - OVERSCAN));
    expect(rows[1]!.nextElementSibling).toHaveClass('datum-table-spacer');
    expect(rows[1]!.closest('tbody')).toBe(rows[2]!.closest('tbody'));
  });

  it('reaches rows that are not rendered: End, Home, and a group\'s row on the way', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(<><Demo groups={MANY} start={null} onSelect={onSelect} /><button type="button">After</button></>);
    await user.tab();
    expect(row(/^Group 1 /)).toHaveFocus();
    await user.keyboard('{End}');
    const last = row(/^g29r19/);
    expect(last).toHaveFocus();
    expect(last).toHaveAttribute('aria-rowindex', String(TOTAL + 1));
    expect(last).toHaveAttribute('aria-selected', 'true');
    // Its group's row is in the page with it, in the same body.
    expect(within(last.closest('tbody')!).getByRole('row', { name: /^Group 30 / })).toHaveAttribute('aria-rowindex', String(rowIndexOf(30)));
    await user.keyboard('{Home}');
    expect(row(/^Group 1 /)).toHaveFocus();
    expect(onSelect.mock.calls.map(([id]) => id)).toEqual(['g29r19']);
    // The selection is out of view; once the focus leaves it is the Tab stop again, and so in the page.
    await user.tab();
    expect(screen.getByRole('button', { name: 'After' })).toHaveFocus();
    expect(stops()).toEqual([row(/^g29r19/)]);
    expect(row(/^Group 1 /)).toBeInTheDocument();
    await user.tab({ shift: true });
    await user.keyboard('{ArrowUp}{ArrowUp}');
    expect(row(/^g29r17/)).toHaveFocus();
  });

  it('scrolls a record that is not rendered into view on request, with its group\'s row', () => {
    // What the row's body held as the row was scrolled to: jsdom scrolls nothing, so the row goes again after.
    const scrolled = vi.fn(function (this: HTMLElement) { return [...this.closest('tbody')!.children].map((child) => child.getAttribute('aria-rowindex')); });
    const original = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = scrolled;
    try {
      const handle = createRef<TableHandle<string>>();
      render(<Demo groups={MANY} start={null} handle={handle} />);
      expect(screen.queryByRole('row', { name: /^g20r5/ })).toBeNull();
      act(() => handle.current!.scrollToRow('g20r5'));
      expect(scrolled.mock.contexts.at(-1)).toHaveAttribute('aria-rowindex', String(rowIndexOf(21, 5)));
      // Its group's row, a spacer for the records between, the record, a spacer for the rest.
      expect(scrolled.mock.results.at(-1)!.value).toEqual([String(rowIndexOf(21)), null, String(rowIndexOf(21, 5)), null]);
    } finally {
      Element.prototype.scrollIntoView = original;
    }
  });

  it('renders every row with windowFrom at Infinity', () => {
    render(<Table label="Work units" columns={COLUMNS} groups={MANY} getRowId={(r) => r.id} selected={null} onSelect={() => {}} windowFrom={Infinity} />);
    expect(screen.getAllByRole('row')).toHaveLength(TOTAL + 1);
    expect(screen.getAllByRole('rowgroup')).toHaveLength(32);
    expect(screen.getByRole('grid')).not.toHaveAttribute('aria-rowcount');
  });
});

describe('Table, a record that goes to another group', () => {
  const moved = (): TableGroup<Unit>[] => [
    { ...GROUPS[0]!, rows: GROUPS[0]!.rows.filter((r) => r.id !== 'c3') },
    GROUPS[1]!,
    { ...GROUPS[2]!, rows: [...GROUPS[2]!.rows, GROUPS[0]!.rows[2]!] },
  ];

  it('keeps the focus, in the group it went to', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<Demo />);
    await user.tab();
    await user.keyboard('{ArrowDown}');
    expect(row(/The tests match/)).toHaveFocus();
    rerender(<Demo groups={moved()} />);
    expect(row(/The tests match/)).toHaveFocus();
    expect(row(/The tests match/).closest('tbody')).toBe(screen.getByRole('rowgroup', { name: /^ATE_FUN\.1/ }));
    expect(stops()).toEqual([row(/The tests match/)]);
  });

  it('keeps the focus when its group gets another id', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<Demo />);
    await user.tab();
    await user.keyboard('{ArrowDown}');
    rerender(<Demo groups={GROUPS.map((group, i) => (i === 0 ? { ...group, id: 'renamed' } : group))} />);
    expect(row(/The tests match/)).toHaveFocus();
  });

  it('keeps the focus when the groups go and the records stay', async () => {
    const user = userEvent.setup();
    const columns = [{ id: 'text', header: 'Work unit', cell: (r: Unit) => r.text, rowHeader: true }];
    const common = { label: 'Units', columns, getRowId: (r: Unit) => r.id, selected: 'c3', onSelect: () => {}, emptyLabel: 'None' };
    const { rerender } = render(<Table {...common} groups={GROUPS} />);
    await user.tab();
    expect(row(/The tests match/)).toHaveFocus();
    rerender(<Table {...common} rows={GROUPS.flatMap((group) => [...group.rows])} />);
    expect(row(/The tests match/)).toHaveFocus();
  });

  it('takes no focus when the table did not have it', () => {
    const { rerender } = render(<Demo start="c3" />);
    rerender(<Demo start="c3" groups={moved()} />);
    expect(document.body).toHaveFocus();
  });
});
