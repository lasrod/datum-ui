import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef, useState, type Ref } from 'react';
import { Table, Tree, type TableColumn, type TableHandle, type TreeHandle, type TreeNode } from './index';
import { OVERSCAN, rowAt, rowOffsets, typicalHeight, WINDOW_FROM, windowRange, windowSlices } from './windowing';

describe('windowing maths', () => {
  const offsets = rowOffsets(5, (i) => (i === 2 ? 50 : 20));

  it('lays rows end to end from their heights', () => {
    expect([...offsets]).toEqual([0, 20, 40, 90, 110, 130]);
  });

  it('finds the row that holds a point, and the end past the last', () => {
    expect(rowAt(offsets, -5)).toBe(0);
    expect(rowAt(offsets, 0)).toBe(0);
    expect(rowAt(offsets, 19.9)).toBe(0);
    expect(rowAt(offsets, 20)).toBe(1);
    expect(rowAt(offsets, 89)).toBe(2);
    expect(rowAt(offsets, 130)).toBe(5);
  });

  it('takes the rows in view and the overscan, inside the list', () => {
    expect(windowRange(offsets, 45, 95, 0)).toEqual({ start: 2, end: 4 });
    expect(windowRange(offsets, 45, 95, 1)).toEqual({ start: 1, end: 5 });
    expect(windowRange(offsets, 45, 95, 10)).toEqual({ start: 0, end: 5 });
    // A list below the view renders its first rows; one above it, its last.
    expect(windowRange(offsets, -500, -400, 0)).toEqual({ start: 0, end: 1 });
    expect(windowRange(offsets, 400, 500, 1)).toEqual({ start: 3, end: 5 });
    expect(windowRange(rowOffsets(0, () => 20), 0, 100, 1)).toEqual({ start: 0, end: 0 });
  });

  it('cuts the list into runs of rows and gaps, keeping rows outside the range', () => {
    expect(windowSlices(100, { start: 40, end: 60 }, [])).toEqual([
      { kind: 'gap', start: 0, end: 40 }, { kind: 'rows', start: 40, end: 60 }, { kind: 'gap', start: 60, end: 100 },
    ]);
    expect(windowSlices(100, { start: 40, end: 60 }, [99, 5, 50])).toEqual([
      { kind: 'gap', start: 0, end: 5 }, { kind: 'rows', start: 5, end: 6 }, { kind: 'gap', start: 6, end: 40 },
      { kind: 'rows', start: 40, end: 60 }, { kind: 'gap', start: 60, end: 99 }, { kind: 'rows', start: 99, end: 100 },
    ]);
    // A kept row next to the range joins it; no gap of nothing.
    expect(windowSlices(100, { start: 0, end: 20 }, [20])).toEqual([{ kind: 'rows', start: 0, end: 21 }, { kind: 'gap', start: 21, end: 100 }]);
    expect(windowSlices(3, { start: 0, end: 3 }, [1, 7, -1])).toEqual([{ kind: 'rows', start: 0, end: 3 }]);
  });

  it('takes the usual height from the most common, whatever wraps or carries a rule', () => {
    expect(typicalHeight([24, 24, 48, 24, 72])).toBe(24);
    expect(typicalHeight([24, 25, 25, 25, 48])).toBe(25);
    expect(typicalHeight([32, 48])).toBe(32);
    expect(typicalHeight([])).toBe(0);
  });
});

// jsdom lays nothing out: the view is the window's height, every row the first guess, 32px, and
// the row that starts at the view's bottom edge counts as in it.
const VIEW_ROWS = Math.floor(window.innerHeight / 32) + 1;

/** 10 branches of 99 leaves, all open: 1,000 rows. Plain generated names. */
const BIG: TreeNode<string>[] = Array.from({ length: 10 }, (_, b) => ({
  value: `b${b}`, label: `Branch ${b + 1}`,
  children: Array.from({ length: 99 }, (_, l) => ({ value: `b${b}l${l}`, label: `Item ${b + 1}.${l + 1}` })),
}));
const ALL_OPEN = new Set(BIG.map((node) => node.value));

function BigTree({ start = 'b0', nodes = BIG, handle }: { start?: string | null; nodes?: TreeNode<string>[]; handle?: Ref<TreeHandle<string>> }) {
  const [selected, setSelected] = useState<string | null>(start);
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(ALL_OPEN);
  return <Tree ref={handle} label="Big" nodes={nodes} selected={selected} onSelect={setSelected} expanded={expanded} onExpandedChange={setExpanded} />;
}

