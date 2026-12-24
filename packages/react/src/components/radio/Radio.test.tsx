import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { vi } from 'vitest';
import { Radio, RadioGroup, RadioList, Toggletip, type RadioChoice, type RadioListGroup } from '../../index';

type Challenge = 'never' | 'asked' | 'always';
const CHALLENGE: ReadonlyArray<RadioChoice<Challenge>> = [
  { value: 'never', label: 'Never', description: 'Only a person raises a doubt.', toggletip: <Toggletip label="More information: Never">No agent.</Toggletip> },
  { value: 'asked', label: 'When asked', description: 'An agent challenges the nodes of a request.' },
  { value: 'always', label: 'On every review', unavailable: 'Needs a review profile' },
];

function Group({ initial = null }: { initial?: Challenge | null }) {
  const [value, setValue] = useState<Challenge | null>(initial);
  return <RadioGroup legend="When may an agent challenge?" showLegend choices={CHALLENGE} value={value} onChange={setValue} />;
}

type Guideline = 'G1.1' | 'G1.2' | 'G2.1' | 'G2.2' | 'G3.1';
const PASSES: ReadonlyArray<RadioListGroup<Guideline>> = [
  { legend: 'Pass 1 · Structure', choices: [{ value: 'G1.1', label: 'G1.1 Goal states one claim', description: 'A goal is one claim.' }, { value: 'G1.2', label: 'G1.2 Strategy is one line' }] },
  { legend: 'Pass 2 · Clarity', choices: [{ value: 'G2.1', label: 'G2.1 Terms are defined' }, { value: 'G2.2', label: 'G2.2 No vague qualifiers' }] },
  { legend: 'Pass 3 · Evidence', choices: [] },
];

function List({ groups = PASSES, onChange, required, error }: {
  groups?: ReadonlyArray<RadioListGroup<Guideline>>; onChange?: (value: Guideline) => void; required?: boolean; error?: string;
}) {
  const [value, setValue] = useState<Guideline | null>(null);
  return <RadioList label="Guideline" groups={groups} value={value} onChange={(v) => { setValue(v); onChange?.(v); }}
    emptyLabel="No guideline matches “brake”." required={required} error={error} />;
}

