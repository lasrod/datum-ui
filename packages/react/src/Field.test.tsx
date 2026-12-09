import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Field, FieldLabel, Toggletip } from './index';

describe('Field, multiline', () => {
  it('is a named text area with its hint as its description', () => {
    render(<Field multiline label="Description" hint="Plain text. Shown under the name in the report." defaultValue="Stops within the stated distance." />);
    const area = screen.getByRole('textbox', { name: 'Description' });
    expect(area.tagName).toBe('TEXTAREA');
    expect(area).toHaveAccessibleDescription('Plain text. Shown under the name in the report.');
    expect(area).not.toHaveAttribute('aria-invalid');
    // It keeps its box: no input group, whose open form is for a single line.
    expect(area.closest('.datum-input-group')).toBeNull();
    expect(area.parentElement).toHaveClass('datum-field');
  });

  it('shows 3 lines and grows to 10 by default, with nothing in its style', () => {
    render(<Field multiline label="Description" />);
    const area = screen.getByRole('textbox', { name: 'Description' });
    expect(area).toHaveAttribute('rows', '3');
    expect(area).not.toHaveAttribute('data-max-rows');
    expect(area.getAttribute('style')).toBeNull();
  });

  it('gives other limits to the CSS in lines, and none at all with maxRows null', () => {
    const { rerender } = render(<Field multiline label="Description" rows={5} maxRows={6} style={{ color: 'red' }} />);
    const area = screen.getByRole('textbox', { name: 'Description' });
    expect(area).toHaveAttribute('rows', '5');
    expect(area.style.getPropertyValue('--datum-textarea-rows')).toBe('5');
    expect(area.style.getPropertyValue('--datum-textarea-max-rows')).toBe('6');
    expect(area.style.color).toBe('red');
    rerender(<Field multiline label="Description" maxRows={null} />);
    expect(area).toHaveAttribute('data-max-rows', 'none');
    expect(area.style.getPropertyValue('--datum-textarea-max-rows')).toBe('');
  });

  it('says an error with its prefix and marks the text area invalid', () => {
    render(<Field multiline label="Description" hint="Plain text." error="Enter a description." />);
    const area = screen.getByRole('textbox', { name: 'Description' });
    expect(area).toHaveAttribute('aria-invalid', 'true');
    expect(area).toHaveAccessibleDescription('Error: Enter a description.');
  });

  it('keeps the toggletip beside the label, so the name is the label alone', () => {
    render(<Field multiline label="Description" hint="Plain text." toggletip={<Toggletip label="More information: Description">What the statement leaves out.</Toggletip>} />);
    const area = screen.getByRole('textbox', { name: 'Description' });
    expect(area).toHaveAccessibleDescription('Plain text.');
    const mark = screen.getByRole('button', { name: 'More information: Description' });
    expect(mark.parentElement).toHaveClass('datum-field-label-row');
    expect(screen.getByText('Description').closest('label')).not.toContainElement(mark);
  });

  it('takes new lines from Enter, as a text area does', async () => {
    const user = userEvent.setup();
    render(<Field multiline label="Description" />);
    const area = screen.getByRole('textbox', { name: 'Description' });
    await user.click(area);
    await user.keyboard('First{Enter}Second');
    expect(area).toHaveValue('First\nSecond');
  });

  it('refuses a unit or numeric with multiline, in the types', () => {
    // @ts-expect-error A quantity is a single-line field.
    render(<Field multiline label="Width" unit="m" />);
    // @ts-expect-error Right-aligned digits are for a single line.
    render(<Field multiline label="Width" numeric />);
    // @ts-expect-error Lines are a text area's.
    render(<Field label="Name" rows={3} />);
  });
});

describe('FieldLabel', () => {
  it('names its control, and keeps a mark out of the name', () => {
    render(
      <div>
        <FieldLabel htmlFor="d" labelId="d-label" toggletip={<Toggletip label="More information: Description">Background.</Toggletip>}>Description</FieldLabel>
        <textarea id="d" className="datum-input" />
      </div>,
    );
    const area = screen.getByRole('textbox', { name: 'Description' });
    const label = document.getElementById('d-label');
    expect(label?.tagName).toBe('LABEL');
    const mark = screen.getByRole('button', { name: 'More information: Description' });
    expect(label).not.toContainElement(mark);
    expect(mark.parentElement).toHaveClass('datum-field-label-row');
    expect(area).toBeInTheDocument();
  });

  it('is what Field draws for a label with a mark', () => {
    render(<Field label="Name" toggletip={<Toggletip>Background.</Toggletip>} />);
    const row = screen.getByText('Name').parentElement;
    expect(row).toHaveClass('datum-field-label-row');
    expect(row?.parentElement).toHaveClass('datum-field');
  });
});
