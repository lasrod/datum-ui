import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { Button, Dialog, PropertyGrid, PropertyRow, QuantityField, QuantityRow, Toggletip } from '../../index';

describe('QuantityField', () => {
  const def = { unit: 'm', displayDecimals: 3, min: -6, max: 6, step: 0.1 };

  function Pending({ value, onEnter }: { value: number; onEnter?: () => void }) {
    const [draft, setDraft] = useState<string | undefined>();
    return <QuantityField label="t lateral" def={def} value={value} draft={draft} onDraftChange={setDraft} onEnter={onEnter} />;
  }

  it('reads like a read-only value at rest, and opens as plain text', async () => {
    const user = userEvent.setup();
    render(<Pending value={-1.25} />);
    const field = screen.getByRole('spinbutton', { name: 't lateral' });
    expect(field).toHaveValue('−1.250');
    await user.click(field);
    expect(field).toHaveValue('-1.250');
    await user.tab();
    expect(field).toHaveValue('−1.250');
  });

  it('carries its unit in the description and its bounds for assistive technology', () => {
    render(<Pending value={1} />);
    const field = screen.getByRole('spinbutton', { name: 't lateral' });
    expect(field).toHaveAccessibleDescription('m');
    expect(field).toHaveAttribute('aria-valuenow', '1');
    expect(field).toHaveAttribute('aria-valuemin', '-6');
    expect(field).toHaveAttribute('aria-valuemax', '6');
  });

  it('marks a draft as not applied, in words as well as its boundary', async () => {
    const user = userEvent.setup();
    const { container } = render(<Pending value={1} />);
    const field = screen.getByRole('spinbutton', { name: 't lateral' });
    await user.clear(field);
    await user.type(field, '2');
    expect(container.querySelector('.datum-quantity')).toHaveAttribute('data-state', 'pending');
    expect(field).toHaveAccessibleDescription('m Not applied');
  });

  it('keeps an intermediate string, and says nothing until blur', async () => {
    const user = userEvent.setup();
    render(<Pending value={1} />);
    const field = screen.getByRole('spinbutton', { name: 't lateral' });
    await user.clear(field);
    await user.type(field, '-');
    expect(field).toHaveValue('-');
    expect(field).not.toHaveAttribute('aria-invalid');
    await user.tab();
    expect(field).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText(/Enter a number/, { selector: '.datum-field-message' })).toBeInTheDocument();
  });

  it('steps by arrow key from the stored digits, and keeps focus on Enter', async () => {
    const user = userEvent.setup();
    const onEnter = vi.fn();
    render(<Pending value={1.25012} onEnter={onEnter} />);
    const field = screen.getByRole('spinbutton', { name: 't lateral' });
    await user.tab();
    expect(field).toHaveValue('1.25012');
    await user.keyboard('{ArrowUp}');
    expect(field).toHaveValue('1.35012');
    await user.keyboard('{Enter}');
    expect(onEnter).toHaveBeenCalledTimes(1);
    expect(field).toHaveFocus();
  });

  it('says a problem aloud, and again on another attempt', async () => {
    const user = userEvent.setup();
    const { container } = render(<Pending value={1} />);
    const field = screen.getByRole('spinbutton', { name: 't lateral' });
    const region = container.querySelector('[role="status"]')!;
    expect(region).toBeInTheDocument();
    expect(region).toHaveTextContent('');
    await user.clear(field);
    await user.type(field, '9{Enter}');
    expect(region).toHaveTextContent('t lateral: Error: Enter 6.000 m or less.');
    // Emptied, then filled: the same words put back at once are not announced (#411).
    await user.keyboard('{Enter}');
    expect(region).toBeEmptyDOMElement();
    await waitFor(() => expect(region).toHaveTextContent('t lateral: Error: Enter 6.000 m or less.'));
  });

  it('commits at once in immediate mode', async () => {
    const user = userEvent.setup();
    const onCommit = vi.fn();
    render(<QuantityField label="Altitude" def={{ unit: 'm', displayDecimals: 0, step: 1 }} value={1240} onCommit={onCommit} />);
    await user.tab();
    await user.keyboard('{ArrowUp}{Enter}');
    expect(onCommit).toHaveBeenCalledWith(1241, '1241');
  });

  it('shows an unavailable value read-only, with its reason', () => {
    render(<QuantityField label="Set speed" def={def} value={{ state: 'unavailable', reason: 'The controller is external.' }} />);
    expect(screen.queryByRole('spinbutton')).not.toBeInTheDocument();
    expect(screen.getByText('Unavailable')).toBeInTheDocument();
    expect(screen.getByText('The controller is external.')).toBeInTheDocument();
  });

  it('says a set is mixed, and stepping does nothing', async () => {
    const user = userEvent.setup();
    const onDraftChange = vi.fn();
    render(<QuantityField label="Set speed" def={def} value={{ state: 'mixed' }} onDraftChange={onDraftChange} />);
    const field = screen.getByRole('spinbutton', { name: 'Set speed' });
    expect(field).toHaveAttribute('placeholder', 'Mixed');
    expect(field).toHaveAttribute('aria-valuetext', 'Mixed');
    await user.tab();
    await user.keyboard('{ArrowUp}');
    expect(onDraftChange).not.toHaveBeenCalled();
  });
});

