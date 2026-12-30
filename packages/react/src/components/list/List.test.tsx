import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { ListBox, MenuItem, PropertyGrid, PropertyRow, Toggletip } from '../../index';

describe('ListBox', () => {
  it('selects with arrow keys', async () => {
    const user = userEvent.setup();
    function Demo() {
      const [v, setV] = useState<string | null>('a');
      return <ListBox label="Entities" value={v} onChange={setV}
        items={[{ value: 'a', label: 'Ego' }, { value: 'b', label: 'Target' }]} />;
    }
    render(<Demo />);
    await user.tab();
    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('option', { name: 'Target' })).toHaveAttribute('aria-selected', 'true');
  });
});

describe('ListBox inset (#141)', () => {
  it('marks the list, with items and with groups, and only when asked', () => {
    const items = [{ value: 'a', label: 'Ego' }];
    const { rerender } = render(<ListBox label="Files" onAction={() => {}} items={items} inset />);
    expect(screen.getByRole('listbox')).toHaveAttribute('data-inset');
    rerender(<ListBox label="Files" onAction={() => {}} groups={[{ id: 'g', heading: 'Today', items }]} inset />);
    expect(screen.getByRole('listbox')).toHaveAttribute('data-inset');
    rerender(<ListBox label="Files" onAction={() => {}} items={items} />);
    expect(screen.getByRole('listbox')).not.toHaveAttribute('data-inset');
  });
});

describe('ListBox with nothing selected (#140)', () => {
  const FLAT = [
    { value: 'a', label: 'Ego' },
    { value: 'b', label: 'Target' },
    { value: 'c', label: 'Pedestrian' },
  ];
  const GROUPS = [
    { id: 'g7', heading: 'G7 Software is acceptably safe', items: [
      { value: 'f1', label: 'No hazard named' },
      { value: 'f2', label: 'Plan, not result' },
    ] },
    { id: 'sn2', heading: 'Sn2 Test report', items: [
      { value: 'f3', label: 'Report undated' },
      { value: 'f4', label: 'Scope unclear', disabled: true },
    ] },
  ];
  type Item = { value: string; label: string; disabled?: boolean };
  type Group = { id: string; heading: string; items: Item[] };
  function Flat({ items }: { items: Item[] }) {
    const [v, setV] = useState<string | null>(null);
    return <ListBox label="Entities" value={v} onChange={setV} items={items} />;
  }
  function Grouped({ groups }: { groups: Group[] }) {
    const [v, setV] = useState<string | null>(null);
    return <ListBox label="Findings" value={v} onChange={setV} groups={groups} />;
  }
  const option = (name: string) => screen.getByRole('option', { name });
  const selected = () => screen.getAllByRole('option').filter((o) => o.getAttribute('aria-selected') === 'true')
    .map((o) => o.textContent);

  it('selects the item that holds the Tab stop with the first ArrowDown, then moves on', async () => {
    const user = userEvent.setup();
    render(<Flat items={FLAT} />);
    await user.tab();
    expect(option('Ego')).toHaveFocus();
    expect(selected()).toEqual([]);
    await user.keyboard('{ArrowDown}');
    expect(option('Ego')).toHaveFocus();
    expect(selected()).toEqual(['Ego']);
    await user.keyboard('{ArrowDown}');
    expect(option('Target')).toHaveFocus();
    expect(selected()).toEqual(['Target']);
  });

  it('selects the first available item with the first ArrowDown when the first is unavailable', async () => {
    const user = userEvent.setup();
    render(<Flat items={[{ ...FLAT[0]!, disabled: true }, FLAT[1]!, FLAT[2]!]} />);
    await user.tab();
    expect(option('Target')).toHaveFocus();
    await user.keyboard('{ArrowDown}');
    expect(option('Target')).toHaveFocus();
    expect(selected()).toEqual(['Target']);
  });

  it('selects the last available item with the first ArrowUp, as a native list box does', async () => {
    const user = userEvent.setup();
    render(<Flat items={[FLAT[0]!, FLAT[1]!, { ...FLAT[2]!, disabled: true }]} />);
    await user.tab();
    await user.keyboard('{ArrowUp}');
    expect(option('Target')).toHaveFocus();
    expect(selected()).toEqual(['Target']);
  });

  it('keeps Home and End as they were', async () => {
    const user = userEvent.setup();
    const { unmount } = render(<Flat items={FLAT} />);
    await user.tab();
    await user.keyboard('{End}');
    expect(selected()).toEqual(['Pedestrian']);
    unmount();
    render(<Flat items={FLAT} />);
    await user.tab();
    await user.keyboard('{Home}');
    expect(selected()).toEqual(['Ego']);
  });

  it('selects the first group\'s first item with the first ArrowDown in a grouped list', async () => {
    const user = userEvent.setup();
    render(<Grouped groups={GROUPS} />);
    await user.tab();
    await user.keyboard('{ArrowDown}');
    expect(option('No hazard named')).toHaveFocus();
    expect(selected()).toEqual(['No hazard named']);
    await user.keyboard('{ArrowDown}{ArrowDown}');
    expect(option('Report undated')).toHaveFocus();
  });

  it('selects the first available item, in a later group, with the first ArrowDown when the ones before are unavailable', async () => {
    const user = userEvent.setup();
    render(<Grouped groups={[
      { ...GROUPS[0]!, items: GROUPS[0]!.items.map((item) => ({ ...item, disabled: true })) },
      { ...GROUPS[1]!, items: GROUPS[1]!.items.map((item) => ({ ...item, disabled: false })) },
    ]} />);
    await user.tab();
    expect(option('Report undated')).toHaveFocus();
    await user.keyboard('{ArrowDown}');
    expect(option('Report undated')).toHaveFocus();
    expect(selected()).toEqual(['Report undated']);
  });

  it('treats a value that is not among the items as nothing selected', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<ListBox label="Entities" value={'gone' as string} onChange={onChange} items={FLAT} />);
    await user.tab();
    await user.keyboard('{ArrowDown}');
    expect(onChange).toHaveBeenLastCalledWith('a');
  });

  it('leaves an action list moving from the item that holds the Tab stop (decisions/0047)', async () => {
    const user = userEvent.setup();
    render(<ListBox label="Recent files" items={FLAT} onAction={() => {}} />);
    await user.tab();
    await user.keyboard('{ArrowDown}');
    expect(option('Target')).toHaveFocus();
  });
});

