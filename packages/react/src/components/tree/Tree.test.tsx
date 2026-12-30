import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode, useState } from 'react';
import { ContextMenu, MenuItem, Tree, treeRows, treeTarget, useContextMenu, type TreeHandle, type TreeNode } from '../../index';

describe('Tree', () => {
  const NODES: TreeNode<string>[] = [
    { value: 'g1', label: 'G1 System is safe', meta: 'goal', children: [
      { value: 's1', label: 'S1 Argue over hazards', meta: 'strategy', children: [
        { value: 'g2', label: 'G2 Hazard H1 is controlled', meta: 'goal' },
        { value: 'g3', label: 'G3 Hazard H2 is controlled', meta: 'goal' },
      ] },
      { value: 'c1', label: 'C1 Operating context', meta: 'context', children: [] },
    ] },
    { value: 'g9', label: 'G9 Hazards are complete', meta: 'goal' },
  ];

  function Demo({ initial = ['g1'], start = 'g1', onSelect }: { initial?: string[]; start?: string | null; onSelect?: (v: string) => void }) {
    const [selected, setSelected] = useState<string | null>(start);
    const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set(initial));
    return <Tree label="Argument" nodes={NODES} selected={selected} expanded={expanded} onExpandedChange={setExpanded}
      onSelect={(v) => { setSelected(v); onSelect?.(v); }} />;
  }
  const item = (name: RegExp) => screen.getByRole('treeitem', { name });

  it('marks a meta of up to four characters, which stays beside a long name (#387)', () => {
    const nodes = [['a', 'G1'], ['b', 'goal'], ['c', 'Lanes'], ['d', <b key="d">Sn2</b>], ['e', <svg key="e" />], ['f', '道路']] as const;
    const { container } = render(<Tree label="Metas" selected={null} onSelect={() => {}} expanded={new Set<string>()} onExpandedChange={() => {}}
      nodes={nodes.map(([value, meta]) => ({ value, label: value, textValue: value, meta }))} />);
    expect([...container.querySelectorAll('.datum-list-item-meta')].map((el) => el.hasAttribute('data-short'))).toEqual([true, true, false, true, false, true]);
  });

  it('flattens the open branches in order, with level and position', () => {
    const rows = treeRows(NODES, new Set(['g1', 's1']));
    expect(rows.map((r) => [r.node.value, r.level, r.posInSet, r.setSize])).toEqual([
      ['g1', 1, 1, 2], ['s1', 2, 1, 2], ['g2', 3, 1, 2], ['g3', 3, 2, 2], ['c1', 2, 2, 2], ['g9', 1, 2, 2],
    ]);
    expect(rows.find((r) => r.node.value === 'c1')?.branch).toBe(false);
  });

  describe('a chain 20,000 levels deep (#374)', () => {
    const expanded = new Set<string>();
    let root: TreeNode<string> = { value: '20000', label: 'Leaf' };
    for (let level = 19999; level > 0; level--) {
      const value = String(level);
      expanded.add(value);
      root = { value, label: value, children: [root] };
    }

    it('lists every level when expanded', () => {
      const rows = treeRows([root], expanded);
      expect(rows).toHaveLength(20000);
      expect(rows.at(-1)).toMatchObject({ level: 20000, parent: '19999', node: { value: '20000' } });
    });

    it('keeps the Tab stop on the closed ancestor of a selected leaf', () => {
      render(<Tree label="Deep" nodes={[{ value: 'other', label: 'Other' }, root]} selected="20000"
        expanded={new Set<string>()} onExpandedChange={() => {}} onSelect={() => {}} />);
      expect(item(/^1$/)).toHaveAttribute('tabindex', '0');
      expect(screen.getAllByRole('treeitem')).toHaveLength(2);
    });
  });

  it('exposes the tree pattern with one Tab stop', async () => {
    const user = userEvent.setup();
    render(<Demo />);
    expect(screen.getByRole('tree', { name: 'Argument' })).toBeInTheDocument();
    const g1 = item(/^G1/);
    expect(g1).toHaveAttribute('aria-level', '1');
    expect(g1).toHaveAttribute('aria-expanded', 'true');
    expect(g1).toHaveAttribute('aria-selected', 'true');
    expect(item(/^S1/)).toHaveAttribute('aria-expanded', 'false');
    expect(item(/^C1/)).not.toHaveAttribute('aria-expanded');
    expect(item(/^S1/)).toHaveAttribute('aria-level', '2');
    expect(screen.getAllByRole('treeitem').filter((el) => el.tabIndex === 0)).toHaveLength(1);
    await user.tab();
    expect(g1).toHaveFocus();
  });

  it('moves with the APG keys, and selection follows', async () => {
    const user = userEvent.setup();
    render(<Demo />);
    await user.tab();
    await user.keyboard('{ArrowDown}');
    expect(item(/^S1/)).toHaveFocus();
    expect(item(/^S1/)).toHaveAttribute('aria-selected', 'true');
    await user.keyboard('{ArrowRight}');
    expect(item(/^S1/)).toHaveAttribute('aria-expanded', 'true');
    expect(item(/^S1/)).toHaveFocus();
    await user.keyboard('{ArrowRight}');
    expect(item(/^G2/)).toHaveFocus();
    await user.keyboard('{ArrowLeft}');
    expect(item(/^S1/)).toHaveFocus();
    await user.keyboard('{ArrowLeft}');
    expect(item(/^S1/)).toHaveAttribute('aria-expanded', 'false');
    await user.keyboard('{End}');
    expect(item(/^G9/)).toHaveFocus();
    await user.keyboard('{ArrowDown}');
    expect(item(/^G9/)).toHaveFocus();
    await user.keyboard('{Home}');
    expect(item(/^G1/)).toHaveFocus();
    await user.keyboard('{ArrowUp}');
    expect(item(/^G1/)).toHaveFocus();
  });

  it('opens every sibling with *, and moves by typed name', async () => {
    const user = userEvent.setup();
    render(<Demo />);
    await user.tab();
    await user.keyboard('{ArrowDown}*');
    expect(item(/^S1/)).toHaveAttribute('aria-expanded', 'true');
    await user.keyboard('c');
    expect(item(/^C1/)).toHaveFocus();
    await user.keyboard('{Home}gg');
    expect(item(/^G3/)).toHaveFocus();
  });

  it('toggles from the mark without selecting, and keeps focus out of <body> when a branch closes over it', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(<Demo initial={['g1', 's1']} start="g2" onSelect={onSelect} />);
    item(/^G2/).focus();
    const mark = item(/^G1/).querySelector('.datum-tree-toggle')!;
    await user.click(mark);
    expect(onSelect).not.toHaveBeenCalled();
    expect(screen.queryByRole('treeitem', { name: /^G2/ })).not.toBeInTheDocument();
    expect(item(/^G1/)).toHaveFocus();
    expect(item(/^G1/).tabIndex).toBe(0);
  });

  it('keeps the Tab stop on the focused row after a branch closes and reopens, so Tab leaves the tree', async () => {
    const user = userEvent.setup();
    render(<><Demo initial={['g1', 's1']} start="g2" /><button type="button">After</button></>);
    item(/^G2/).focus();
    const mark = () => item(/^G1/).querySelector('.datum-tree-toggle')!;
    await user.click(mark());
    expect(item(/^G1/)).toHaveFocus();
    await user.click(mark());
    expect(item(/^G2/)).toBeInTheDocument();
    expect(item(/^G1/).tabIndex).toBe(0);
    expect(item(/^G2/).tabIndex).toBe(-1);
    await user.tab();
    expect(screen.getByRole('button', { name: 'After' })).toHaveFocus();
  });

  it('gives the Tab stop back to the selection when the focus leaves for no element, as a button click in WebKit does (#63)', () => {
    function Outside() {
      const [selected, setSelected] = useState<string | null>('g2');
      return <><Tree label="Argument" nodes={NODES} selected={selected} expanded={new Set(['g1', 's1'])} onExpandedChange={() => {}} onSelect={setSelected} />
        <button type="button" onClick={() => setSelected('g9')}>Select G9</button></>;
    }
    render(<Outside />);
    item(/^C1/).focus();
    // WebKit focuses no button on a click: the focus goes to <body>, with no related target.
    act(() => item(/^C1/).blur());
    act(() => screen.getByRole('button', { name: 'Select G9' }).click());
    expect(item(/^G9/).tabIndex).toBe(0);
    expect(item(/^C1/).tabIndex).toBe(-1);
  });

  it('moves focus to the Tab stop when new data removes the focused row and its ancestors', () => {
    const other: TreeNode<string>[] = [{ value: 'g9', label: 'G9 Hazards are complete', meta: 'goal' }];
    const props = { label: 'Argument', selected: null, onSelect: () => {}, expanded: new Set(['g1']), onExpandedChange: () => {} };
    const { rerender } = render(<Tree {...props} nodes={NODES} />);
    item(/^C1/).focus();
    rerender(<Tree {...props} nodes={other} />);
    expect(item(/^G9/)).toHaveFocus();
  });

  it('puts the Tab stop on the visible ancestor of a hidden selection', () => {
    render(<Demo initial={[]} start="g3" />);
    expect(item(/^G1/).tabIndex).toBe(0);
    expect(item(/^G1/)).toHaveAttribute('aria-selected', 'false');
  });

  it('indents any depth', () => {
    const deep: TreeNode<string>[] = [{ value: 'a', label: 'A', children: [{ value: 'b', label: 'B', children: [{ value: 'c', label: 'C', children: [{ value: 'd', label: 'D', children: [{ value: 'e', label: 'E' }] }] }] }] }];
    render(<Tree label="Deep" nodes={deep} selected={null} onSelect={() => {}} expanded={new Set(['a', 'b', 'c', 'd'])} onExpandedChange={() => {}} />);
    expect(item(/^E/).style.getPropertyValue('--datum-level')).toBe('5');
  });
});

