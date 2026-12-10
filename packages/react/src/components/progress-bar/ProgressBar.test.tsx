import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ProgressBar } from '../../index';

describe('ProgressBar', () => {
  it('exposes the value and a custom value label', () => {
    render(<ProgressBar label="Loading road network" value={2} maxValue={5} valueLabel="Step 2 of 5" />);
    const bar = screen.getByRole('progressbar', { name: 'Loading road network' });
    expect(bar).toHaveAttribute('aria-valuenow', '2');
    expect(bar).toHaveAttribute('aria-valuetext', 'Step 2 of 5');
    expect(screen.getByText('Step 2 of 5')).toBeInTheDocument();
  });

  it('links the detail, so an error is read with the value', () => {
    render(<ProgressBar label="Connecting" value={28} tone="error" detail="Error: no answer" />);
    expect(screen.getByRole('progressbar', { name: 'Connecting' })).toHaveAccessibleDescription('Error: no answer');
  });

  it('has no value while indeterminate, but still says so in text', () => {
    render(<ProgressBar label="Connecting" indeterminate indeterminateLabel="Waiting" />);
    const bar = screen.getByRole('progressbar', { name: 'Connecting' });
    expect(bar).not.toHaveAttribute('aria-valuenow');
    expect(bar).toHaveAttribute('data-indeterminate');
    expect(screen.getByText('Waiting')).toBeInTheDocument();
    expect(bar).toHaveAccessibleDescription('Waiting');
  });
});

describe('ProgressBar, reserved value', () => {
  it('reserves the longest value hidden from assistive technology, and keeps the value text', () => {
    render(<ProgressBar inline label="Review R2" value={9} maxValue={12} valueLabel="9 of 12 checked" longestValueLabel="12 of 12 checked" />);
    const bar = screen.getByRole('progressbar', { name: 'Review R2' });
    expect(bar).toHaveAttribute('aria-valuetext', '9 of 12 checked');
    const sizer = bar.querySelector('.datum-progress-value-sizer')!;
    expect(sizer).toHaveAttribute('aria-hidden', 'true');
    expect(sizer).toHaveTextContent('12 of 12 checked');
    expect(sizer.parentElement).toHaveClass('datum-progress-value');
    expect(sizer.nextElementSibling).toHaveTextContent('9 of 12 checked');
  });
});