describe('ListBox with an action (#128)', () => {
  const FILES = [
    { value: 'aeb', label: 'Braking system' },
    { value: 'lka', label: 'Steering assistance' },
    { value: 'per', label: 'Perception' },
    { value: 'old', label: 'Archived case', disabled: true },
  ];
  function Recent({ onAction, items = FILES }: { onAction: (value: string) => void; items?: typeof FILES }) {
    return (
      <>
        <button type="button">Before</button>
        <ListBox label="Recent files" items={items} onAction={onAction} />
        <button type="button">After</button>
      </>
    );
  }
  const option = (name: string) => screen.getByRole('option', { name });
  const noneSelected = () => screen.getAllByRole('option').every((o) => o.getAttribute('aria-selected') === 'false');

  it('moves the focus with the arrows, Home and End, and selects nothing and opens nothing', async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();
    render(<Recent onAction={onAction} />);
    await user.tab();
    await user.tab();
    expect(option('Braking system')).toHaveFocus();
    await user.keyboard('{ArrowDown}');
    expect(option('Steering assistance')).toHaveFocus();
    await user.keyboard('{End}');
    // The unavailable item is skipped, as in a selection list.
    expect(option('Perception')).toHaveFocus();
    await user.keyboard('{Home}');
    expect(option('Braking system')).toHaveFocus();
    expect(noneSelected()).toBe(true);
    expect(onAction).not.toHaveBeenCalled();
  });

  it('opens the focused item with Enter or Space with no modifier, and with a click', async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();
    render(<Recent onAction={onAction} />);
    await user.tab();
    await user.tab();
    await user.keyboard('{ArrowDown}{Enter}');
    expect(onAction).toHaveBeenLastCalledWith('lka');
    await user.keyboard('{ArrowDown} ');
    expect(onAction).toHaveBeenLastCalledWith('per');
    onAction.mockClear();
    await user.keyboard('{Shift>}{Enter}{/Shift}{Control>} {/Control}{Alt>}{Enter}{/Alt}');
    expect(onAction).not.toHaveBeenCalled();
    await user.click(option('Braking system'));
    expect(onAction).toHaveBeenCalledWith('aeb');
    expect(option('Braking system')).toHaveFocus();
    expect(noneSelected()).toBe(true);
  });

  it('opens nothing from an unavailable item', async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();
    render(<Recent onAction={onAction} />);
    await user.click(option('Archived case'));
    fireEvent.keyDown(option('Archived case'), { key: 'Enter' });
    expect(onAction).not.toHaveBeenCalled();
  });

  it('opens once while Enter is held', () => {
    const onAction = vi.fn();
    render(<Recent onAction={onAction} />);
    const first = option('Braking system');
    act(() => first.focus());
    fireEvent.keyDown(first, { key: 'Enter' });
    fireEvent.keyDown(first, { key: 'Enter', repeat: true });
    fireEvent.keyDown(first, { key: ' ', repeat: true });
    expect(onAction).toHaveBeenCalledTimes(1);
  });

  it('opens on Space\'s release, so a button the action focuses does not take the release', async () => {
    const user = userEvent.setup();
    const onPress = vi.fn();
    function Confirming() {
      const [asking, setAsking] = useState(false);
      const discard = useRef<HTMLButtonElement>(null);
      // The action opens a question and focuses its first button, as a product's dialog does.
      return (
        <>
          <ListBox label="Recent files" items={FILES} onAction={() => { flushSync(() => setAsking(true)); discard.current?.focus(); }} />
          {/* A button that, like Firefox's own, acts when Space comes up on it. */}
          {asking ? <button type="button" ref={discard} onKeyUp={(event) => { if (event.key === ' ') onPress(); }}>Discard</button> : null}
        </>
      );
    }
    render(<Confirming />);
    await user.tab();
    await user.keyboard(' ');
    expect(screen.getByRole('button', { name: 'Discard' })).toHaveFocus();
    expect(onPress).not.toHaveBeenCalled();
  });

  it('shows a key\'s press on the item while Enter or Space is down', () => {
    render(<Recent onAction={() => {}} />);
    const first = option('Braking system');
    act(() => first.focus());
    fireEvent.keyDown(first, { key: ' ' });
    expect(first).toHaveAttribute('data-pressed');
    fireEvent.keyUp(first, { key: ' ' });
    expect(first).not.toHaveAttribute('data-pressed');
  });

  it('opens once for a double click', async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();
    render(<Recent onAction={onAction} />);
    await user.dblClick(option('Steering assistance'));
    expect(onAction).toHaveBeenCalledTimes(1);
    expect(onAction).toHaveBeenCalledWith('lka');
  });

  it('keeps the focus off an unavailable item a click lands on, so the keys go on from where they were', async () => {
    const user = userEvent.setup();
    render(<Recent onAction={() => {}} />);
    await user.click(option('Steering assistance'));
    await user.click(option('Archived case'));
    expect(option('Steering assistance')).toHaveFocus();
    await user.keyboard('{ArrowDown}');
    expect(option('Perception')).toHaveFocus();
  });

  it('keeps the Tab stop on the last item focused, without selecting it, also when the window loses the focus', async () => {
    const user = userEvent.setup();
    render(<Recent onAction={() => {}} />);
    await user.tab();
    await user.tab();
    await user.keyboard('{ArrowDown}{ArrowDown}');
    expect(option('Perception')).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'After' })).toHaveFocus();
    await user.tab({ shift: true });
    expect(option('Perception')).toHaveFocus();
    // The window loses the focus: a blur with no related target.
    act(() => option('Perception').blur());
    expect(option('Perception')).toHaveAttribute('tabindex', '0');
    act(() => screen.getByRole('button', { name: 'Before' }).focus());
    await user.tab();
    expect(option('Perception')).toHaveFocus();
    expect(noneSelected()).toBe(true);
  });

  it('falls back to the first available item when the one it kept goes, and keeps a Tab stop when none is available', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<Recent onAction={() => {}} />);
    await user.click(option('Perception'));
    // The focus is elsewhere: with it in the list, it goes to the item at the place of the one that went (#145).
    await user.tab();
    rerender(<Recent onAction={() => {}} items={FILES.filter((f) => f.value !== 'per')} />);
    expect(option('Braking system')).toHaveAttribute('tabindex', '0');
    rerender(<Recent onAction={() => {}} items={FILES.map((f) => ({ ...f, disabled: true }))} />);
    // The item last focused is back, and nothing is available: the place is kept (decisions/0052).
    expect(option('Perception')).toHaveAttribute('tabindex', '0');
  });

  it('marks the list as an action list for the CSS, and a selection list not', () => {
    const { unmount } = render(<Recent onAction={() => {}} />);
    expect(screen.getByRole('listbox')).toHaveAttribute('data-action');
    unmount();
    render(<ListBox label="Entities" value="a" onChange={() => {}} items={[{ value: 'a', label: 'Ego' }]} />);
    expect(screen.getByRole('listbox')).not.toHaveAttribute('data-action');
  });
});

describe('ListBox selection (unchanged by #128)', () => {
  it('selects on a click, and Enter and Space do nothing on the option already selected', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<ListBox label="Entities" value="a" onChange={onChange}
      items={[{ value: 'a', label: 'Ego' }, { value: 'b', label: 'Target' }]} />);
    await user.tab();
    await user.keyboard('{Enter} ');
    expect(onChange).not.toHaveBeenCalled();
    await user.click(screen.getByRole('option', { name: 'Target' }));
    expect(onChange).toHaveBeenCalledWith('b');
    expect(screen.getByRole('option', { name: 'Ego' })).toHaveAttribute('aria-selected', 'true');
  });
});

describe('ListBox item with a second line (#136)', () => {
  const FINDINGS = [
    { value: 'f1', label: 'The goal names no hazard it addresses.', description: 'F-12 · G7 · SCCG-3.1 · Stale', meta: 'gap' },
    { value: 'f2', label: 'The evidence is a plan, not a result.', description: 'F-13 · Sn2 · New' },
    { value: 'f3', label: 'No context for the operating domain.' },
  ];

  it('names an option by its label and describes it by its second line, in a selection list', async () => {
    const user = userEvent.setup();
    function Demo() {
      const [v, setV] = useState<string | null>('f1');
      return <ListBox label="Findings" value={v} onChange={setV} items={FINDINGS} />;
    }
    render(<Demo />);
    const first = screen.getByRole('option', { name: 'The goal names no hazard it addresses. gap' });
    expect(first).toHaveAccessibleDescription('F-12 · G7 · SCCG-3.1 · Stale');
    expect(first).toHaveAttribute('aria-selected', 'true');
    await user.tab();
    await user.keyboard('{ArrowDown}');
    const second = screen.getByRole('option', { name: 'The evidence is a plan, not a result.' });
    expect(second).toHaveFocus();
    expect(second).toHaveAccessibleDescription('F-13 · Sn2 · New');
    expect(second).toHaveAttribute('aria-selected', 'true');
  });

  it('names and describes an option the same way in an action list, and opens it', async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();
    render(<ListBox label="Findings" items={FINDINGS} onAction={onAction} />);
    const second = screen.getByRole('option', { name: 'The evidence is a plan, not a result.' });
    expect(second).toHaveAccessibleDescription('F-13 · Sn2 · New');
    await user.tab();
    await user.keyboard('{ArrowDown}{Enter}');
    expect(onAction).toHaveBeenCalledWith('f2');
  });

  it('gives an item with no second line no description, and draws the line only where there is one', () => {
    render(<ListBox label="Findings" value={null} onChange={() => {}} items={FINDINGS} />);
    const third = screen.getByRole('option', { name: 'No context for the operating domain.' });
    expect(third).not.toHaveAttribute('aria-describedby');
    expect(third.querySelector('.datum-list-item-description')).toBeNull();
    const first = screen.getByRole('option', { name: /hazard/ });
    expect(first.querySelector('.datum-list-item-text > .datum-list-item-description')).toHaveTextContent('F-12');
  });

  it('treats an empty second line as none', () => {
    render(<ListBox label="Findings" value={null} onChange={() => {}} items={[{ value: 'a', label: 'No hazard named', description: '' }]} />);
    const only = screen.getByRole('option', { name: 'No hazard named' });
    expect(only).not.toHaveAttribute('aria-describedby');
    expect(only.querySelector('.datum-list-item-description')).toBeNull();
  });
});