describe('Tree: a row\'s part (decisions/0068)', () => {
  const line = (from: string, to: string) => ({ label: `Supported by line, ${from} to ${to}` });
  const NODES: TreeNode<string>[] = [
    // A root's part is ignored: a root has no parent to be placed under.
    { value: 'g1', label: 'G1 System is safe', meta: 'goal', part: line('nothing', 'G1'), children: [
      { value: 's1', label: 'S1 Argue over hazards', meta: 'strategy', part: line('G1', 'S1'), children: [
        { value: 'g2', label: 'G2 Hazard H1 is controlled', meta: 'goal', part: line('S1', 'G2') },
        { value: 'g3', label: 'G3 Hazard H2 is controlled', meta: 'goal', part: line('S1', 'G3') },
      ] },
      { value: 'c1', label: 'C1 Operating context', meta: 'context' },
    ] },
  ];

  function Demo({ start = 's1', part = false, onSelect }: { start?: string | null; part?: boolean; onSelect?: (v: string, part: boolean) => void }) {
    const [selected, setSelected] = useState<{ value: string | null; part: boolean }>({ value: start, part });
    const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set(['g1', 's1']));
    return (
      <>
        <Tree label="Argument" nodes={NODES} selected={selected.value} selectedPart={selected.part} expanded={expanded} onExpandedChange={setExpanded}
          onSelect={(value, isPart) => { setSelected({ value, part: isPart }); onSelect?.(value, isPart); }} />
        <button type="button" onClick={() => setSelected({ value: 's1', part: true })}>Select Line</button>
      </>
    );
  }
  const item = (name: RegExp) => screen.getByRole('treeitem', { name });

  it('moves to the part with Alt+Up, in the row\'s place and named by the product, and back with Alt+Down', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(<Demo start="g3" onSelect={onSelect} />);
    await user.tab();
    expect(item(/^G3/)).toHaveFocus();
    await user.keyboard('{Alt>}{ArrowUp}{/Alt}');
    const part = item(/^Supported by line, S1 to G3$/);
    expect(part).toHaveFocus();
    expect(onSelect).toHaveBeenLastCalledWith('g3', true);
    expect(part).toHaveAttribute('aria-level', '3');
    expect(part).toHaveAttribute('aria-posinset', '2');
    expect(part).toHaveAttribute('aria-setsize', '2');
    expect(part).toHaveAttribute('aria-selected', 'true');
    expect(part).toHaveAttribute('data-part', 'active');
    expect(part.tabIndex).toBe(0);
    expect(screen.queryByRole('treeitem', { name: /^G3/ })).not.toBeInTheDocument();
    expect(screen.getAllByRole('treeitem', { selected: true })).toEqual([part]);
    await user.keyboard('{Alt>}{ArrowDown}{/Alt}');
    expect(item(/^G3/)).toHaveFocus();
    expect(item(/^G3/)).toHaveAttribute('aria-selected', 'true');
    expect(item(/^G3/)).not.toHaveAttribute('data-part');
    expect(onSelect).toHaveBeenLastCalledWith('g3', false);
  });

  it('keeps a branch\'s aria-expanded on its part, since Left and Right act on the row\'s branch from it', async () => {
    const user = userEvent.setup();
    render(<Demo start="s1" />);
    await user.tab();
    await user.keyboard('{Alt>}{ArrowUp}{/Alt}');
    expect(item(/^Supported by line, G1 to S1/)).toHaveAttribute('aria-expanded', 'true');
    await user.keyboard('{ArrowLeft}');
    expect(item(/^Supported by line, G1 to S1/)).toHaveAttribute('aria-expanded', 'false');
    expect(item(/^Supported by line, G1 to S1/)).toHaveFocus();
    await user.keyboard('{Alt>}{ArrowDown}{/Alt}');
    expect(item(/^S1/)).toHaveAttribute('aria-expanded', 'false');
  });

  it('ignores Alt+Up on a root and on a row with no part, and Alt+Down on a row', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(<Demo start="g1" onSelect={onSelect} />);
    await user.tab();
    await user.keyboard('{Alt>}{ArrowUp}{/Alt}');
    expect(item(/^G1/)).toHaveFocus();
    expect(screen.queryByRole('treeitem', { name: /^Supported by line, nothing/ })).not.toBeInTheDocument();
    await user.keyboard('{Alt>}{ArrowDown}{/Alt}');
    expect(item(/^G1/)).toHaveFocus();
    await user.keyboard('{End}');
    expect(item(/^C1/)).toHaveFocus();
    onSelect.mockClear();
    await user.keyboard('{Alt>}{ArrowUp}{/Alt}');
    expect(item(/^C1/)).toHaveFocus();
    expect(onSelect).not.toHaveBeenCalled();
    expect(document.querySelector('[data-part]')).toBeNull();
  });

  it('moves from the part as from its row: Down counts rows, Up and Left too', async () => {
    const user = userEvent.setup();
    render(<Demo start="g2" />);
    await user.tab();
    await user.keyboard('{Alt>}{ArrowUp}{/Alt}{ArrowDown}');
    expect(item(/^G3/)).toHaveFocus();
    expect(item(/^G3/)).toHaveAttribute('aria-selected', 'true');
    expect(document.querySelector('[data-part]')).toBeNull();
    await user.keyboard('{Alt>}{ArrowUp}{/Alt}{ArrowUp}');
    expect(item(/^G2/)).toHaveFocus();
    await user.keyboard('{Alt>}{ArrowUp}{/Alt}{ArrowLeft}');
    expect(item(/^S1/)).toHaveFocus();
    await user.keyboard('{Alt>}{ArrowUp}{/Alt}{Home}');
    expect(item(/^G1/)).toHaveFocus();
  });

  it('draws the elbow on a row whose part is selected while the focus is on another row, and the row is not selected', async () => {
    render(<Tree label="Argument" nodes={NODES} selected="g3" selectedPart expanded={new Set(['g1', 's1'])} onExpandedChange={() => {}} onSelect={() => {}} />);
    // With the focus outside, the Tab stop is the selection: the part.
    const part = item(/^Supported by line, S1 to G3/);
    expect(part).toHaveAttribute('data-part', 'active');
    expect(part.tabIndex).toBe(0);
    act(() => item(/^G2/).focus());
    const row = item(/^G3/);
    expect(row).toHaveAttribute('data-part', 'selected');
    expect(row).toHaveAttribute('aria-selected', 'false');
    expect(row.querySelector('.datum-tree-toggle > .datum-tree-part')).not.toBeNull();
  });

  it('moves the focus to the part when the product selects it, as from a Select Line command', async () => {
    const user = userEvent.setup();
    render(<Demo start="s1" />);
    await user.tab();
    expect(item(/^S1/)).toHaveFocus();
    // The command's menu gives the focus back to the row before the product acts (decisions/0057).
    const command = screen.getByRole('button', { name: 'Select Line' });
    command.addEventListener('click', () => item(/^S1/).focus());
    await user.click(command);
    expect(item(/^Supported by line, G1 to S1/)).toHaveFocus();
  });

  it('selects the row from a click on the part, and keeps the focus on it', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(<Demo start="g3" onSelect={onSelect} />);
    await user.tab();
    await user.keyboard('{Alt>}{ArrowUp}{/Alt}');
    await user.click(item(/^Supported by line, S1 to G3/));
    expect(onSelect).toHaveBeenLastCalledWith('g3', false);
    expect(item(/^G3/)).toHaveFocus();
    expect(item(/^G3/)).toHaveAttribute('aria-selected', 'true');
  });

  it('tells a Delete key and a context menu which was the target, the part only from a key', async () => {
    const user = userEvent.setup();
    const deleted = vi.fn();
    render(
      <div onKeyDown={(event) => { if (event.key === 'Delete') deleted(treeTarget(event.target)); }}>
        <Demo start="g3" />
      </div>,
    );
    await user.tab();
    await user.keyboard('{Delete}');
    expect(deleted).toHaveBeenLastCalledWith({ value: 'g3', part: false });
    await user.keyboard('{Alt>}{ArrowUp}{/Alt}{Delete}');
    expect(deleted).toHaveBeenLastCalledWith({ value: 'g3', part: true });
    const part = item(/^Supported by line, S1 to G3/);
    expect(treeTarget(part, 'keyboard')).toEqual({ value: 'g3', part: true });
    expect(treeTarget(part, 'pointer')).toEqual({ value: 'g3', part: false });
    expect(treeTarget(part.querySelector('.datum-list-item-label'), 'keyboard')).toEqual({ value: 'g3', part: true });
    expect(treeTarget(document.body)).toBeNull();
  });

  it('lets Tab leave the part, in StrictMode too, where a ref is let go while its element stays', async () => {
    const user = userEvent.setup();
    render(<StrictMode><Demo start="g3" /></StrictMode>);
    await user.tab();
    await user.keyboard('{Alt>}{ArrowUp}{/Alt}');
    expect(item(/^Supported by line, S1 to G3/)).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Select Line' })).toHaveFocus();
    await user.tab({ shift: true });
    expect(item(/^Supported by line, S1 to G3/)).toHaveFocus();
  });

  // A product that keeps its selection where it was: the part has the focus and is not selected.
  function MenuOnPart({ selected }: { selected: string }) {
    const menu = useContextMenu();
    return (
      <>
        <div {...menu.triggerProps}>
          <Tree label="Argument" nodes={NODES} selected={selected} expanded={new Set(['g1', 's1'])} onExpandedChange={() => {}} onSelect={() => {}} />
        </div>
        <ContextMenu label="Line" {...menu.menuProps}><MenuItem id="delete">Delete line</MenuItem></ContextMenu>
      </>
    );
  }

  it.each([['its own row', 'g2'], ['another row', 'g3']])('keeps a focused, unselected part through a menu opened on it by key, with the selection on %s', async (_, selected) => {
    const user = userEvent.setup();
    render(<MenuOnPart selected={selected} />);
    act(() => item(/^G2/).focus());
    await user.keyboard('{Alt>}{ArrowUp}{/Alt}');
    const part = item(/^Supported by line, S1 to G2/);
    expect(part).toHaveFocus();
    expect(part).toHaveAttribute('aria-selected', 'false');
    await user.keyboard('{Shift>}{F10}{/Shift}');
    await waitFor(() => expect(screen.getByRole('menuitem', { name: 'Delete line' })).toHaveFocus());
    expect(part).toBeInTheDocument();
    expect(part).toHaveAttribute('data-context-target');
    expect(part).toHaveAttribute('data-part', 'active');
    await user.keyboard('{Escape}');
    await waitFor(() => expect(item(/^Supported by line, S1 to G2/)).toHaveFocus());
  });

  it('makes the part its row again for good once the focus has been on another row', async () => {
    render(
      <>
        <Tree label="Argument" nodes={NODES} selected="g3" expanded={new Set(['g1', 's1'])} onExpandedChange={() => {}} onSelect={() => {}} />
        <button type="button">After</button>
      </>,
    );
    const user = userEvent.setup();
    act(() => item(/^G2/).focus());
    await user.keyboard('{Alt>}{ArrowUp}{/Alt}');
    expect(item(/^Supported by line, S1 to G2/)).toHaveFocus();
    act(() => item(/^G3/).focus());
    expect(item(/^G2/)).not.toHaveAttribute('data-part');
    act(() => screen.getByRole('button', { name: 'After' }).focus());
    expect(item(/^G2/)).not.toHaveAttribute('data-part');
    expect(screen.queryByRole('treeitem', { name: /^Supported by line, S1 to G2/ })).toBeNull();
  });

  it('selects the part with Space or Enter when it is not selected', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    // A product that keeps the row selected: the part still takes the focus, and Space selects it.
    render(<Tree label="Argument" nodes={NODES} selected="g2" expanded={new Set(['g1', 's1'])} onExpandedChange={() => {}} onSelect={onSelect} />);
    await user.tab();
    await user.keyboard('{Alt>}{ArrowUp}{/Alt}');
    const part = item(/^Supported by line, S1 to G2/);
    expect(part).toHaveFocus();
    expect(part).toHaveAttribute('aria-selected', 'false');
    onSelect.mockClear();
    await user.keyboard(' ');
    expect(onSelect).toHaveBeenCalledWith('g2', true);
  });
});