const items = () => screen.getAllByRole('treeitem');
const spacers = (container: HTMLElement) => [...container.querySelectorAll<HTMLElement>('.datum-list-spacer')];

describe('Tree, windowed', () => {
  it('renders every row of a tree up to the threshold, as before', () => {
    const nodes: TreeNode<string>[] = Array.from({ length: WINDOW_FROM }, (_, i) => ({ value: `n${i}`, label: `Node ${i + 1}` }));
    const { container } = render(<Tree label="Small" nodes={nodes} selected={null} onSelect={() => {}} expanded={new Set<string>()} onExpandedChange={() => {}} />);
    expect(items()).toHaveLength(WINDOW_FROM);
    expect(spacers(container)).toHaveLength(0);
    expect(screen.getByRole('tree')).not.toHaveAttribute('data-windowed');
  });

  it('renders only the rows in view and the overscan, and a hidden spacer for the rest', () => {
    const { container } = render(<BigTree />);
    expect(screen.getByRole('tree')).toHaveAttribute('data-windowed');
    expect(items()).toHaveLength(VIEW_ROWS + OVERSCAN);
    const [spacer] = spacers(container);
    expect(spacer).toHaveAttribute('aria-hidden', 'true');
    expect(spacer!.style.getPropertyValue('--datum-list-spacer-size')).toBe(`${(1000 - VIEW_ROWS - OVERSCAN) * 32}px`);
    // Each rendered row still says where it is in the whole tree.
    const second = screen.getByRole('treeitem', { name: 'Item 1.1' });
    expect(second).toHaveAttribute('aria-level', '2');
    expect(second).toHaveAttribute('aria-posinset', '1');
    expect(second).toHaveAttribute('aria-setsize', '99');
  });

  it('moves to rows that are not rendered: End, Home, typing a name, and back', async () => {
    const user = userEvent.setup();
    render(<BigTree />);
    await user.tab();
    await user.keyboard('{End}');
    const last = screen.getByRole('treeitem', { name: 'Item 10.99' });
    expect(last).toHaveFocus();
    expect(last).toHaveAttribute('aria-selected', 'true');
    expect(last).toHaveAttribute('aria-posinset', '99');
    await user.keyboard('{Home}');
    expect(screen.getByRole('treeitem', { name: 'Branch 1' })).toHaveFocus();
    // "Branch 6" is 500 rows on, far out of view.
    await user.keyboard('b');
    await user.keyboard('{ArrowDown}');
    await new Promise((done) => setTimeout(done, 600));
    await user.keyboard('bbbb');
    expect(screen.getByRole('treeitem', { name: 'Branch 6' })).toHaveFocus();
    await user.keyboard('{ArrowLeft}');
    expect(screen.getByRole('treeitem', { name: 'Branch 6' })).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByRole('treeitem', { name: 'Branch 6' })).toHaveFocus();
    await user.keyboard('{ArrowRight}{ArrowRight}');
    expect(screen.getByRole('treeitem', { name: 'Item 6.1' })).toHaveFocus();
  });

  it('keeps the focused row in the page when the view moves away, and an arrow key continues from it', async () => {
    const user = userEvent.setup();
    const { container } = render(<BigTree />);
    await user.tab();
    await user.keyboard('{ArrowDown}');
    const focused = screen.getByRole('treeitem', { name: 'Item 1.1' });
    expect(focused).toHaveFocus();
    // Scroll 600 rows down: the list's top is far above the view.
    const tree = screen.getByRole('tree');
    tree.getBoundingClientRect = () => ({ top: -600 * 32, bottom: 0, left: 0, right: 0, width: 0, height: 0, x: 0, y: -600 * 32, toJSON: () => ({}) });
    act(() => { fireEvent.scroll(window); });
    expect(screen.getByRole('treeitem', { name: 'Item 7.6' })).toBeInTheDocument();
    expect(focused).toBeInTheDocument();
    expect(focused).toHaveFocus();
    expect(spacers(container).length).toBe(3);
    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('treeitem', { name: 'Item 1.2' })).toHaveFocus();
  });

  it('keeps the Tab stop, a selection out of view, in the page', async () => {
    const user = userEvent.setup();
    render(<><button type="button">Before</button><BigTree start="b9l50" /></>);
    const stop = screen.getByRole('treeitem', { name: 'Item 10.51' });
    expect(stop.tabIndex).toBe(0);
    screen.getByRole('button', { name: 'Before' }).focus();
    await user.tab();
    expect(stop).toHaveFocus();
  });

  it('scrolls a row that is not rendered into view on request, without moving focus or selection', () => {
    const scrolled = vi.fn();
    const original = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = scrolled;
    try {
      const handle = createRef<TreeHandle<string>>();
      render(<BigTree handle={handle} />);
      expect(screen.queryByRole('treeitem', { name: 'Item 9.9' })).not.toBeInTheDocument();
      act(() => handle.current!.scrollToRow('b8l8'));
      // The row is rendered to be scrolled to. jsdom does not scroll, so the view leaves it out again.
      const row = scrolled.mock.contexts.at(-1) as HTMLElement;
      expect(scrolled).toHaveBeenCalledWith({ block: 'nearest', inline: 'nearest' });
      expect(row).toHaveTextContent('Item 9.9');
      expect(row).toHaveAttribute('aria-selected', 'false');
      expect(document.activeElement).toBe(document.body);
    } finally {
      Element.prototype.scrollIntoView = original;
    }
  });

  it('keeps a row and its focus when an edit renames it', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<BigTree />);
    await user.tab();
    await user.keyboard('{End}');
    const renamed = BIG.map((branch, b) => (b === 9 ? { ...branch, children: branch.children!.map((leaf, l) => (l === 98 ? { ...leaf, label: 'Renamed' } : leaf)) } : branch));
    rerender(<BigTree nodes={renamed} />);
    expect(screen.getByRole('treeitem', { name: 'Renamed' })).toHaveFocus();
  });
});