describe('ListBox in groups (#137)', () => {
  const GROUPS = [
    { id: 'g7', heading: 'G7 Software is acceptably safe', items: [
      { value: 'f1', label: 'No hazard named' },
      { value: 'f2', label: 'Plan, not result', disabled: true },
    ] },
    { id: 'empty', heading: 'G8 Nothing found', items: [] },
    { id: 'sn2', heading: 'Sn2 Test report', items: [
      { value: 'f3', label: 'Report undated' },
      { value: 'f4', label: 'Scope unclear' },
    ] },
  ];
  const option = (name: string) => screen.getByRole('option', { name });

  it('puts each group\'s options in a group named by its heading, and leaves out a group with none', () => {
    render(<ListBox label="Findings" value={null} onChange={() => {}} groups={GROUPS} />);
    const listbox = screen.getByRole('listbox', { name: 'Findings' });
    const groups = within(listbox).getAllByRole('group');
    expect(groups.map((g) => g.getAttribute('aria-labelledby') && document.getElementById(g.getAttribute('aria-labelledby')!)?.textContent))
      .toEqual(['G7 Software is acceptably safe', 'Sn2 Test report']);
    expect(within(screen.getByRole('group', { name: 'G7 Software is acceptably safe' })).getAllByRole('option')).toHaveLength(2);
    expect(screen.queryByText('G8 Nothing found')).toBeNull();
  });

  it('has one Tab stop, never on a heading, and the arrows, Home and End cross the groups, skipping unavailable items', async () => {
    const user = userEvent.setup();
    function Demo() {
      const [v, setV] = useState<string | null>(null);
      return <><ListBox label="Findings" value={v} onChange={setV} groups={GROUPS} /><button type="button">After</button></>;
    }
    render(<Demo />);
    const listbox = screen.getByRole('listbox');
    expect(listbox.querySelectorAll('[tabindex="0"]')).toHaveLength(1);
    expect(screen.getByText('G7 Software is acceptably safe')).not.toHaveAttribute('tabindex');
    await user.tab();
    expect(option('No hazard named')).toHaveFocus();
    // The first ArrowDown selects the item holding the Tab stop (#140); the next crosses the group.
    await user.keyboard('{ArrowDown}{ArrowDown}');
    expect(option('Report undated')).toHaveFocus();
    expect(option('Report undated')).toHaveAttribute('aria-selected', 'true');
    await user.keyboard('{End}');
    expect(option('Scope unclear')).toHaveFocus();
    await user.keyboard('{ArrowUp}{ArrowUp}');
    expect(option('No hazard named')).toHaveFocus();
    await user.keyboard('{End}{Home}');
    expect(option('No hazard named')).toHaveFocus();
    expect(listbox.querySelectorAll('[tabindex="0"]')).toHaveLength(1);
    await user.tab();
    expect(screen.getByRole('button', { name: 'After' })).toHaveFocus();
  });

  it('opens an item in another group in an action list, selecting nothing', async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();
    render(<ListBox label="Findings" groups={GROUPS} onAction={onAction} />);
    await user.tab();
    await user.keyboard('{ArrowDown}{ArrowDown}{Enter}');
    expect(onAction).toHaveBeenCalledWith('f4');
    await user.click(option('Report undated'));
    expect(onAction).toHaveBeenLastCalledWith('f3');
    expect(screen.getAllByRole('option').every((o) => o.getAttribute('aria-selected') === 'false')).toBe(true);
    expect(screen.getByRole('listbox').querySelectorAll('[tabindex="0"]')).toHaveLength(1);
  });

  it('describes a grouped item by its second line', () => {
    render(<ListBox label="Findings" value={null} onChange={() => {}}
      groups={[{ id: 'g', heading: 'G7', items: [{ value: 'a', label: 'No hazard named', description: 'F-12 · Stale' }] }]} />);
    expect(option('No hazard named')).toHaveAccessibleDescription('F-12 · Stale');
  });
});

