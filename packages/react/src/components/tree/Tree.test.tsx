import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { Tree, treeRows, type TreeNode } from '../../index';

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

  it('flattens the open branches in order, with level and position', () => {
    const rows = treeRows(NODES, new Set(['g1', 's1']));
    expect(rows.map((r) => [r.node.value, r.level, r.posInSet, r.setSize])).toEqual([
      ['g1', 1, 1, 2], ['s1', 2, 1, 2], ['g2', 3, 1, 2], ['g3', 3, 2, 2], ['c1', 2, 2, 2], ['g9', 1, 2, 2],
    ]);
    expect(rows.find((r) => r.node.value === 'c1')?.branch).toBe(false);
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
