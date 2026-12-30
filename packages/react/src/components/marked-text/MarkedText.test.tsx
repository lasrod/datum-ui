import { render, screen } from '@testing-library/react';
import { ListBox, MarkedText, MenuItem } from '../../index';

const EXCERPT = [{ text: 'Pedal ' }, { text: 'sensor', found: true }, { text: 's and the pump' }];

describe('MarkedText', () => {
  it('marks what was found, and adds nothing to the text', () => {
    const { container } = render(<MarkedText lang="en" className="datum-mono" pieces={EXCERPT} />);
    const root = container.firstElementChild!;
    expect(root).toHaveClass('datum-marked-text', 'datum-mono');
    expect(root).toHaveAttribute('lang', 'en');
    expect(root.textContent).toBe('Pedal sensors and the pump');
    expect([...container.querySelectorAll('mark')].map((mark) => mark.textContent)).toEqual(['sensor']);
  });

  it('leaves an option\'s name and description the plain text, in its label, description and detail', () => {
    render(<ListBox label="Results" value={null} onChange={() => {}} items={[{
      value: 'c3',
      label: <>C3 <MarkedText pieces={[{ text: 'Brak', found: true }, { text: 'ing function' }]} /></>,
      description: <MarkedText pieces={EXCERPT} />,
      detail: <MarkedText pieces={[{ text: 'Under ' }, { text: 'G1', found: true }]} />,
    }]} />);
    const option = screen.getByRole('option');
    // The texts of what names and describes it. jsdom gives no element a display, so the name computed from one here has a
    // space at each mark; the browser checks read Chromium's own (search-field.checks.mjs).
    const text = (of: string) => option.getAttribute(of)!.split(' ').map((id) => document.getElementById(id)!.textContent).join(' ');
    expect(text('aria-labelledby')).toBe('C3 Braking function');
    expect(text('aria-describedby')).toBe('Pedal sensors and the pump Under G1');
    expect(option.querySelectorAll('mark')).toHaveLength(3);
  });

  it('names a row\'s menu from its text', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(<ListBox label="Results" value="c3" onChange={() => {}} rowAction={{ children: () => <MenuItem id="a">Show</MenuItem> }}
      items={[{ value: 'c3', label: <>C3 <MarkedText pieces={[{ text: 'Brak', found: true }, { text: 'ing function' }]} /></> }]} />);
    expect(screen.getByRole('button', { name: 'Actions for C3 Braking function' })).toBeInTheDocument();
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });
});
