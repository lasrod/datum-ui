import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { ChoiceField, FieldLabel, Status, type ChoiceFieldOption, type ChoiceFieldValue } from '../../index';

type Lang = 'en' | 'ja' | 'de';
const OPTIONS: ChoiceFieldOption<Lang>[] = [
  { value: 'en', label: 'EN', accessibleName: 'English', lang: 'en' },
  { value: 'ja', label: 'JA', accessibleName: 'Japanese', lang: 'ja' },
];

function Name({ start = { text: 'Braking is safe', choice: 'en' as Lang }, onCommit = () => undefined, ...rest }: {
  start?: ChoiceFieldValue<Lang>;
  onCommit?: (next: ChoiceFieldValue<Lang>) => string | void | Promise<string | void>;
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
    expect(text).toHaveAccessibleDescription('Not applied Error: Enter a name.');
    expect(screen.getByRole('status')).toHaveTextContent('Error: Enter a name.');
    expect(stored()).toBe('en:Braking is safe');
    await user.type(text, 'B');
    expect(text).not.toHaveAttribute('aria-invalid');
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

  describe('a field that stops being editable with the focus and a draft in it (#199)', () => {
    type Extra = { readOnly?: boolean; disabled?: boolean; unavailable?: boolean; reason?: string };
    const view = (commit: (next: ChoiceFieldValue<Lang>) => string | void | Promise<string | void>, extra: Extra = {}, text = 'Old') => (
      <>
        <ChoiceField<Lang> label="Name" choiceLegend="Name language" options={OPTIONS} value={{ text, choice: 'en' }} onCommit={commit} {...extra} />
        <button type="button">Elsewhere</button>
      </>
    );
    const settle = () => act(async () => {});
    const states: [string, Extra][] = [['read only', { readOnly: true }], ['unavailable', { unavailable: true, reason: 'Loading' }]];

    it.each(states)('%s: sends the draft once, as the focus leaves', async (_name, extra) => {
      const user = userEvent.setup();
      const commit = vi.fn();
      const { rerender } = render(view(commit));
      const text = screen.getByRole('textbox', { name: 'Name' });
      await user.click(text);
      await user.type(text, '!');
      rerender(view(commit, extra));
      await settle();
      expect(commit).not.toHaveBeenCalled();
      expect(text).toHaveValue('Old!');
      await user.click(screen.getByRole('button', { name: 'Elsewhere' }));
      expect(commit.mock.calls).toEqual([[{ text: 'Old!', choice: 'en' }]]);
      await user.click(text);
      await user.click(screen.getByRole('button', { name: 'Elsewhere' }));
      expect(commit).toHaveBeenCalledTimes(1);
    });

    it('disabled: sends it at once, since a disabled field has no focus', async () => {
      const user = userEvent.setup();
      const commit = vi.fn();
      const { rerender } = render(view(commit));
      await user.type(screen.getByRole('textbox', { name: 'Name' }), '!');
      rerender(view(commit, { disabled: true }));
      await settle();
      expect(commit.mock.calls).toEqual([[{ text: 'Old!', choice: 'en' }]]);
    });

    it('read only with the focus on the choice, which goes: sends it at once', async () => {
      const user = userEvent.setup();
      const commit = vi.fn();
      const { rerender } = render(view(commit));
      await user.click(screen.getByRole('radio', { name: 'JA Japanese' }));
      rerender(view(commit, { readOnly: true }));
      await settle();
      expect(commit.mock.calls).toEqual([[{ text: 'Old', choice: 'ja' }]]);
    });

    it('does not send again what was refused, nor what Escape put back', async () => {
      const user = userEvent.setup();
      const commit = vi.fn(() => 'Taken');
      const { rerender } = render(view(commit));
      const text = screen.getByRole('textbox', { name: 'Name' });
      await user.type(text, '!{Enter}');
      expect(commit).toHaveBeenCalledTimes(1);
      rerender(view(commit, { readOnly: true }));
      await user.click(screen.getByRole('button', { name: 'Elsewhere' }));
      expect(commit).toHaveBeenCalledTimes(1);
      expect(text).toHaveValue('Old!');
      rerender(view(commit));
      await user.type(text, '?{Escape}');
      rerender(view(commit, { disabled: true }));
      await settle();
      expect(commit).toHaveBeenCalledTimes(1);
    });

    it('sends again on leaving what failed while the focus was in it', async () => {
      const user = userEvent.setup();
      const commit = vi.fn<(next: ChoiceFieldValue<Lang>) => Promise<void> | void>().mockImplementationOnce(() => Promise.reject(new Error('offline')));
      const { rerender } = render(view(commit));
      await user.type(screen.getByRole('textbox', { name: 'Name' }), '!{Enter}');
      rerender(view(commit, { readOnly: true }));
      await settle();
      await user.click(screen.getByRole('button', { name: 'Elsewhere' }));
      expect(commit).toHaveBeenCalledTimes(2);
    });

    it('never sends a draft typed for one value to the next: a value that changes with it takes the draft', async () => {
      const user = userEvent.setup();
      const commit = vi.fn();
      const { rerender } = render(view(commit));
      await user.type(screen.getByRole('textbox', { name: 'Name' }), '!');
      rerender(view(commit, { disabled: true }, 'Other'));
      await settle();
      expect(commit).not.toHaveBeenCalled();
      expect(screen.getByRole('textbox', { name: 'Name' })).toHaveValue('Other');
    });

    it('sends nothing for a draft the owner gave a field that was never editable', async () => {
      const user = userEvent.setup();
      const commit = vi.fn();
      render(<ChoiceField<Lang> label="Name" choiceLegend="Name language" options={OPTIONS} value={{ text: 'Old', choice: 'en' }}
        draft={{ text: 'Old!', choice: 'en' }} onDraftChange={() => undefined} onCommit={commit} readOnly />);
      await user.click(screen.getByRole('textbox', { name: 'Name' }));
      await user.tab();
      expect(commit).not.toHaveBeenCalled();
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
