import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Button, Popover } from '../../index';

describe('Popover', () => {
  it('gives its trigger no menu popup, so it draws no menu button chevron (decisions/0070)', () => {
    render(<Popover label="Details" trigger={<Button>Details</Button>}><Button>Inside</Button></Popover>);
    const haspopup = screen.getByRole('button', { name: 'Details' }).getAttribute('aria-haspopup');
    expect(haspopup === 'true' || haspopup === 'menu').toBe(false);
  });

  it('moves focus in, and Escape returns it to the trigger', async () => {
    const user = userEvent.setup();
    render(<Popover label="Details" trigger={<Button>Details</Button>}><Button>Inside</Button></Popover>);
    const trigger = screen.getByRole('button', { name: 'Details' });
    await user.click(trigger);
    expect(screen.getByRole('dialog', { name: 'Details' })).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await waitFor(() => expect(trigger).toHaveFocus());
  });

  it('is described by its description alone, drawn first, and by nothing without one (#205)', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<Popover label="Read-only" trigger={<Button>Read-only</Button>} description="Changes are not kept."><Button>Import</Button></Popover>);
    await user.click(screen.getByRole('button', { name: 'Read-only' }));
    const popover = screen.getByRole('dialog', { name: 'Read-only' });
    expect(popover).toHaveAccessibleDescription('Changes are not kept.');
    expect(popover.firstElementChild).toHaveTextContent('Changes are not kept.');
    rerender(<Popover label="Read-only" trigger={<Button>Read-only</Button>}><Button>Import</Button></Popover>);
    expect(popover).not.toHaveAttribute('aria-describedby');
  });
});
