import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { PropertyGrid, SegmentedControl, SegmentedRow, Toggletip } from '../../index';

describe('SegmentedControl', () => {
  it('is a named radio group', async () => {
    const user = userEvent.setup();
    function Demo() {
      const [v, setV] = useState<'chase' | 'free'>('chase');
      return (
        <SegmentedControl legend="Camera" value={v} onChange={setV}
          options={[{ value: 'chase', label: 'Chase' }, { value: 'free', label: 'Free' }]} />
      );
    }
    render(<Demo />);
    expect(screen.getByRole('radiogroup', { name: 'Camera' })).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: 'Free' }));
    expect(screen.getByRole('radio', { name: 'Free' })).toBeChecked();
  });

  const ANSWERS = [{ value: 'include', label: 'Include' }, { value: 'leave-out', label: 'Leave out' }] as const;

  it('has no value: no radio is checked, and a choice arrives', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<SegmentedControl legend="Include G4?" value={null} onChange={onChange} options={ANSWERS} />);
    for (const radio of screen.getAllByRole('radio')) expect(radio).not.toBeChecked();
    const group = screen.getByRole('radiogroup', { name: 'Include G4?' });
    expect(group).not.toHaveAttribute('aria-required');
    expect(group).not.toHaveAttribute('aria-invalid');
    expect(group).not.toHaveAttribute('aria-describedby');
    await user.click(screen.getByRole('radio', { name: 'Leave out' }));
    expect(onChange).toHaveBeenCalledWith('leave-out');
  });

  it('reaches a group with no value by Tab, and an arrow key chooses', async () => {
    const user = userEvent.setup();
    function Demo() {
      const [v, setV] = useState<'include' | 'leave-out' | null>(null);
      return <SegmentedControl legend="Include G4?" value={v} onChange={setV} options={ANSWERS} />;
    }
    render(<Demo />);
    await user.tab();
    expect(screen.getByRole('radio', { name: 'Include' })).toHaveFocus();
    expect(screen.getByRole('radio', { name: 'Include' })).not.toBeChecked();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('radio', { name: 'Leave out' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Leave out' })).toHaveFocus();
  });

  it('is required, and described by the text it is about', () => {
    render(<>
      <p id="g4">Braking: hazard 2 is mitigated</p>
      <SegmentedControl legend="Include G4?" value={null} onChange={() => {}} options={ANSWERS} required aria-describedby="g4" />
    </>);
    const group = screen.getByRole('radiogroup', { name: 'Include G4?' });
    expect(group).toHaveAttribute('aria-required', 'true');
    expect(group).not.toHaveAttribute('aria-invalid');
    expect(group).toHaveAccessibleDescription('Braking: hazard 2 is mitigated');
  });

  it('says it is invalid with a prefixed message, read after its own description', () => {
    render(<>
      <p id="g4">Braking: hazard 2 is mitigated</p>
      <SegmentedControl legend="Include G4?" value={null} onChange={() => {}} options={ANSWERS} required aria-describedby="g4"
        hint="Optional in the pattern" error="Choose Include or Leave out." errorLabel="Fel" />
    </>);
    const group = screen.getByRole('radiogroup', { name: 'Include G4?' });
    expect(group).toHaveAttribute('aria-invalid', 'true');
    expect(group).toHaveAccessibleDescription('Braking: hazard 2 is mitigated Fel: Choose Include or Leave out.');
    // The error replaces the hint.
    expect(screen.queryByText('Optional in the pattern')).not.toBeInTheDocument();
  });

  it('shows a hint, which describes the group', () => {
    render(<SegmentedControl legend="Units" value="metric" onChange={() => {}} hint="Applies to every panel"
      options={[{ value: 'metric', label: 'Metric' }, { value: 'imperial', label: 'Imperial' }]} />);
    const group = screen.getByRole('radiogroup', { name: 'Units' });
    expect(group).not.toHaveAttribute('aria-invalid');
    expect(group).toHaveAccessibleDescription('Applies to every panel');
  });

  it('takes a toggletip after a shown legend, and keeps it out of the group\'s name (#247)', () => {
    render(<SegmentedControl legend="Split" showLegend value="at" onChange={() => {}} disabled
      toggletip={<Toggletip label="More information: Split">Where the diagram is cut into pages.</Toggletip>}
      options={[{ value: 'at', label: 'At goals' }, { value: 'none', label: 'None' }]} />);
    const group = screen.getByRole('radiogroup', { name: 'Split' });
    const mark = screen.getByRole('button', { name: 'More information: Split' });
    // One legend, a label row: the text, then the mark beside it.
    const legends = group.querySelectorAll('legend');
    expect(legends).toHaveLength(1);
    expect(legends[0]).toHaveClass('datum-field-label-row');
    expect(mark.parentElement).toBe(legends[0]);
    expect(screen.getByText('Split').compareDocumentPosition(mark) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // Named by the legend's text alone: a legend's name takes in all it holds, the mark's name too, in a browser.
    const named = document.getElementById(group.getAttribute('aria-labelledby') ?? '');
    expect(named).toHaveTextContent(/^Split$/);
    expect(named).not.toContainElement(mark);
    // In the first legend, the mark is not disabled with the group: it can still be read.
    expect(mark).toBeEnabled();
    expect(screen.getByRole('radio', { name: 'At goals' })).toBeDisabled();
  });

  it('draws no toggletip for a hidden legend, and names the group by its legend without one', () => {
    const { rerender } = render(<SegmentedControl legend="Split" value="at" onChange={() => {}}
      toggletip={<Toggletip label="More information: Split">Background.</Toggletip>}
      options={[{ value: 'at', label: 'At goals' }]} />);
    expect(screen.queryByRole('button', { name: 'More information: Split' })).not.toBeInTheDocument();
    expect(screen.getByRole('radiogroup', { name: 'Split' })).not.toHaveAttribute('aria-labelledby');
    rerender(<SegmentedControl legend="Split" showLegend value="at" onChange={() => {}} options={[{ value: 'at', label: 'At goals' }]} />);
    const group = screen.getByRole('radiogroup', { name: 'Split' });
    expect(group).not.toHaveAttribute('aria-labelledby');
    expect(group.querySelector('legend')).toHaveClass('datum-field-label');
  });
});

it('keeps a segment\'s label of several nodes as one item beside its icon (#211)', () => {
  render(<SegmentedControl legend="Split" value="at" onChange={() => {}} options={[
    { value: 'at', icon: <svg />, label: <>Split at <span lang="en">“G3”</span> and below</> },
  ]} />);
  const row = screen.getByRole('radio', { name: 'Split at “G3” and below' }).nextElementSibling!;
  expect([...row.childNodes].map((node) => node.textContent)).toEqual(['', 'Split at “G3” and below']);
});

describe('SegmentedControl, unavailable option', () => {
  it('stays in the group with its reason, and choosing it changes nothing', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<SegmentedControl legend="Camera" value="chase" onChange={onChange}
      options={[{ value: 'chase', label: 'Chase' }, { value: 'cockpit', label: 'Cockpit', unavailable: 'Needs the 3D view.' }]} />);
    const cockpit = screen.getByRole('radio', { name: 'Cockpit' });
    expect(cockpit).toHaveAttribute('aria-disabled', 'true');
    expect(cockpit).not.toBeDisabled();
    expect(cockpit).toHaveAccessibleDescription('Needs the 3D view.');
    await user.click(cockpit);
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByRole('radio', { name: 'Chase' })).toBeChecked();
  });
});

