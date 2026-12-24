import { useState } from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Button, DatumRoot, Dialog, MenuBar, MenuBarMenu, MenuItem, MenuSection, MenuSeparator, StatusBarButton, Submenu } from '../../index';

/** A File, Edit, View bar, as a desktop application has: plain demonstration commands. */
function Bar({ onAction }: { onAction?: (id: string) => void }) {
  const [panels, setPanels] = useState(['explorer']);
  const [theme, setTheme] = useState(['dark']);
  return (
    <>
      <MenuBar label="Application">
        <MenuBarMenu id="file" label="File" onAction={onAction}>
          <MenuItem id="open" shortcut="Ctrl+O">Open…</MenuItem>
          <MenuItem id="save" unavailable note="Nothing has changed">Save</MenuItem>
          <Submenu id="export" label="Export">
            <MenuItem id="export-pdf">PDF…</MenuItem>
            <MenuItem id="export-svg">SVG…</MenuItem>
          </Submenu>
          <MenuSeparator />
          <MenuItem id="quit">Quit</MenuItem>
        </MenuBarMenu>
        <MenuBarMenu id="edit" label="Edit" onAction={onAction}>
          <MenuItem id="undo">Undo</MenuItem>
          <MenuItem id="redo" disabled>Redo</MenuItem>
        </MenuBarMenu>
        <MenuBarMenu id="view" label="View" onAction={onAction}>
          <MenuSection title="Panels" selection="multiple" selected={panels} onSelectionChange={setPanels}>
            <MenuItem id="explorer">Case explorer</MenuItem>
            <MenuItem id="navigator">Argument navigator</MenuItem>
          </MenuSection>
          <Submenu id="appearance" label="Appearance">
            <Submenu id="theme" label="Theme">
              <MenuSection label="Theme" selection="single" selected={theme} onSelectionChange={setTheme}>
                <MenuItem id="dark">Dark</MenuItem>
                <MenuItem id="light">Light</MenuItem>
              </MenuSection>
            </Submenu>
          </Submenu>
        </MenuBarMenu>
      </MenuBar>
      <button type="button">After</button>
    </>
  );
}

// An open menu hides the rest of the page from assistive technology, the bar included.
const title = (name: string) => screen.getByRole('menuitem', { name, hidden: true });