describe('QuantityRow', () => {
  const def = { unit: 'm', displayDecimals: 3 };

  it('formats, and gives every state its word', () => {
    render(
      <PropertyGrid>
        <QuantityRow label="a" def={def} value={-1204.5} />
        <QuantityRow label="b" def={def} value={null} />
        <QuantityRow label="c" def={def} value={{ state: 'mixed' }} />
        <QuantityRow label="d" def={def} value={{ state: 'unavailable' }} />
      </PropertyGrid>,
    );
    expect(screen.getByText(/^−1.204\.500$/)).toBeInTheDocument();
    expect(screen.getByText('No value')).toBeInTheDocument();
    expect(screen.getByText('Mixed')).toBeInTheDocument();
    expect(screen.getByText('Unavailable')).toBeInTheDocument();
  });

  it('takes a toggletip after the label, in the label cell (#242)', () => {
    render(
      <PropertyGrid>
        <QuantityRow label="Heading" def={def} value={87.5} toggletip={<Toggletip label="More information: Heading">From north, clockwise.</Toggletip>} />
      </PropertyGrid>,
    );
    const mark = screen.getByRole('button', { name: 'More information: Heading' });
    const cell = mark.closest('dt');
    expect(cell).toHaveTextContent(/^Heading/);
    expect(screen.getByText(/^Heading/).compareDocumentPosition(mark) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // The value and unit keep their cell.
    expect(cell?.nextElementSibling).toHaveClass('datum-quantity');
    expect(cell?.nextElementSibling).not.toContainElement(mark);
  });
});

describe('QuantityField with a toggletip (#242)', () => {
  const def = { unit: 'm', displayDecimals: 2, min: 0, max: 10, step: 0.05 };
  const tip = <Toggletip label="More information: Lane width">Measured between the lines' centres.</Toggletip>;

  it('puts the mark after the label, beside it, and keeps one label, so the name excludes the mark', () => {
    render(<QuantityField label="Lane width" def={def} value={3.5} hint="From 2.50 to 5.00 m" toggletip={tip} />);
    const input = screen.getByRole('spinbutton', { name: 'Lane width' });
    const mark = screen.getByRole('button', { name: 'More information: Lane width' });
    // One <label> for the input, and the mark is not in it.
    const labels = (input as HTMLInputElement).labels!;
    expect(labels).toHaveLength(1);
    expect(labels[0]).not.toContainElement(mark);
    expect(input).not.toHaveAttribute('aria-labelledby');
    // The label row, in the cell, above the control.
    expect(mark.parentElement).toHaveClass('datum-field-label-row');
    expect(mark.parentElement).toBe(labels[0]!.parentElement);
    expect(mark.parentElement?.parentElement).toHaveClass('datum-quantity-cell');
    expect(labels[0]!.compareDocumentPosition(mark) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // The description is still the unit and the hint, not the mark.
    expect(input).toHaveAccessibleDescription('m From 2.50 to 5.00 m');
  });

  it('draws no mark with hideLabel, where a grid\'s label takes it', () => {
    render(<QuantityField label="Lane width" hideLabel def={def} value={3.5} toggletip={tip} />);
    expect(screen.getByRole('spinbutton', { name: 'Lane width' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'More information: Lane width' })).not.toBeInTheDocument();
  });

  it('keeps the mark when the value is unavailable', () => {
    render(<QuantityField label="Lane width" def={def} value={{ state: 'unavailable', reason: 'The road is external.' }} toggletip={tip} />);
    const mark = screen.getByRole('button', { name: 'More information: Lane width' });
    expect(mark.parentElement).toHaveClass('datum-field-label-row');
    expect(screen.getByText('Lane width')).not.toContainElement(mark);
  });
});

describe('QuantityField in a dialog, and a whole count (#171, #172)', () => {
  const count = { unit: '', displayDecimals: 0, min: 1, max: 500, step: 1, integer: true, required: true };

  it('keeps an Escape it used from the dialog, and lets the next one close it', async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    render(
      <Dialog title="Review settings" open onOpenChange={onOpenChange} actions={(close) => <Button onClick={close}>Close</Button>}>
        <QuantityField label="Findings" def={count} value={20} onCommit={() => {}} />
      </Dialog>,
    );
    const field = screen.getByRole('spinbutton', { name: 'Findings' });
    await user.clear(field);
    await user.type(field, '30{Escape}');
    expect(field).toHaveValue('20');
    expect(onOpenChange).not.toHaveBeenCalled();
    await user.keyboard('{Escape}');
    expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false);
  });

  it('refuses a fraction of a whole quantity as it is typed, in words for it', async () => {
    const user = userEvent.setup();
    const onCommit = vi.fn();
    render(<QuantityField label="Findings" def={count} value={20} onCommit={onCommit} />);
    const field = screen.getByRole('spinbutton', { name: 'Findings' });
    await user.clear(field);
    await user.type(field, '12.5');
    expect(field).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('status')).toHaveTextContent('Enter a whole number, such as 12.');
    await user.keyboard('{Enter}');
    expect(onCommit).not.toHaveBeenCalled();
  });

  it('has no unit column, and no empty description, when there is no unit', () => {
    const { container } = render(<QuantityField label="Findings" def={count} value={20} />);
    expect(container.querySelector('.datum-quantity')).toHaveAttribute('data-unitless');
    expect(container.querySelector('.datum-quantity-unit')).toBeNull();
    expect(screen.getByRole('spinbutton', { name: 'Findings' })).not.toHaveAttribute('aria-describedby');
  });

  it('says it is required only when the owner says so', () => {
    const { rerender } = render(<QuantityField label="Findings" def={count} value={20} />);
    expect(screen.getByRole('spinbutton', { name: 'Findings' })).toHaveAttribute('aria-required', 'true');
    rerender(<QuantityField label="Findings" def={{ ...count, required: undefined }} value={20} />);
    expect(screen.getByRole('spinbutton', { name: 'Findings' })).not.toHaveAttribute('aria-required');
  });
});