describe('Radio', () => {
  it('is named by its label alone and described by its description', () => {
    render(<Radio name="r" label="When asked" description="An agent challenges the nodes of a request."
      toggletip={<Toggletip label="More information: When asked">Background.</Toggletip>} />);
    const radio = screen.getByRole('radio', { name: 'When asked' });
    expect(radio).toHaveAccessibleDescription('An agent challenges the nodes of a request.');
    // The mark is beside the <label>, so its name is not in the radio's.
    expect(screen.getByRole('button', { name: 'More information: When asked' }).closest('label')).toBeNull();
  });

  it('is chosen by a press on its description, as on its label', async () => {
    const user = userEvent.setup();
    render(<Radio name="r" label="When asked" description="An agent challenges." />);
    await user.click(screen.getByText('An agent challenges.').closest('.datum-radio')!.querySelector('label')!);
    expect(screen.getByRole('radio', { name: 'When asked' })).toBeChecked();
  });

  it('unavailable: keeps its Tab stop, is described by its reason, and a press changes nothing', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Radio name="r" label="On every review" unavailable reason="Needs a review profile" onChange={onChange} />);
    const radio = screen.getByRole('radio', { name: 'On every review' });
    expect(radio).toHaveAttribute('aria-disabled', 'true');
    expect(radio).toHaveAccessibleDescription('Needs a review profile');
    await user.tab();
    expect(radio).toHaveFocus();
    await user.click(radio);
    expect(radio).not.toBeChecked();
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe('RadioGroup', () => {
  it('is a radio group named by its legend, with none chosen', () => {
    render(<Group />);
    expect(screen.getByRole('radiogroup', { name: 'When may an agent challenge?' })).toBeInTheDocument();
    for (const radio of screen.getAllByRole('radio')) expect(radio).not.toBeChecked();
  });

  it('with none chosen, Tab reaches the first and chooses nothing; an arrow chooses and wraps', async () => {
    const user = userEvent.setup();
    render(<><Group /><button type="button">After</button></>);
    await user.tab();
    const never = screen.getByRole('radio', { name: 'Never' });
    expect(never).toHaveFocus();
    expect(never).not.toBeChecked();
    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('radio', { name: 'When asked' })).toBeChecked();
    await user.keyboard('{ArrowUp}{ArrowUp}');
    // Up from the first wraps to the last, which is unavailable: it takes focus and the choice goes back.
    expect(screen.getByRole('radio', { name: 'On every review' })).toHaveFocus();
    expect(screen.getByRole('radio', { name: 'On every review' })).not.toBeChecked();
  });

  it('never chooses an unavailable choice', async () => {
    const user = userEvent.setup();
    render(<Group initial="asked" />);
    await user.click(screen.getByRole('radio', { name: 'On every review' }));
    expect(screen.getByRole('radio', { name: 'When asked' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'On every review' })).not.toBeChecked();
  });

  it('is required and invalid, with its message as its description', () => {
    render(<RadioGroup legend="Scope" choices={CHALLENGE} value={null} onChange={() => {}} required error="Choose one." />);
    const group = screen.getByRole('radiogroup', { name: 'Scope' });
    expect(group).toHaveAttribute('aria-required', 'true');
    expect(group).toHaveAttribute('aria-invalid', 'true');
    expect(group).toHaveAccessibleDescription('Error: Choose one.');
  });

  it('with a mark after a shown legend, is named by the legend\'s text alone', () => {
    render(<RadioGroup legend="Scope" showLegend toggletip={<Toggletip label="More information: Scope">Help.</Toggletip>}
      choices={CHALLENGE} value={null} onChange={() => {}} />);
    expect(screen.getByRole('radiogroup', { name: 'Scope' })).toBeInTheDocument();
  });
});

describe('RadioList', () => {
  it('is one radio group named by its label, its groups fieldsets named by their legends, one name across them', () => {
    render(<List />);
    const list = screen.getByRole('radiogroup', { name: 'Guideline' });
    expect(within(list).getByRole('group', { name: 'Pass 1 · Structure' })).toBeInTheDocument();
    expect(within(list).getByRole('group', { name: 'Pass 2 · Clarity' })).toBeInTheDocument();
    // A group with no choices is left out, and no fieldset is a radio group of its own.
    expect(within(list).queryByRole('group', { name: 'Pass 3 · Evidence' })).toBeNull();
    expect(within(list).queryAllByRole('radiogroup')).toHaveLength(0);
    expect(new Set(within(list).getAllByRole('radio').map((radio) => radio.getAttribute('name'))).size).toBe(1);
    expect(screen.getByRole('radio', { name: 'G1.1 Goal states one claim' })).toHaveAccessibleDescription('A goal is one claim.');
  });

  it('is one Tab stop, and the arrows cross the groups', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<List onChange={onChange} />);
    await user.tab();
    expect(screen.getByRole('radio', { name: 'G1.1 Goal states one claim' })).toHaveFocus();
    expect(onChange).not.toHaveBeenCalled();
    await user.keyboard('{ArrowDown}{ArrowDown}');
    expect(screen.getByRole('radio', { name: 'G2.1 Terms are defined' })).toBeChecked();
    expect(onChange).toHaveBeenLastCalledWith('G2.1');
  });

  it('is required and invalid, with its message as its description', () => {
    render(<List required error="Choose a guideline." />);
    const list = screen.getByRole('radiogroup', { name: 'Guideline' });
    expect(list).toHaveAttribute('aria-required', 'true');
    expect(list).toHaveAttribute('aria-invalid', 'true');
    expect(list).toHaveAccessibleDescription('Error: Choose a guideline.');
  });

  it('its scroll area is no Tab stop of its own, and a focused choice is scrolled into view whole', async () => {
    const user = userEvent.setup();
    const scroll = vi.fn();
    const before = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = scroll;
    try {
      const { container } = render(<><List /><button type="button">After</button></>);
      expect(container.querySelector('.datum-radio-list-body')).toHaveAttribute('tabindex', '-1');
      await user.tab();
      const first = screen.getByRole('radio', { name: 'G1.1 Goal states one claim' });
      expect(first).toHaveFocus();
      expect(scroll).toHaveBeenLastCalledWith({ block: 'nearest' });
      expect(scroll.mock.contexts.at(-1)).toBe(first.closest('.datum-radio'));
      await user.tab();
      expect(screen.getByRole('button', { name: 'After' })).toHaveFocus();
    } finally {
      Element.prototype.scrollIntoView = before;
    }
  });

  it('marks a radio that the keyboard focused, for browsers that drop :focus-visible after an arrow', async () => {
    const user = userEvent.setup();
    render(<List />);
    await user.tab();
    expect(screen.getByRole('radio', { name: 'G1.1 Goal states one claim' })).toHaveAttribute('data-focus-visible');
    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('radio', { name: 'G1.2 Strategy is one line' })).toHaveAttribute('data-focus-visible');
    expect(screen.getByRole('radio', { name: 'G1.1 Goal states one claim' })).not.toHaveAttribute('data-focus-visible');
  });

  it('says so in one sentence when no group has a choice, read once', () => {
    render(<List groups={PASSES.map((pass) => ({ ...pass, choices: [] }))} />);
    // Drawn, and hidden from assistive technology; the region beside it holds the same words, so they are met once.
    const drawn = document.querySelector('.datum-radio-list-empty');
    expect(drawn).toHaveTextContent('No guideline matches “brake”.');
    expect(drawn).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByRole('status')).toHaveTextContent('No guideline matches “brake”.');
    expect(screen.queryAllByRole('radio')).toHaveLength(0);
  });

  it('says a filter typed to nothing politely, once it holds for a pause, from a region there from the start', () => {
    vi.useFakeTimers();
    try {
      const { rerender } = render(<List />);
      const region = screen.getByRole('status');
      expect(region).toBeEmptyDOMElement();
      rerender(<List groups={PASSES.map((pass) => ({ ...pass, choices: [] }))} />);
      act(() => { vi.advanceTimersByTime(500); });
      expect(region).toBeEmptyDOMElement();
      act(() => { vi.advanceTimersByTime(500); });
      expect(screen.getByRole('status')).toBe(region);
      expect(region).toHaveTextContent('No guideline matches “brake”.');
      rerender(<List />);
      expect(region).toBeEmptyDOMElement();
    } finally {
      vi.useRealTimers();
    }
  });

  it('scrolls the chosen choice into view when it opens, when the value is set and when a filter is cleared, not when it narrows (#351)', () => {
    // jsdom has no layout: rows 40px tall in a 60px area, moved by its scrollTop.
    const rect = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      const area = this.closest('.datum-scroll-area');
      const row = area ? [...area.querySelectorAll('.datum-radio')].indexOf(this) : -1;
      const top = row < 0 ? 0 : row * 40 - area!.scrollTop;
      const height = row < 0 ? 60 : 40;
      return { x: 0, y: top, left: 0, right: 100, width: 100, top, bottom: top + height, height, toJSON() {} } as DOMRect;
    });
    const tall = vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(60);
    try {
      const list = (value: Guideline | null, groups = PASSES) => <RadioList label="Guideline" groups={groups} value={value} onChange={() => {}} />;
      const { container, rerender } = render(list('G2.2'));
      const area = container.querySelector<HTMLElement>('.datum-scroll-area')!;
      expect(area.scrollTop).toBe(100);
      expect(document.body).toHaveFocus();
      rerender(list('G1.1'));
      expect(area.scrollTop).toBe(0);
      // Scrolled by the person: the same choices in new arrays move nothing.
      area.scrollTop = 70;
      rerender(list('G1.1', PASSES.map((pass) => ({ ...pass }))));
      expect(area.scrollTop).toBe(70);
      rerender(list('G2.2'));
      area.scrollTop = 0;
      rerender(list('G2.2', PASSES.map((pass) => ({ ...pass, choices: pass.choices.filter((choice) => choice.value !== 'G1.2') }))));
      expect(area.scrollTop).toBe(0);
      rerender(list('G2.2'));
      expect(area.scrollTop).toBe(100);
      // Typed to nothing, then corrected: what the filter finds stays in view, the chosen one among it or not (#360).
      const found = (...values: Guideline[]) => PASSES.map((pass) => ({ ...pass, choices: pass.choices.filter((choice) => values.includes(choice.value)) }));
      rerender(list('G2.2', found()));
      area.scrollTop = 0;
      rerender(list('G2.2', found('G1.2', 'G2.2')));
      expect(area.scrollTop).toBe(0);
      rerender(list('G2.2', found('G2.2')));
      rerender(list('G2.2', found('G1.1', 'G2.2')));
      expect(area.scrollTop).toBe(0);
      rerender(list('G2.2'));
      expect(area.scrollTop).toBe(100);
    } finally {
      rect.mockRestore();
      tall.mockRestore();
    }
  });
});
