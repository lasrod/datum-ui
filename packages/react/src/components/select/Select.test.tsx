import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { DatumRoot, Select, Toggletip, type SelectItem } from '../../index';

/**
 * Assurance Forge's away goal: a module to cite a goal from, with "All modules" set apart.
 * Plain demonstration data.
 */
const MODULES: SelectItem<string>[] = [
  { value: 'all', label: 'All modules', detail: '37 goals' },
  {
    label: 'Modules',
    options: [
      { value: 'braking', label: 'Braking', detail: '4 goals' },
      { value: 'cameras', label: 'Cameras', unavailable: 'No goals' },
      { value: 'legacy', label: 'Legacy hazard log', disabled: true },
      { value: 'steering', label: 'Steering', detail: '9 goals' },
      { value: 'sensors', label: 'Sensor fusion', detail: '24 goals' },
    ],
  },
];

function Module({ onChange = () => {}, initial = 'all', error, hint, disabled }: {
  onChange?: (value: string) => void; initial?: string | null; error?: string; hint?: string; disabled?: boolean;
}) {
  const [value, setValue] = useState<string | null>(initial);
  return (
    <DatumRoot theme="light" density="touch" lang="en">
      <button type="button">Before</button>
      <Select label="Module" options={MODULES} value={value} error={error} hint={hint} disabled={disabled}
        onChange={(next) => { setValue(next); onChange(next); }} />
    </DatumRoot>
  );
}

const field = () => screen.getByRole('button', { name: /Module/ });
// While the list is open the rest of the page is hidden from assistive technology.
const trigger = () => document.querySelector<HTMLButtonElement>('.datum-select')!;
const list = () => screen.queryByRole('listbox');
const option = (name: string | RegExp) => screen.getByRole('option', { name });
const focused = () => document.activeElement;

async function openByKeyboard(user: ReturnType<typeof userEvent.setup>) {
  await user.tab();
  await user.tab();
  expect(focused()).toBe(field());
  await user.keyboard('{Enter}');
  await waitFor(() => expect(list()).not.toBeNull());
}

