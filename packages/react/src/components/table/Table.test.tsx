import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useEffect, useState } from 'react';
import { Button, DatumRoot, Dialog, ExternalLink, Table, tableColumns, Toggletip, type TableColumn, type TableHandle, type TableSort } from '../../index';

type Row = { id: string; ident: string; name: string; size: number };
const ROWS: Row[] = [
  { id: 'a', ident: 'E1', name: 'Brake test report', size: 412 },
  { id: 'b', ident: 'E2', name: 'Hazard log', size: 96 },
  { id: 'c', ident: 'E3', name: 'Code review record', size: 18 },
];
const COLUMNS: TableColumn<Row>[] = [
  { id: 'ident', header: 'ID', cell: (r) => r.ident, width: '4rem', sortable: true },
  { id: 'name', header: 'Name', cell: (r) => r.name, share: 2, rowHeader: true, sortable: true },
  { id: 'kind', header: 'Kind', cell: () => 'Report' },
  { id: 'size', header: 'Size', cell: (r) => String(r.size), width: '5rem', align: 'end', sortable: true },
];

function Demo({ start = 'a', rows = ROWS, onAction, onSort }: {
  start?: string | null; rows?: Row[]; onAction?: (id: string) => void; onSort?: (sort: TableSort) => void;
}) {
  const [selected, setSelected] = useState<string | null>(start);
  const [sort, setSort] = useState<TableSort | null>({ column: 'ident', direction: 'ascending' });
  const sorted = [...rows].sort((x, y) => {
    const key = (sort?.column ?? 'ident') as keyof Row;
    const sign = sort?.direction === 'descending' ? -1 : 1;
    return sign * String(x[key]).localeCompare(String(y[key]), undefined, { numeric: true });
  });
  return (
    <Table label="Evidence" columns={COLUMNS} rows={sorted} getRowId={(r) => r.id} selected={selected} onSelect={setSelected}
      sort={sort} onSortChange={(next) => { setSort(next); onSort?.(next); }} onAction={onAction}
      actionHint={onAction ? 'Enter shows the evidence' : undefined} emptyLabel="No evidence yet" />
  );
}

const row = (name: RegExp) => screen.getByRole('row', { name });
const heading = (name: string) => screen.getByRole('columnheader', { name: new RegExp(`^${name}`) });