describe('MenuBar', () => {
  it('is a named menubar of titles that say they open a menu, and one Tab stop', async () => {
    const user = userEvent.setup();
    render(<Bar />);
    const bar = screen.getByRole('menubar', { name: 'Application' });
    expect(bar).toBeInTheDocument();
    expect(title('File')).toHaveAttribute('aria-haspopup');
    expect(title('File')).toHaveAttribute('aria-expanded', 'false');
    await user.tab();
    expect(title('File')).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'After' })).toHaveFocus();
  });

  it('holds what is at its end outside the menu bar, after the titles in the Tab order (#337)', async () => {
    const user = userEvent.setup();
    const bar = (end?: string) => (
      <MenuBar label="Application" className="mine" end={end ? <StatusBarButton>{end}</StatusBarButton> : undefined}>
        <MenuBarMenu id="file" label="File"><MenuItem id="open">Open…</MenuItem></MenuBarMenu>
        <MenuBarMenu id="edit" label="Edit"><MenuItem id="undo">Undo</MenuItem></MenuBarMenu>
      </MenuBar>
    );
    const { rerender, container } = render(bar());
    expect(container.firstElementChild).toBe(screen.getByRole('menubar'));
    expect(screen.getByRole('menubar')).toHaveClass('mine');
    rerender(bar('Agents: on'));
    const agents = screen.getByRole('button', { name: 'Agents: on' });
    expect(screen.getByRole('menubar')).not.toContainElement(agents);
    expect(container.firstElementChild).toHaveClass('datum-menubar-row', 'mine');
    await user.tab();
    await user.keyboard('{End}{ArrowRight}');
    expect(screen.getByRole('menuitem', { name: 'File' })).toHaveFocus();
    await user.keyboard('a');
    expect(screen.getByRole('menuitem', { name: 'File' })).toHaveFocus();
    await user.tab();
    expect(agents).toHaveFocus();
  });

  it('moves between titles with the arrow keys, Home, End and a letter, and returns to the last one', async () => {
    const user = userEvent.setup();
    render(<Bar />);
    await user.tab();
    await user.keyboard('{ArrowRight}');
    expect(title('Edit')).toHaveFocus();
    await user.keyboard('{ArrowRight}{ArrowRight}');
    expect(title('File')).toHaveFocus();
    await user.keyboard('{End}');
    expect(title('View')).toHaveFocus();
    await user.keyboard('{Home}');
    expect(title('File')).toHaveFocus();
    await user.keyboard('e');
    expect(title('Edit')).toHaveFocus();
    await user.tab();
    await user.tab({ shift: true });
    expect(title('Edit')).toHaveFocus();
  });

  it('opens on the first item with Enter, Space or ↓, on the last with ↑, and Escape returns to the title', async () => {
    const user = userEvent.setup();
    render(<Bar />);
    await user.tab();
    await user.keyboard('{Enter}');
    expect(title('File')).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('menu', { name: 'File' })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('menuitem', { name: /Open…/ })).toHaveFocus());
    // The shortcut describes the item; its name is the label alone.
    const open = screen.getByRole('menuitem', { name: 'Open…' });
    expect(open).toHaveAccessibleDescription('Ctrl+O');
    // Its ARIA form is the item's key shortcut, and the text shown is hidden from the tree, so it is not
    // counted in the item's visible name (#241).
    expect(open).toHaveAttribute('aria-keyshortcuts', 'Control+O');
    expect(open.querySelector('.datum-menu-shortcut')).toHaveAttribute('aria-hidden', 'true');
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    await waitFor(() => expect(title('File')).toHaveFocus());

    await user.keyboard('{ArrowUp}');
    await waitFor(() => expect(screen.getByRole('menuitem', { name: 'Quit' })).toHaveFocus());
    await user.keyboard('{Escape}');
    await waitFor(() => expect(title('File')).toHaveFocus());

    await user.keyboard(' ');
    await waitFor(() => expect(screen.getByRole('menuitem', { name: /Open…/ })).toHaveFocus());
    await user.keyboard('{Escape}');
    await user.keyboard('{ArrowDown}');
    await waitFor(() => expect(screen.getByRole('menuitem', { name: /Open…/ })).toHaveFocus());
  });

  it('inside a menu, ← and → open the neighbouring menu on its first item', async () => {
    const user = userEvent.setup();
    render(<Bar />);
    await user.tab();
    await user.keyboard('{ArrowDown}');
    await waitFor(() => expect(screen.getByRole('menuitem', { name: /Open…/ })).toHaveFocus());
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('menu', { name: 'Edit' })).toBeInTheDocument();
    expect(screen.queryByRole('menu', { name: 'File' })).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('menuitem', { name: 'Undo' })).toHaveFocus());
    await user.keyboard('{ArrowLeft}{ArrowLeft}');
    expect(screen.getByRole('menu', { name: 'View' })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('menuitemcheckbox', { name: 'Case explorer' })).toHaveFocus());
    await user.keyboard('{Escape}');
    await waitFor(() => expect(title('View')).toHaveFocus());
  });

  it('opens a submenu with →, returns with ←, and reports a choice from it to the menu', async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();
    render(<Bar onAction={onAction} />);
    await user.tab();
    await user.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}');
    const parent = screen.getByRole('menuitem', { name: 'Export' });
    expect(parent).toHaveFocus();
    expect(parent).toHaveAttribute('aria-haspopup', 'menu');
    await user.keyboard('{ArrowRight}');
    await waitFor(() => expect(screen.getByRole('menuitem', { name: 'PDF…' })).toHaveFocus());
    expect(parent).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('menu', { name: 'File' })).toBeInTheDocument();

    await user.keyboard('{ArrowLeft}');
    await waitFor(() => expect(parent).toHaveFocus());
    expect(screen.getByRole('menu', { name: 'File' })).toBeInTheDocument();

    await user.keyboard('{Enter}');
    await waitFor(() => expect(screen.getByRole('menuitem', { name: 'PDF…' })).toHaveFocus());
    await user.keyboard('{ArrowDown}{Enter}');
    expect(onAction).toHaveBeenCalledWith('export-svg', title('File'));
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    await waitFor(() => expect(title('File')).toHaveFocus());
  });

  it('keeps an unavailable item in reach, with its reason, and choosing it does nothing', async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();
    render(<Bar onAction={onAction} />);
    await user.tab();
    await user.keyboard('{ArrowDown}{ArrowDown}');
    const save = screen.getByRole('menuitem', { name: 'Save' });
    expect(save).toHaveFocus();
    expect(save).toHaveAttribute('aria-disabled', 'true');
    expect(save).toHaveTextContent('Nothing has changed');
    expect(save).toHaveAccessibleDescription('Nothing has changed');
    await user.keyboard('{Enter}');
    await user.click(save);
    expect(onAction).not.toHaveBeenCalled();
    expect(screen.getByRole('menu', { name: 'File' })).toBeInTheDocument();
  });

  it('skips a disabled item, as a menu does', async () => {
    const user = userEvent.setup();
    render(<Bar />);
    await user.click(title('Edit'));
    await user.keyboard('{ArrowDown}{ArrowDown}');
    expect(screen.getByRole('menuitem', { name: 'Undo' })).toHaveFocus();
    expect(screen.getByRole('menuitem', { name: 'Redo' })).toHaveAttribute('aria-disabled', 'true');
  });

  it('announces a checkable item and a radio group with their state, in a submenu too', async () => {
    const user = userEvent.setup();
    render(<Bar />);
    await user.click(title('View'));
    const navigator = screen.getByRole('menuitemcheckbox', { name: 'Argument navigator' });
    expect(screen.getByRole('menuitemcheckbox', { name: 'Case explorer' })).toBeChecked();
    expect(navigator).not.toBeChecked();
    await user.click(navigator);
    expect(screen.getByRole('menuitemcheckbox', { name: 'Argument navigator' })).toBeChecked();

    await user.click(screen.getByRole('menuitem', { name: 'Appearance' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Theme' }));
    expect(await screen.findByRole('menuitemradio', { name: 'Dark' })).toBeChecked();
    await user.click(screen.getByRole('menuitemradio', { name: 'Light' }));
    await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument());
    await user.click(title('View'));
    await user.click(screen.getByRole('menuitem', { name: 'Appearance' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Theme' }));
    expect(await screen.findByRole('menuitemradio', { name: 'Light' })).toBeChecked();
  });

  it('opens from a click, reports the choice and closes', async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();
    render(<Bar onAction={onAction} />);
    await user.click(title('File'));
    expect(screen.getByRole('menu', { name: 'File' })).toBeInTheDocument();
    await user.click(screen.getByRole('menuitem', { name: /Open…/ }));
    // With the title, where a consequence of the command is anchored once the menu has gone (0036).
    expect(onAction).toHaveBeenCalledWith('open', title('File'));
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('with a menu open, pointing at another title opens that one', async () => {
    const user = userEvent.setup();
    render(<Bar />);
    await user.click(title('File'));
    const box = { x: 100, y: 0, left: 100, top: 0, right: 150, bottom: 30, width: 50, height: 30, toJSON() {} } as DOMRect;
    const spy = vi.spyOn(title('Edit'), 'getBoundingClientRect').mockReturnValue(box);
    document.dispatchEvent(new MouseEvent('pointermove', { clientX: 120, clientY: 10, bubbles: true }));
    await waitFor(() => expect(screen.getByRole('menu', { name: 'Edit' })).toBeInTheDocument());
    expect(screen.queryByRole('menu', { name: 'File' })).not.toBeInTheDocument();
    spy.mockRestore();
  });

  it('leaves focus in a dialog that a command opened, and returns it to the title when the dialog closes', async () => {
    const user = userEvent.setup();
    function Opens() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <MenuBar label="Application">
            <MenuBarMenu id="file" label="File">
              <MenuItem id="export" onAction={() => setOpen(true)}>Export…</MenuItem>
            </MenuBarMenu>
          </MenuBar>
          <Dialog title="Export" open={open} onOpenChange={setOpen} actions={(close) => <Button onClick={close}>Cancel</Button>}>Choose a format.</Dialog>
        </>
      );
    }
    render(<Opens />);
    await user.click(title('File'));
    await user.click(screen.getByRole('menuitem', { name: 'Export…' }));
    const dialog = await screen.findByRole('dialog', { name: 'Export' });
    await waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true));
    await new Promise((done) => setTimeout(done, 100));
    expect(dialog.contains(document.activeElement)).toBe(true);
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(title('File')).toHaveFocus());
  });

  it('does not open a title that lies under the open menu', async () => {
    const user = userEvent.setup();
    render(<Bar />);
    await user.click(title('File'));
    const box = { x: 0, y: 0, left: 0, top: 0, right: 500, bottom: 500, width: 500, height: 500, toJSON() {} } as DOMRect;
    const spy = vi.spyOn(title('Edit'), 'getBoundingClientRect').mockReturnValue(box);
    // The pointer is over an item of the open menu, which covers that title.
    screen.getByRole('menuitem', { name: /Open…/ }).dispatchEvent(new MouseEvent('pointermove', { clientX: 120, clientY: 10, bubbles: true }));
    await new Promise((done) => setTimeout(done, 50));
    expect(screen.getByRole('menu', { name: 'File' })).toBeInTheDocument();
    spy.mockRestore();
  });

  it('says when a menu opens and closes, however it does, the closing one first (#215)', async () => {
    const user = userEvent.setup();
    const said: string[] = [];
    const tell = (id: string) => (open: boolean) => said.push(`${id} ${open ? 'open' : 'closed'}`);
    const since = () => said.splice(0);
    const Two = ({ view = true }: { view?: boolean }) => (
      <MenuBar label="Application">
        <MenuBarMenu id="edit" label="Edit" onOpenChange={tell('edit')}><MenuItem id="undo">Undo</MenuItem></MenuBarMenu>
        {view ? <MenuBarMenu id="view" label="View" onOpenChange={tell('view')}><MenuItem id="zoom">Zoom in</MenuItem></MenuBarMenu> : null}
      </MenuBar>
    );
    const { rerender } = render(<Two />);
    await user.tab();
    await user.keyboard('{ArrowRight}{ArrowLeft}');
    expect(since()).toEqual([]);
    for (const key of ['{Enter}', ' ', '{ArrowDown}', '{ArrowUp}']) {
      await user.keyboard(key);
      await waitFor(() => expect(screen.getByRole('menuitem', { name: 'Undo' })).toHaveFocus());
      expect(since()).toEqual(['edit open']);
      await user.keyboard('{Escape}');
      expect(since()).toEqual(['edit closed']);
      await waitFor(() => expect(title('Edit')).toHaveFocus());
    }
    await user.keyboard('{Enter}');
    await waitFor(() => expect(screen.getByRole('menuitem', { name: 'Undo' })).toHaveFocus());
    await user.keyboard('{ArrowRight}');
    expect(since()).toEqual(['edit open', 'edit closed', 'view open']);
    await waitFor(() => expect(screen.getByRole('menuitem', { name: 'Zoom in' })).toHaveFocus());
    await user.keyboard('{ArrowLeft}');
    expect(since()).toEqual(['view closed', 'edit open']);
    await waitFor(() => expect(screen.getByRole('menuitem', { name: 'Undo' })).toHaveFocus());
    await user.keyboard('{Enter}');
    expect(since()).toEqual(['edit closed']);
    // Pointing at another title while a menu is open.
    await user.click(title('Edit'));
    const box = { x: 100, y: 0, left: 100, top: 0, right: 150, bottom: 30, width: 50, height: 30, toJSON() {} } as DOMRect;
    const spy = vi.spyOn(title('View'), 'getBoundingClientRect').mockReturnValue(box);
    act(() => { document.dispatchEvent(new MouseEvent('pointermove', { clientX: 120, clientY: 10, bubbles: true })); });
    expect(since()).toEqual(['edit open', 'edit closed', 'view open']);
    spy.mockRestore();
    rerender(<Two view={false} />);
    expect(since()).toEqual(['view closed']);
  });

  it('lets an item wait for an answer asked as the menu opens, and change in place (#215)', async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();
    let answer = () => {};
    const Asking = () => {
      // Known from before: what makes it wait is the menu opening.
      const [ready, setReady] = useState(true);
      answer = () => setReady(true);
      return (
        <MenuBar label="Application">
          <MenuBarMenu id="edit" label="Edit" onAction={onAction} onOpenChange={(open) => { if (open) setReady(false); }}>
            <MenuItem id="tag" unavailable={!ready} reason={ready ? undefined : 'Checking the texts'}>Set language…</MenuItem>
          </MenuBarMenu>
        </MenuBar>
      );
    };
    render(<Asking />);
    await user.tab();
    await user.keyboard('{Enter}');
    const item = () => screen.getByRole('menuitem', { name: 'Set language…' });
    await waitFor(() => expect(item()).toHaveFocus());
    expect(item()).toHaveAccessibleDescription('Checking the texts');
    act(() => answer());
    expect(item()).toHaveFocus();
    expect(item()).not.toHaveAttribute('aria-disabled', 'true');
    await user.keyboard('{Enter}');
    expect(onAction.mock.calls.map(([id]) => id)).toEqual(['tag']);
  });

  it('forgets an open menu that leaves the bar', async () => {
    const user = userEvent.setup();
    function Leaves() {
      const [extra, setExtra] = useState(true);
      return (
        <MenuBar label="Application">
          <MenuBarMenu id="file" label="File"><MenuItem id="open">Open…</MenuItem></MenuBarMenu>
          {extra ? <MenuBarMenu id="mode" label="Mode"><MenuItem id="leave" onAction={() => setExtra(false)}>Leave this mode</MenuItem></MenuBarMenu> : null}
        </MenuBar>
      );
    }
    render(<Leaves />);
    await user.click(title('Mode'));
    await user.click(screen.getByRole('menuitem', { name: 'Leave this mode' }));
    await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument());
    const box = { x: 0, y: 0, left: 0, top: 0, right: 50, bottom: 30, width: 50, height: 30, toJSON() {} } as DOMRect;
    const spy = vi.spyOn(title('File'), 'getBoundingClientRect').mockReturnValue(box);
    document.dispatchEvent(new MouseEvent('pointermove', { clientX: 20, clientY: 10, bubbles: true }));
    await new Promise((done) => setTimeout(done, 50));
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    spy.mockRestore();
  });

  it('carries the theme of its root into each menu and submenu', async () => {
    const user = userEvent.setup();
    render(<DatumRoot theme="light" density="touch" lang="ja"><Bar /></DatumRoot>);
    await user.click(title('File'));
    await user.click(screen.getByRole('menuitem', { name: 'Export' }));
    const surfaces = (await screen.findAllByRole('menu')).map((menu) => menu.closest('.datum-popover')!);
    expect(surfaces).toHaveLength(2);
    for (const surface of surfaces) {
      expect(surface).toHaveAttribute('data-datum-theme', 'light');
      expect(surface).toHaveAttribute('data-datum-density', 'touch');
    }
  });

  describe('with mnemonics (#333)', () => {
    function JaBar() {
      return (
        <MenuBar label="アプリケーション">
          <MenuBarMenu id="file" label="ファイル" mnemonic="F"><MenuItem id="open" mnemonic="O">開く…</MenuItem></MenuBarMenu>
          <MenuBarMenu id="edit" label="編集" mnemonic="E"><MenuItem id="undo" mnemonic="U">元に戻す</MenuItem></MenuBarMenu>
          <MenuBarMenu id="element" label="要素" mnemonic="L"><MenuItem id="add">追加</MenuItem></MenuBarMenu>
          <MenuBarMenu id="export" label="エクスポート" mnemonic="E"><MenuItem id="pdf">PDF…</MenuItem></MenuBarMenu>
          <MenuBarMenu id="view" label="View" mnemonic="V"><MenuItem id="zoom">Zoom</MenuItem></MenuBarMenu>
          <MenuBarMenu id="help" label="Help"><MenuItem id="about">About</MenuItem></MenuBarMenu>
        </MenuBar>
      );
    }

    it('draws "(F)" after a title that does not start with it, hidden, and names the title and its menu by the label', async () => {
      const user = userEvent.setup();
      render(<JaBar />);
      const file = screen.getByRole('menuitem', { name: 'ファイル' });
      expect(file).toHaveAttribute('data-mnemonic', 'F');
      expect(file.querySelector('.datum-menu-mnemonic')).toHaveAttribute('data-key', 'F');
      expect(file.querySelector('.datum-menu-mnemonic')).toHaveAttribute('aria-hidden', 'true');
      expect(screen.getByRole('menuitem', { name: 'View' }).querySelector('.datum-menu-mnemonic')).toBeNull();
      await user.tab();
      await user.keyboard('{Enter}');
      expect(screen.getByRole('menu', { name: 'ファイル' })).toBeInTheDocument();
    });

    it('moves to a title by the physical key, opening nothing, under any layout', async () => {
      const user = userEvent.setup();
      render(<JaBar />);
      await user.tab();
      await user.keyboard('l');
      expect(title('要素')).toHaveFocus();
      expect(title('要素')).toHaveAttribute('aria-expanded', 'false');
      expect(screen.queryByRole('menu')).not.toBeInTheDocument();
      // The key in the place of F, on a Russian layout.
      fireEvent.keyDown(document.activeElement!, { key: 'а', code: 'KeyF' });
      expect(title('ファイル')).toHaveFocus();
      await user.keyboard('{ArrowDown}');
      await waitFor(() => expect(screen.getByRole('menuitem', { name: '開く…' })).toHaveFocus());
    });

    it('cycles through titles that share a key', async () => {
      const user = userEvent.setup();
      render(<JaBar />);
      await user.tab();
      await user.keyboard('e');
      expect(title('編集')).toHaveFocus();
      await user.keyboard('e');
      expect(title('エクスポート')).toHaveFocus();
      await user.keyboard('e');
      expect(title('編集')).toHaveFocus();
    });

    it('ignores the key with Ctrl, Alt or Meta, and while an input method composes', async () => {
      const user = userEvent.setup();
      render(<JaBar />);
      await user.tab();
      await user.keyboard('{Control>}l{/Control}{Alt>}l{/Alt}{Meta>}l{/Meta}');
      expect(title('ファイル')).toHaveFocus();
      fireEvent.keyDown(document.activeElement!, { key: 'Process', code: 'KeyL', keyCode: 229 });
      expect(title('ファイル')).toHaveFocus();
      fireEvent.keyDown(document.activeElement!, { key: 'l', code: 'KeyL', isComposing: true });
      expect(title('ファイル')).toHaveFocus();
    });

    it('keeps typeahead for a letter no title has as a mnemonic', async () => {
      const user = userEvent.setup();
      render(<JaBar />);
      await user.tab();
      await user.keyboard('h');
      expect(title('Help')).toHaveFocus();
    });
  });
});
