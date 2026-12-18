import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { ChoiceField, FieldLabel, Status, type ChoiceFieldOption, type ChoiceFieldRefusal, type ChoiceFieldValue } from '../../index';

type Lang = 'en' | 'ja' | 'de';
const OPTIONS: ChoiceFieldOption<Lang>[] = [
  { value: 'en', label: 'EN', accessibleName: 'English', lang: 'en' },
  { value: 'ja', label: 'JA', accessibleName: 'Japanese', lang: 'ja' },
];

function Name({ start = { text: 'Braking is safe', choice: 'en' as Lang }, onCommit = () => undefined, ...rest }: {
  start?: ChoiceFieldValue<Lang>;
  onCommit?: (next: ChoiceFieldValue<Lang>) => string | ChoiceFieldRefusal | void | Promise<string | void>;
} & Partial<React.ComponentProps<typeof ChoiceField<Lang>>>) {
  const [value, setValue] = useState(start);
  return (
    <>
      <ChoiceField<Lang> label="Name" choiceLegend="Name language" options={OPTIONS} value={value}
        onCommit={(next) => {
          const reply = onCommit(next);
          if (reply === undefined) setValue(next);
          return reply;
        }} {...(rest as object)} />
      <button type="button">Elsewhere</button>
      <span data-testid="stored">{`${value.choice}:${value.text}`}</span>
    </>
  );
}

const stored = () => screen.getByTestId('stored').textContent;

