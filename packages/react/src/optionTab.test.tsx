import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Button, Dialog, Menu, MenuItem } from './index';

describe('Option+Tab in an overlay (#418)', () => {
  it('goes round a dialog as Tab does, both ways', async () => {
    const user = userEvent.setup();
    render(
      <>
        <button type="button">Outside</button>
        <Dialog title="Delete?" open onOpenChange={() => {}} actions={() => <><Button>Cancel</Button><Button>Delete</Button></>}><p>Body</p></Dialog>
      </>,
    );
    const [cancel, remove] = [screen.getByRole('button', { name: 'Cancel' }), screen.getByRole('button', { name: 'Delete' })];
    await user.keyboard('{Alt>}{Tab}');
    expect(cancel).toHaveFocus();
    await user.keyboard('{Tab}');
    expect(remove).toHaveFocus();
    await user.keyboard('{Tab}');
    expect(cancel).toHaveFocus();
    await user.keyboard('{Shift>}{Tab}{/Shift}{/Alt}');
    expect(remove).toHaveFocus();
  });

  it('closes a menu and goes on from its trigger, running nothing', async () => {
    const user = userEvent.setup();
    const run = vi.fn();
    render(<><Menu label="View" trigger={<Button>View</Button>} onAction={run}><MenuItem id="a">Grid</MenuItem></Menu><Button>Next</Button></>);
    await user.click(screen.getByRole('button', { name: 'View' }));
    expect(screen.getByRole('menuitem', { name: 'Grid' })).toBeInTheDocument();
    await user.keyboard('{Alt>}{Tab}{/Alt}');
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
    await waitFor(() => expect(screen.getByRole('button', { name: 'Next' })).toHaveFocus());
    expect(run).not.toHaveBeenCalled();
  });

  it('is left to the browser outside an overlay, and with Control or Command', () => {
    render(<><Menu label="View" trigger={<Button>View</Button>}><MenuItem id="a">Grid</MenuItem></Menu><div className="datum-popover"><input aria-label="In" /></div></>);
    const seen: boolean[] = [];
    const see = (event: KeyboardEvent) => seen.push(event.altKey);
    window.addEventListener('keydown', see);
    const press = (on: Element, init: KeyboardEventInit) => on.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', altKey: true, bubbles: true, cancelable: true, ...init }));
    press(screen.getByRole('button', { name: 'View' }), {});
    press(screen.getByRole('textbox'), { metaKey: true });
    expect(seen).toEqual([true, true]);
    // Inside one where nothing takes it, the browser's own Option+Tab goes on.
    expect(press(screen.getByRole('textbox'), {})).toBe(true);
    expect(seen).toEqual([true, true, false]);
    window.removeEventListener('keydown', see);
  });
});