describe('ListBox keeps the focus when its items change (#145)', () => {
  type Item = { value: string; label: string; disabled?: boolean };
  type Group = { id: string; heading: string; items: Item[] };
  const A: Group = { id: 'a', heading: 'G1 Braking', items: [{ value: 'p0', label: 'No target' }, { value: 'p1', label: 'Stale tree' }] };
  const B: Group = { id: 'b', heading: 'G2 Steering', items: [{ value: 'q1', label: 'No evidence' }, { value: 'q2', label: 'Scope unclear' }] };
  const START = [A, B];
  // p1 moves from the first group to the second, its value unchanged.
  const MOVED = [{ ...A, items: [A.items[0]!] }, { ...B, items: [...B.items, A.items[1]!] }];
  const option = (name: string) => screen.getByRole('option', { name });
  const stops = () => screen.getByRole('listbox').querySelectorAll('[tabindex="0"]');

  function Select({ groups, initial = null }: { groups: Group[]; initial?: string | null }) {
    const [v, setV] = useState<string | null>(initial);
    return (
      <>
        <ListBox label="Findings" value={v} onChange={setV} groups={groups} />
        <button type="button">After</button>
      </>
    );
  }
  function Action({ groups }: { groups: Group[] }) {
    return (
      <>
        <ListBox label="Findings" groups={groups} onAction={() => {}} />
        <button type="button">After</button>
      </>
    );
  }

  it('keeps the focus and the Tab stop on the focused option when it moves to another group, in a selection list', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<Select groups={START} />);
    await user.tab();
    await user.keyboard('{ArrowDown}{ArrowDown}');
    expect(option('Stale tree')).toHaveFocus();
    rerender(<Select groups={MOVED} />);
    expect(within(screen.getByRole('group', { name: 'G2 Steering' })).getByRole('option', { name: 'Stale tree' })).toHaveFocus();
    expect(option('Stale tree')).toHaveAttribute('tabindex', '0');
    expect(stops()).toHaveLength(1);
    // The keys go on from it, in its new place.
    await user.keyboard('{ArrowUp}');
    expect(option('Scope unclear')).toHaveFocus();
    expect(option('Scope unclear')).toHaveAttribute('aria-selected', 'true');
  });

  it('keeps the focus and the Tab stop on the focused option when it moves to another group, in an action list', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<Action groups={START} />);
    await user.tab();
    await user.keyboard('{ArrowDown}');
    expect(option('Stale tree')).toHaveFocus();
    rerender(<Action groups={MOVED} />);
    expect(option('Stale tree')).toHaveFocus();
    expect(option('Stale tree')).toHaveAttribute('tabindex', '0');
    expect(stops()).toHaveLength(1);
    await user.keyboard('{ArrowUp}');
    expect(option('Scope unclear')).toHaveFocus();
  });

  it('keeps the focus when the focused option\'s group is replaced by one with another id', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<Select groups={START} />);
    await user.tab();
    await user.keyboard('{ArrowDown}{ArrowDown}');
    rerender(<Select groups={[{ ...A, id: 'a2' }, B]} />);
    expect(option('Stale tree')).toHaveFocus();
  });

  it('moves the focus to the option now at its place when the focused option goes, and the Tab stop and the keys with it', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<Action groups={START} />);
    await user.tab();
    await user.keyboard('{ArrowDown}');
    expect(option('Stale tree')).toHaveFocus();
    // p1 was second of four: the option now second, in the next group, takes the focus.
    rerender(<Action groups={[{ ...A, items: [A.items[0]!] }, B]} />);
    expect(option('No evidence')).toHaveFocus();
    expect(option('No evidence')).toHaveAttribute('tabindex', '0');
    expect(stops()).toHaveLength(1);
    await user.keyboard('{ArrowDown}');
    expect(option('Scope unclear')).toHaveFocus();
  });

  it('moves the focus to the last option when the focused last option goes', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<Action groups={START} />);
    await user.tab();
    await user.keyboard('{End}');
    expect(option('Scope unclear')).toHaveFocus();
    rerender(<Action groups={[A, { ...B, items: [B.items[0]!] }]} />);
    expect(option('No evidence')).toHaveFocus();
  });

  it('moves the focus past an unavailable option at its place to the next available one', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<Action groups={START} />);
    await user.tab();
    await user.keyboard('{ArrowDown}');
    rerender(<Action groups={[{ ...A, items: [A.items[0]!] }, { ...B, items: [{ ...B.items[0]!, disabled: true }, B.items[1]!] }]} />);
    expect(option('Scope unclear')).toHaveFocus();
  });

  it('moves the focus to the option at its place in a selection list whose selection went, selecting nothing, and the arrows go on from it', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<Select groups={START} />);
    await user.tab();
    await user.keyboard('{ArrowDown}{ArrowDown}');
    expect(option('Stale tree')).toHaveAttribute('aria-selected', 'true');
    // The product leaves its value on the option that went: nothing is selected now.
    rerender(<Select groups={[{ ...A, items: [A.items[0]!] }, B]} />);
    expect(option('No evidence')).toHaveFocus();
    expect(option('No evidence')).toHaveAttribute('tabindex', '0');
    expect(stops()).toHaveLength(1);
    expect(screen.getAllByRole('option').some((o) => o.getAttribute('aria-selected') === 'true')).toBe(false);
    await user.keyboard('{ArrowDown}');
    expect(option('Scope unclear')).toHaveFocus();
    expect(option('Scope unclear')).toHaveAttribute('aria-selected', 'true');
  });

  it('moves the focus to the selected option when the focused option goes and the product selects another', async () => {
    const user = userEvent.setup();
    const controlled = (groups: Group[], value: string) => <ListBox label="Findings" value={value} onChange={() => {}} groups={groups} />;
    const { rerender } = render(controlled(START, 'p1'));
    await user.tab();
    expect(option('Stale tree')).toHaveFocus();
    rerender(controlled([{ ...A, items: [A.items[0]!] }, B], 'q2'));
    expect(option('Scope unclear')).toHaveFocus();
    expect(stops()).toHaveLength(1);
  });

  it('ends the Tab stop the focus was given back to once the product sets a value itself, so nothing selected starts again from the first', async () => {
    const user = userEvent.setup();
    const controlled = (groups: Group[], value: string | null) => (
      <><ListBox label="Findings" value={value} onChange={() => {}} groups={groups} /><button type="button">After</button></>
    );
    const shorter = [{ ...A, items: [A.items[0]!] }, B];
    const { rerender } = render(controlled(START, null));
    await user.click(option('Stale tree'));
    rerender(controlled(shorter, null));
    expect(option('No evidence')).toHaveFocus();
    // The product chooses, then clears its choice: the list has nothing selected as at the start.
    rerender(controlled(shorter, 'p0'));
    rerender(controlled(shorter, null));
    expect(option('No target')).toHaveAttribute('tabindex', '0');
    expect(stops()).toHaveLength(1);
  });

  it('keeps the Tab stop with the focus when the product refuses a choice made from the item the focus was given back to', async () => {
    const user = userEvent.setup();
    const refusing = (groups: Group[]) => (
      <><ListBox label="Findings" value={null} onChange={() => {}} groups={groups} /><button type="button">After</button></>
    );
    const { rerender } = render(refusing(START));
    await user.click(option('Stale tree'));
    rerender(refusing([{ ...A, items: [A.items[0]!] }, B]));
    expect(option('No evidence')).toHaveFocus();
    await user.keyboard('{ArrowDown}');
    expect(option('Scope unclear')).toHaveFocus();
    expect(option('Scope unclear')).toHaveAttribute('tabindex', '0');
    expect(stops()).toHaveLength(1);
  });

  it('keeps the focus on the focused option when a flat list is sorted again', async () => {
    const user = userEvent.setup();
    const flat = (items: Item[]) => <ListBox label="Recent files" items={items} onAction={() => {}} />;
    const { rerender } = render(flat(A.items.concat(B.items)));
    await user.tab();
    expect(option('No target')).toHaveFocus();
    rerender(flat([...B.items, ...A.items].reverse()));
    expect(option('No target')).toHaveFocus();
    expect(option('No target')).toHaveAttribute('tabindex', '0');
  });

  it('keeps the focus on the focused option when its group moves', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<Select groups={START} />);
    await user.tab();
    await user.keyboard('{ArrowDown}{ArrowDown}');
    expect(option('Stale tree')).toHaveFocus();
    rerender(<Select groups={[B, A]} />);
    expect(option('Stale tree')).toHaveFocus();
  });

  it('moves the Tab stop with the focus when the selected item is unavailable and the focused one goes', async () => {
    const user = userEvent.setup();
    const groups = (b: Group, a: Group = A) => [a, b];
    const unavailable: Group = { ...B, items: [{ ...B.items[0]!, disabled: true }, B.items[1]!] };
    const controlled = (g: Group[]) => <ListBox label="Findings" value="q1" onChange={() => {}} groups={g} />;
    const { rerender } = render(controlled(groups(unavailable)));
    await user.click(option('Stale tree'));
    expect(option('Stale tree')).toHaveFocus();
    rerender(controlled(groups(unavailable, { ...A, items: [A.items[0]!] })));
    expect(option('Scope unclear')).toHaveFocus();
    expect(option('Scope unclear')).toHaveAttribute('tabindex', '0');
    expect(stops()).toHaveLength(1);
  });

  it('moves the focus to the newly selected item when the product moves the focused one and selects another in the same change', async () => {
    const user = userEvent.setup();
    const controlled = (g: Group[], value: string) => <ListBox label="Findings" value={value} onChange={() => {}} groups={g} />;
    const { rerender } = render(controlled(START, 'p1'));
    await user.tab();
    expect(option('Stale tree')).toHaveFocus();
    rerender(controlled(MOVED, 'q2'));
    expect(option('Scope unclear')).toHaveFocus();
    expect(option('Scope unclear')).toHaveAttribute('tabindex', '0');
    expect(stops()).toHaveLength(1);
  });

  it('lets go of the focus it held over a lost window focus once the user presses elsewhere on the page', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<Select groups={START} />);
    await user.tab();
    await user.keyboard('{ArrowDown}{ArrowDown}');
    // The window loses the focus: a blur with no related target, the option still the active element.
    fireEvent.focusOut(option('Stale tree'), { relatedTarget: null });
    await act(async () => {});
    // The user comes back with a press on the page, outside the list.
    fireEvent.pointerDown(document.body);
    rerender(<Select groups={MOVED} />);
    expect(option('Stale tree')).not.toHaveFocus();
  });

  it('lets go of the focus it held over a lost window focus once something outside the list takes the focus', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<Select groups={START} />);
    await user.tab();
    await user.keyboard('{ArrowDown}{ArrowDown}');
    fireEvent.focusOut(option('Stale tree'), { relatedTarget: null });
    await act(async () => {});
    fireEvent.focusIn(screen.getByRole('button', { name: 'After' }));
    rerender(<Select groups={MOVED} />);
    expect(option('Stale tree')).not.toHaveFocus();
  });

  it('moves the focus to the option that went\'s place in a flat list too', async () => {
    const user = userEvent.setup();
    const flat = (items: Item[]) => <ListBox label="Recent files" items={items} onAction={() => {}} />;
    const all = [...A.items, ...B.items];
    const { rerender } = render(flat(all));
    await user.tab();
    await user.keyboard('{ArrowDown}');
    expect(option('Stale tree')).toHaveFocus();
    rerender(flat(all.filter((item) => item.value !== 'p1')));
    expect(option('No evidence')).toHaveFocus();
  });

  it('never takes the focus when it was outside the list', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<Select groups={START} />);
    await user.tab();
    await user.keyboard('{ArrowDown}{ArrowDown}');
    await user.tab();
    const after = screen.getByRole('button', { name: 'After' });
    expect(after).toHaveFocus();
    rerender(<Select groups={MOVED} />);
    expect(after).toHaveFocus();
    rerender(<Select groups={[{ ...A, items: [A.items[0]!] }, B]} />);
    expect(after).toHaveFocus();
    expect(option('No evidence')).not.toHaveFocus();
  });

  it('goes to the option that holds the Tab stop when every option left is unavailable (decisions/0052)', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<Select groups={START} />);
    await user.tab();
    await user.keyboard('{ArrowDown}{ArrowDown}');
    const busy = START.map((group) => ({ ...group, id: `busy-${group.id}`, items: group.items.map((item) => ({ ...item, disabled: true })) }));
    rerender(<Select groups={busy} />);
    const was = option('Stale tree');
    expect(was).toHaveFocus();
    expect(was).toHaveAttribute('tabindex', '0');
    // Its item gone as well: the first.
    rerender(<Select groups={[{ id: 'other', heading: 'G3', items: [{ value: 'z', label: 'Other', disabled: true }] }]} />);
    expect(option('Other')).toHaveFocus();
  });

  it('keeps the place in an action list whose options are all unavailable for a moment', async () => {
    const user = userEvent.setup();
    const list = (id: string, disabled: boolean) => (
      <ListBox label="Findings" onAction={() => {}} groups={START.map((group) => ({ ...group, id: `${id}-${group.id}`, items: group.items.map((item) => ({ ...item, disabled })) }))} />
    );
    const { rerender } = render(list('one', false));
    await user.tab();
    await user.keyboard('{ArrowDown}{ArrowDown}');
    rerender(list('two', true));
    expect(option('No evidence')).toHaveFocus();
    rerender(list('three', false));
    expect(option('No evidence')).toHaveFocus();
    expect(option('No evidence')).toHaveAttribute('tabindex', '0');
  });

  it('never takes the focus when it left the list for nothing, as a click on the page leaves it', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<Select groups={START} />);
    await user.tab();
    await user.keyboard('{ArrowDown}{ArrowDown}');
    await user.click(document.body);
    expect(document.body).toHaveFocus();
    rerender(<Select groups={MOVED} />);
    expect(document.body).toHaveFocus();
  });
});

