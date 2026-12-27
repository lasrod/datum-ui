import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { vi } from 'vitest';
import { ReorderableList } from '../../index';

const rows = [
  { value: 'a', label: 'Start', fixed: true },
  { value: 'b', label: 'Gate', description: 'North entrance', meta: 'G1' },
  { value: 'c', label: 'Bridge' },
  { value: 'd', label: 'End', fixed: true },
];

function Demo({ refuse = false, onMove = vi.fn() } = {}) {
  const [items, setItems] = useState(rows);
  const [value, setValue] = useState('b');
  return <ReorderableList label="Route" items={items} value={value} onChange={setValue}
    onMove={(id, to) => {
      onMove(id, to);
      if (refuse) return;
      const next = items.filter((item) => item.value !== id);
      next.splice(to, 0, items.find((item) => item.value === id)!);
      setItems(next);
    }} />;
}

describe('ReorderableList', () => {
  it('moves the focused row both ways, keeping selection, focus, description and meta', async () => {
    const user = userEvent.setup();
    render(<Demo />);
    const gate = screen.getByRole('option', { name: 'Gate G1' });
    await user.tab();
    await user.keyboard('{Alt>}{ArrowDown}{/Alt}');
    expect(screen.getAllByRole('option')[2]).toBe(gate);
    expect(gate).toHaveFocus();
    expect(gate).toHaveAttribute('aria-selected', 'true');
    expect(gate).toHaveAccessibleDescription('North entrance');
    expect(screen.getByRole('status')).toHaveTextContent('3 of 4');
    await user.keyboard('{Alt>}{ArrowUp}{/Alt}');
    expect(screen.getAllByRole('option')[1]).toBe(gate);
    expect(gate).toHaveFocus();
    expect(screen.getByRole('status')).toHaveTextContent('2 of 4');
  });

  it('selects fixed rows but neither moves nor crosses them', async () => {
    const user = userEvent.setup();
    const onMove = vi.fn();
    render(<Demo onMove={onMove} />);
    await user.tab();
    await user.keyboard('{Alt>}{ArrowUp}{/Alt}');
    expect(screen.getByRole('button', { name: 'Move up' })).toBeDisabled();
    await user.keyboard('{ArrowUp}{Alt>}{ArrowDown}{/Alt}');
    expect(screen.getByRole('option', { name: 'Start' })).toHaveFocus();
    expect(screen.getByRole('button', { name: 'Move down' })).toBeDisabled();
    await user.keyboard('{End}{ArrowUp}{Alt>}{ArrowDown}{/Alt}');
    expect(screen.getByRole('option', { name: 'Bridge' })).toHaveFocus();
    expect(onMove).not.toHaveBeenCalled();
  });

  it('offers the same move by click and returns focus to the row', async () => {
    const user = userEvent.setup();
    render(<Demo />);
    await user.click(screen.getByRole('button', { name: 'Move down' }));
    expect(screen.getAllByRole('option')[2]).toHaveFocus();
    expect(screen.getByRole('button', { name: 'Move down' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Move up' }));
    expect(screen.getAllByRole('option')[1]).toHaveFocus();
  });

  it('leaves a refused move in place and announces no new position', async () => {
    const user = userEvent.setup();
    const onMove = vi.fn();
    render(<Demo refuse onMove={onMove} />);
    await user.tab();
    await user.keyboard('{Alt>}{ArrowDown}{/Alt}');
    expect(onMove).toHaveBeenCalledExactlyOnceWith('b', 2);
    expect(screen.getAllByRole('option')[1]).toHaveFocus();
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });
});