describe('Table', () => {
  it('builds its column tracks from widths and shares', () => {
    expect(tableColumns([{ width: '4rem' }, { share: 2 }, {}, { share: 1, minWidth: '8rem' }]))
      .toBe('4rem minmax(6rem, 2fr) minmax(6rem, 1fr) minmax(8rem, 1fr)');
  });

  it('exposes a grid with headings, a row header and one Tab stop', async () => {
    const user = userEvent.setup();
    render(<Demo />);
    const grid = screen.getByRole('grid', { name: 'Evidence' });
    expect(within(grid).getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['ID', 'Name', 'Kind', 'Size']);
    expect(screen.getAllByRole('rowheader').map((h) => h.textContent)).toEqual(['Brake test report', 'Hazard log', 'Code review record']);
    expect(heading('ID')).toHaveAttribute('aria-sort', 'ascending');
    expect(heading('Name')).toHaveAttribute('aria-sort', 'none');
    expect(heading('Kind')).not.toHaveAttribute('aria-sort');
    expect(within(heading('Kind')).queryByRole('button')).toBeNull();
    const rows = screen.getAllByRole('row').slice(1);
    expect(rows.map((r) => r.getAttribute('aria-selected'))).toEqual(['true', 'false', 'false']);
    const stops = [...grid.querySelectorAll<HTMLElement>('[tabindex]')].filter((el) => el.tabIndex === 0);
    expect(stops).toHaveLength(1);
    await user.tab();
    expect(row(/E1/)).toHaveFocus();
    await user.tab();
    expect(grid).not.toContainElement(document.activeElement as HTMLElement);
  });

  it('moves and selects with the arrows, without wrapping, and goes to the ends', async () => {
    const user = userEvent.setup();
    render(<Demo />);
    await user.tab();
    await user.keyboard('{ArrowDown}');
    expect(row(/E2/)).toHaveFocus();
    expect(row(/E2/)).toHaveAttribute('aria-selected', 'true');
    await user.keyboard('{End}');
    expect(row(/E3/)).toHaveFocus();
    await user.keyboard('{ArrowDown}');
    expect(row(/E3/)).toHaveFocus();
    await user.keyboard('{Home}');
    expect(row(/E1/)).toHaveAttribute('aria-selected', 'true');
    await user.keyboard('{Control>}{End}{/Control}');
    expect(row(/E3/)).toHaveFocus();
  });

  it('goes up from the first row to the sorted heading, along the sortable ones, and back down', async () => {
    const user = userEvent.setup();
    render(<Demo />);
    await user.tab();
    await user.keyboard('{ArrowUp}');
    const id = within(heading('ID')).getByRole('button');
    expect(id).toHaveFocus();
    expect(row(/E1/)).toHaveAttribute('aria-selected', 'true');
    await user.keyboard('{ArrowRight}');
    expect(within(heading('Name')).getByRole('button')).toHaveFocus();
    // Kind does not sort: it is passed over.
    await user.keyboard('{ArrowRight}');
    expect(within(heading('Size')).getByRole('button')).toHaveFocus();
    await user.keyboard('{ArrowRight}');
    expect(within(heading('Size')).getByRole('button')).toHaveFocus();
    await user.keyboard('{Home}');
    expect(id).toHaveFocus();
    await user.keyboard('{ArrowDown}');
    expect(row(/E1/)).toHaveFocus();
  });

  it('sorts from a heading: ascending on a new column, flipping on the same one, and says so', async () => {
    const user = userEvent.setup();
    const onSort = vi.fn();
    render(<Demo onSort={onSort} />);
    await user.click(within(heading('Size')).getByRole('button'));
    expect(onSort).toHaveBeenLastCalledWith({ column: 'size', direction: 'ascending' });
    expect(heading('Size')).toHaveAttribute('aria-sort', 'ascending');
    expect(heading('ID')).toHaveAttribute('aria-sort', 'none');
    expect(screen.getByRole('status')).toHaveTextContent('Sorted by Size, ascending');
    expect(screen.getAllByRole('rowheader')[0]).toHaveTextContent('Code review record');
    await user.keyboard('{Enter}');
    expect(onSort).toHaveBeenLastCalledWith({ column: 'size', direction: 'descending' });
    expect(screen.getByRole('status')).toHaveTextContent('Sorted by Size, descending');
    // The selection is kept by id, wherever its row went.
    expect(row(/E1/)).toHaveAttribute('aria-selected', 'true');
  });

  it('calls the row action on Enter and on a double click, and describes it', async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();
    render(<Demo onAction={onAction} />);
    expect(screen.getByRole('grid')).toHaveAccessibleDescription('Enter shows the evidence');
    await user.tab();
    await user.keyboard('{ArrowDown}{Enter}');
    expect(onAction).toHaveBeenLastCalledWith('b');
    await user.dblClick(row(/E3/));
    expect(onAction).toHaveBeenLastCalledWith('c');
    expect(row(/E3/)).toHaveAttribute('aria-selected', 'true');
  });

  it('lets Enter bubble without a row action', async () => {
    const user = userEvent.setup();
    const outer = vi.fn();
    render(<div onKeyDown={(e) => e.key === 'Enter' && outer(e.defaultPrevented)}><Demo /></div>);
    expect(screen.getByRole('grid')).not.toHaveAttribute('aria-describedby');
    await user.tab();
    await user.keyboard('{Enter}');
    expect(outer).toHaveBeenCalledWith(false);
  });

  it('keeps its headings when empty, says so, and puts the Tab stop on a heading', async () => {
    const user = userEvent.setup();
    render(<Demo rows={[]} start={null} />);
    expect(screen.getByRole('gridcell')).toHaveTextContent('No evidence yet');
    expect(screen.queryAllByRole('row').filter((r) => r.hasAttribute('aria-selected'))).toHaveLength(0);
    await user.tab();
    expect(within(heading('ID')).getByRole('button')).toHaveFocus();
  });

  it('puts the Tab stop on the selected row, else the first', () => {
    const { unmount } = render(<Demo start="c" />);
    expect(row(/E3/)).toHaveAttribute('tabindex', '0');
    unmount();
    render(<Demo start={null} />);
    expect(row(/E1/)).toHaveAttribute('tabindex', '0');
  });

  it('moves focus to the Tab stop when the focused row goes, never to the body', async () => {
    const user = userEvent.setup();
    function Removing() {
      const [rows, setRows] = useState(ROWS);
      return (
        <>
          <button type="button" onClick={() => setRows((r) => r.slice(1))}>Remove first</button>
          <Demo rows={rows} start="b" />
        </>
      );
    }
    render(<Removing />);
    await user.tab();
    await user.tab();
    await user.keyboard('{Home}');
    expect(row(/E1/)).toHaveFocus();
    // Removed by the application while it has focus.
    screen.getByRole('button', { name: 'Remove first' }).click();
    expect(await screen.findByRole('row', { name: /E2/ })).toHaveFocus();
  });

  it('does not take focus back after the user has left it, when a row it was on goes', async () => {
    const user = userEvent.setup();
    let remove = () => {};
    function Removing() {
      const [rows, setRows] = useState(ROWS);
      remove = () => setRows((r) => r.slice(1));
      return <Demo rows={rows} start="a" />;
    }
    render(<Removing />);
    await user.tab();
    expect(row(/E1/)).toHaveFocus();
    // Focus goes to nothing, as a click on a canvas that takes none does.
    (document.activeElement as HTMLElement).blur();
    expect(document.activeElement).toBe(document.body);
    act(() => remove());
    expect(document.activeElement).toBe(document.body);
    // And the Tab stop is the selection's again, not the row it was on.
    expect(screen.getAllByRole('row').filter((r) => r.tabIndex === 0)).toHaveLength(1);
  });

  it('keeps a Tab stop when empty with no heading that sorts', async () => {
    const user = userEvent.setup();
    render(<Table label="Plain" columns={COLUMNS.map((c) => ({ ...c, sortable: false }))} rows={[] as Row[]} getRowId={(r) => r.id}
      selected={null} onSelect={() => {}} emptyLabel="No evidence yet" />);
    await user.tab();
    expect(screen.getByRole('row', { name: 'No evidence yet' })).toHaveFocus();
  });

  it('says a sort only once the product has made it', async () => {
    const user = userEvent.setup();
    render(<Table label="Refusing" columns={COLUMNS} rows={ROWS} getRowId={(r) => r.id} selected={null} onSelect={() => {}}
      sort={{ column: 'ident', direction: 'ascending' }} onSortChange={() => {}} />);
    await user.click(within(heading('Name')).getByRole('button'));
    expect(screen.getByRole('status')).toHaveTextContent('');
    expect(heading('Name')).toHaveAttribute('aria-sort', 'none');
  });

  describe('links in a cell (#122)', () => {
    type Evidence = { id: string; ident: string; locations: string[] };
    const EVIDENCE: Evidence[] = [
      { id: 'a', ident: 'Sn1', locations: ['C:\\Reports\\fta.pdf'] },
      { id: 'b', ident: 'Sn2', locations: ['https://example.org/r/0412', 'https://example.org/r/0412/annex'] },
      { id: 'c', ident: 'Sn3', locations: ['https://example.org/r/0413'] },
    ];
    function Register({ onAction, onOpen, rows = EVIDENCE, sorts }: {
      onAction?: (id: string) => void; onOpen?: (href: string) => void; rows?: Evidence[]; sorts?: boolean;
    }) {
      const [selected, setSelected] = useState<string | null>(rows[0]!.id);
      const columns: TableColumn<Evidence>[] = [
        { id: 'ident', header: 'ID', cell: (r) => r.ident, width: '4rem', rowHeader: true, sortable: sorts },
        { id: 'location', header: 'Location', truncate: true, cell: (r) => r.locations.map((location, i) => (
          <span key={location}>{i > 0 ? '; ' : null}<ExternalLink href={location} mono onOpen={onOpen} /></span>
        )) },
      ];
      return (
        <>
          <button type="button">Before</button>
          <Table label="Evidence" columns={columns} rows={rows} getRowId={(r) => r.id} selected={selected} onSelect={setSelected}
            onAction={onAction} actionHint={onAction ? 'Enter shows the evidence' : undefined}
            sort={sorts ? { column: 'ident', direction: 'ascending' } : null} onSortChange={sorts ? () => {} : undefined} />
          <button type="button">After</button>
        </>
      );
    }
    const link = (href: string) => screen.getByRole('link', { name: new RegExp(`^${href.replace(/[\\^$.*+?()[\]{}|/]/g, '\\$&')} `) });

    it('keeps the grid one Tab stop, and says how to reach the links', async () => {
      const user = userEvent.setup();
      render(<Register onOpen={() => {}} />);
      const grid = screen.getByRole('grid', { name: 'Evidence' });
      for (const a of grid.querySelectorAll('a')) expect(a).toHaveAttribute('tabindex', '-1');
      expect(grid).toHaveAccessibleDescription("F2 moves to the row's links, Escape back");
      await user.tab();
      await user.tab();
      expect(row(/Sn1/)).toHaveFocus();
      await user.tab();
      expect(screen.getByRole('button', { name: 'After' })).toHaveFocus();
      // A path is not a link.
      expect(within(row(/Sn1/)).queryByRole('link')).toBeNull();
    });

    it('F2 moves into the row\'s links, ← and → along them, and Escape or F2 back to the row', async () => {
      const user = userEvent.setup();
      const onOpen = vi.fn();
      render(<Register onOpen={onOpen} onAction={() => {}} />);
      row(/Sn1/).focus();
      await user.keyboard('{ArrowDown}');
      expect(row(/Sn2/)).toHaveFocus();
      await user.keyboard('{F2}');
      expect(link('https://example.org/r/0412')).toHaveFocus();
      await user.keyboard('{ArrowRight}');
      expect(link('https://example.org/r/0412/annex')).toHaveFocus();
      // No wrap at the row's end.
      await user.keyboard('{ArrowRight}');
      expect(link('https://example.org/r/0412/annex')).toHaveFocus();
      await user.keyboard('{Home}');
      expect(link('https://example.org/r/0412')).toHaveFocus();
      await user.keyboard('{End}');
      expect(link('https://example.org/r/0412/annex')).toHaveFocus();
      // Enter is the link's: it opens, and is not the row's action.
      await user.keyboard('{Enter}');
      expect(onOpen).toHaveBeenCalledWith('https://example.org/r/0412/annex', expect.anything());
      await user.keyboard('{Escape}');
      expect(row(/Sn2/)).toHaveFocus();
      await user.keyboard('{F2}{F2}');
      expect(row(/Sn2/)).toHaveFocus();
      // ↓ from a link goes back to the rows and moves.
      await user.keyboard('{F2}{ArrowDown}');
      expect(row(/Sn3/)).toHaveFocus();
      expect(row(/Sn3/)).toHaveAttribute('aria-selected', 'true');
      // F2 on a row with no link does nothing.
      await user.keyboard('{ArrowUp}{ArrowUp}{F2}');
      expect(row(/Sn1/)).toHaveFocus();
    });

    it('↑ from a link in the first row goes to the headings, as ↑ on the row does', async () => {
      const user = userEvent.setup();
      render(<Register onOpen={() => {}} rows={[EVIDENCE[1]!, EVIDENCE[2]!]} sorts />);
      row(/Sn2/).focus();
      await user.keyboard('{F2}');
      expect(link('https://example.org/r/0412')).toHaveFocus();
      await user.keyboard('{ArrowUp}');
      expect(within(heading('ID')).getByRole('button')).toHaveFocus();
    });

    it('Escape or F2 from a link goes back to the row, and leaves the dialog the table is in open', async () => {
      const user = userEvent.setup();
      const onOpenChange = vi.fn();
      render(
        <DatumRoot>
          <Dialog title="Evidence" open onOpenChange={onOpenChange} actions={(close) => <Button onClick={close}>Close</Button>}>
            <Register onOpen={() => {}} />
          </Dialog>
        </DatumRoot>,
      );
      row(/Sn2/).focus();
      await user.keyboard('{F2}');
      expect(link('https://example.org/r/0412')).toHaveFocus();
      await user.keyboard('{Escape}');
      expect(row(/Sn2/)).toHaveFocus();
      expect(onOpenChange).not.toHaveBeenCalled();
      expect(screen.getByRole('dialog')).toBeInTheDocument();
      // On the row, Escape is the dialog's again.
      await user.keyboard('{Escape}');
      expect(onOpenChange).toHaveBeenCalledWith(false);
    });

    it('an Escape that closes a cut cell\'s tooltip on a link closes only the tooltip, not the dialog', () => {
      vi.useFakeTimers();
      // Every cell's text box is cut: 400px of text in 100px.
      const wide = vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(400);
      const narrow = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(100);
      try {
        const onOpenChange = vi.fn();
        render(
          <DatumRoot>
            <Dialog title="Evidence" open onOpenChange={onOpenChange} actions={(close) => <Button onClick={close}>Close</Button>}>
              <Register onOpen={() => {}} />
            </Dialog>
          </DatumRoot>,
        );
        act(() => row(/Sn3/).focus());
        fireEvent.keyDown(row(/Sn3/), { key: 'F2' });
        expect(link('https://example.org/r/0413')).toHaveFocus();
        act(() => { vi.advanceTimersByTime(1000); });
        expect(screen.getByRole('tooltip')).toHaveTextContent('https://example.org/r/0413');
        fireEvent.keyDown(link('https://example.org/r/0413'), { key: 'Escape' });
        expect(screen.queryByRole('tooltip')).toBeNull();
        expect(link('https://example.org/r/0413')).toHaveFocus();
        expect(onOpenChange).not.toHaveBeenCalled();
      } finally {
        wide.mockRestore();
        narrow.mockRestore();
        vi.useRealTimers();
      }
    });

    it('in a cut cell with several links, marks the focused one in the cell\'s text, at once as it moves (#135)', () => {
      vi.useFakeTimers();
      const wide = vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(400);
      const narrow = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(100);
      try {
        render(<Register onOpen={() => {}} />);
        const marked = () => [...screen.getByRole('tooltip').querySelectorAll('.datum-table-tooltip-current')].map((el) => el.textContent);
        const both = 'https://example.org/r/0412; https://example.org/r/0412/annex';
        act(() => row(/Sn2/).focus());
        fireEvent.keyDown(row(/Sn2/), { key: 'F2' });
        act(() => { vi.advanceTimersByTime(1000); });
        expect(screen.getByRole('tooltip')).toHaveTextContent(both);
        expect(marked()).toEqual(['https://example.org/r/0412']);
        fireEvent.keyDown(link('https://example.org/r/0412'), { key: 'ArrowRight' });
        expect(screen.getByRole('tooltip')).toHaveTextContent(both);
        expect(marked()).toEqual(['https://example.org/r/0412/annex']);
        // The row's own tooltip marks none, and neither does a cell that is one link: it is all of it.
        fireEvent.keyDown(link('https://example.org/r/0412/annex'), { key: 'F2' });
        act(() => { vi.advanceTimersByTime(1000); });
        expect(marked()).toEqual([]);
        fireEvent.keyDown(row(/Sn2/), { key: 'ArrowDown' });
        fireEvent.keyDown(row(/Sn3/), { key: 'F2' });
        act(() => { vi.advanceTimersByTime(1000); });
        expect(screen.getByRole('tooltip')).toHaveTextContent('https://example.org/r/0413');
        expect(marked()).toEqual([]);
      } finally {
        wide.mockRestore();
        narrow.mockRestore();
        vi.useRealTimers();
      }
    });

    it('keeps the language of each part of a cut cell in its tooltip (#212)', () => {
      vi.useFakeTimers();
      const wide = vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(400);
      const narrow = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(100);
      try {
        const columns: TableColumn<Evidence>[] = [
          { id: 'ident', header: 'ID', cell: (r) => r.ident, rowHeader: true },
          {
            id: 'name', header: 'Name', truncate: true, links: true,
            cell: () => <>Cites <span lang="ja">制動<b>試験</b></span><span className="datum-visually-hidden"> hidden</span> and <a href="#r" lang="de">Bericht <i>4</i></a></>,
          },
        ];
        render(
          <DatumRoot theme="light" density="compact" lang="en">
            <Table label="Evidence" columns={columns} rows={EVIDENCE} getRowId={(r) => r.id} selected={EVIDENCE[0]!.id} onSelect={() => {}} />
          </DatumRoot>,
        );
        const runs = () => [...screen.getByRole('tooltip').querySelectorAll('span')].map((el) => [el.textContent, el.getAttribute('lang'), el.className]);
        const first = screen.getAllByRole('row')[1]!;
        act(() => first.focus());
        act(() => { vi.advanceTimersByTime(1000); });
        // The rest is in the page's language, which is the tooltip's: no lang of its own.
        expect(screen.getByRole('tooltip')).toHaveTextContent('Cites 制動試験 and Bericht 4');
        expect(runs()).toEqual([['制動試験', 'ja', ''], ['Bericht 4', 'de', '']]);
        fireEvent.keyDown(first, { key: 'F2' });
        act(() => { vi.advanceTimersByTime(1000); });
        expect(runs()).toEqual([['制動試験', 'ja', ''], ['Bericht 4', 'de', 'datum-table-tooltip-current']]);
      } finally {
        wide.mockRestore();
        narrow.mockRestore();
        vi.useRealTimers();
      }
    });

    it('a cut cell\'s tooltip has the language the table is in, its headings too, where that is not the root\'s (#212)', () => {
      vi.useFakeTimers();
      const wide = vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(400);
      const narrow = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(100);
      try {
        const columns: TableColumn<Evidence>[] = [
          { id: 'ident', header: '番号', cell: () => '証拠1', rowHeader: true, truncate: true },
          { id: 'name', header: '名称', cell: () => <span lang="en">Brake test</span>, truncate: true },
        ];
        render(
          <DatumRoot theme="light" density="compact" lang="en">
            <div lang="ja"><Table label="証拠" columns={columns} rows={EVIDENCE} getRowId={(r) => r.id} selected={EVIDENCE[0]!.id} onSelect={() => {}} /></div>
          </DatumRoot>,
        );
        act(() => screen.getAllByRole('row')[1]!.focus());
        act(() => { vi.advanceTimersByTime(1000); });
        const tip = screen.getByRole('tooltip');
        expect(tip.closest('[lang]')).toHaveAttribute('lang', 'en');
        expect([...tip.querySelectorAll('[lang]')].map((el) => [el.textContent, el.getAttribute('lang')]))
          .toEqual([['番号: ', 'ja'], ['証拠1', 'ja'], ['名称: ', 'ja']]);
        expect(tip).toHaveTextContent('名称: Brake test');
      } finally {
        wide.mockRestore();
        narrow.mockRestore();
        vi.useRealTimers();
      }
    });

    it('a cut cell goes back to its start as focus goes to a link in another cell of the row (#135)', () => {
      const columns: TableColumn<Evidence>[] = [
        { id: 'ident', header: 'ID', cell: (r) => r.ident, rowHeader: true },
        { id: 'location', header: 'Location', truncate: true, cell: (r) => <ExternalLink href={r.locations[0]!} /> },
        { id: 'annex', header: 'Annex', truncate: true, cell: (r) => <ExternalLink href={`${r.locations[0]!}/b`} /> },
      ];
      render(<Table label="Evidence" columns={columns} rows={EVIDENCE.slice(2)} getRowId={(r) => r.id} selected={null} onSelect={() => {}} />);
      act(() => row(/Sn3/).focus());
      fireEvent.keyDown(row(/Sn3/), { key: 'F2' });
      const box = document.activeElement!.closest<HTMLElement>('.datum-table-cell-text')!;
      box.scrollLeft = 120;
      fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' });
      expect(link('https://example.org/r/0413/b')).toHaveFocus();
      expect(box.scrollLeft).toBe(0);
    });

    it('takes a link a cell adds later out of the Tab order, and then says how to reach it', async () => {
      let resolve: () => void = () => {};
      const ready = new Promise<void>((done) => { resolve = done; });
      // A cell that finds its address after its row has rendered, as one that resolves it would.
      function Later() {
        const [href, setHref] = useState<string | null>(null);
        useEffect(() => { void ready.then(() => setHref('https://example.org/r/0414')); }, []);
        return href ? <ExternalLink href={href} /> : <>…</>;
      }
      const columns: TableColumn<Evidence>[] = [
        { id: 'ident', header: 'ID', cell: (r) => r.ident, width: '4rem', rowHeader: true },
        { id: 'location', header: 'Location', cell: () => <Later /> },
      ];
      render(<Table label="Evidence" columns={columns} rows={EVIDENCE.slice(0, 1)} getRowId={(r) => r.id} selected={null} onSelect={() => {}} />);
      const grid = screen.getByRole('grid', { name: 'Evidence' });
      expect(grid).not.toHaveAccessibleDescription();
      await act(async () => { resolve(); await ready; });
      expect(link('https://example.org/r/0414')).toHaveAttribute('tabindex', '-1');
      expect(grid).toHaveAccessibleDescription("F2 moves to the row's links, Escape back");
    });

    it('says how to reach the links whichever rows are rendered: when a column says it holds them, and once one is seen', () => {
      const plain: TableColumn<Evidence>[] = [{ id: 'ident', header: 'ID', cell: (r) => r.ident, rowHeader: true }];
      const declared: TableColumn<Evidence>[] = [...plain, { id: 'location', header: 'Location', links: true, cell: () => '' }];
      const { rerender } = render(<Table label="Evidence" columns={declared} rows={EVIDENCE} getRowId={(r) => r.id} selected={null} onSelect={() => {}} />);
      const grid = screen.getByRole('grid', { name: 'Evidence' });
      expect(grid).toHaveAccessibleDescription("F2 moves to the row's links, Escape back");
      const linked: TableColumn<Evidence>[] = [...plain, { id: 'location', header: 'Location', cell: (r) => <ExternalLink href={r.locations[0]!} /> }];
      rerender(<Table label="Evidence" columns={linked} rows={EVIDENCE.slice(1)} getRowId={(r) => r.id} selected={null} onSelect={() => {}} />);
      // The rows rendered now hold no link, as a windowed table's rows in view may not: the hint stays.
      rerender(<Table label="Evidence" columns={linked} rows={EVIDENCE.slice(0, 1)} getRowId={(r) => r.id} selected={null} onSelect={() => {}} />);
      expect(grid).toHaveAccessibleDescription("F2 moves to the row's links, Escape back");
    });

    it('Enter goes into the links when the row has no action of its own', async () => {
      const user = userEvent.setup();
      render(<Register onOpen={() => {}} />);
      row(/Sn1/).focus();
      await user.keyboard('{ArrowDown}{Enter}');
      expect(link('https://example.org/r/0412')).toHaveFocus();
    });

    it('a click on a link selects its row and opens it; a double click opens it once and is not the row\'s action', async () => {
      const user = userEvent.setup();
      const onOpen = vi.fn();
      const onAction = vi.fn();
      render(<Register onOpen={onOpen} onAction={onAction} />);
      await user.click(link('https://example.org/r/0413'));
      expect(row(/Sn3/)).toHaveAttribute('aria-selected', 'true');
      expect(onOpen).toHaveBeenCalledTimes(1);
      onOpen.mockClear();
      const target = link('https://example.org/r/0412');
      fireEvent.click(target, { detail: 1 });
      fireEvent.click(target, { detail: 2 });
      fireEvent.doubleClick(target, { detail: 2 });
      expect(onOpen).toHaveBeenCalledTimes(1);
      expect(onAction).not.toHaveBeenCalled();
      expect(row(/Sn2/)).toHaveAttribute('aria-selected', 'true');
      // A double click elsewhere on the row is still its action.
      fireEvent.doubleClick(within(row(/Sn2/)).getByRole('rowheader'));
      expect(onAction).toHaveBeenCalledWith('b');
    });

    it('a double click on the text a toggletip in a cell opened is the text\'s, not the row\'s', async () => {
      const user = userEvent.setup();
      const onSelect = vi.fn();
      const onAction = vi.fn();
      render(
        <Table label="Problems" rows={[{ id: 'p1' }]} getRowId={(r) => r.id} selected={null} onSelect={onSelect} onAction={onAction} actionHint="Enter shows it"
          columns={[{ id: 'id', header: 'ID', cell: (r) => r.id }, { id: 'about', header: 'About', cell: () => <Toggletip label="About p1">Why it matters.</Toggletip> }]} />,
      );
      await user.click(screen.getByRole('button', { name: 'About p1' }));
      expect(onSelect).toHaveBeenCalledTimes(1);
      await user.dblClick(screen.getByText('Why it matters.'));
      expect(onSelect).toHaveBeenCalledTimes(1);
      expect(onAction).not.toHaveBeenCalled();
    });

    it('the second click of a double click on a link that opens a tab itself is prevented, and the first is not', () => {
      render(<Register />);
      const seen: boolean[] = [];
      const after = (event: Event) => { seen.push(event.defaultPrevented); event.preventDefault(); };
      document.addEventListener('click', after);
      const target = link('https://example.org/r/0413');
      fireEvent.click(target, { detail: 1 });
      fireEvent.click(target, { detail: 2 });
      document.removeEventListener('click', after);
      expect(seen).toEqual([false, true]);
    });
  });

  describe('a row that is unavailable, with a reason (#298)', () => {
    const CITED = (r: Row) => (r.id === 'b' ? 'Already cited by Sn1' : null);
    const LINKED: TableColumn<Row>[] = [...COLUMNS, { id: 'where', header: 'Where', cell: (r) => <ExternalLink href={`https://example.org/${r.id}`} /> }];
    function Citable({ onAction, start = 'a', withAction = true, linked = false }: { onAction?: (id: string) => void; start?: string; withAction?: boolean; linked?: boolean }) {
      const [selected, setSelected] = useState<string | null>(start);
      return (
        <Table label="Evidence" columns={linked ? LINKED : COLUMNS} rows={ROWS} getRowId={(r) => r.id} selected={selected} onSelect={setSelected}
          onAction={withAction ? onAction ?? (() => {}) : undefined} actionHint={withAction ? 'Enter cites it' : undefined} unavailable={CITED} />
      );
    }
    const said = () => screen.getAllByRole('status').map((region) => region.textContent).join('|');

    it('is aria-disabled, described by its reason, and the others are neither', () => {
      render(<Citable />);
      expect(row(/E2/)).toHaveAttribute('aria-disabled', 'true');
      expect(row(/E2/)).toHaveAccessibleDescription('Already cited by Sn1');
      expect(row(/E1/)).not.toHaveAttribute('aria-disabled');
      expect(row(/E1/)).not.toHaveAttribute('aria-describedby');
      // The reason is not part of the row's name.
      expect(row(/E2/)).not.toHaveAccessibleName(/cited/);
    });

    it('stays in the arrow keys\' order and is selected there, and the arrows go on past it', async () => {
      const user = userEvent.setup();
      render(<Citable />);
      await user.tab();
      await user.keyboard('{ArrowDown}');
      expect(row(/E2/)).toHaveFocus();
      expect(row(/E2/)).toHaveAttribute('aria-selected', 'true');
      await user.keyboard('{ArrowDown}');
      expect(row(/E3/)).toHaveFocus();
      await user.keyboard('{ArrowUp}');
      expect(row(/E2/)).toHaveFocus();
      // Space and a click select it too.
      await user.click(row(/E1/));
      await user.click(row(/E2/));
      expect(row(/E2/)).toHaveAttribute('aria-selected', 'true');
    });

    it('Enter says the reason and shows it, and does not run the row\'s action; on another row it does', async () => {
      const user = userEvent.setup();
      const onAction = vi.fn();
      render(<DatumRoot><Citable onAction={onAction} /></DatumRoot>);
      await user.tab();
      await user.keyboard('{ArrowDown}{Enter}');
      expect(onAction).not.toHaveBeenCalled();
      expect(said()).toContain('Already cited by Sn1');
      expect(screen.getByRole('tooltip')).toHaveTextContent('Already cited by Sn1');
      // Said again on the next press: taken out, then put back (#411).
      const first = screen.getByText('Already cited by Sn1', { selector: '[role="status"] > span' });
      await user.keyboard('{Enter}');
      expect(first).not.toBeInTheDocument();
      expect(await screen.findByText('Already cited by Sn1', { selector: '[role="status"] > span' })).not.toBe(first);
      expect(onAction).not.toHaveBeenCalled();
      // Escape closes the reason; the row keeps the focus.
      await user.keyboard('{Escape}');
      expect(screen.queryByRole('tooltip')).toBeNull();
      expect(row(/E2/)).toHaveFocus();
      await user.keyboard('{ArrowDown}{Enter}');
      expect(onAction).toHaveBeenCalledWith('c');
    });

    it('a double click says the reason, and does not run the row\'s action', async () => {
      const user = userEvent.setup();
      const onAction = vi.fn();
      render(<DatumRoot><Citable onAction={onAction} /></DatumRoot>);
      await user.dblClick(row(/E2/));
      expect(onAction).not.toHaveBeenCalled();
      expect(row(/E2/)).toHaveAttribute('aria-selected', 'true');
      expect(said()).toContain('Already cited by Sn1');
    });

    it('with no row action, Enter says the reason and goes no further', () => {
      render(<Citable withAction={false} />);
      act(() => row(/E2/).focus());
      const event = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
      act(() => { row(/E2/).dispatchEvent(event); });
      expect(event.defaultPrevented).toBe(true);
      expect(said()).toContain('Already cited by Sn1');
    });

    it('its links say they are not disabled: aria-disabled on the row would reach them', () => {
      render(<Citable linked />);
      expect(within(row(/E2/)).getByRole('link')).toHaveAttribute('aria-disabled', 'false');
      expect(within(row(/E1/)).getByRole('link')).not.toHaveAttribute('aria-disabled');
    });

    it('with no row action, Enter goes into a row\'s links as on any row', async () => {
      const user = userEvent.setup();
      render(<Citable withAction={false} linked />);
      await user.tab();
      await user.keyboard('{ArrowDown}{Enter}');
      expect(within(row(/E2/)).getByRole('link')).toHaveFocus();
    });

    it('the polite region empties when the reason closes', async () => {
      const user = userEvent.setup();
      render(<DatumRoot><Citable /></DatumRoot>);
      await user.tab();
      await user.keyboard('{ArrowDown}{Enter}');
      expect(said()).toContain('Already cited by Sn1');
      await user.keyboard('{Escape}');
      expect(said()).not.toContain('Already cited by Sn1');
    });

    it('a double click\'s reason closes when the pointer leaves, and another row\'s shows on hover', () => {
      const CITED_TWO = (r: Row) => (r.id === 'b' || r.id === 'c' ? `Already cited, ${r.id}` : null);
      function Two() {
        const [selected, setSelected] = useState<string | null>('a');
        return <Table label="Evidence" columns={COLUMNS} rows={ROWS} getRowId={(r) => r.id} selected={selected} onSelect={setSelected}
          onAction={() => {}} unavailable={CITED_TWO} />;
      }
      vi.useFakeTimers();
      try {
        render(<DatumRoot><Two /></DatumRoot>);
        const cell = within(row(/E2/)).getAllByRole('gridcell')[1]!;
        fireEvent.pointerOver(cell);
        fireEvent.doubleClick(cell);
        expect(screen.getByRole('tooltip')).toHaveTextContent('Already cited, b');
        fireEvent.pointerOut(cell, { relatedTarget: document.body });
        act(() => { vi.advanceTimersByTime(1000); });
        expect(screen.queryByRole('tooltip')).toBeNull();
        fireEvent.pointerOver(within(row(/E3/)).getAllByRole('gridcell')[1]!);
        act(() => { vi.advanceTimersByTime(400); });
        expect(screen.getByRole('tooltip')).toHaveTextContent('Already cited, c');
      } finally {
        vi.useRealTimers();
      }
    });

    it('shows the reason in a tooltip when the pointer rests on the row, and on keyboard focus', () => {
      vi.useFakeTimers();
      try {
        render(<DatumRoot><Citable /></DatumRoot>);
        const kind = within(row(/E2/)).getAllByRole('gridcell')[1]!;
        fireEvent.pointerOver(kind);
        act(() => { vi.advanceTimersByTime(250); });
        expect(screen.queryByRole('tooltip')).toBeNull();
        act(() => { vi.advanceTimersByTime(100); });
        expect(screen.getByRole('tooltip')).toHaveTextContent('Already cited by Sn1');
        // Across the row it stays; off the row it goes.
        fireEvent.pointerOut(kind, { relatedTarget: within(row(/E2/)).getByRole('rowheader') });
        fireEvent.pointerOver(within(row(/E2/)).getByRole('rowheader'));
        act(() => { vi.advanceTimersByTime(1000); });
        expect(screen.getByRole('tooltip')).toHaveTextContent('Already cited by Sn1');
        fireEvent.pointerOut(within(row(/E2/)).getByRole('rowheader'), { relatedTarget: document.body });
        act(() => { vi.advanceTimersByTime(1000); });
        expect(screen.queryByRole('tooltip')).toBeNull();
        // An available row has no tooltip; keyboard focus on the unavailable one shows it.
        fireEvent.pointerOver(within(row(/E1/)).getAllByRole('gridcell')[1]!);
        act(() => { vi.advanceTimersByTime(1000); });
        expect(screen.queryByRole('tooltip')).toBeNull();
        act(() => row(/E2/).focus());
        act(() => { vi.advanceTimersByTime(400); });
        expect(screen.getByRole('tooltip')).toHaveTextContent('Already cited by Sn1');
      } finally {
        vi.useRealTimers();
      }
    });
  });
});