describe('QuantityField governed by its owner', () => {
  const lane = { unit: 'm', displayDecimals: 2, min: 0, minExclusive: true, step: 0.5 };

  it('shows text the grammar refuses, and reads it as the value', async () => {
    const onCommit = vi.fn();
    render(<QuantityField label="Width" def={lane} value={{ state: 'text', text: '$Top' }} acceptText={(text) => text.startsWith('$')} onCommit={onCommit} />);
    const field = screen.getByRole('spinbutton', { name: 'Width' });
    expect(field).toHaveValue('$Top');
    expect(field).toHaveAttribute('aria-valuetext', '$Top');
    expect(field).not.toHaveAttribute('aria-valuenow');
    await userEvent.click(field);
    await userEvent.tab();
    expect(onCommit).not.toHaveBeenCalled();
    expect(field).not.toHaveAttribute('aria-invalid');
  });

  it('keeps a refused entry with its reason, without passing it through describeProblem', async () => {
    const describeProblem = vi.fn(() => 'unused');
    render(<QuantityField label="Width" def={lane} value={3} onCommit={() => 'Overlaps the next lane.'} describeProblem={describeProblem} errorLabel="Error" />);
    const field = screen.getByRole('spinbutton', { name: 'Width' });
    await userEvent.clear(field);
    await userEvent.type(field, '4{Enter}');
    expect(field).toHaveValue('4');
    expect(field).toHaveAttribute('aria-invalid', 'true');
    // Refused, it is not the quantity's value (#172); the text still says what is there.
    expect(field).not.toHaveAttribute('aria-valuenow');
    expect(field).toHaveAttribute('aria-valuetext', '4');
    expect(screen.getByRole('status')).toHaveTextContent('Overlaps the next lane.');
    expect(describeProblem).not.toHaveBeenCalled();
  });

  it('shows an outside error', () => {
    render(<QuantityField label="Width" def={lane} value={3} draft="4" onDraftChange={() => {}} error="Overlaps the next lane." />);
    expect(screen.getByRole('spinbutton', { name: 'Width' })).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('status')).toHaveTextContent('Overlaps the next lane.');
  });

  it('leaves out aria-valuemin for an exclusive minimum', () => {
    render(<QuantityField label="Width" def={lane} value={3} />);
    expect(screen.getByRole('spinbutton', { name: 'Width' })).not.toHaveAttribute('aria-valuemin');
  });

  it('asks for a text keyboard when text is accepted, unless the owner chooses', () => {
    const whole = { unit: 'm', displayDecimals: 0, min: 0, step: 1 };
    const { rerender } = render(<QuantityField label="Width" def={whole} value={1} acceptText={() => true} />);
    expect(screen.getByRole('spinbutton', { name: 'Width' })).toHaveAttribute('inputmode', 'text');
    rerender(<QuantityField label="Width" def={whole} value={1} acceptText={() => true} inputProps={{ inputMode: 'decimal' }} />);
    expect(screen.getByRole('spinbutton', { name: 'Width' })).toHaveAttribute('inputmode', 'decimal');
  });

  it('passes input props, while its own stay', () => {
    render(<QuantityField label="Width" def={lane} value={null} inputProps={{ 'data-testid': 'width', title: 'Lane width', placeholder: 'Default', role: 'textbox' }} />);
    const field = screen.getByTestId('width');
    expect(field).toHaveAttribute('title', 'Lane width');
    expect(field).toHaveAttribute('placeholder', 'Default');
    expect(field).toHaveAttribute('role', 'spinbutton');
  });

  it('commits held steps once', async () => {
    const onCommit = vi.fn();
    render(<QuantityField label="Width" def={lane} value={3} onCommit={onCommit} commitSteps={false} />);
    await userEvent.click(screen.getByRole('spinbutton', { name: 'Width' }));
    await userEvent.keyboard('{ArrowUp}{ArrowUp}');
    expect(onCommit).not.toHaveBeenCalled();
    await userEvent.tab();
    expect(onCommit).toHaveBeenCalledTimes(1);
    expect(onCommit).toHaveBeenLastCalledWith(4, '4.00');
  });

  it('puts rest props on a property row', () => {
    render(<PropertyGrid><PropertyRow label="Road" value="road_0412" data-testid="row" className="mine" /></PropertyGrid>);
    expect(screen.getByTestId('row')).toHaveClass('datum-property-row', 'mine');
  });
});
