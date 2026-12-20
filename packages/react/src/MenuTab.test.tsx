import { useState } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import {
  Button, ContextMenu, Menu, MenuBar, MenuBarMenu, MenuItem, Submenu, useContextMenu,
} from './index';
import { nextTabStop } from './tabStops';

// Tab in an open menu runs no item, closes the menu and moves on, as the WAI-ARIA menu button does (#273).

function Page({ onAction }: { onAction?: (id: string) => void }) {
  return (
    <>
      <button type="button">Before</button>
      <Menu label="View" onAction={onAction} trigger={<Button>View</Button>}>
        <MenuItem id="one">One</MenuItem>
        <Submenu id="more" label="More">
          <MenuItem id="deep">Deep</MenuItem>
        </Submenu>
      </Menu>
      <button type="button">After</button>
    </>
  );
}

const openView = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(screen.getByRole('button', { name: 'Before' }));
  await user.tab();
  await user.keyboard('{Enter}');
  await waitFor(() => expect(screen.getByRole('menuitem', { name: 'One' })).toHaveFocus());
};

describe('Tab in an open menu (#273)', () => {
  it('closes the menu, runs no item and moves to the element after the trigger', async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();
    render(<Page onAction={onAction} />);
    await openView(user);
    await user.tab();
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('button', { name: 'After' })).toHaveFocus());
    expect(onAction).not.toHaveBeenCalled();
  });

  it('with Shift moves to the element before the trigger', async () => {
    const user = userEvent.setup();
    render(<Page />);
    await openView(user);
    await user.tab({ shift: true });
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Before' })).toHaveFocus());
  });

  it('closes every menu from a submenu', async () => {
    const user = userEvent.setup();
    render(<Page />);
    await openView(user);
    await user.keyboard('{ArrowDown}{ArrowRight}');
    await waitFor(() => expect(screen.getByRole('menuitem', { name: 'Deep' })).toHaveFocus());
    await user.tab();
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('button', { name: 'After' })).toHaveFocus());
  });

  it('leaves a menu bar for what follows the bar', async () => {
    const user = userEvent.setup();
    render(
      <>
        <MenuBar label="Application">
          <MenuBarMenu id="file" label="File"><MenuItem id="open">Open…</MenuItem></MenuBarMenu>
          <MenuBarMenu id="edit" label="Edit"><MenuItem id="undo">Undo</MenuItem></MenuBarMenu>
        </MenuBar>
        <button type="button">After</button>
      </>,
    );
    await user.tab();
    await user.keyboard('{Enter}');
    await waitFor(() => expect(screen.getByRole('menuitem', { name: 'Open…' })).toHaveFocus());
    await user.tab();
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('button', { name: 'After' })).toHaveFocus());
  });

  it('leaves a context menu for what follows the element it was opened on', async () => {
    const user = userEvent.setup();
    function Canvas() {
      const menu = useContextMenu({ keyboardPosition: () => ({ x: 40, y: 40 }) });
      return (
        <>
          <div tabIndex={0} role="application" aria-label="Diagram" {...menu.triggerProps} />
          <ContextMenu label="Goal G3" {...menu.menuProps}><MenuItem id="goal">Add Goal</MenuItem></ContextMenu>
          <button type="button">After</button>
        </>
      );
    }
    render(<Canvas />);
    await user.tab();
    await user.keyboard('{Shift>}{F10}{/Shift}');
    await waitFor(() => expect(screen.getByRole('menuitem', { name: 'Add Goal' })).toHaveFocus());
    await user.tab();
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('button', { name: 'After' })).toHaveFocus());
  });
});

