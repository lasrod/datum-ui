import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef, useState } from 'react';
import { ListBox, MenuItem, type ListBoxHandle, type ListGroup } from '../../index';

const option = (name: string | RegExp) => screen.getByRole('option', { name });
const stops = () => screen.getAllByRole('option').filter((o) => o.tabIndex === 0).map((o) => o.textContent);
const chosen = () => screen.getAllByRole('option').filter((o) => o.getAttribute('aria-selected') === 'true').map((o) => o.textContent);
const ITEMS = [{ value: 'c3', label: 'C3' }, { value: 'a1', label: 'A1' }, { value: 'g4', label: 'G4' }];

describe('ListBox with manual activation (decisions/0093)', () => {
  function Manual({ start = null, onOpen, handle, items = ITEMS, take = true }: {
    start?: string | null; onOpen?: (value: string) => void; handle?: React.Ref<ListBoxHandle<string>>; items?: Array<{ value: string; label: string; disabled?: boolean }>; take?: boolean;
  }) {
    const [v, setV] = useState<string | null>(start);
    return (
      <>
        <button type="button" onClick={() => setV('g4')}>Open G4</button>
        <ListBox ref={handle} label="Results" activation="manual" value={v} items={items} onChange={(next) => { onOpen?.(next); if (take) setV(next); }} />
      </>
    );
  }

  it('moves the focus alone with the arrows, Home, End and a typed name, and the opened row stays selected', async () => {
    const user = userEvent.setup();
    const onOpen = vi.fn();
    render(<Manual start="c3" onOpen={onOpen} />);
    await user.click(screen.getByRole('button'));
    onOpen.mockClear();
    await user.tab();
    expect(option('G4')).toHaveFocus();
    for (const [key, at] of [['{ArrowDown}', 'C3'], ['{ArrowDown}', 'A1'], ['{End}', 'G4'], ['{Home}', 'C3'], ['a', 'A1']] as const) {
      await user.keyboard(key);
      expect(option(at)).toHaveFocus();
      expect(chosen()).toEqual(['G4']);
      expect(stops()).toEqual([at]);
    }
    expect(onOpen).not.toHaveBeenCalled();
  });

  it('opens with Enter, Space and a click, the row already opened too', async () => {
    const user = userEvent.setup();
    const onOpen = vi.fn();
    render(<Manual onOpen={onOpen} />);
    await user.tab();
    await user.tab();
    await user.keyboard('{ArrowDown}');
    expect(option('A1')).toHaveFocus();
    await user.keyboard('{Enter}');
    await user.keyboard('{Enter}');
    await user.keyboard(' ');
    await user.click(option('A1'));
    expect(onOpen.mock.calls).toEqual([['a1'], ['a1'], ['a1'], ['a1']]);
    expect(option('A1')).toHaveFocus();
    expect(chosen()).toEqual(['A1']);
  });

  it('opens once for a held key and a double click, and not with a modifier or on an unavailable row', async () => {
    const user = userEvent.setup();
    const onOpen = vi.fn();
    render(<Manual onOpen={onOpen} items={[...ITEMS, { value: 'x', label: 'Gone', disabled: true }]} />);
    act(() => option('C3').focus());
    fireEvent.keyDown(option('C3'), { key: 'Enter' });
    fireEvent.keyDown(option('C3'), { key: 'Enter', repeat: true });
    fireEvent.keyDown(option('C3'), { key: 'Enter', shiftKey: true });
    expect(onOpen).toHaveBeenCalledTimes(1);
    await user.dblClick(option('A1'));
    expect(onOpen).toHaveBeenCalledTimes(2);
    await user.click(option('Gone'));
    expect(onOpen).toHaveBeenCalledTimes(2);
    expect(option('A1')).toHaveFocus();
  });

  it('starts on the opened row, else the first, and keeps the Tab stop where the focus was until another row is opened from elsewhere', async () => {
    const user = userEvent.setup();
    render(<Manual start="a1" />);
    expect(stops()).toEqual(['A1']);
    await user.tab();
    await user.tab();
    await user.keyboard('{ArrowUp}');
    await user.tab({ shift: true });
    expect(stops()).toEqual(['C3']);
    await user.click(screen.getByRole('button'));
    expect(stops()).toEqual(['G4']);
  });

  it('keeps the focus on a neighbour when the focused row goes, not on the opened row', () => {
    const { rerender } = render(<Manual start="c3" />);
    act(() => option('A1').focus());
    rerender(<Manual start="c3" items={ITEMS.filter((item) => item.value !== 'a1')} />);
    expect(option('G4')).toHaveFocus();
    expect(stops()).toEqual(['G4']);
    expect(chosen()).toEqual(['C3']);
  });

  it('keeps a menu on the opened row', async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();
    render(<ListBox label="Results" activation="manual" value="a1" onChange={() => {}} items={ITEMS}
      rowAction={{ children: () => <MenuItem id="links">Show its links</MenuItem>, onAction }} />);
    await user.tab();
    await user.keyboard('{ArrowDown}');
    expect(option('G4')).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Actions for A1' })).toHaveFocus();
    await user.keyboard('{Enter}');
    await user.click(screen.getByRole('menuitem', { name: 'Show its links' }));
    expect(onAction).toHaveBeenCalledWith('links', 'a1', expect.anything());
  });

  it('is marked for the CSS, and an automatic or an action list is not', () => {
    const { rerender } = render(<ListBox label="L" activation="manual" value={null} onChange={() => {}} items={ITEMS} />);
    expect(screen.getByRole('listbox')).toHaveAttribute('data-activation', 'manual');
    rerender(<ListBox label="L" activation="automatic" value={null} onChange={() => {}} items={ITEMS} />);
    expect(screen.getByRole('listbox')).not.toHaveAttribute('data-activation');
    rerender(<ListBox label="L" onAction={() => {}} items={ITEMS} />);
    expect(screen.getByRole('listbox')).not.toHaveAttribute('data-activation');
  });

  it('gives the focus and the Tab stop to a row it is asked for, opening nothing, and says when it cannot', () => {
    const onOpen = vi.fn();
    const list = createRef<ListBoxHandle<string>>();
    render(<Manual start="a1" onOpen={onOpen} handle={list} items={[...ITEMS, { value: 'x', label: 'Gone', disabled: true }]} />);
    let done: boolean | undefined;
    act(() => { done = list.current!.focus(); });
    expect(done).toBe(true);
    expect(option('A1')).toHaveFocus();
    act(() => { list.current!.focus('g4'); });
    expect(option('G4')).toHaveFocus();
    expect(stops()).toEqual(['G4']);
    act(() => { done = list.current!.focus('nowhere'); });
    expect(done).toBe(false);
    act(() => { done = list.current!.focus('x'); });
    expect(done).toBe(false);
    expect(option('G4')).toHaveFocus();
    expect(onOpen).not.toHaveBeenCalled();
  });
});