describe('Select', () => {
  it('is a field-like button named by its value and its label', () => {
    render(<Module />);
    const trigger = field();
    expect(trigger).toHaveAccessibleName('All modules Module');
    expect(trigger).toHaveAttribute('aria-haspopup', 'listbox');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(trigger).toHaveClass('datum-select');
    expect(screen.getByText('Module')).toHaveClass('datum-field-label');
  });

  it('shows the placeholder while nothing is chosen', () => {
    render(<Module initial={null} />);
    expect(field()).toHaveTextContent('Select…');
    expect(field().querySelector('.datum-select-value')).toHaveAttribute('data-placeholder');
  });

  it('opens on Enter, on the chosen option, in the root\'s theme, density and language', async () => {
    const user = userEvent.setup();
    render(<Module initial="steering" />);
    await openByKeyboard(user);
    expect(list()).toHaveAccessibleName('Module');
    expect(trigger()).toHaveAttribute('aria-expanded', 'true');
    expect(focused()).toBe(option('Steering'));
    expect(option('Steering')).toHaveAttribute('aria-selected', 'true');
    const popover = list()!.closest('.datum-popover')!;
    expect(popover).toHaveAttribute('data-kind', 'listbox');
    expect(popover).toHaveAttribute('data-datum-theme', 'light');
    expect(popover).toHaveAttribute('data-datum-density', 'touch');
    expect(popover).toHaveAttribute('lang', 'en');
  });

  it('sets a group apart, with its heading, and the loose options as a group of their own', async () => {
    const user = userEvent.setup();
    render(<Module />);
    await openByKeyboard(user);
    const groups = within(list()!).getAllByRole('group');
    expect(groups).toHaveLength(2);
    expect(groups[1]).toHaveAccessibleName('Modules');
    expect(within(groups[0]!).getByRole('option')).toHaveAccessibleName('All modules');
    expect(groups.every((group) => group.classList.contains('datum-select-section'))).toBe(true);
    // The count is shown, at the row's end, and read after the name (#213).
    expect(option('All modules').querySelector('.datum-select-option-detail')).toHaveAttribute('data-text', '37 goals');
    expect(option('All modules')).toHaveAccessibleDescription('37 goals');
    expect(option('Braking')).toHaveAccessibleDescription('4 goals');
    expect(option('Braking')).not.toHaveAttribute('aria-disabled');
  });

  it('reads an option\'s reason and its detail, and no description where it has neither (#213)', async () => {
    const user = userEvent.setup();
    render(<Select label="Language" value="en" onChange={() => {}} options={[
      { value: 'en', label: 'English' },
      { value: 'ja', label: '日本語', detail: 'JA', unavailable: 'Already in use' },
    ]} />);
    await user.click(screen.getByRole('button', { name: 'English Language' }));
    expect(option('English')).not.toHaveAttribute('aria-describedby');
    expect(option('日本語')).toHaveAccessibleDescription('Already in use JA');
  });

  it('draws a reason and a detail from data-text, so the option\'s visible text is its name, and describes it with them (#315)', async () => {
    const user = userEvent.setup();
    render(<Select label="Language" value="en" onChange={() => {}} options={[
      { value: 'en', label: 'English' },
      { value: 'ja', label: '日本語', detail: 'JA', unavailable: 'Already in use' },
      { value: 'de', label: 'Deutsch', detail: <b>DE</b> },
    ]} />);
    await user.click(screen.getByRole('button', { name: 'English Language' }));
    const ja = screen.getByRole('option', { name: '日本語' });
    expect(ja).toHaveAccessibleName('日本語');
    expect(ja).toHaveAccessibleDescription('Already in use JA');
    // The only text in the option is its label: the reason and the detail are drawn, hidden from assistive
    // technology, and said in visually hidden descriptions.
    const shown = [...ja.querySelectorAll('*')].filter((el) => !el.closest('.datum-visually-hidden') && [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim()));
    expect(shown.map((el) => el.textContent)).toEqual(['日本語']);
    const note = ja.querySelector('.datum-select-option-note')!;
    expect(note).toHaveAttribute('data-text', 'Already in use');
    expect(note).toHaveAttribute('aria-hidden', 'true');
    expect(note).toBeEmptyDOMElement();
    expect(ja.querySelector('.datum-select-option-detail')).toHaveAttribute('data-text', 'JA');
    expect(ja.querySelector('.datum-select-option-detail')).toBeEmptyDOMElement();
    // A detail that is not text is drawn as it is, and still describes the option.
    const de = screen.getByRole('option', { name: 'Deutsch' });
    expect(de.querySelector('.datum-select-option-detail')).toHaveTextContent('DE');
    expect(de).toHaveAccessibleDescription('DE');
  });

  it('keeps an unavailable option in the arrow-key order, with its reason as its description, and skips a disabled one', async () => {
    const user = userEvent.setup();
    render(<Module />);
    await openByKeyboard(user);
    await user.keyboard('{ArrowDown}');
    expect(focused()).toBe(option('Braking'));
    await user.keyboard('{ArrowDown}');
    const cameras = option('Cameras');
    expect(focused()).toBe(cameras);
    expect(cameras).toHaveAttribute('aria-disabled', 'true');
    expect(cameras).toHaveAccessibleDescription('No goals');
    // The disabled one is skipped.
    await user.keyboard('{ArrowDown}');
    expect(focused()).toBe(option('Steering'));
    expect(option('Legacy hazard log')).toHaveAttribute('aria-disabled', 'true');
  });

  it('does nothing when an unavailable option is chosen: the list stays open, and nothing changes', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Module onChange={onChange} />);
    await openByKeyboard(user);
    await user.keyboard('{ArrowDown}{ArrowDown}{Enter}');
    expect(list()).not.toBeNull();
    await user.click(option('Cameras'));
    expect(list()).not.toBeNull();
    expect(onChange).not.toHaveBeenCalled();
    await user.keyboard('{Escape}');
    await waitFor(() => expect(list()).toBeNull());
    expect(field()).toHaveAccessibleName('All modules Module');
  });

  it('chooses with Enter, closes, and returns focus to the field', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Module onChange={onChange} />);
    await openByKeyboard(user);
    await user.keyboard('{ArrowDown}{Enter}');
    expect(onChange).toHaveBeenCalledWith('braking');
    await waitFor(() => expect(list()).toBeNull());
    await waitFor(() => expect(focused()).toBe(field()));
    expect(field()).toHaveAccessibleName('Braking Module');
  });

  it('chooses with a click', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Module onChange={onChange} />);
    await user.click(field());
    await waitFor(() => expect(list()).not.toBeNull());
    await user.click(option('Sensor fusion'));
    expect(onChange).toHaveBeenCalledWith('sensors');
    await waitFor(() => expect(list()).toBeNull());
  });

  it('goes to the ends with Home and End, and to a name typed', async () => {
    const user = userEvent.setup();
    render(<Module />);
    await openByKeyboard(user);
    await user.keyboard('{End}');
    expect(focused()).toBe(option('Sensor fusion'));
    await user.keyboard('{Home}');
    expect(focused()).toBe(option('All modules'));
    // Typing reaches an unavailable option too: it is in the order.
    await user.keyboard('ca');
    expect(focused()).toBe(option('Cameras'));
  });

  it('closes on Escape without choosing, and returns focus to the field', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Module onChange={onChange} />);
    await openByKeyboard(user);
    await user.keyboard('{ArrowDown}{Escape}');
    await waitFor(() => expect(list()).toBeNull());
    await waitFor(() => expect(focused()).toBe(field()));
    expect(onChange).not.toHaveBeenCalled();
  });

  it('on the closed field, a typed name and the arrows choose at once, past what cannot be chosen', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Module onChange={onChange} initial="braking" />);
    await user.tab();
    await user.tab();
    await user.keyboard('{ArrowRight}');
    expect(onChange).toHaveBeenLastCalledWith('steering');
    await user.keyboard('{ArrowLeft}');
    expect(onChange).toHaveBeenLastCalledWith('braking');
    // "C" is Cameras, which cannot be chosen: nothing changes.
    await user.keyboard('c');
    expect(onChange).toHaveBeenCalledTimes(2);
    await new Promise((resolve) => setTimeout(resolve, 1100));
    await user.keyboard('se');
    expect(onChange).toHaveBeenLastCalledWith('sensors');
    expect(list()).toBeNull();
  });

  it('says an error with a text prefix, as its description, and replaces the hint', () => {
    const { rerender } = render(<Module hint="Goals from every module are listed." />);
    expect(field()).toHaveAccessibleDescription('Goals from every module are listed.');
    expect(field()).not.toHaveAttribute('data-invalid');
    rerender(<Module hint="Goals from every module are listed." error="Choose a module that has goals." />);
    expect(field()).toHaveAccessibleDescription('Error: Choose a module that has goals.');
    expect(field()).toHaveAttribute('data-invalid');
    expect(screen.queryByText('Goals from every module are listed.')).toBeNull();
  });

  it('cannot be opened when disabled', async () => {
    const user = userEvent.setup();
    render(<Module disabled />);
    expect(field()).toBeDisabled();
    await user.click(field());
    expect(list()).toBeNull();
  });

  it('takes a toggletip after its label, outside its name, and drawn once (#96)', async () => {
    const user = userEvent.setup();
    const changed = vi.fn();
    const withTip = (hideLabel = false) => (
      <DatumRoot theme="light" density="touch" lang="en">
        <Select label="Module" options={MODULES} value="all" onChange={changed} hint="Every goal is listed." hideLabel={hideLabel}
          toggletip={<Toggletip label="More information: Module">The module that holds the goal.</Toggletip>} />
      </DatumRoot>
    );
    const { rerender } = render(withTip());
    expect(trigger()).toHaveAccessibleName('All modules Module');
    expect(trigger()).toHaveAccessibleDescription('Every goal is listed.');
    const mark = screen.getByRole('button', { name: 'More information: Module' });
    expect(mark.parentElement).toHaveClass('datum-field-label-row');
    expect(document.querySelectorAll('.datum-toggletip-content')).toHaveLength(1);
    await user.tab();
    expect(focused()).toBe(mark);
    await user.keyboard('{Enter}');
    expect(screen.getByRole('status')).toHaveTextContent('The module that holds the goal.');
    expect(list()).toBeNull();
    await user.keyboard('{Escape}');
    expect(focused()).toBe(mark);
    await user.tab();
    expect(focused()).toBe(trigger());
    expect(changed).not.toHaveBeenCalled();
    // With the label out of sight there is nothing to stand beside, as on a Field.
    rerender(withTip(true));
    expect(screen.queryByRole('button', { name: 'More information: Module' })).toBeNull();
    expect(trigger()).toHaveAccessibleName('All modules Module');
  });

  it('lists options with no groups as one list, with no group around them', async () => {
    const user = userEvent.setup();
    function Plain() {
      const [value, setValue] = useState<'metres' | 'feet'>('metres');
      return <Select label="Units" value={value} onChange={setValue}
        options={[{ value: 'metres', label: 'Metres' }, { value: 'feet', label: 'Feet' }]} />;
    }
    render(<Plain />);
    await user.click(screen.getByRole('button', { name: /Units/ }));
    await waitFor(() => expect(list()).not.toBeNull());
    expect(within(list()!).queryAllByRole('group')).toHaveLength(0);
    expect(within(list()!).getAllByRole('option')).toHaveLength(2);
  });
});