describe('SegmentedRow, in a property grid (#348)', () => {
  const LANGUAGES = [{ value: 'en', label: 'EN' }, { value: 'ja', label: 'JA' }] as const;

  it('has its legend and mark in the label cell, and is named by the legend alone', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const ref = { current: null as HTMLFieldSetElement | null };
    const { container } = render(<PropertyGrid>
      <SegmentedRow ref={ref} className="row" legend="Language" value="en" onChange={onChange} options={LANGUAGES}
        toggletip={<Toggletip label="More information: Language">The text shown.</Toggletip>} />
    </PropertyGrid>);
    const group = screen.getByRole('radiogroup', { name: 'Language' });
    const mark = screen.getByRole('button', { name: 'More information: Language' });
    expect(ref.current).toBe(group);
    const row = container.querySelector('.datum-property-row')!;
    expect(row).toHaveClass('row');
    expect(mark.closest('dt')!.parentElement).toBe(row);
    // The value cell's own child: the grid gives a control there both the value and the unit columns.
    expect(group.parentElement!.tagName).toBe('DD');
    // The word is there once: no hidden legend repeats it.
    expect(container.querySelector('legend')).toBeNull();
    expect(screen.getAllByText('Language')).toHaveLength(1);
    // The mark, then the choice.
    await user.tab();
    expect(mark).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('radio', { name: 'EN' })).toHaveFocus();
    await user.click(screen.getByRole('radio', { name: 'JA' }));
    expect(onChange).toHaveBeenCalledWith('ja');
  });

  it('keeps the group\'s states and message, and the mark when it is disabled', () => {
    render(<PropertyGrid>
      <SegmentedRow legend="Language" value={null} onChange={() => {}} options={LANGUAGES} disabled required error="Choose a language."
        toggletip={<Toggletip label="More information: Language">The text shown.</Toggletip>} />
    </PropertyGrid>);
    const group = screen.getByRole('radiogroup', { name: 'Language' });
    expect(group).toHaveAttribute('aria-required', 'true');
    expect(group).toHaveAttribute('aria-invalid', 'true');
    expect(group).toHaveAccessibleDescription('Error: Choose a language.');
    expect(screen.getByRole('radio', { name: 'EN' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'More information: Language' })).toBeEnabled();
  });

  it('puts aria-keyshortcuts on the group, for both, and none where none is given', () => {
    const { rerender } = render(<SegmentedControl legend="Language" value="en" onChange={() => {}} options={LANGUAGES} aria-keyshortcuts="F8" />);
    expect(screen.getByRole('radiogroup', { name: 'Language' })).toHaveAttribute('aria-keyshortcuts', 'F8');
    rerender(<PropertyGrid><SegmentedRow legend="Language" value="en" onChange={() => {}} options={LANGUAGES} aria-keyshortcuts="F8" /></PropertyGrid>);
    expect(screen.getByRole('radiogroup', { name: 'Language' })).toHaveAttribute('aria-keyshortcuts', 'F8');
    rerender(<PropertyGrid><SegmentedRow legend="Language" value="en" onChange={() => {}} options={LANGUAGES} /></PropertyGrid>);
    expect(screen.getByRole('radiogroup', { name: 'Language' })).not.toHaveAttribute('aria-keyshortcuts');
  });

  it('draws a shortcut after the segments, describes the group with it after the message, and reads its ARIA form', () => {
    const { rerender } = render(<PropertyGrid>
      <SegmentedRow legend="Language" value={null} onChange={() => {}} options={LANGUAGES} shortcut="Ctrl+L" error="Choose a language." />
    </PropertyGrid>);
    const group = screen.getByRole('radiogroup', { name: 'Language' });
    expect(group).toHaveAttribute('aria-keyshortcuts', 'Control+L');
    expect(group).toHaveAccessibleDescription('Error: Choose a language. Ctrl+L');
    expect(group.querySelector('.datum-segmented')!.nextElementSibling).toBe(screen.getByText('Ctrl+L'));
    rerender(<PropertyGrid>
      <SegmentedRow legend="Sprache" value="en" onChange={() => {}} options={LANGUAGES} shortcut="Strg+L" aria-keyshortcuts="Control+L" />
    </PropertyGrid>);
    expect(screen.getByRole('radiogroup', { name: 'Sprache' })).toHaveAttribute('aria-keyshortcuts', 'Control+L');
    expect(screen.getByRole('radiogroup', { name: 'Sprache' })).toHaveAccessibleDescription('Strg+L');
  });
});