describe('ListBox reached from outside (decisions/0093)', () => {
  it('reveals a row and moves neither the focus nor the selection', () => {
    const list = createRef<ListBoxHandle<string>>();
    render(<ListBox ref={list} label="L" value="c3" onChange={() => {}} items={ITEMS} />);
    const scroll = vi.fn();
    option('G4').scrollIntoView = scroll;
    act(() => list.current!.reveal('g4'));
    expect(scroll).toHaveBeenCalledWith({ block: 'nearest', inline: 'nearest' });
    act(() => list.current!.reveal('nowhere'));
    expect(document.body).toHaveFocus();
    expect(stops()).toEqual(['C3']);
  });

  it('focuses the first row with nothing selected, and, in a list that follows the focus, a row without selecting it', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const list = createRef<ListBoxHandle<string>>();
    const { rerender } = render(<ListBox ref={list} label="L" value={null} onChange={onChange} items={ITEMS} />);
    act(() => { list.current!.focus(); });
    expect(option('C3')).toHaveFocus();
    rerender(<ListBox ref={list} label="L" value="c3" onChange={onChange} items={ITEMS} />);
    act(() => { list.current!.focus('a1'); });
    expect(option('A1')).toHaveFocus();
    expect(stops()).toEqual(['A1']);
    expect(onChange).not.toHaveBeenCalled();
    await user.keyboard('{ArrowDown}');
    expect(onChange.mock.calls).toEqual([['g4']]);
  });

  it.each([['manual', 'manual'], ['automatic', undefined]] as const)('leaves from the first available row with ↑, once per press, in a %s list', async (_name, activation) => {
    const user = userEvent.setup();
    const onLeaveStart = vi.fn();
    const onChange = vi.fn();
    render(<ListBox label="L" activation={activation} value="c3" onChange={onChange} onLeaveStart={onLeaveStart}
      items={[{ value: 'x', label: 'Gone', disabled: true }, ...ITEMS]} />);
    await user.tab();
    expect(option('C3')).toHaveFocus();
    fireEvent.keyDown(option('C3'), { key: 'ArrowUp', repeat: true });
    fireEvent.keyDown(option('C3'), { key: 'ArrowUp', altKey: true, ctrlKey: true });
    expect(onLeaveStart).not.toHaveBeenCalled();
    act(() => option('C3').focus());
    onChange.mockClear();
    await user.keyboard('{ArrowUp}');
    expect(onLeaveStart).toHaveBeenCalledTimes(1);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('goes round to the last from the first without it, as before', async () => {
    const user = userEvent.setup();
    render(<ListBox label="L" activation="manual" value="c3" onChange={() => {}} items={ITEMS} />);
    await user.tab();
    await user.keyboard('{ArrowUp}');
    expect(option('G4')).toHaveFocus();
  });
});

describe('ListBox item detail, excerpt lines and a group\'s count (decisions/0094)', () => {
  it('describes an option by its description, then its detail, neither in its name', () => {
    render(<ListBox label="L" descriptionLines={2} value={null} onChange={() => {}} items={[
      { value: 'c3', label: 'C3', meta: 'Context', description: 'Pedal sensors', detail: 'Lacks: failure' },
      { value: 'a1', label: 'A1', detail: 'Under G2' },
    ]} />);
    expect(screen.getByRole('listbox')).toHaveAttribute('data-description-lines', '2');
    expect(option('C3 Context')).toHaveAccessibleDescription('Pedal sensors Lacks: failure');
    expect(option('A1')).toHaveAccessibleDescription('Under G2');
    expect(option('A1').querySelector('.datum-list-item-description')).toBeNull();
  });

  it('puts the count in the group\'s name, a word of its own, and 0 too', () => {
    render(<ListBox label="L" value={null} onChange={() => {}} groups={[
      { id: 'a', heading: 'Some of the words', count: 21, items: ITEMS.slice(0, 1) },
      { id: 'b', heading: 'None counted', count: 0, items: ITEMS.slice(1, 2) },
      { id: 'c', heading: 'Plain', items: ITEMS.slice(2) },
    ]} />);
    expect(screen.getAllByRole('group').map((g) => document.getElementById(g.getAttribute('aria-labelledby')!)!.textContent)).toEqual(['Some of the words 21', 'None counted 0', 'Plain']);
    expect(screen.getByRole('group', { name: 'Some of the words 21' })).toBeInTheDocument();
  });
});

describe('ListBox row action on some rows', () => {
  it('has no button and no Tab stop on a row with no commands, and keeps the room', async () => {
    const user = userEvent.setup();
    const hover = vi.spyOn(window, 'matchMedia').mockImplementation((query) => ({ matches: true, media: query, onchange: null, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent: () => false }));
    const list = (value: string) => (
      <><ListBox label="L" value={value} onChange={() => {}} items={ITEMS} rowAction={{ when: (item) => item.value !== 'a1', children: () => <MenuItem id="a">A</MenuItem> }} /><button>After</button></>
    );
    const { container, rerender } = render(list('c3'));
    await user.tab();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Actions for C3' })).toHaveFocus();
    await user.hover(option('A1'));
    expect(screen.queryByRole('button', { name: 'Actions for A1' })).toBeNull();
    await user.hover(option('G4'));
    expect(screen.getByRole('button', { name: 'Actions for G4' })).toBeInTheDocument();
    await user.unhover(option('G4'));

    // The row with none is selected while the other's button has the focus: the focus goes to the list, not nowhere.
    rerender(list('a1'));
    expect(screen.queryByRole('button', { name: /^Actions/ })).toBeNull();
    // The room is the hidden button's (list.css), which stays.
    expect(container.querySelector('.datum-list-row-action')).not.toBeVisible();
    await waitFor(() => expect(option('A1')).toHaveFocus());
    await user.tab();
    expect(screen.getByRole('button', { name: 'After' })).toHaveFocus();
    hover.mockRestore();
  });
});

describe('ListBox with more of a group (decisions/0094)', () => {
  type Mode = 'manual' | 'automatic' | 'action';
  const page = (from: number, to: number) => Array.from({ length: to - from }, (_, i) => ({ value: `r${from + i + 1}`, label: `Row ${from + i + 1}` }));
  /** Two groups; the first shows `step` more at a press, of `total`. `later`: they come when `give` is called. */
  function Results({ mode = 'manual', total = 5, step = 2, later, onChange, onMore }: {
    mode?: Mode; total?: number; step?: number; later?: { give?: () => void }; onChange?: (value: string) => void; onMore?: () => void;
  }) {
    const [shown, setShown] = useState(2);
    const [v, setV] = useState<string | null>('r1');
    const add = () => setShown((n) => Math.min(n + step, total));
    if (later) later.give = add;
    const groups: ListGroup<string>[] = [
      { id: 'some', heading: 'Some', count: total, items: page(0, shown), more: shown < total ? { label: 'Show more', onMore: () => { onMore?.(); if (!later) add(); } } : undefined },
      { id: 'last', heading: 'Last', items: [{ value: 'z', label: 'Zed' }] },
    ];
    const change = (next: string) => { onChange?.(next); setV(next); };
    return mode === 'action'
      ? <ListBox label="Results" groups={groups} onAction={(next) => onChange?.(next)} />
      : <ListBox label="Results" groups={groups} value={v} onChange={change} activation={mode} />;
  }

  it.each(['manual', 'automatic', 'action'] as const)('is an option at the group\'s end that the arrows reach and nothing selects, in a list that is %s', async (mode) => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const onMore = vi.fn();
    render(<Results mode={mode} onChange={onChange} onMore={onMore} />);
    await user.tab();
    await user.keyboard('{ArrowDown}{ArrowDown}');
    expect(option('Show more')).toHaveFocus();
    expect(option('Show more')).toHaveAttribute('aria-selected', 'false');
    expect(stops()).toEqual(['Show more']);
    expect(onMore).not.toHaveBeenCalled();
    onChange.mockClear();
    await user.keyboard('{ArrowUp}');
    expect(option('Row 2')).toHaveFocus();
    // Back on the row that is selected already, in the list that follows the focus: nothing is chosen anew.
    expect(onChange).not.toHaveBeenCalled();
    await user.keyboard('{ArrowDown}{ArrowDown}');
    expect(option('Zed')).toHaveFocus();
    expect(onMore).not.toHaveBeenCalled();
  });

  it.each(['manual', 'automatic', 'action'] as const)('gives the focus to the first new row, also while there is still more, and chooses nothing, in a list that is %s', async (mode) => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Results mode={mode} onChange={onChange} />);
    act(() => option('Show more').focus());
    await user.keyboard('{Enter}');
    // One more press remains: the option is still there, further down, and does not keep the focus.
    expect(option('Row 3')).toHaveFocus();
    expect(stops()).toEqual(['Row 3']);
    act(() => option('Show more').focus());
    await user.keyboard(' ');
    expect(option('Row 5')).toHaveFocus();
    expect(screen.queryByRole('option', { name: 'Show more' })).toBeNull();
    expect(stops()).toEqual(['Row 5']);
    expect(onChange).not.toHaveBeenCalled();
    if (mode !== 'action') expect(chosen()).toEqual(['Row 1']);
  });

  it.each(['manual', 'automatic', 'action'] as const)('acts on a click, in a list that is %s', async (mode) => {
    const user = userEvent.setup();
    const onMore = vi.fn();
    render(<Results mode={mode} total={9} onMore={onMore} />);
    await user.click(option('Show more'));
    expect(option('Row 3')).toHaveFocus();
    expect(onMore).toHaveBeenCalledTimes(1);
  });

  it('chooses nothing with the second click of a double click, on the row that came under the pointer', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Results mode="automatic" total={9} onChange={onChange} />);
    await user.click(option('Show more'));
    // The browser counts the clicks at a place, whatever is there now.
    fireEvent.click(option('Row 3'), { detail: 2 });
    expect(onChange).not.toHaveBeenCalled();
    await user.click(option('Row 4'));
    fireEvent.click(option('Row 4'), { detail: 2 });
    expect(onChange).toHaveBeenLastCalledWith('r4');
  });

  it('asks once while the rows are awaited, for each group, and again when the product has rendered without them', async () => {
    const user = userEvent.setup();
    const [a, b] = [vi.fn(), vi.fn()];
    const draw = (count = 1) => (
      <ListBox label="Results" activation="manual" value={null} onChange={() => {}} groups={[
        { id: 'a', heading: 'A', items: page(0, count), more: { label: 'More of A', onMore: a } },
        { id: 'b', heading: 'B', items: [{ value: 'z', label: 'Zed' }], more: { label: 'More of B', onMore: b } },
      ]} />
    );
    const { rerender } = render(draw());
    act(() => option('More of A').focus());
    await user.keyboard('{Enter}{Enter} ');
    await user.click(option('More of B'));
    await user.click(option('More of A'));
    expect([a, b].map((each) => each.mock.calls.length)).toEqual([1, 1]);
    // It failed: the same rows again.
    rerender(draw());
    await user.click(option('More of A'));
    expect(a).toHaveBeenCalledTimes(2);
    rerender(draw(2));
    expect(option('Row 2')).toHaveFocus();
  });

  it('waits for rows that come later, and takes the focus from no other row or control', async () => {
    const user = userEvent.setup();
    const later: { give?: () => void } = {};
    const { unmount } = render(<Results later={later} />);
    act(() => option('Show more').focus());
    await user.keyboard('{Enter}');
    expect(option('Show more')).toHaveFocus();
    act(() => later.give!());
    expect(option('Row 3')).toHaveFocus();
    unmount();

    render(<Results later={later} />);
    act(() => option('Show more').focus());
    await user.keyboard('{Enter}{ArrowUp}');
    act(() => later.give!());
    expect(option('Row 2')).toHaveFocus();
  });

  it('leaves the focus on another group\'s option for more, where it went before the rows came', () => {
    const groups = (count: number): ListGroup<string>[] => [
      { id: 'a', heading: 'A', items: page(0, count), more: { label: 'More of A', onMore: () => {} } },
      { id: 'b', heading: 'B', items: [{ value: 'z', label: 'Zed' }], more: { label: 'More of B', onMore: () => {} } },
    ];
    const list = (count: number) => <ListBox label="L" activation="manual" value={null} onChange={() => {}} groups={groups(count)} />;
    const { rerender } = render(list(2));
    act(() => option('More of A').focus());
    fireEvent.click(option('More of A'));
    act(() => option('More of B').focus());
    rerender(list(4));
    expect(option('More of B')).toHaveFocus();
  });

  it('is not found by typing a name, and a group with no items is left out with it', async () => {
    const user = userEvent.setup();
    render(<ListBox label="L" activation="manual" value={null} onChange={() => {}} groups={[
      { id: 'a', heading: 'A', items: [{ value: 'r', label: 'Row' }, { value: 's', label: 'Sensor' }], more: { label: 'Show more', onMore: () => {} } },
      { id: 'b', heading: 'B', items: [], more: { label: 'Show the rest', onMore: () => {} } },
    ]} />);
    await user.tab();
    await user.keyboard('s');
    expect(option('Sensor')).toHaveFocus();
    await new Promise((done) => setTimeout(done, 550));
    await user.keyboard('s');
    expect(option('Sensor')).toHaveFocus();
    expect(screen.queryByRole('option', { name: 'Show the rest' })).toBeNull();
  });

  it('has no row menu', async () => {
    const user = userEvent.setup();
    const hover = vi.spyOn(window, 'matchMedia').mockImplementation((query) => ({ matches: true, media: query, onchange: null, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent: () => false }));
    render(<ListBox label="L" activation="manual" value="r" onChange={() => {}} rowAction={{ children: () => <MenuItem id="a">A</MenuItem> }}
      groups={[{ id: 'a', heading: 'A', items: [{ value: 'r', label: 'Row' }, { value: 's', label: 'Sensor' }], more: { label: 'Show more', onMore: () => {} } }]} />);
    await user.hover(option('Sensor'));
    expect(screen.getByRole('button', { name: 'Actions for Sensor' })).toBeInTheDocument();
    await user.hover(option('Show more'));
    expect(screen.queryByRole('button', { name: /Show more/ })).toBeNull();
    hover.mockRestore();
  });
});