describe('ListBox: Enter and Space choose the focused option (#148)', () => {
  const ITEMS = [
    { value: 'a', label: 'Ego' },
    { value: 'b', label: 'Target' },
    { value: 'c', label: 'Pedestrian', disabled: true },
  ];
  const option = (name: string) => screen.getByRole('option', { name });
  function Demo({ onChange }: { onChange: (value: string) => void }) {
    const [v, setV] = useState<string | null>(null);
    return <ListBox label="Entities" value={v} onChange={(next) => { onChange(next); setV(next); }} items={ITEMS} />;
  }

  it.each([['Enter', '{Enter}'], ['Space', ' ']])('%s selects the option that holds the Tab stop when nothing is selected, once', async (_, key) => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Demo onChange={onChange} />);
    await user.tab();
    await user.keyboard(key);
    expect(onChange).toHaveBeenCalledExactlyOnceWith('a');
    expect(option('Ego')).toHaveAttribute('aria-selected', 'true');
    // Already chosen: nothing to say again.
    await user.keyboard(key);
    expect(onChange).toHaveBeenCalledTimes(1);
    await user.keyboard('{ArrowDown}');
    expect(option('Target')).toHaveFocus();
  });

  it('leaves Enter and Space with a modifier alone, and chooses nothing from an unavailable option', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Demo onChange={onChange} />);
    await user.tab();
    await user.keyboard('{Control>}{Enter}{/Control}{Shift>} {/Shift}');
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.keyDown(option('Pedestrian'), { key: 'Enter' });
    expect(onChange).not.toHaveBeenCalled();
  });

  it('never scrolls the page with Space, and leaves an Enter it does not use to the product', async () => {
    render(<ListBox label="Entities" value="a" onChange={() => {}} items={ITEMS} />);
    // fireEvent returns false when the default was prevented.
    expect(fireEvent.keyDown(option('Ego'), { key: ' ' })).toBe(false);
    expect(fireEvent.keyDown(option('Ego'), { key: 'Enter' })).toBe(true);
  });
});

describe('ListBox with no available option (#129)', () => {
  const NONE = [{ value: 'a', label: 'Ego', disabled: true }, { value: 'b', label: 'Target', disabled: true }];

  it('keeps its Tab stop on the first option, which the keys do not choose', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<ListBox label="Entities" value={null} onChange={onChange} items={NONE} />);
    await user.tab();
    const first = screen.getByRole('option', { name: 'Ego' });
    expect(first).toHaveFocus();
    expect(first).toHaveAttribute('aria-disabled', 'true');
    await user.keyboard('{ArrowDown}{End}{Enter} t');
    expect(first).toHaveFocus();
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe('ListBox type-ahead (#129)', () => {
  const ITEMS = [
    { value: 'br', label: 'Braking system' },
    { value: 'st', label: 'Steering assistance' },
    { value: 'bo', label: <span>Body control</span>, meta: 'steel' },
    { value: 'bx', label: 'Box (locked)', disabled: true },
    { value: 'b2', label: 'Braking test' },
  ];
  const option = (name: string | RegExp) => screen.getByRole('option', { name });
  function Select({ onChange }: { onChange?: (value: string) => void }) {
    const [v, setV] = useState<string | null>(null);
    return <ListBox label="Systems" value={v} onChange={(next) => { onChange?.(next); setV(next); }} items={ITEMS} />;
  }

  it('selects the option whose label starts with what is typed, and a repeated letter goes to the next', async () => {
    const user = userEvent.setup();
    render(<Select />);
    await user.tab();
    // Nothing is selected, so the first letter starts from the first option, as the arrows do (decisions/0049).
    await user.keyboard('b');
    expect(option('Braking system')).toHaveAttribute('aria-selected', 'true');
    await user.keyboard('b');
    expect(option(/Body control/)).toHaveFocus();
    expect(option(/Body control/)).toHaveAttribute('aria-selected', 'true');
    // Past the unavailable option, then round to the first again.
    await user.keyboard('b');
    expect(option('Braking test')).toHaveFocus();
    await user.keyboard('b');
    expect(option('Braking system')).toHaveFocus();
  });

  it('takes a space as part of a name being typed, not as a press', async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();
    render(<ListBox label="Systems" items={ITEMS} onAction={onAction} />);
    await user.tab();
    await user.keyboard('braking t');
    expect(option('Braking test')).toHaveFocus();
    expect(onAction).not.toHaveBeenCalled();
  });

  it('only moves the focus in an action list, and Space opens again once the name is no longer being typed', () => {
    vi.useFakeTimers();
    try {
      const onAction = vi.fn();
      render(<ListBox label="Systems" items={ITEMS} onAction={onAction} />);
      act(() => option('Braking system').focus());
      fireEvent.keyDown(option('Braking system'), { key: 's' });
      expect(option('Steering assistance')).toHaveFocus();
      expect(onAction).not.toHaveBeenCalled();
      vi.advanceTimersByTime(600);
      fireEvent.keyDown(option('Steering assistance'), { key: ' ' });
      fireEvent.keyUp(option('Steering assistance'), { key: ' ' });
      expect(onAction).toHaveBeenCalledExactlyOnceWith('st');
    } finally {
      vi.useRealTimers();
    }
  });

  it('does nothing for a letter no option starts with, for a chord, or while an input method composes', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Select onChange={onChange} />);
    await user.tab();
    await user.keyboard('x{Control>}s{/Control}');
    fireEvent.keyDown(option('Braking system'), { key: 's', isComposing: true });
    expect(onChange).not.toHaveBeenCalled();
    expect(option('Braking system')).toHaveFocus();
  });

  it('says a choice once, however many letters of its name are typed', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Select onChange={onChange} />);
    await user.tab();
    await user.keyboard('steer');
    expect(onChange).toHaveBeenCalledExactlyOnceWith('st');
    expect(option('Steering assistance')).toHaveFocus();
  });

  it('says a choice once when the product has not taken it yet, and finds a label that is hidden text alone', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<ListBox label="Colours" value={null} onChange={onChange} items={[
      { value: 'g', label: 'Green' },
      { value: 'r', label: <span className="datum-visually-hidden">Red</span> },
    ]} />);
    await user.tab();
    await user.keyboard('red');
    expect(onChange).toHaveBeenCalledExactlyOnceWith('r');
  });

  it('the last name typed is the one chosen, also back to the item still selected while the product is late', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    // The product has not applied any choice yet: `value` stays.
    render(<ListBox label="Reviews" value="stale" onChange={onChange}
      items={[{ value: 'stale', label: 'Stale' }, { value: 'steering', label: 'Steering' }]} />);
    await user.tab();
    await user.keyboard('sta');
    expect(onChange.mock.calls).toEqual([['steering'], ['stale']]);
    expect(option('Stale')).toHaveFocus();
  });

  it('a click, or a value the product sets, ends what a name typed had chosen', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const list = (value: string) => <ListBox label="Systems" value={value} onChange={onChange} items={ITEMS} />;
    const { rerender } = render(list('br'));
    await user.tab();
    await user.keyboard('s');
    rerender(list('st'));
    rerender(list('bo'));
    await user.keyboard('t');
    expect(onChange.mock.calls).toEqual([['st'], ['st']]);
    onChange.mockClear();
    // After a click a letter starts a new name: "b", not "stb".
    await user.click(option('Braking system'));
    await user.keyboard('s');
    expect(onChange.mock.calls).toEqual([['br'], ['st']]);
  });

  it('matches the label as drawn, without its visually hidden text', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<ListBox label="Systems" value={null} onChange={onChange} items={[
      { value: 'st', label: 'Steering assistance' },
      { value: 'br', label: <><span className="datum-visually-hidden">Unread: </span>Braking system</> },
    ]} />);
    await user.tab();
    await user.keyboard('u');
    expect(onChange).not.toHaveBeenCalled();
    await user.keyboard('{Shift}');
    await new Promise((done) => setTimeout(done, 550));
    await user.keyboard('bra');
    expect(onChange).toHaveBeenLastCalledWith('br');
  });

  it('finds an option in another group', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<ListBox label="Systems" value="br" onChange={onChange}
      groups={[{ id: 'one', heading: 'Safety', items: [ITEMS[0]!] }, { id: 'two', heading: 'Comfort', items: [ITEMS[1]!] }]} />);
    await user.tab();
    await user.keyboard('st');
    expect(onChange).toHaveBeenLastCalledWith('st');
    // The heading is not an option: its name is not found.
    onChange.mockClear();
    fireEvent.keyDown(option('Steering assistance'), { key: 'c' });
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe('ListBox with a control inside a row (#177)', () => {
  const rows = [
    { value: 'a', label: 'No hazard named' },
    { value: 'b', label: 'Report undated', meta: <Toggletip label="About this problem">What the rule asks for.</Toggletip> },
  ];
  const about = () => screen.getByRole('button', { name: 'About this problem' });

  it.each(['choice', 'action'] as const)('leaves every key and click to it, and to what it opens (%s list)', async (kind) => {
    const user = userEvent.setup();
    const chosen = vi.fn();
    render(kind === 'choice'
      ? <ListBox label="Problems" value="a" onChange={chosen} items={rows} />
      : <ListBox label="Problems" onAction={chosen} items={rows} />);
    for (const key of ['{Enter}', ' ', '[MouseLeft]']) {
      act(() => about().focus());
      if (key === '[MouseLeft]') await user.click(about());
      else await user.keyboard(key);
      expect(about()).toHaveAttribute('aria-expanded', 'true');
      // Nor does a click on the tip's text, which is drawn elsewhere in the page.
      await user.click(screen.getByText('What the rule asks for.'));
      await user.keyboard('{Escape}');
      expect(about()).toHaveAttribute('aria-expanded', 'false');
    }
    act(() => about().focus());
    for (const key of ['n', '{ArrowUp}', '{ArrowDown}', '{Home}', '{End}']) {
      await user.keyboard(key);
      expect(about()).toHaveFocus();
    }
    expect(chosen).not.toHaveBeenCalled();
    // The rest of the item is still the list's.
    await user.click(screen.getByText('Report undated'));
    expect(chosen).toHaveBeenCalledWith('b');
  });
});