describe('Tree\'s ref (#424)', () => {
  it('is one handle for the tree\'s life, with the rows as they are now, so it may be kept in state', () => {
    const scrolled = vi.fn();
    const original = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = scrolled;
    try {
      const given = vi.fn();
      const nodes = (values: string[]) => values.map((value) => ({ value, label: `Node ${value}` }));
      function InState({ values }: { values: string[] }) {
        const [tree, setTree] = useState<TreeHandle<string> | null>(null);
        given(tree);
        return <Tree ref={setTree} label="Argument" nodes={nodes(values)} selected={null} onSelect={() => {}}
          expanded={new Set<string>()} onExpandedChange={() => {}} />;
      }
      const { rerender } = render(<InState values={['a']} />);
      rerender(<InState values={['a', 'b']} />);
      rerender(<InState values={['a', 'b', 'c']} />);
      const handles = new Set(given.mock.calls.map(([handle]) => handle as TreeHandle<string> | null).filter((handle) => handle !== null));
      expect(handles.size).toBe(1);
      act(() => [...handles][0]!.scrollToRow('c'));
      expect(scrolled.mock.contexts.at(-1)).toBe(screen.getByRole('treeitem', { name: 'Node c' }));
    } finally {
      Element.prototype.scrollIntoView = original;
    }
  });

  it('gives an inline ref that keeps it in state the same handle each time', () => {
    const given = vi.fn();
    function Inline({ selected }: { selected: string | null }) {
      const [, setTree] = useState<TreeHandle<string> | null>(null);
      return <Tree ref={(handle) => { if (handle) given(handle); setTree(handle); }} label="Argument" nodes={[{ value: 'a', label: 'Node a' }]} selected={selected} onSelect={() => {}}
        expanded={new Set<string>()} onExpandedChange={() => {}} />;
    }
    const { rerender } = render(<Inline selected={null} />);
    rerender(<Inline selected="a" />);
    expect(new Set(given.mock.calls.map(([handle]) => handle as unknown)).size).toBe(1);
  });

  it('gives the handle to a ref that does not change once, over several renders', () => {
    const given = vi.fn();
    const props = { label: 'Argument', nodes: [{ value: 'a', label: 'Node a' }], selected: null, onSelect: () => {}, expanded: new Set<string>(), onExpandedChange: () => {} };
    const { rerender } = render(<Tree ref={given} {...props} />);
    rerender(<Tree ref={given} {...props} selected="a" />);
    rerender(<Tree ref={given} {...props} />);
    expect(given).toHaveBeenCalledTimes(1);
  });
});