describe('ListBox\'s ref', () => {
  it('gives an inline ref that keeps it in state the same handle each time (#424)', () => {
    const given = vi.fn();
    function Inline({ items }: { items: typeof ITEMS }) {
      const [, setList] = useState<ListBoxHandle<string> | null>(null);
      return <ListBox ref={(handle) => { if (handle) given(handle); setList(handle); }} label="Results" value={null} onChange={() => {}} items={items} />;
    }
    const { rerender } = render(<Inline items={ITEMS.slice(0, 1)} />);
    rerender(<Inline items={ITEMS} />);
    expect(new Set(given.mock.calls.map(([handle]) => handle as unknown)).size).toBe(1);
  });

  it('is one handle for the list\'s life, with the items as they are now, so it may be kept in state', () => {
    let handle: ListBoxHandle<string> | null = null;
    function InState({ items }: { items: typeof ITEMS }) {
      const [list, setList] = useState<ListBoxHandle<string> | null>(null);
      handle = list;
      return <ListBox ref={setList} label="Results" value={null} onChange={() => {}} items={items} />;
    }
    const { rerender } = render(<InState items={ITEMS.slice(0, 1)} />);
    const before = handle!;
    rerender(<InState items={ITEMS} />);
    expect(handle).toBe(before);
    let focused = false;
    act(() => { focused = before.focus('g4'); });
    expect(focused).toBe(true);
    expect(option('G4')).toHaveFocus();
  });
});