describe('PropertyRow', () => {
  it('announces a missing value', () => {
    render(<PropertyGrid><PropertyRow label="Heading" unit="°" /></PropertyGrid>);
    expect(screen.getByText('No value')).toBeInTheDocument();
  });
});

describe('ListBox with a row action (#253, decisions/0067)', () => {
  const PROBLEMS = [
    { value: 'g3', label: 'G3: No evidence linked', meta: 'Goal' },
    { value: 'sn1', label: 'Sn1: Evidence is stale', meta: 'Solution' },
    { value: 'g7', label: 'G7: No hazard named', meta: 'Goal' },
  ];
  // A mouse: the second action stands on the row under the pointer.
  const mouse = () => {
    const before = window.matchMedia;
    window.matchMedia = ((query: string) => ({ matches: query.includes('hover: hover'), media: query, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia;
    return () => { window.matchMedia = before; };
  };
  function Problems({ onAction, onChange }: { onAction?: (id: string, value: string) => void; onChange?: (value: string) => void }) {
    const [v, setV] = useState<string | null>('sn1');
    return (
      <>
        <ListBox label="Problems" value={v} onChange={(next) => { setV(next); onChange?.(next); }} items={PROBLEMS}
          rowAction={{ children: (item) => <MenuItem id="hide">Hide problems like {item.value}</MenuItem>, onAction: (id, value) => onAction?.(id, value) }} />
        <button type="button">After</button>
      </>
    );
  }

  it('renders nothing more without it: no frame and no button', () => {
    const { container } = render(<ListBox label="Problems" value="sn1" onChange={() => {}} items={PROBLEMS} />);
    expect(container.querySelector('.datum-list-frame')).toBeNull();
    expect(container.querySelector('.datum-list-row-action')).toBeNull();
    expect(container.firstElementChild).toHaveAttribute('role', 'listbox');
  });

  it('names its button and its menu for the selected row, and the words are copy', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<ListBox label="Problems" value="sn1" onChange={() => {}} items={PROBLEMS}
      rowAction={{ children: () => <MenuItem id="hide">Hide problems like this</MenuItem> }} />);
    const button = screen.getByRole('button', { name: 'Actions for Sn1: Evidence is stale' });
    expect(button).toHaveAttribute('aria-haspopup');
    await user.click(button);
    expect(screen.getByRole('menu', { name: 'Actions for Sn1: Evidence is stale' })).toBeInTheDocument();
    await user.keyboard('{Escape}');
    rerender(<ListBox label="問題" value="g7" onChange={() => {}} items={PROBLEMS}
      rowAction={{ actionLabel: (name) => `${name}の操作`, children: () => <MenuItem id="hide">同種の問題を隠す</MenuItem> }} />);
    expect(screen.getByRole('button', { name: 'G7: No hazard namedの操作' })).toBeInTheDocument();
    rerender(<ListBox label="Problems" value="g7" onChange={() => {}} items={PROBLEMS}
      rowAction={{ label: (item) => `More for ${item.value}`, children: () => <MenuItem id="hide">Hide</MenuItem> }} />);
    expect(screen.getByRole('button', { name: 'More for g7' })).toBeInTheDocument();
  });

  it('is outside every option: no option holds a control, and the list keeps its options plain', () => {
    render(<Problems />);
    const list = screen.getByRole('listbox', { name: 'Problems' });
    for (const option of within(list).getAllByRole('option')) expect(option.querySelector('button, a[href], input, [tabindex="0"] [tabindex]')).toBeNull();
    expect(list.contains(screen.getByRole('button', { name: /^Actions for/ }))).toBe(false);
  });

  it('comes next after the list in the Tab order, and Tab goes on from it', async () => {
    const user = userEvent.setup();
    render(<Problems />);
    await user.tab();
    expect(screen.getByRole('option', { name: /Sn1/ })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Actions for Sn1: Evidence is stale' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'After' })).toHaveFocus();
    await user.tab({ shift: true });
    await user.tab({ shift: true });
    expect(screen.getByRole('option', { name: /Sn1/ })).toHaveFocus();
  });

  it('follows the selection, and Enter opens the selected row\'s menu, whose command names its row', async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();
    render(<Problems onAction={onAction} />);
    await user.tab();
    await user.keyboard('{ArrowDown}');
    await user.tab();
    const button = screen.getByRole('button', { name: 'Actions for G7: No hazard named' });
    expect(button).toHaveFocus();
    await user.keyboard('{Enter}');
    // The menu is modal: the page under it is hidden from the tree while it is open.
    expect(screen.getByRole('option', { name: /G7/, hidden: true })).toHaveAttribute('data-context-target');
    await user.click(screen.getByRole('menuitem', { name: 'Hide problems like g7' }));
    expect(onAction).toHaveBeenCalledWith('hide', 'g7');
    expect(screen.getByRole('option', { name: /G7/ })).not.toHaveAttribute('data-context-target');
  });

  it('is hidden while no row is selected, and keeps the rows\' room', () => {
    const { container } = render(<ListBox label="Problems" value={null} onChange={() => {}} items={PROBLEMS}
      rowAction={{ children: () => <MenuItem id="hide">Hide</MenuItem> }} />);
    expect(screen.queryByRole('button')).toBeNull();
    expect(container.querySelector('.datum-list-frame > .datum-list-row-action[hidden]')).not.toBeNull();
  });

  it('with a pointer that hovers, the row under it has one too, not a Tab stop, which opens without selecting', async () => {
    const restore = mouse();
    try {
      const user = userEvent.setup();
      const onChange = vi.fn();
      const onAction = vi.fn();
      render(<Problems onChange={onChange} onAction={onAction} />);
      const g3 = screen.getByRole('option', { name: /G3/ });
      fireEvent.pointerMove(g3, { pointerType: 'mouse' });
      const pointer = screen.getByRole('button', { name: 'Actions for G3: No evidence linked' });
      expect(pointer).toHaveAttribute('tabindex', '-1');
      expect(pointer).toHaveAttribute('data-hover');
      // The selected row keeps its own.
      expect(screen.getByRole('button', { name: 'Actions for Sn1: Evidence is stale' })).toBeInTheDocument();
      await user.click(pointer);
      expect(screen.getByRole('menu', { name: 'Actions for G3: No evidence linked' })).toBeInTheDocument();
      expect(g3).toHaveAttribute('data-context-target');
      expect(g3).toHaveAttribute('aria-selected', 'false');
      expect(onChange).not.toHaveBeenCalled();
      await user.click(screen.getByRole('menuitem', { name: 'Hide problems like g3' }));
      expect(onAction).toHaveBeenCalledWith('hide', 'g3');
      expect(onChange).not.toHaveBeenCalled();
      expect(g3).not.toHaveAttribute('data-context-target');
    } finally {
      restore();
    }
  });

  it('puts none on the selected row, an unavailable row, or under a touch', () => {
    const restore = mouse();
    try {
      render(<ListBox label="Problems" value="sn1" onChange={() => {}} items={[...PROBLEMS, { value: 'x', label: 'Locked', disabled: true }]}
        rowAction={{ children: () => <MenuItem id="hide">Hide</MenuItem> }} />);
      fireEvent.pointerMove(screen.getByRole('option', { name: /Sn1/ }), { pointerType: 'mouse' });
      expect(screen.getAllByRole('button')).toHaveLength(1);
      fireEvent.pointerMove(screen.getByRole('option', { name: /Locked/ }), { pointerType: 'mouse' });
      expect(screen.getAllByRole('button')).toHaveLength(1);
    } finally {
      restore();
    }
    // A touch screen's pointer cannot hover (the stand-in's media queries match nothing).
    fireEvent.pointerMove(screen.getByRole('option', { name: /G3/ }), { pointerType: 'mouse' });
    expect(screen.getAllByRole('button')).toHaveLength(1);
  });

  it('gives the focus to the list when a command takes its row away, from the selected row or the pointer\'s', async () => {
    const restore = mouse();
    try {
      const user = userEvent.setup();
      function Hiding() {
        const [rows, setRows] = useState(PROBLEMS);
        const [v, setV] = useState<string | null>('sn1');
        return <ListBox label="Problems" value={v} onChange={setV} items={rows}
          rowAction={{ children: () => <MenuItem id="hide">Hide</MenuItem>, onAction: (_id, value) => {
            setRows((all) => all.filter((row) => row.value !== value));
            if (value === v) setV(null);
          } }} />;
      }
      render(<Hiding />);
      await user.tab();
      await user.tab();
      await user.keyboard('{Enter}');
      await user.keyboard('{Enter}');
      await waitFor(() => expect(screen.getByRole('option', { name: /G3/ })).toHaveFocus());
      expect(screen.queryByRole('option', { name: /Sn1/ })).toBeNull();
      // The pointer's row: a command that removes it takes its button too.
      fireEvent.pointerMove(screen.getByRole('option', { name: /G7/ }), { pointerType: 'mouse', clientX: 1, clientY: 1 });
      await user.click(screen.getByRole('button', { name: 'Actions for G7: No hazard named' }));
      await user.click(screen.getByRole('menuitem', { name: 'Hide' }));
      await waitFor(() => expect(screen.getByRole('option', { name: /G3/ })).toHaveFocus());
      expect(document.activeElement).not.toBe(document.body);
    } finally {
      restore();
    }
  });

  it('gives the focus to the list when a command selects the pointer\'s row, whose button then goes', async () => {
    const restore = mouse();
    try {
      const user = userEvent.setup();
      function Choosing() {
        const [v, setV] = useState<string | null>('sn1');
        return <ListBox label="Problems" value={v} onChange={setV} items={PROBLEMS}
          rowAction={{ children: () => <MenuItem id="select">Select</MenuItem>, onAction: (_id, value) => setV(value) }} />;
      }
      render(<Choosing />);
      fireEvent.pointerMove(screen.getByRole('option', { name: /G3/ }), { pointerType: 'mouse' });
      await user.click(screen.getByRole('button', { name: 'Actions for G3: No evidence linked' }));
      await user.click(screen.getByRole('menuitem', { name: 'Select' }));
      await waitFor(() => expect(screen.getByRole('option', { name: /G3/ })).toHaveFocus());
      expect(screen.getByRole('option', { name: /G3/ })).toHaveAttribute('aria-selected', 'true');
    } finally {
      restore();
    }
  });

  it.each([20, 60, 200])('gives the focus to the row whose menu a pointer opened when the menu takes %i ms to go', async (ms) => {
    const restore = mouse();
    const before = Object.getOwnPropertyDescriptor(Element.prototype, 'getAnimations');
    try {
      const user = userEvent.setup();
      render(<Problems />);
      fireEvent.pointerMove(screen.getByRole('option', { name: /G3/ }), { pointerType: 'mouse' });
      await user.click(screen.getByRole('button', { name: 'Actions for G3: No evidence linked' }));
      const menu = screen.getByRole('menu');
      await waitFor(() => expect(menu.contains(document.activeElement)).toBe(true));
      // The menu stays on the page, with the focus, for as long as something on it is animated.
      vi.stubGlobal('CSSTransition', class {});
      const gone = new Promise((done) => { setTimeout(done, ms); });
      Object.defineProperty(Element.prototype, 'getAnimations', { configurable: true, value: () => [{ finished: gone, playState: 'running' }] });
      await user.keyboard('{Escape}');
      await waitFor(() => expect(menu).not.toBeInTheDocument());
      const row = await screen.findByRole('option', { name: /G3/ });
      await waitFor(() => expect(row).toHaveFocus());
      expect(row).toHaveAttribute('tabindex', '0');
      await new Promise((done) => { setTimeout(done, 60); });
      expect(row).toHaveFocus();
    } finally {
      if (before) Object.defineProperty(Element.prototype, 'getAnimations', before);
      else delete (Element.prototype as { getAnimations?: unknown }).getAnimations;
      vi.unstubAllGlobals();
      restore();
    }
  });

  it.each(['{Escape}', '{Enter}'])('gives the focus and the Tab stop to the row whose menu a pointer opened, not to the selected one (%s)', async (key) => {
    const restore = mouse();
    try {
      const user = userEvent.setup();
      const onChange = vi.fn();
      render(<Problems onChange={onChange} />);
      fireEvent.pointerMove(screen.getByRole('option', { name: /G3/ }), { pointerType: 'mouse' });
      await user.click(screen.getByRole('button', { name: 'Actions for G3: No evidence linked' }));
      await waitFor(() => expect(screen.getByRole('menu').contains(document.activeElement)).toBe(true));
      if (key === '{Enter}') await user.keyboard('{ArrowDown}');
      await user.keyboard(key);
      const row = await screen.findByRole('option', { name: /G3/ });
      await waitFor(() => expect(row).toHaveFocus());
      expect(row).toHaveAttribute('tabindex', '0');
      expect(row).toHaveAttribute('aria-selected', 'false');
      expect(onChange).not.toHaveBeenCalled();
      // The pointer's button goes, and does not take the focus with it.
      await new Promise((done) => { setTimeout(done, 60); });
      expect(row).toHaveFocus();
    } finally {
      restore();
    }
  });

  it('brings what gets the focus into view when the row has gone', async () => {
    const restore = mouse();
    const into = vi.fn();
    const before = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = function scrolled(this: Element) { into(this); };
    try {
      const user = userEvent.setup();
      function Hiding() {
        const [rows, setRows] = useState(PROBLEMS);
        return <ListBox label="Problems" value="sn1" onChange={() => {}} items={rows}
          rowAction={{ children: () => <MenuItem id="hide">Hide</MenuItem>, onAction: (_id, value) => setRows((all) => all.filter((row) => row.value !== value)) }} />;
      }
      render(<Hiding />);
      fireEvent.pointerMove(screen.getByRole('option', { name: /G7/ }), { pointerType: 'mouse' });
      await user.click(screen.getByRole('button', { name: 'Actions for G7: No hazard named' }));
      into.mockClear();
      await user.click(screen.getByRole('menuitem', { name: 'Hide' }));
      await waitFor(() => expect(screen.getByRole('option', { name: /Sn1/ })).toHaveFocus());
      expect(into).toHaveBeenCalledWith(screen.getByRole('option', { name: /Sn1/ }));
    } finally {
      Element.prototype.scrollIntoView = before;
      restore();
    }
  });

  describe.each(['{Shift>}{F10}{/Shift}', '{ContextMenu}'])('and %s on a row', (key) => {
    it.each(['Sn1', 'G7'])('opens the menu of the row with the focus, selected or not, and closing it goes back to the row (%s)', async (name) => {
      const user = userEvent.setup();
      const onAction = vi.fn();
      const onChange = vi.fn();
      const outside = vi.fn((event: { defaultPrevented: boolean }) => event.defaultPrevented);
      render(<div onKeyDown={outside}><ListBox label="Problems" activation="manual" value="sn1" onChange={onChange} items={PROBLEMS}
        rowAction={{ children: () => <><MenuItem id="hide">Hide</MenuItem><MenuItem id="show">Show</MenuItem></>, onAction }} /></div>);
      await user.tab();
      if (name === 'G7') await user.keyboard('{ArrowDown}');
      const row = screen.getByRole('option', { name: new RegExp(name) });
      expect(row).toHaveFocus();
      outside.mockClear();
      await user.keyboard(key);
      expect(await screen.findByRole('menu', { name: new RegExp(`^Actions for ${name}`) })).toBeInTheDocument();
      await waitFor(() => expect(screen.getByRole('menuitem', { name: 'Hide' })).toHaveFocus());
      expect(outside).toHaveLastReturnedWith(true);
      expect(row).toHaveAttribute('data-context-target');
      await user.keyboard('{Escape}');
      await waitFor(() => expect(row).toHaveFocus());
      expect(row).toHaveAttribute('tabindex', '0');
      await user.keyboard(key);
      await waitFor(() => expect(screen.getByRole('menuitem', { name: 'Hide' })).toHaveFocus());
      await user.keyboard('{Enter}');
      await waitFor(() => expect(row).toHaveFocus());
      expect(onAction.mock.calls.map((call) => call.slice(0, 2))).toEqual([['hide', name.toLowerCase()]]);
      expect(onChange).not.toHaveBeenCalled();
    });

    it('leaves the key alone on a row with no commands, and in a list with no row action', async () => {
      const user = userEvent.setup();
      const outside = vi.fn((event: { defaultPrevented: boolean }) => event.defaultPrevented);
      const { rerender } = render(<div onKeyDown={outside}><ListBox label="Problems" value="sn1" onChange={() => {}} items={PROBLEMS}
        rowAction={{ when: () => false, children: () => <MenuItem id="hide">Hide</MenuItem> }} /></div>);
      await user.tab();
      await user.keyboard(key);
      expect(outside).toHaveLastReturnedWith(false);
      expect(screen.queryByRole('menu')).toBeNull();
      rerender(<div onKeyDown={outside}><ListBox label="Problems" value="sn1" onChange={() => {}} items={PROBLEMS} /></div>);
      act(() => screen.getByRole('option', { name: /Sn1/ }).focus());
      await user.keyboard(key);
      expect(outside).toHaveLastReturnedWith(false);
    });
  });

  it('spends the contextmenu event that comes after the key, and no later one', async () => {
    const user = userEvent.setup();
    const onContextMenu = vi.fn();
    render(<div onContextMenu={onContextMenu}><Problems /></div>);
    await user.tab();
    const row = screen.getByRole('option', { name: /Sn1/ });
    await user.keyboard('{ContextMenu}');
    expect(fireEvent.contextMenu(row)).toBe(false);
    expect(onContextMenu).not.toHaveBeenCalled();
    fireEvent.contextMenu(row);
    expect(onContextMenu).toHaveBeenCalledTimes(1);
  });

  it('closes the selected row\'s menu when the selection moves, so nothing acts on or marks the wrong row', async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();
    const props = { label: 'Problems', onChange: () => {}, items: PROBLEMS,
      rowAction: { children: () => <MenuItem id="hide">Hide</MenuItem>, onAction } };
    const { rerender } = render(<ListBox {...props} value="sn1" />);
    await user.click(screen.getByRole('button', { name: 'Actions for Sn1: Evidence is stale' }));
    expect(screen.getByRole('option', { name: /Sn1/, hidden: true })).toHaveAttribute('data-context-target');
    rerender(<ListBox {...props} value="g7" />);
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
    expect(screen.getByRole('option', { name: /Sn1/ })).not.toHaveAttribute('data-context-target');
    expect(screen.getByRole('option', { name: /G7/ })).not.toHaveAttribute('data-context-target');
    expect(screen.getByRole('button', { name: 'Actions for G7: No hazard named' })).toHaveAttribute('aria-expanded', 'false');
    expect(onAction).not.toHaveBeenCalled();
  });

  it('has no action on an unavailable selected row, as on an unavailable row under the pointer', () => {
    const { container } = render(<ListBox label="Problems" value="x" onChange={() => {}}
      items={[...PROBLEMS, { value: 'x', label: 'Locked', disabled: true }]} rowAction={{ children: () => <MenuItem id="hide">Hide</MenuItem> }} />);
    expect(screen.queryByRole('button')).toBeNull();
    expect(container.querySelector('.datum-list-frame > .datum-list-row-action[hidden]')).not.toBeNull();
  });

  it('watches an option drawn again for its size, also when the order is the same', () => {
    const watched = new Set<Element>();
    const before = globalThis.ResizeObserver;
    globalThis.ResizeObserver = class {
      observe(element: Element) { watched.add(element); }
      unobserve(element: Element) { watched.delete(element); }
      disconnect() { watched.clear(); }
    } as unknown as typeof ResizeObserver;
    try {
      const groups = (second: boolean) => [
        { id: 'a', heading: 'Argument', items: second ? PROBLEMS.slice(0, 1) : PROBLEMS.slice(0, 2) },
        { id: 'b', heading: 'Hazards', items: second ? PROBLEMS.slice(1) : PROBLEMS.slice(2) },
      ];
      const props = { label: 'Problems', value: 'g3', onChange: () => {}, rowAction: { children: () => <MenuItem id="hide">Hide</MenuItem> } };
      const { rerender } = render(<ListBox {...props} groups={groups(false)} />);
      const old = screen.getByRole('option', { name: /Sn1/ });
      expect(watched.has(old)).toBe(true);
      // Sn1 moves to the next group: the same order, a new element.
      rerender(<ListBox {...props} groups={groups(true)} />);
      const now = screen.getByRole('option', { name: /Sn1/ });
      expect(now).not.toBe(old);
      expect(watched.has(now)).toBe(true);
      expect(watched.has(old)).toBe(false);
    } finally {
      globalThis.ResizeObserver = before;
    }
  });

  it('works in a grouped list', async () => {
    const user = userEvent.setup();
    render(<ListBox label="Problems" value="g7" onChange={() => {}}
      groups={[{ id: 'a', heading: 'Argument', items: PROBLEMS.slice(0, 2) }, { id: 'b', heading: 'Hazards', items: PROBLEMS.slice(2) }]}
      rowAction={{ children: () => <MenuItem id="hide">Hide</MenuItem> }} />);
    await user.tab();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Actions for G7: No hazard named' })).toHaveFocus();
  });
});
