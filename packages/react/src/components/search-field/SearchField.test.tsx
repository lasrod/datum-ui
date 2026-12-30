import { act, createEvent, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef, useState } from 'react';
import { Dialog, SearchField, Toggletip, type SearchFieldProps } from '../../index';

const calls = () => ({ onSearch: vi.fn(), onSubmit: vi.fn(), onMoveToResults: vi.fn(), onEscape: vi.fn() });

function Demo({ start = '', onText, ...props }: Partial<SearchFieldProps> & { start?: string; onText?: (text: string) => void }) {
  const [text, setText] = useState(start);
  return <SearchField label="Find" {...props} value={text} onChange={(next) => { onText?.(next); setText(next); }} />;
}
const box = () => screen.getByRole('searchbox', { name: 'Find' }) as HTMLInputElement;

describe('SearchField', () => {
  it('is a text input with the role of a search box, named by its hidden label', () => {
    const ref = createRef<HTMLInputElement>();
    render(<SearchField ref={ref} label="Find" value="" onChange={() => {}} placeholder="Identifier or words" aria-controls="results" data-own="1" />);
    expect(box()).toBe(ref.current);
    expect(box()).toHaveAttribute('type', 'text');
    expect(box()).toHaveAttribute('placeholder', 'Identifier or words');
    expect(box()).toHaveAttribute('aria-controls', 'results');
    expect(box()).toHaveAttribute('data-own', '1');
    expect(screen.getByText('Find')).toHaveClass('datum-visually-hidden');
  });

  it('says each change, and each text to search for', async () => {
    const user = userEvent.setup();
    const c = calls();
    const onText = vi.fn();
    render(<Demo {...c} onText={onText} />);
    await user.type(box(), 'G4');
    expect(onText.mock.calls).toEqual([['G'], ['G4']]);
    expect(c.onSearch.mock.calls).toEqual([['G'], ['G4']]);
  });

  it('does each key once while it is held, and keeps the held key from the page', () => {
    const c = calls();
    const outside = vi.fn();
    render(<div onKeyDown={(event) => { if (event.key === 'Escape') outside(); }}><Demo start="G4" {...c} /></div>);
    for (const key of ['Enter', 'ArrowDown', 'Escape']) {
      expect(fireEvent.keyDown(box(), { key })).toBe(false);
      expect(fireEvent.keyDown(box(), { key, repeat: true })).toBe(false);
    }
    expect([c.onSubmit, c.onMoveToResults, c.onEscape].map((each) => each.mock.calls.length)).toEqual([1, 1, 1]);
    expect(outside).not.toHaveBeenCalled();
  });

  it('submits the text now in the field with Enter, goes to the results with ↓ and leaves with Escape, keeping the text', async () => {
    const user = userEvent.setup();
    const c = calls();
    render(<Demo {...c} />);
    await user.type(box(), 'G4{Enter}');
    expect(c.onSubmit.mock.calls).toEqual([['G4']]);
    await user.keyboard('{ArrowDown}');
    expect(c.onMoveToResults).toHaveBeenCalledTimes(1);
    await user.keyboard('{Escape}');
    expect(c.onEscape).toHaveBeenCalledTimes(1);
    expect(box()).toHaveValue('G4');
  });

  it('leaves the keys with a modifier, a held Enter, and those it was given nothing for', () => {
    const c = calls();
    const { rerender } = render(<Demo {...c} start="G4" />);
    for (const key of ['Enter', 'ArrowDown', 'Escape']) for (const held of ['ctrlKey', 'altKey', 'metaKey', 'shiftKey']) fireEvent.keyDown(box(), { key, [held]: true });
    fireEvent.keyDown(box(), { key: 'Enter', repeat: true });
    for (const call of Object.values(c)) expect(call).not.toHaveBeenCalled();
    rerender(<Demo />);
    for (const key of ['Enter', 'ArrowDown', 'Escape']) expect(fireEvent.keyDown(box(), { key })).toBe(true);
  });

  it('keeps an Escape it uses from a dialog round it', async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    const onEscape = vi.fn();
    const dialog = (escape?: () => void) => <Dialog title="Choose" open onOpenChange={onOpenChange} actions={() => null}><Demo onEscape={escape} /></Dialog>;
    const { rerender } = render(dialog(onEscape));
    await user.click(box());
    await user.keyboard('{Escape}');
    expect(onEscape).toHaveBeenCalledTimes(1);
    expect(onOpenChange).not.toHaveBeenCalled();
    rerender(dialog());
    await user.keyboard('{Escape}');
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('lets the product\'s own onKeyDown come first, and stops where it prevents the key', () => {
    const c = calls();
    render(<Demo {...c} onKeyDown={(event) => { if (event.key === 'Enter') event.preventDefault(); }} />);
    fireEvent.keyDown(box(), { key: 'Enter' });
    fireEvent.keyDown(box(), { key: 'Escape' });
    expect(c.onSubmit).not.toHaveBeenCalled();
    expect(c.onEscape).toHaveBeenCalledTimes(1);
  });
});

describe('SearchField and an input method', () => {
  const compose = (text: string) => {
    const event = createEvent.input(box(), { target: { value: text } });
    Object.defineProperty(event, 'isComposing', { value: true });
    fireEvent(box(), event);
  };

  it('says each change while it composes, and searches once, when it ends', () => {
    const c = calls();
    const onText = vi.fn();
    render(<Demo {...c} onText={onText} />);
    fireEvent.compositionStart(box());
    compose('こ');
    compose('こしょう');
    compose('故障');
    expect(onText.mock.calls).toEqual([['こ'], ['こしょう'], ['故障']]);
    expect(c.onSearch).not.toHaveBeenCalled();
    fireEvent.compositionEnd(box());
    expect(c.onSearch.mock.calls).toEqual([['故障']]);
  });

  it('keeps the text that ends a composition where the search draws the field again before its input event, as in Firefox', () => {
    function Searching() {
      const [text, setText] = useState('');
      const [asked, setAsked] = useState('');
      return <><SearchField label="Find" value={text} onChange={setText} onSearch={setAsked} /><p>{`Asked: ${asked}`}</p></>;
    }
    render(<Searching />);
    fireEvent.compositionStart(box());
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(box(), '故障');
    fireEvent.compositionEnd(box());
    fireEvent.input(box());
    expect(screen.getByText('Asked: 故障')).toBeInTheDocument();
    expect(box()).toHaveValue('故障');
  });

  it('searches once where the text comes as input after the composition has ended, as in Firefox', () => {
    vi.useFakeTimers();
    try {
      const c = calls();
      render(<Demo {...c} />);
      fireEvent.compositionStart(box());
      compose('こしょう');
      // The text is in the field as the composition ends, and its input event follows.
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(box(), '故障');
      fireEvent.compositionEnd(box());
      fireEvent.input(box());
      expect(box()).toHaveValue('故障');
      expect(c.onSearch.mock.calls).toEqual([['故障']]);
      // The same text later, after the field was emptied, is a new search.
      act(() => { vi.runAllTimers(); });
      fireEvent.change(box(), { target: { value: '' } });
      fireEvent.change(box(), { target: { value: '故障' } });
      expect(c.onSearch.mock.calls).toEqual([['故障'], [''], ['故障']]);
    } finally {
      vi.useRealTimers();
    }
  });

  it('leaves Enter, ↓ and Escape to it, with the Enter that WebKit sends after it with key code 229', () => {
    const c = calls();
    render(<Demo {...c} start="故障" />);
    fireEvent.compositionStart(box());
    for (const key of ['Enter', 'ArrowDown', 'Escape']) expect(fireEvent.keyDown(box(), { key })).toBe(true);
    fireEvent.compositionEnd(box());
    for (const key of ['Enter', 'ArrowDown', 'Escape']) expect(fireEvent.keyDown(box(), { key, isComposing: true })).toBe(true);
    for (const key of ['Enter', 'ArrowDown', 'Escape']) expect(fireEvent.keyDown(box(), { key, keyCode: 229 })).toBe(true);
    expect(c.onSubmit).not.toHaveBeenCalled();
    expect(c.onMoveToResults).not.toHaveBeenCalled();
    expect(c.onEscape).not.toHaveBeenCalled();
    fireEvent.keyDown(box(), { key: 'Enter' });
    expect(c.onSubmit.mock.calls).toEqual([['故障']]);
  });
});

describe('SearchField\'s ×', () => {
  it('is there while there is text, empties it, searches for nothing and keeps the focus, and is no Tab stop', async () => {
    const user = userEvent.setup();
    const c = calls();
    render(<><Demo {...c} clearLabel="クリア" /><button type="button">After</button></>);
    expect(screen.queryByRole('button', { name: 'クリア' })).toBeNull();
    await user.type(box(), 'G4');
    await user.tab();
    expect(screen.getByRole('button', { name: 'After' })).toHaveFocus();
    c.onSearch.mockClear();
    await user.click(screen.getByRole('button', { name: 'クリア' }));
    expect(box()).toHaveValue('');
    expect(box()).toHaveFocus();
    expect(c.onSearch.mock.calls).toEqual([['']]);
    expect(screen.queryByRole('button', { name: 'クリア' })).toBeNull();
  });

  it('is not there where the text cannot be changed', () => {
    const { rerender } = render(<SearchField label="Find" value="G4" onChange={() => {}} disabled />);
    expect(screen.queryByRole('button')).toBeNull();
    rerender(<SearchField label="Find" value="G4" onChange={() => {}} readOnly />);
    expect(screen.queryByRole('button')).toBeNull();
  });
});

describe('SearchField\'s error and mark', () => {
  it('takes the error as its description, and says one that comes under the focus', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<SearchField label="Find" value="a" onChange={() => {}} aria-describedby="more" />);
    await user.click(box());
    rerender(<SearchField label="Find" value="ab" onChange={() => {}} error="Too long" errorLabel="エラー" aria-describedby="more" />);
    expect(box()).toHaveAttribute('aria-invalid', 'true');
    expect(box()).toHaveAttribute('aria-describedby', expect.stringMatching(/^more .+-message$/));
    expect(box()).toHaveAccessibleDescription('エラー: Too long');
    expect(screen.getAllByRole('status').map((region) => region.textContent)).toContain('エラー: Too long');
    rerender(<SearchField label="Find" value="a" onChange={() => {}} />);
    expect(box()).not.toHaveAttribute('aria-invalid');
  });

  it('puts a toggletip after the field, which stays out of its name', () => {
    render(<SearchField label="Find" value="" onChange={() => {}} toggletip={<Toggletip label="About Find">Put a phrase in quotes.</Toggletip>} />);
    expect(box()).toHaveAccessibleName('Find');
    const mark = screen.getByRole('button', { name: 'About Find' });
    expect(box().compareDocumentPosition(mark) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});
