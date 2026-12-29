import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Field } from '../../index';

const suggestions = { trigger: '@', items: ['East gate', { label: 'Bridge', text: '[P2]' }, 'Park'] };

describe('Field, suggestions at the caret', () => {
  it('narrows and announces the list, wraps, and inserts plain text inside controlled prose', async () => {
    const user = userEvent.setup();
    const inserted = vi.fn();
    function Notes() {
      const [value, setValue] = useState('At  today');
      return <Field label="Notes" multiline value={value} onChange={(e) => setValue(e.target.value)}
        suggestions={{ ...suggestions, onInsert: inserted }} />;
    }
    render(<Notes />);
    const area = screen.getByRole<HTMLTextAreaElement>('textbox');
    await user.click(area);
    area.setSelectionRange(3, 3);
    await user.keyboard('@{ArrowUp}');
    expect(screen.getByText('3 matches')).toBeInTheDocument();
    expect(screen.getByRole('option', { selected: true })).toHaveTextContent('Park');
    await user.keyboard('{ArrowDown}');
    expect(area).toHaveAttribute('aria-activedescendant', screen.getByRole('option', { name: 'East gate' }).id);
    await user.keyboard('RID{Enter}');
    expect(area).toHaveValue('At [P2] today');
    expect(area.selectionStart).toBe(7);
    expect(inserted).toHaveBeenCalledWith('[P2]');
    expect(area).toHaveFocus();
    expect(area).not.toHaveAttribute('aria-controls');
  });

  it('keeps dismissed prose literal, recovers from no matches, and accepts Tab', async () => {
    const user = userEvent.setup();
    render(<Field label="Notes" multiline suggestions={suggestions} />);
    const area = screen.getByRole('textbox');
    await user.type(area, '@E{Escape}a');
    expect(screen.queryByRole('listbox')).toBeNull();
    await user.keyboard('{Enter}@z');
    expect(screen.getByText('0 matches')).toBeInTheDocument();
    await user.keyboard('{Backspace}pa{Tab}');
    expect(area).toHaveValue('@Ea\nPark');
    expect(area).toHaveFocus();
  });

  it('keeps focus for a click and closes on blur or moving the caret', async () => {
    const user = userEvent.setup();
    render(<Field label="Notes" multiline suggestions={suggestions} />);
    const area = screen.getByRole('textbox');
    await user.type(area, '@');
    await user.click(screen.getByRole('option', { name: 'Bridge' }));
    expect(area).toHaveFocus();
    expect(area).toHaveValue('[P2]');
    await user.keyboard('@{ArrowLeft}');
    expect(screen.queryByRole('listbox')).toBeNull();
    await user.keyboard('@');
    await user.click(document.body);
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('suspends an open list while composing a name after the trigger', async () => {
    const user = userEvent.setup();
    render(<Field label="Notes" multiline suggestions={{ trigger: '@', items: ['橋', '公園'] }} />);
    const area = screen.getByRole('textbox');
    await user.type(area, '@');
    expect(screen.getAllByRole('option')).toHaveLength(2);
    fireEvent.compositionStart(area);
    fireEvent.input(area, { target: { value: '@橋' }, isComposing: true });
    expect(screen.queryByRole('listbox')).toBeNull();
    fireEvent.compositionEnd(area, { data: '橋' });
    expect(screen.getByRole('option')).toHaveTextContent('橋');
  });

  it('keeps the words of an input method where the browser says they are done before it says the value changed', () => {
    // Firefox: compositionend, and then the input event that tells the owner of a controlled value.
    function Notes() {
      const [value, setValue] = useState('');
      return <Field label="Notes" multiline value={value} onChange={(e) => setValue(e.target.value)} suggestions={{ trigger: '@', items: ['橋', '東口'] }} />;
    }
    render(<Notes />);
    const area = screen.getByRole<HTMLTextAreaElement>('textbox');
    fireEvent.input(area, { target: { value: '@' }, data: '@' });
    expect(screen.getAllByRole('option')).toHaveLength(2);
    fireEvent.compositionStart(area);
    const write = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!;
    write.call(area, '@橋');
    area.setSelectionRange(2, 2);
    fireEvent.compositionEnd(area, { data: '橋' });
    expect(area).toHaveValue('@橋');
    fireEvent.input(area, { data: '橋', inputType: 'insertCompositionText' });
    expect(area).toHaveValue('@橋');
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual(['橋']);
  });

  it('waits for the IME to commit before matching and leaves composition keys alone', () => {
    render(<Field label="Notes" multiline suggestions={{ trigger: '[', items: ['橋'], countLabel: n => `${n} 件` }} />);
    const area = screen.getByRole('textbox');
    area.focus();
    fireEvent.compositionStart(area);
    fireEvent.input(area, { target: { value: '[橋' }, isComposing: true });
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(fireEvent.keyDown(area, { key: 'Enter', isComposing: true })).toBe(true);
    fireEvent.compositionEnd(area, { data: '[橋' });
    expect(screen.getByText('1 件')).toBeInTheDocument();
    expect(fireEvent.keyDown(area, { key: 'Enter', keyCode: 229 })).toBe(true);
    expect(area).toHaveValue('[橋');
  });
});
