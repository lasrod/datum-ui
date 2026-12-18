import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Button, Tooltip } from '../../index';

describe('Tooltip', () => {
  it('appears on keyboard focus, describes the control, and Escape dismisses it', async () => {
    const user = userEvent.setup();
    render(<Tooltip text="Nothing to undo"><Button unavailable>Undo</Button></Tooltip>);
    await user.tab();
    const tooltip = await screen.findByRole('tooltip');
    expect(tooltip).toHaveTextContent('Nothing to undo');
    expect(screen.getByRole('button', { name: 'Undo' })).toHaveAccessibleDescription('Nothing to undo');
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
  });
});
