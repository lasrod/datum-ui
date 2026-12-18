import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { Button, Rail, Splitter } from '../../index';

describe('Splitter', () => {
  function Demo({ onCollapse, grow }: { onCollapse?: () => void; grow?: 'forward' | 'backward' }) {
    const [size, setSize] = useState(14);
    return <Splitter label="Resize outliner" orientation="vertical" grow={grow} value={size} min={10} max={20} onChange={setSize} onCollapse={onCollapse} />;
  }

  it('is a focusable separator that states its size and limits', () => {
    render(<Demo />);
    const splitter = screen.getByRole('separator', { name: 'Resize outliner' });
    expect(splitter).toHaveAttribute('aria-orientation', 'vertical');
    expect(splitter).toHaveAttribute('aria-valuenow', '14');
    expect(splitter).toHaveAttribute('aria-valuemin', '10');
    expect(splitter).toHaveAttribute('aria-valuemax', '20');
  });

  it('resizes with arrow keys, in bigger steps with Shift, within its limits', async () => {
    const user = userEvent.setup();
    render(<Demo />);
    const splitter = screen.getByRole('separator');
    await user.tab();
    expect(splitter).toHaveFocus();
    await user.keyboard('{ArrowRight}');
    expect(splitter).toHaveAttribute('aria-valuenow', '15');
    await user.keyboard('{Shift>}{ArrowLeft}{/Shift}');
    expect(splitter).toHaveAttribute('aria-valuenow', '11');
    await user.keyboard('{Home}');
    expect(splitter).toHaveAttribute('aria-valuenow', '10');
    await user.keyboard('{ArrowLeft}');
    expect(splitter).toHaveAttribute('aria-valuenow', '10');
    await user.keyboard('{End}');
    expect(splitter).toHaveAttribute('aria-valuenow', '20');
  });

  it('follows the panel: on the far side of the line, the arrow towards it enlarges it', async () => {
    const user = userEvent.setup();
    render(<Demo grow="backward" />);
    await user.tab();
    await user.keyboard('{ArrowLeft}');
    expect(screen.getByRole('separator')).toHaveAttribute('aria-valuenow', '15');
  });

  it('never reports a value outside its limits', () => {
    render(<Splitter label="Resize dock" orientation="horizontal" value={8} min={9} max={8} onChange={() => {}} />);
    const splitter = screen.getByRole('separator');
    expect(Number(splitter.getAttribute('aria-valuenow'))).toBeGreaterThanOrEqual(Number(splitter.getAttribute('aria-valuemin')));
    expect(Number(splitter.getAttribute('aria-valuemax'))).toBeGreaterThanOrEqual(Number(splitter.getAttribute('aria-valuemin')));
    expect(splitter).toHaveAttribute('aria-valuetext', '9 rem');
  });

  it('says its size in the product\'s words', () => {
    render(<Splitter label="Resize dock" orientation="horizontal" value={12.4} min={9} max={20} onChange={() => {}} valueText={(rem) => `${rem} レム`} />);
    expect(screen.getByRole('separator')).toHaveAttribute('aria-valuetext', '12 レム');
  });

  it('closes the panel with Enter', async () => {
    const user = userEvent.setup();
    let closed = false;
    render(<Demo onCollapse={() => { closed = true; }} />);
    await user.tab();
    await user.keyboard('{Enter}');
    expect(closed).toBe(true);
  });
});

describe('Rail', () => {
  it('is a named group', () => {
    render(<Rail label="Closed panels"><Button>Outliner</Button></Rail>);
    expect(screen.getByRole('group', { name: 'Closed panels' })).toBeInTheDocument();
  });
});