describe('Table\'s ref (#424)', () => {
  const table = (rows: Row[], ref: React.Ref<TableHandle<string>>, selected: string | null = null) => (
    <Table ref={ref} label="Evidence" columns={COLUMNS} rows={rows} getRowId={(r) => r.id} selected={selected} onSelect={() => {}} emptyLabel="No evidence yet" />
  );

  it('is one handle for the table\'s life, with the rows as they are now, so it may be kept in state', () => {
    const scrolled = vi.fn();
    const original = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = scrolled;
    try {
      const given = vi.fn();
      function InState({ rows }: { rows: Row[] }) {
        const [handle, setTable] = useState<TableHandle<string> | null>(null);
        given(handle);
        return table(rows, setTable);
      }
      const { rerender } = render(<InState rows={ROWS.slice(0, 1)} />);
      rerender(<InState rows={ROWS.slice(0, 2)} />);
      rerender(<InState rows={ROWS} />);
      const handles = new Set(given.mock.calls.map(([handle]) => handle as TableHandle<string> | null).filter((handle) => handle !== null));
      expect(handles.size).toBe(1);
      act(() => [...handles][0]!.scrollToRow('c'));
      expect(scrolled.mock.contexts.at(-1)).toBe(row(/Code review record/));
    } finally {
      Element.prototype.scrollIntoView = original;
    }
  });

  it('gives an inline ref that keeps it in state the same handle each time', () => {
    const given = vi.fn();
    function Inline({ selected }: { selected: string | null }) {
      const [, setTable] = useState<TableHandle<string> | null>(null);
      return table(ROWS, (handle) => { if (handle) given(handle); setTable(handle); }, selected);
    }
    const { rerender } = render(<Inline selected={null} />);
    rerender(<Inline selected="a" />);
    expect(new Set(given.mock.calls.map(([handle]) => handle as unknown)).size).toBe(1);
  });

  it('gives the handle to a ref that does not change once, over several renders', () => {
    const given = vi.fn();
    const { rerender } = render(table(ROWS, given));
    rerender(table(ROWS, given, 'a'));
    rerender(table(ROWS.slice(1), given));
    expect(given).toHaveBeenCalledTimes(1);
  });
});
