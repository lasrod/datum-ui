import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CommitBar, ReferenceLink, Subject } from '../../index';

describe('the shared editing patterns', () => {
  it('Subject names a set as well as an object, and can take focus', () => {
    render(<h2><Subject name="3 vehicles" /></h2>);
    expect(screen.getByText('3 vehicles')).toHaveAttribute('tabindex', '-1');
  });

  it('Subject and its kind are two words in the title, not one run of text', () => {
    // jsdom's name puts a space between any two elements; a browser does not between two inline spans, and
    // neither does copying. The text itself must hold the space.
    render(<h2><Subject name="Ego vehicle" kind="Vehicle" /></h2>);
    expect(screen.getByRole('heading').textContent).toBe('Ego vehicle Vehicle');
  });

  it('CommitBar keeps unavailable actions focusable, and says why', async () => {
    const user = userEvent.setup();
    const onApply = vi.fn();
    render(<CommitBar note="No changes" applyLabel="Apply" revertLabel="Revert" canApply={false} canRevert={false} onApply={onApply} onRevert={() => {}} />);
    const apply = screen.getByRole('button', { name: 'Apply' });
    expect(apply).toHaveAttribute('aria-disabled', 'true');
    expect(apply).toHaveAccessibleDescription('No changes');
    await user.click(apply);
    expect(onApply).not.toHaveBeenCalled();
  });

  it('ReferenceLink is a button with the visible text in its name', () => {
    render(<ReferenceLink mono onClick={() => {}}>road_0412</ReferenceLink>);
    expect(screen.getByRole('button', { name: 'road_0412' })).toHaveClass('datum-reference', 'datum-mono');
  });

  it('ReferenceLink in a heading is part of its text and its name', () => {
    render(<h2>Details of <ReferenceLink inline onClick={() => {}}>G7</ReferenceLink></h2>);
    expect(screen.getByRole('heading', { name: 'Details of G7' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'G7' })).toHaveAttribute('data-inline');
  });
});