describe('ChoiceField', () => {
  it('names the choice by its legend and each option by its spoken name, before the text', () => {
    render(<Name />);
    const group = screen.getByRole('radiogroup', { name: 'Name language' });
    const english = screen.getByRole('radio', { name: 'EN English' });
    expect(english).toBeChecked();
    expect(screen.getByRole('radio', { name: 'JA Japanese' })).not.toBeChecked();
    // The code is seen and not read.
    expect(screen.getByText('EN')).toHaveAttribute('aria-hidden', 'true');
    const text = screen.getByRole('textbox', { name: 'Name' });
    expect(text).toHaveAttribute('lang', 'en');
    // The choice comes first in the order, so Tab reaches it before the text.
    expect(group.compareDocumentPosition(text) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('is one Tab stop for the choice, with arrows, then the text', async () => {
    const user = userEvent.setup();
    render(<Name />);
    await user.tab();
    expect(screen.getByRole('radio', { name: 'EN English' })).toHaveFocus();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('radio', { name: 'JA Japanese' })).toHaveFocus();
    expect(screen.getByRole('radio', { name: 'JA Japanese' })).toBeChecked();
    await user.tab();
    expect(screen.getByRole('textbox', { name: 'Name' })).toHaveFocus();
  });

  it('changes no text when the choice changes, and the text takes the chosen lang', async () => {
    const user = userEvent.setup();
    render(<Name />);
    await user.click(screen.getByRole('radio', { name: 'JA Japanese' }));
    const text = screen.getByRole('textbox', { name: 'Name' });
    expect(text).toHaveValue('Braking is safe');
    expect(text).toHaveAttribute('lang', 'ja');
    expect(stored()).toBe('en:Braking is safe');
  });

  it('marks text and choice pending together, and says "Not applied" on both', async () => {
    const user = userEvent.setup();
    const { container } = render(<Name />);
    const text = screen.getByRole('textbox', { name: 'Name' });
    expect(container.querySelector('.datum-choice-field')).not.toHaveAttribute('data-state');
    await user.click(text);
    await user.type(text, '!');
    expect(container.querySelector('.datum-choice-field')).toHaveAttribute('data-state', 'pending');
    expect(text).toHaveAccessibleDescription('Not applied');
    expect(screen.getByRole('radiogroup', { name: 'Name language' })).toHaveAccessibleDescription('Not applied');
    // Back to the stored text, no draft.
    await user.type(text, '{Backspace}');
    expect(container.querySelector('.datum-choice-field')).not.toHaveAttribute('data-state');
  });

  it('commits text and choice once, together, when focus leaves the whole field', async () => {
    const user = userEvent.setup();
    const commits: ChoiceFieldValue<Lang>[] = [];
    render(<Name onCommit={(next) => { commits.push(next); }} />);
    const text = screen.getByRole('textbox', { name: 'Name' });
    await user.click(text);
    await user.clear(text);
    await user.type(text, 'ブレーキは安全');
    // From the text back to the choice is inside the field: nothing is committed.
    await user.tab({ shift: true });
    await user.keyboard('{ArrowRight}');
    expect(commits).toHaveLength(0);
    await user.click(screen.getByRole('button', { name: 'Elsewhere' }));
    expect(commits).toEqual([{ text: 'ブレーキは安全', choice: 'ja' }]);
    expect(stored()).toBe('ja:ブレーキは安全');
  });

  it('commits on Enter, in the text or on the choice, and re-tags when only the choice changed', async () => {
    const user = userEvent.setup();
    const commits: ChoiceFieldValue<Lang>[] = [];
    render(<Name onCommit={(next) => { commits.push(next); }} />);
    await user.click(screen.getByRole('radio', { name: 'JA Japanese' }));
    await user.keyboard('{Enter}');
    expect(commits).toEqual([{ text: 'Braking is safe', choice: 'ja' }]);
    // Leaving after that commits nothing more: there is no draft.
    await user.click(screen.getByRole('button', { name: 'Elsewhere' }));
    expect(commits).toHaveLength(1);
  });

  it('puts back text and choice with Escape, and lets a second Escape go on', async () => {
    const user = userEvent.setup();
    const outer = vi.fn();
    render(<div onKeyDown={(event) => { if (event.key === 'Escape') outer(); }}><Name /></div>);
    const text = screen.getByRole('textbox', { name: 'Name' });
    await user.click(screen.getByRole('radio', { name: 'JA Japanese' }));
    await user.click(text);
    await user.type(text, ' now');
    await user.keyboard('{Escape}');
    expect(text).toHaveValue('Braking is safe');
    expect(screen.getByRole('radio', { name: 'EN English' })).toBeChecked();
    expect(text).toHaveFocus();
    expect(outer).not.toHaveBeenCalled();
    await user.keyboard('{Escape}');
    expect(outer).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole('button', { name: 'Elsewhere' }));
    expect(stored()).toBe('en:Braking is safe');
  });

  it('takes the focus back to the choice Escape puts back, the group\'s one Tab stop (#183)', async () => {
    const user = userEvent.setup();
    render(<Name />);
    await user.click(screen.getByRole('textbox', { name: 'Name' }));
    await user.tab({ shift: true });
    expect(screen.getByRole('radio', { name: 'EN English' })).toHaveFocus();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('radio', { name: 'JA Japanese' })).toHaveFocus();
    await user.keyboard('{Escape}');
    expect(screen.getByRole('radio', { name: 'EN English' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'EN English' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('textbox', { name: 'Name' })).toHaveFocus();
    expect(stored()).toBe('en:Braking is safe');
  });

  it('does not commit on the Enter that confirms an input method conversion', async () => {
    const commits: ChoiceFieldValue<Lang>[] = [];
    render(<Name onCommit={(next) => { commits.push(next); }} />);
    const text = screen.getByRole('textbox', { name: 'Name' });
    const user = userEvent.setup();
    await user.click(text);
    await user.type(text, 'x');
    // A composing Enter: keyCode 229, isComposing.
    act(() => {
      text.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', keyCode: 229, isComposing: true, bubbles: true }));
    });
    expect(commits).toHaveLength(0);
    await user.keyboard('{Enter}');
    expect(commits).toHaveLength(1);
  });

  it('keeps a refused draft, marked on both, with the reason under it, until it changes', async () => {
    const user = userEvent.setup();
    render(<Name onCommit={(next) => (next.text === '' ? 'Enter a name.' : undefined)} />);
    const text = screen.getByRole('textbox', { name: 'Name' });
    await user.click(text);
    await user.clear(text);
    await user.keyboard('{Enter}');
    expect(text).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('radiogroup')).toHaveAttribute('aria-invalid', 'true');
    expect(text).toHaveAccessibleDescription('Not applied Error: Enter a name.');
    expect(screen.getByRole('status')).toHaveTextContent('Error: Enter a name.');
    expect(stored()).toBe('en:Braking is safe');
    await user.type(text, 'B');
    expect(text).not.toHaveAttribute('aria-invalid');
    expect(screen.getByRole('radiogroup')).not.toHaveAttribute('aria-invalid');
  });

  it('marks only the part a refusal says it is about, and says the reason from either part (#255)', async () => {
    const user = userEvent.setup();
    const reply = vi.fn<(next: ChoiceFieldValue<Lang>) => ChoiceFieldRefusal>();
    render(<Name onCommit={reply} />);
    const text = screen.getByRole('textbox', { name: 'Name' });
    const group = screen.getByRole('radiogroup', { name: 'Name language' });
    reply.mockReturnValueOnce({ reason: 'A file cannot hold “!”.', part: 'text' });
    await user.click(text);
    await user.type(text, '!{Enter}');
    expect(text).toHaveAttribute('aria-invalid', 'true');
    expect(group).not.toHaveAttribute('aria-invalid');
    expect(screen.getByRole('status')).toHaveTextContent('Error: A file cannot hold “!”.');
    // The choice, unrefused, still says the reason, and that the draft is not applied.
    expect(group).toHaveAccessibleDescription('Not applied Error: A file cannot hold “!”.');
    reply.mockReturnValueOnce({ reason: 'This case does not offer Japanese.', part: 'choice' });
    await user.type(text, '{Backspace}');
    await user.click(screen.getByRole('radio', { name: 'JA Japanese' }));
    await user.click(text);
    await user.keyboard('{Enter}');
    expect(group).toHaveAttribute('aria-invalid', 'true');
    expect(text).not.toHaveAttribute('aria-invalid');
    expect(text).toHaveAccessibleDescription('Not applied Error: This case does not offer Japanese.');
    reply.mockReturnValueOnce({ reason: 'G2 already has this name in Japanese.', part: 'both' });
    await user.type(text, '.{Enter}');
    expect(group).toHaveAttribute('aria-invalid', 'true');
    expect(text).toHaveAttribute('aria-invalid', 'true');
  });

  it('marks the part its error prop names, both by default, and the text where no choice is drawn (#255)', () => {
    const field = (props: Partial<React.ComponentProps<typeof ChoiceField<Lang>>>) => (
      <ChoiceField<Lang> label="Name" choiceLegend="Name language" options={OPTIONS} value={{ text: 'Braking', choice: 'en' }}
        onCommit={() => undefined} error="Taken." {...props} />
    );
    const { rerender } = render(field({}));
    const text = screen.getByRole('textbox', { name: 'Name' });
    expect(text).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('radiogroup')).toHaveAttribute('aria-invalid', 'true');
    rerender(field({ errorPart: 'text' }));
    expect(text).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('radiogroup')).not.toHaveAttribute('aria-invalid');
    rerender(field({ errorPart: 'choice' }));
    expect(text).not.toHaveAttribute('aria-invalid');
    expect(screen.getByRole('radiogroup')).toHaveAttribute('aria-invalid', 'true');
    // Read-only, the choice is a code, not a control: the text is the part there is to mark.
    rerender(field({ errorPart: 'choice', readOnly: true }));
    expect(text).toHaveAttribute('aria-invalid', 'true');
    rerender(field({ errorPart: 'choice', options: OPTIONS.slice(0, 1) }));
    expect(text).toHaveAttribute('aria-invalid', 'true');
    expect(screen.queryByRole('radiogroup')).toBeNull();
  });

  it('does not send a refused draft again, nor say its refusal again, until it changes (#255)', async () => {
    const user = userEvent.setup();
    const submit = vi.fn((event: React.FormEvent) => event.preventDefault());
    const commit = vi.fn((next: ChoiceFieldValue<Lang>) => (next.text.endsWith('!') ? 'No exclamations.' : undefined));
    render(<form onSubmit={submit}><Name onCommit={commit} /></form>);
    const text = screen.getByRole('textbox', { name: 'Name' });
    await user.click(text);
    await user.type(text, '!{Enter}');
    expect(commit).toHaveBeenCalledTimes(1);
    const region = screen.getByRole('status');
    const said = region.firstElementChild;
    expect(region).toHaveTextContent('Error: No exclamations.');
    // Enter again on the same draft: nothing sent, nothing said again, and the form is not submitted.
    await user.keyboard('{Enter}');
    // Leaving the field: the same.
    await user.click(screen.getByRole('button', { name: 'Elsewhere' }));
    expect(commit).toHaveBeenCalledTimes(1);
    expect(submit).not.toHaveBeenCalled();
    expect(region.firstElementChild).toBe(said);
    expect(text).toHaveAttribute('aria-invalid', 'true');
    expect(text).toHaveValue('Braking is safe!');
    // Changed, even back to the same words, it is a new draft and is sent.
    await user.click(text);
    await user.type(text, '{Backspace}!{Enter}');
    expect(commit).toHaveBeenCalledTimes(2);
    expect(region.firstElementChild).not.toBe(said);
    await user.type(text, '{Backspace}.{Enter}');
    expect(commit).toHaveBeenCalledTimes(3);
    expect(stored()).toBe('en:Braking is safe.');
    expect(text).not.toHaveAttribute('aria-invalid');
  });

  it('does not send a draft refused later, from a promise, again on leaving the field (#255)', async () => {
    const user = userEvent.setup();
    let answer: (reason: string) => void = () => {};
    const commit = vi.fn(() => new Promise<string>((resolve) => { answer = resolve; }));
    render(<Name onCommit={commit} />);
    const text = screen.getByRole('textbox', { name: 'Name' });
    await user.click(text);
    await user.type(text, '!{Enter}');
    await act(async () => { answer('A name is already G1’s.'); });
    await user.click(screen.getByRole('button', { name: 'Elsewhere' }));
    expect(commit).toHaveBeenCalledTimes(1);
    expect(text).toHaveAttribute('aria-invalid', 'true');
  });

  it('sends a refused draft again when the stored value changes under it, a new question (#255)', async () => {
    const user = userEvent.setup();
    const commit = vi.fn<(next: ChoiceFieldValue<Lang>) => string | void>(() => 'A name is already G1’s.');
    const field = (value: ChoiceFieldValue<Lang>) => (
      <ChoiceField<Lang> label="Name" choiceLegend="Name language" options={OPTIONS} value={value} onCommit={commit} />
    );
    const { rerender } = render(field({ text: 'Old', choice: 'en' }));
    const text = screen.getByRole('textbox', { name: 'Name' });
    await user.click(text);
    await user.type(text, '!{Enter}{Enter}');
    expect(commit).toHaveBeenCalledTimes(1);
    // G1 is renamed while the focus is here: the draft stays, and Enter asks again.
    rerender(field({ text: 'Older', choice: 'en' }));
    expect(text).toHaveValue('Old!');
    await user.keyboard('{Enter}');
    expect(commit).toHaveBeenCalledTimes(2);
  });

  it('withdraws a refusal when the owner’s question changes, and sends the same draft again (#278)', async () => {
    const user = userEvent.setup();
    const commit = vi.fn<(next: ChoiceFieldValue<Lang>) => string | void>(() => 'This language is neither of the case’s two.');
    const field = (question: number) => (
      <ChoiceField<Lang> label="Name" choiceLegend="Name language" options={OPTIONS} value={{ text: 'Old', choice: 'en' }}
        question={question} onCommit={commit} />
    );
    const { rerender } = render(field(1));
    const text = screen.getByRole('textbox', { name: 'Name' });
    await user.click(text);
    await user.type(text, '!{Enter}');
    expect(text).toHaveAttribute('aria-invalid', 'true');
    // The case changes elsewhere; the stored name does not. The refusal goes, the draft stays.
    rerender(field(2));
    expect(text).not.toHaveAttribute('aria-invalid');
    expect(screen.queryByText('This language is neither of the case’s two.')).toBeNull();
    expect(text).toHaveValue('Old!');
    await user.keyboard('{Enter}');
    expect(commit).toHaveBeenCalledTimes(2);
  });

  it('refuses nothing with an answer to a question since changed (#278)', async () => {
    const user = userEvent.setup();
    let answer: (reason: string) => void = () => {};
    const commit = vi.fn(() => new Promise<string>((resolve) => { answer = resolve; }));
    const field = (question: number) => (
      <ChoiceField<Lang> label="Name" choiceLegend="Name language" options={OPTIONS} value={{ text: 'Old', choice: 'en' }}
        question={question} onCommit={commit} />
    );
    const { rerender } = render(field(1));
    const text = screen.getByRole('textbox', { name: 'Name' });
    await user.click(text);
    await user.type(text, '!{Enter}');
    rerender(field(2));
    await act(async () => { answer('Refused against the old case.'); });
    expect(text).not.toHaveAttribute('aria-invalid');
    await user.keyboard('{Enter}');
    expect(commit).toHaveBeenCalledTimes(2);
  });

  it('sends again on Enter under a new question while the old one is still unanswered (#278)', async () => {
    const user = userEvent.setup();
    const answers: Array<(reason: string) => void> = [];
    const commit = vi.fn(() => new Promise<string>((resolve) => { answers.push(resolve); }));
    const field = (question: number) => (
      <ChoiceField<Lang> label="Name" choiceLegend="Name language" options={OPTIONS} value={{ text: 'Old', choice: 'en' }}
        question={question} onCommit={commit} />
    );
    const { rerender } = render(field(1));
    const text = screen.getByRole('textbox', { name: 'Name' });
    await user.click(text);
    await user.type(text, '!{Enter}');
    rerender(field(2));
    await user.keyboard('{Enter}{Enter}');
    expect(commit).toHaveBeenCalledTimes(2);
    // The old answer is no answer now; the new one is.
    await act(async () => { answers[0]!('Refused against the old case.'); });
    expect(text).not.toHaveAttribute('aria-invalid');
    await act(async () => { answers[1]!('Refused against the case now.'); });
    expect(text).toHaveAttribute('aria-invalid', 'true');
    await user.keyboard('{Enter}');
    expect(commit).toHaveBeenCalledTimes(2);
  });

  it('takes a refusal that arrives later, from a promise', async () => {
    const user = userEvent.setup();
    let answer: (reason: string) => void = () => {};
    render(<Name onCommit={() => new Promise<string>((resolve) => { answer = resolve; })} />);
    const text = screen.getByRole('textbox', { name: 'Name' });
    await user.click(text);
    await user.type(text, '!');
    await user.keyboard('{Enter}');
    expect(text).not.toHaveAttribute('aria-invalid');
    await act(async () => { answer('A name is already G1’s.'); });
    expect(text).toHaveAttribute('aria-invalid', 'true');
    expect(text).toHaveValue('Braking is safe!');
  });

  it('follows the stored value when it changes and the field does not have focus, and drops its draft', async () => {
    const user = userEvent.setup();
    const field = (value: ChoiceFieldValue<Lang>) => (
      <>
        <ChoiceField<Lang> label="Name" choiceLegend="Name language" options={OPTIONS} value={value}
          onCommit={() => 'Not now'} />
        <button type="button">Elsewhere</button>
      </>
    );
    const { rerender } = render(field({ text: 'Old', choice: 'en' }));
    const text = screen.getByRole('textbox', { name: 'Name' });
    await user.click(text);
    await user.type(text, '!');
    await user.click(screen.getByRole('button', { name: 'Elsewhere' }));
    expect(text).toHaveValue('Old!');
    // An undo elsewhere: the refused draft goes, and the field shows what is stored.
    rerender(field({ text: '古い', choice: 'ja' }));
    expect(text).toHaveValue('古い');
    expect(text).not.toHaveAttribute('aria-invalid');
    expect(screen.getByRole('radio', { name: 'JA Japanese' })).toBeChecked();
  });

  it('keeps what is being typed when the stored value changes under focus, unless it is the same', async () => {
    const user = userEvent.setup();
    const field = (value: ChoiceFieldValue<Lang>) => (
      <ChoiceField<Lang> label="Name" choiceLegend="Name language" options={OPTIONS} value={value} onCommit={() => undefined} />
    );
    const { rerender } = render(field({ text: 'Old', choice: 'en' }));
    const text = screen.getByRole('textbox', { name: 'Name' });
    await user.click(text);
    await user.type(text, '!');
    rerender(field({ text: 'Other', choice: 'en' }));
    expect(text).toHaveValue('Old!');
    expect(text).toHaveAccessibleDescription('Not applied');
    rerender(field({ text: 'Old!', choice: 'en' }));
    expect(text).toHaveValue('Old!');
    expect(text).not.toHaveAccessibleDescription('Not applied');
  });

  it('sends a value once while its answer is coming: Enter and then leaving the field', async () => {
    const user = userEvent.setup();
    const commit = vi.fn(() => new Promise<string | void>(() => {}));
    render(<Name onCommit={commit} />);
    const text = screen.getByRole('textbox', { name: 'Name' });
    await user.click(text);
    await user.type(text, '!');
    await user.keyboard('{Enter}{Enter}');
    await user.click(screen.getByRole('button', { name: 'Elsewhere' }));
    expect(commit).toHaveBeenCalledTimes(1);
  });

  it('sends a draft again after its commit failed, by a rejected promise, and keeps it not applied', async () => {
    const user = userEvent.setup();
    let fail: () => void = () => {};
    const commit = vi.fn()
      .mockImplementationOnce(() => new Promise<void>((_resolve, reject) => { fail = () => reject(new Error('offline')); }))
      .mockImplementationOnce(() => undefined);
    render(<ChoiceField<Lang> label="Name" choiceLegend="Name language" options={OPTIONS}
      value={{ text: 'Old', choice: 'en' }} onCommit={commit} />);
    const text = screen.getByRole('textbox', { name: 'Name' });
    await user.click(text);
    await user.type(text, '!{Enter}');
    await act(async () => { fail(); });
    expect(text).toHaveValue('Old!');
    expect(text).toHaveAccessibleDescription('Not applied');
    await user.keyboard('{Enter}');
    expect(commit).toHaveBeenCalledTimes(2);
  });

  it('sends a draft again after its commit threw', async () => {
    const user = userEvent.setup();
    const commit = vi.fn()
      .mockImplementationOnce(() => { throw new Error('broken'); })
      .mockImplementationOnce(() => undefined);
    const report = (event: ErrorEvent) => event.preventDefault();
    window.addEventListener('error', report);
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      render(<ChoiceField<Lang> label="Name" choiceLegend="Name language" options={OPTIONS}
        value={{ text: 'Old', choice: 'en' }} onCommit={commit} />);
      const text = screen.getByRole('textbox', { name: 'Name' });
      await user.click(text);
      await user.type(text, '!{Enter}');
      expect(text).toHaveAccessibleDescription('Not applied');
      await user.keyboard('{Enter}');
      expect(commit).toHaveBeenCalledTimes(2);
    } finally {
      window.removeEventListener('error', report);
      quiet.mockRestore();
    }
  });

  it('keeps the refusal of a later entry when an earlier one is accepted afterwards', async () => {
    const user = userEvent.setup();
    let accept: () => void = () => {};
    const commit = vi.fn()
      .mockImplementationOnce(() => new Promise<void>((resolve) => { accept = resolve; }))
      .mockImplementationOnce(() => 'A name is already G1’s.');
    render(<ChoiceField<Lang> label="Name" choiceLegend="Name language" options={OPTIONS}
      value={{ text: 'Old', choice: 'en' }} onCommit={commit} />);
    const text = screen.getByRole('textbox', { name: 'Name' });
    await user.click(text);
    await user.type(text, 'A{Enter}B{Enter}');
    expect(text).toHaveAttribute('aria-invalid', 'true');
    await act(async () => { accept(); });
    expect(text).toHaveAttribute('aria-invalid', 'true');
    expect(text).toHaveValue('OldAB');
  });

  it('commits when a press inside the field leaves focus on the page, as on the gap between choice and text', async () => {
    const user = userEvent.setup();
    const commit = vi.fn();
    render(<Name onCommit={commit} />);
    const text = screen.getByRole('textbox', { name: 'Name' });
    await user.click(text);
    await user.type(text, '!');
    // A press on something in the field that takes no focus.
    const gap = text.closest('.datum-choice-field') as HTMLElement;
    await user.pointer([{ keys: '[MouseLeft>]', target: gap }]);
    act(() => { text.blur(); });
    expect(commit).not.toHaveBeenCalled();
    await user.pointer([{ keys: '[/MouseLeft]', target: gap }]);
    await act(async () => { await new Promise((resolve) => setTimeout(resolve)); });
    expect(commit).toHaveBeenCalledTimes(1);
    expect(commit).toHaveBeenCalledWith({ text: 'Braking is safe!', choice: 'en' });
  });

  it('lets Enter go on, to a form, when there is nothing to commit', async () => {
    const user = userEvent.setup();
    const submit = vi.fn((event: React.FormEvent) => event.preventDefault());
    render(
      <form onSubmit={submit}>
        <ChoiceField<Lang> label="Name" choiceLegend="Name language" options={OPTIONS}
          value={{ text: 'Braking is safe', choice: 'en' }} onCommit={() => undefined} />
        <button type="submit">Save</button>
      </form>,
    );
    await user.click(screen.getByRole('textbox', { name: 'Name' }));
    await user.keyboard('{Enter}');
    expect(submit).toHaveBeenCalledTimes(1);
  });

  it('draws no choice with fewer than two options, and keeps the one option’s lang', () => {
    render(<ChoiceField<Lang> label="Name" choiceLegend="Name language" options={[OPTIONS[0]!]}
      value={{ text: 'Braking is safe', choice: 'en' }} onCommit={() => undefined} />);
    expect(screen.queryByRole('radiogroup')).toBeNull();
    expect(screen.getByRole('textbox', { name: 'Name' })).toHaveAttribute('lang', 'en');
  });

  it('with one option, gives the text that option’s lang whatever the value’s choice', () => {
    render(<ChoiceField<Lang> label="Name" choiceLegend="Name language" options={[OPTIONS[1]!]}
      value={{ text: '制動は安全', choice: 'en' }} onCommit={() => undefined} />);
    expect(screen.getByRole('textbox', { name: 'Name' })).toHaveAttribute('lang', 'ja');
  });

  it('read-only: shows the code as text, in the text’s description, and commits nothing', async () => {
    const user = userEvent.setup();
    const commit = vi.fn();
    render(<ChoiceField<Lang> label="Name" choiceLegend="Name language" options={OPTIONS} readOnly
      value={{ text: 'Braking is safe', choice: 'en' }} onCommit={commit} />);
    expect(screen.queryByRole('radiogroup')).toBeNull();
    const text = screen.getByRole('textbox', { name: 'Name' });
    expect(text).toHaveAttribute('readonly');
    expect(text).toHaveAccessibleDescription('EN English');
    await user.click(text);
    await user.keyboard('x{Enter}');
    expect(text).toHaveValue('Braking is safe');
    expect(commit).not.toHaveBeenCalled();
  });

  it('unavailable: keeps its Tab stops, says why, and changes nothing', async () => {
    const user = userEvent.setup();
    const commit = vi.fn();
    render(<ChoiceField<Lang> label="Name" choiceLegend="Name language" options={OPTIONS} unavailable reason="A review is running"
      value={{ text: 'Braking is safe', choice: 'en' }} onCommit={commit} />);
    const text = screen.getByRole('textbox', { name: 'Name' });
    expect(text).toHaveAttribute('aria-disabled', 'true');
    expect(text).toHaveAccessibleDescription('A review is running');
    expect(screen.getByRole('radio', { name: 'JA Japanese' })).toHaveAccessibleDescription('A review is running');
    await user.tab();
    expect(screen.getByRole('radio', { name: 'EN English' })).toHaveFocus();
    await user.click(screen.getByRole('radio', { name: 'JA Japanese' }));
    await user.click(text);
    await user.keyboard('x{Enter}');
    expect(text).toHaveValue('Braking is safe');
    expect(screen.getByRole('radio', { name: 'EN English' })).toBeChecked();
    expect(commit).not.toHaveBeenCalled();
  });

  describe('a field that stops being editable with a draft in it (#199)', () => {
    type Extra = { readOnly?: boolean; disabled?: boolean; unavailable?: boolean; reason?: string };
    type Commit = (next: ChoiceFieldValue<Lang>) => string | void | Promise<string | void>;
    const view = (commit: Commit, extra: Extra = {}, text = 'Old') => (
      <>
        <ChoiceField<Lang> label="Name" choiceLegend="Name language" options={OPTIONS} value={{ text, choice: 'en' }} onCommit={commit} {...extra} />
        <button type="button">Elsewhere</button>
      </>
    );
    const settle = () => act(async () => {});
    const field = () => screen.getByRole('textbox', { name: 'Name' });
    const states: [string, Extra][] = [['read only', { readOnly: true }], ['unavailable', { unavailable: true, reason: 'Loading' }], ['disabled', { disabled: true }]];

    it.each(states)('%s: sends what was typed, once', async (_name, extra) => {
      const user = userEvent.setup();
      const commit = vi.fn<Commit>();
      const { rerender } = render(view(commit));
      await user.type(field(), '!');
      rerender(view(commit, extra));
      await settle();
      expect(commit.mock.calls).toEqual([[{ text: 'Old!', choice: 'en' }]]);
      await user.click(screen.getByRole('button', { name: 'Elsewhere' }));
      rerender(view(commit, { disabled: true }));
      await settle();
      expect(commit).toHaveBeenCalledTimes(1);
    });

    it.each(states)('%s: sends a choice just made, though the choice may go', async (_name, extra) => {
      const user = userEvent.setup();
      const commit = vi.fn<Commit>();
      const { rerender } = render(view(commit));
      await user.click(screen.getByRole('radio', { name: 'JA Japanese' }));
      rerender(view(commit, extra));
      await settle();
      expect(commit.mock.calls).toEqual([[{ text: 'Old', choice: 'ja' }]]);
    });

    it('does not send again what is on its way, was refused, or was put back', async () => {
      const user = userEvent.setup();
      let answer: (reason: string) => void = () => {};
      const commit = vi.fn<Commit>(() => new Promise<string>((resolve) => { answer = resolve; }));
      const { rerender } = render(view(commit));
      await user.type(field(), '!{Enter}');
      rerender(view(commit, { readOnly: true }));
      await settle();
      rerender(view(commit));
      // Typed and taken away again: the draft is the one that is on its way.
      await user.type(field(), '?{Backspace}');
      await act(async () => { answer('Taken'); });
      rerender(view(commit, { readOnly: true }));
      await settle();
      expect(commit).toHaveBeenCalledTimes(1);
      expect(field()).toHaveValue('Old!');
      expect(field()).toHaveAttribute('aria-invalid', 'true');
      rerender(view(commit));
      await user.type(field(), '?{Escape}');
      rerender(view(commit, { disabled: true }));
      await settle();
      expect(commit).toHaveBeenCalledTimes(1);
    });

    it('sends again what failed, and not a later entry that was refused', async () => {
      const user = userEvent.setup();
      const fail: (() => void)[] = [];
      const later = () => new Promise<void>((_resolve, reject) => { fail.push(() => reject(new Error('offline'))); });
      const commit = vi.fn<Commit>().mockImplementationOnce(later).mockImplementationOnce(later).mockImplementationOnce(() => 'Taken');
      const { rerender } = render(view(commit));
      await user.type(field(), 'a{Enter}');
      await act(async () => { fail[0]!(); });
      rerender(view(commit, { readOnly: true }));
      await settle();
      expect(commit).toHaveBeenCalledTimes(2);
      rerender(view(commit));
      await user.type(field(), 'b{Enter}');
      await act(async () => { fail[1]!(); });
      rerender(view(commit, { readOnly: true }));
      await settle();
      expect(commit).toHaveBeenCalledTimes(3);
    });

    it.each(states)('%s: a value that then changes takes the draft, with the focus in the field too', async (_name, extra) => {
      const user = userEvent.setup();
      const first = vi.fn<Commit>(() => 'Not now');
      const second = vi.fn<Commit>();
      const { rerender } = render(view(first));
      await user.type(field(), '!');
      rerender(view(first, extra));
      await settle();
      expect(first).toHaveBeenCalledTimes(1);
      rerender(view(second, extra, 'Other'));
      expect(field()).toHaveValue('Other');
      rerender(view(second, {}, 'Other'));
      await user.click(screen.getByRole('button', { name: 'Elsewhere' }));
      expect(second).not.toHaveBeenCalled();
    });

    it('goes to the value it was typed for, when the next one follows at once', async () => {
      // Without `act`, which would run every effect between the two renders.
      const host = document.body.appendChild(document.createElement('div'));
      const root = createRoot(host);
      const acting = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean };
      const [first, second] = [vi.fn<Commit>(), vi.fn<Commit>()];
      await act(async () => root.render(view(first)));
      await userEvent.setup().type(field(), '!');
      const was = acting.IS_REACT_ACT_ENVIRONMENT;
      acting.IS_REACT_ACT_ENVIRONMENT = false;
      try {
        flushSync(() => root.render(view(first, { readOnly: true })));
        flushSync(() => root.render(view(second, {}, 'Other')));
        await new Promise((done) => setTimeout(done, 20));
      } finally {
        acting.IS_REACT_ACT_ENVIRONMENT = was;
        await act(async () => root.unmount());
        host.remove();
      }
      expect(first.mock.calls).toEqual([[{ text: 'Old!', choice: 'en' }]]);
      expect(second).not.toHaveBeenCalled();
    });

    it('a throw is reported, and does not take the page down', async () => {
      const user = userEvent.setup();
      const commit = vi.fn<Commit>(() => { throw new Error('broken'); });
      const { rerender } = render(view(commit));
      await user.type(field(), '!');
      const real = globalThis.queueMicrotask;
      const later: (() => void)[] = [];
      globalThis.queueMicrotask = (task) => { later.push(task); };
      try {
        rerender(view(commit, { readOnly: true }));
        expect(field()).toHaveValue('Old!');
        expect(commit).toHaveBeenCalledTimes(1);
        expect(later.some((task) => { try { task(); return false; } catch (thrown) { return (thrown as Error).message === 'broken'; } })).toBe(true);
      } finally {
        globalThis.queueMicrotask = real;
      }
    });

    it('is not sent to a value that came in the same render', async () => {
      const user = userEvent.setup();
      const commit = vi.fn<Commit>();
      const { rerender } = render(view(commit));
      await user.type(field(), '!');
      rerender(view(commit, { readOnly: true }, 'Other'));
      await settle();
      expect(commit).not.toHaveBeenCalled();
      expect(field()).toHaveValue('Other');
    });

    it('sends nothing that the owner gave and nobody typed', async () => {
      const commit = vi.fn<Commit>();
      const held = (extra: Extra) => (
        <ChoiceField<Lang> label="Name" choiceLegend="Name language" options={OPTIONS} value={{ text: 'Old', choice: 'en' }}
          draft={{ text: 'Old!', choice: 'en' }} onDraftChange={() => undefined} onCommit={commit} {...extra} />
      );
      const { rerender } = render(held({}));
      rerender(held({ readOnly: true }));
      await settle();
      expect(commit).not.toHaveBeenCalled();
    });

    it('unavailable with no reason: a click on the choice changes nothing', async () => {
      const user = userEvent.setup();
      const quiet = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const commit = vi.fn<Commit>();
      render(view(commit, { unavailable: true }));
      await user.click(screen.getByRole('radio', { name: 'JA Japanese' }));
      expect(screen.getByRole('radio', { name: 'EN English' })).toBeChecked();
      await user.click(screen.getByRole('button', { name: 'Elsewhere' }));
      expect(commit).not.toHaveBeenCalled();
      quiet.mockRestore();
    });
  });

  it('is named by a FieldLabel in a grid’s label cell, and gives the choice to a popover by choiceRef', () => {
    const ref = { current: null as HTMLFieldSetElement | null };
    render(
      <>
        <FieldLabel htmlFor="n" status={<Status>Shown</Status>} statusId="n-status">Name</FieldLabel>
        <ChoiceField<Lang> id="n" choiceLegend="Name language" options={OPTIONS} choiceRef={ref} aria-describedby="n-status"
          value={{ text: 'Braking is safe', choice: 'en' }} onCommit={() => undefined} />
      </>,
    );
    expect(screen.getByRole('textbox', { name: 'Name' })).toHaveAccessibleDescription('Shown');
    expect(ref.current).toBe(screen.getByRole('radiogroup', { name: 'Name language' }));
  });
});