describe('Tab in an open context menu opened on an element inside its own Tab stop (#324)', () => {
  function Host() {
    const menu = useContextMenu({ keyboardPosition: () => ({ x: 40, y: 40 }) });
    const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null);
    return (
      <>
        <button type="button">Before</button>
        {/* eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- a product's focusable canvas host, which opens its menu itself (#324) */}
        <div tabIndex={0} role="application" aria-label="Diagram"
          onKeyDown={(event) => { if (event.key === 'F10' && event.shiftKey) menu.openAt({ x: 40, y: 40 }, 'keyboard', canvas); }}>
          <canvas ref={setCanvas} tabIndex={-1} />
        </div>
        <ContextMenu label="Goal G3" {...menu.menuProps}><MenuItem id="goal">Add Goal</MenuItem></ContextMenu>
        <button type="button">After</button>
      </>
    );
  }
  const open = async (user: ReturnType<typeof userEvent.setup>) => {
    await user.click(screen.getByRole('button', { name: 'Before' }));
    await user.tab();
    await user.keyboard('{Shift>}{F10}{/Shift}');
    await waitFor(() => expect(screen.getByRole('menuitem', { name: 'Add Goal' })).toHaveFocus());
  };

  it('with Shift moves to the stop before the one that holds it, not to that one', async () => {
    const user = userEvent.setup();
    render(<Host />);
    await open(user);
    await user.tab({ shift: true });
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Before' })).toHaveFocus());
  });

  it('forward moves to the stop after it', async () => {
    const user = userEvent.setup();
    render(<Host />);
    await open(user);
    await user.tab();
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('button', { name: 'After' })).toHaveFocus());
  });
});

describe('Tab in an open menu, where the focus came from elsewhere (#273)', () => {
  it('counts from what a context menu was opened on, not from what had the focus before', async () => {
    const user = userEvent.setup();
    function Rows() {
      const menu = useContextMenu();
      return (
        <>
          <button type="button">Toolbar</button>
          <button type="button">Between</button>
          <div {...menu.triggerProps}>A row</div>
          <ContextMenu label="Row" {...menu.menuProps}><MenuItem id="copy">Copy</MenuItem></ContextMenu>
          <button type="button">After</button>
        </>
      );
    }
    render(<Rows />);
    await user.click(screen.getByRole('button', { name: 'Toolbar' }));
    await user.pointer({ keys: '[MouseRight]', target: screen.getByText('A row') });
    await waitFor(() => expect(screen.getByRole('menu', { name: 'Row' })).toBeInTheDocument());
    screen.getByRole('menuitem', { name: 'Copy' }).focus();
    await user.tab();
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('button', { name: 'After' })).toHaveFocus());
  });
});

describe('nextTabStop', () => {
  it('skips what Tab skips: tabindex -1, disabled, hidden, and a radio not checked in its group', () => {
    function Stops() {
      const [, set] = useState(0);
      return (
        <div>
          <button type="button" onClick={() => set(1)}>From</button>
          <span tabIndex={-1}>Roving</span>
          <button type="button" disabled>Off</button>
          <div hidden><button type="button">Hidden</button></div>
          <input type="radio" name="mode" aria-label="A" />
          <input type="radio" name="mode" aria-label="B" defaultChecked />
          <button type="button">Last</button>
        </div>
      );
    }
    render(<Stops />);
    const from = screen.getByRole('button', { name: 'From' });
    const b = screen.getByRole('radio', { name: 'B' });
    expect(nextTabStop(from)).toBe(b);
    expect(nextTabStop(b)).toBe(screen.getByRole('button', { name: 'Last' }));
    expect(nextTabStop(b, true)).toBe(from);
  });

  it('going backward from inside a Tab stop, skips the stop that holds it (#324)', () => {
    render(
      <>
        <button type="button">Before</button>
        <div tabIndex={0} aria-label="Host"><span data-testid="inner">Inner</span></div>
      </>,
    );
    expect(nextTabStop(screen.getByTestId('inner'), true)).toBe(screen.getByRole('button', { name: 'Before' }));
  });

  it('wraps inside a modal dialog, as its focus trap does, and finds none past the page', () => {
    render(
      <>
        <button type="button">Outside</button>
        <div role="dialog" aria-modal="true">
          <button type="button">First</button>
          <button type="button">Last</button>
        </div>
      </>,
    );
    const first = screen.getByRole('button', { name: 'First' });
    const last = screen.getByRole('button', { name: 'Last' });
    expect(nextTabStop(last)).toBe(first);
    expect(nextTabStop(first, true)).toBe(last);
    expect(nextTabStop(screen.getByRole('button', { name: 'Outside' }), true)).toBeNull();
  });
});
