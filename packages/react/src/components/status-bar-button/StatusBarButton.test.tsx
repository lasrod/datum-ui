import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { DatumRoot, Popover, StatusBarButton } from '../../index';

describe('StatusBarButton', () => {
  it('is a native button named by its label, with the tone as an attribute and no glyph element', () => {
    render(<StatusBarButton tone="warning">Review R3 stalled: agent quiet 4 min</StatusBarButton>);
    const button = screen.getByRole('button', { name: 'Review R3 stalled: agent quiet 4 min' });
    expect(button).toHaveClass('datum-statusbar-button');
    expect(button).toHaveAttribute('type', 'button');
    expect(button).toHaveAttribute('data-tone', 'warning');
    expect(button.children).toHaveLength(1);
  });

  it('draws no tone when neutral', () => {
    render(<StatusBarButton>Layers</StatusBarButton>);
    expect(screen.getByRole('button', { name: 'Layers' })).not.toHaveAttribute('data-tone');
  });

  it('carries the count in its name, and hides the track and the reserved text', () => {
    render(<StatusBarButton progress={{ value: 3, max: 5, valueLabel: '3 of 5 checked', longestValueLabel: '5 of 5 checked' }}>Review R2</StatusBarButton>);
    const button = screen.getByRole('button', { name: 'Review R2 3 of 5 checked' });
    // Valid content for a button: spans only, and nothing with a role inside it.
    expect(button.querySelector('[role]')).toBeNull();
    expect(screen.queryByRole('progressbar')).toBeNull();
    const track = button.querySelector('.datum-progress-track')!;
    expect(track).toHaveAttribute('aria-hidden', 'true');
    expect(track.firstElementChild).toHaveStyle({ '--datum-progress': '60%' });
    expect(button.querySelector('.datum-statusbar-button-sizer')).toHaveAttribute('aria-hidden', 'true');
    expect(button.querySelector('.datum-statusbar-button-sizer')).toHaveTextContent('5 of 5 checked');
  });

  it('keeps the fill between empty and complete', () => {
    const { rerender } = render(<StatusBarButton progress={{ value: 0, max: 5, valueLabel: '0 of 5' }}>Review</StatusBarButton>);
    const fill = () => document.querySelector('.datum-progress-fill')!;
    expect(fill()).toHaveStyle({ '--datum-progress': '0%' });
    rerender(<StatusBarButton progress={{ value: 7, max: 5, valueLabel: '5 of 5' }}>Review</StatusBarButton>);
    expect(fill()).toHaveStyle({ '--datum-progress': '100%' });
    expect(document.querySelector('.datum-statusbar-button-sizer')).toBeNull();
  });

  it('passes button props through: aria-expanded, a click, Enter and Space', async () => {
    const onClick = vi.fn();
    render(<StatusBarButton aria-expanded={false} onClick={onClick}>2 errors</StatusBarButton>);
    const button = screen.getByRole('button', { name: '2 errors', expanded: false });
    await userEvent.click(button);
    expect(button).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await userEvent.keyboard(' ');
    expect(onClick).toHaveBeenCalledTimes(3);
  });

  it('stays focusable when unavailable, does nothing when pressed, and can point at its reason', async () => {
    const onClick = vi.fn();
    render(
      <>
        <StatusBarButton unavailable aria-describedby="why" onClick={onClick}>Review R2</StatusBarButton>
        <p id="why">The review has not started.</p>
      </>,
    );
    const button = screen.getByRole('button', { name: 'Review R2' });
    expect(button).toHaveAttribute('aria-disabled', 'true');
    expect(button).not.toBeDisabled();
    expect(button).toHaveAccessibleDescription('The review has not started.');
    await userEvent.tab();
    expect(button).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await userEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('is expanded while the popover it triggers is open, and takes focus back on Escape', async () => {
    render(
      <DatumRoot theme="light" density="compact" lang="en">
        <Popover label="Findings" trigger={<StatusBarButton tone="warning">1 warning</StatusBarButton>}>
          <p>Lane width is below 3 m.</p>
        </Popover>
      </DatumRoot>,
    );
    const button = screen.getByRole('button', { name: '1 warning' });
    expect(button).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(button);
    expect(button).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('dialog', { name: 'Findings' })).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    expect(button).toHaveAttribute('aria-expanded', 'false');
    await waitFor(() => expect(button).toHaveFocus());
  });
});