type Record = { id: string; name: string };
const RECORDS: Record[] = Array.from({ length: 500 }, (_, i) => ({ id: `r${i}`, name: `Record ${i + 1}` }));
const COLUMNS: TableColumn<Record>[] = [{ id: 'name', header: 'Name', cell: (r) => r.name, rowHeader: true, sortable: true }];

function BigTable({ rows = RECORDS, handle }: { rows?: Record[]; handle?: Ref<TableHandle<string>> }) {
  const [selected, setSelected] = useState<string | null>('r0');
  return <Table ref={handle} label="Records" columns={COLUMNS} rows={rows} getRowId={(r) => r.id} selected={selected} onSelect={setSelected}
    sort={{ column: 'name', direction: 'ascending' }} onSortChange={() => {}} />;
}

describe('Table, windowed', () => {
  it('renders every row up to the threshold, without row counts', () => {
    render(<BigTable rows={RECORDS.slice(0, WINDOW_FROM)} />);
    expect(screen.getAllByRole('row')).toHaveLength(WINDOW_FROM + 1);
    expect(screen.getByRole('grid')).not.toHaveAttribute('aria-rowcount');
  });

  it('renders the rows in view, and says the size of the whole and where each row is', () => {
    const { container } = render(<BigTable />);
    const grid = screen.getByRole('grid');
    expect(grid).toHaveAttribute('aria-rowcount', '501');
    const rows = screen.getAllByRole('row');
    expect(rows).toHaveLength(1 + VIEW_ROWS + OVERSCAN);
    expect(rows[0]).toHaveAttribute('aria-rowindex', '1');
    expect(rows[1]).toHaveAttribute('aria-rowindex', '2');
    const spacer = container.querySelector<HTMLElement>('tbody .datum-table-spacer')!;
    expect(spacer).toHaveAttribute('aria-hidden', 'true');
    expect(spacer.style.getPropertyValue('--datum-table-spacer-size')).toBe(`${(500 - VIEW_ROWS - OVERSCAN) * 32}px`);
  });

  it('reaches the last row and back, and the headings from the first', async () => {
    const user = userEvent.setup();
    render(<BigTable />);
    await user.tab();
    await user.keyboard('{End}');
    const last = screen.getByRole('row', { name: 'Record 500' });
    expect(last).toHaveFocus();
    expect(last).toHaveAttribute('aria-rowindex', '501');
    expect(last).toHaveAttribute('aria-selected', 'true');
    await user.keyboard('{Control>}{Home}{/Control}');
    expect(screen.getByRole('row', { name: 'Record 1' })).toHaveFocus();
    await user.keyboard('{ArrowUp}');
    expect(screen.getByRole('button', { name: 'Name' })).toHaveFocus();
    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('row', { name: 'Record 1' })).toHaveFocus();
  });

  it('scrolls a row that is not rendered into view on request', () => {
    const scrolled = vi.fn();
    const original = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = scrolled;
    try {
      const handle = createRef<TableHandle<string>>();
      render(<BigTable handle={handle} />);
      act(() => handle.current!.scrollToRow('r400'));
      expect(scrolled.mock.contexts.at(-1)).toHaveAttribute('aria-rowindex', '402');
    } finally {
      Element.prototype.scrollIntoView = original;
    }
  });
});
