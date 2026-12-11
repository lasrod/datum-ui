import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { ListBox, PropertyGrid, PropertyRow } from '../../index';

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
    rerender(<Recent onAction={() => {}} items={FILES.filter((f) => f.value !== 'per')} />);
    expect(option('Braking system')).toHaveAttribute('tabindex', '0');
    rerender(<Recent onAction={() => {}} items={FILES.map((f) => ({ ...f, disabled: true }))} />);
    expect(option('Braking system')).toHaveAttribute('tabindex', '0');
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
  it('selects on a click, and Enter and Space do nothing of their own', async () => {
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

describe('PropertyRow', () => {
  it('announces a missing value', () => {
    render(<PropertyGrid><PropertyRow label="Heading" unit="°" /></PropertyGrid>);
    expect(screen.getByText('No value')).toBeInTheDocument();
  });
});
