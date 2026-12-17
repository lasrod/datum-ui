import { useState } from 'react';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Button, DatumRoot, Dialog, Menu, MenuBar, MenuBarMenu, MenuItem, MenuSection, MenuSeparator, Submenu } from './index';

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
});

describe('Menu, with a submenu and an unavailable item', () => {
  it('reports a choice in a submenu to the menu, and never an unavailable one', async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();
    render(
      <Menu label="Actions" onAction={onAction} trigger={<Button>Actions</Button>}>
        <MenuItem id="paste" unavailable note="The clipboard is empty">Paste</MenuItem>
        <Submenu id="more" label="More">
          <MenuItem id="archive">Archive</MenuItem>
        </Submenu>
      </Menu>,
    );
    await user.click(screen.getByRole('button', { name: 'Actions' }));
    await user.click(screen.getByRole('menuitem', { name: /Paste/ }));
    expect(onAction).not.toHaveBeenCalled();
    await user.click(screen.getByRole('menuitem', { name: 'More' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Archive' }));
    expect(onAction).toHaveBeenCalledWith('archive', screen.getByRole('button', { name: 'Actions' }));
    await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument());
  });
});

describe('MenuItem with a shortcut (#241)', () => {
  it('keeps a disabled item disabled, takes keyshortcuts for a localised shortcut, and is named by its label', async () => {
    const user = userEvent.setup();
    render(
      <Menu label="Edit" trigger={<Button>Edit</Button>}>
        <MenuItem id="undo" shortcut="Strg+Z" keyshortcuts="Control+Z">Rückgängig</MenuItem>
        <MenuItem id="paste" shortcut="Ctrl+V" disabled>Paste</MenuItem>
      </Menu>,
    );
    await user.click(screen.getByRole('button', { name: 'Edit' }));
    const undo = screen.getByRole('menuitem', { name: 'Rückgängig' });
    expect(undo).toHaveAttribute('aria-keyshortcuts', 'Control+Z');
    expect(undo).toHaveAccessibleDescription('Strg+Z');
    // The characters shown are drawn from data-keys, not text in the item.
    expect(undo.querySelector('.datum-menu-shortcut')).toHaveAttribute('data-keys', 'Strg+Z');
    expect(undo.querySelector('.datum-menu-shortcut')).toBeEmptyDOMElement();
    const paste = screen.getByRole('menuitem', { name: 'Paste' });
    expect(paste).toHaveAttribute('aria-disabled', 'true');
    expect(paste).toHaveAttribute('aria-keyshortcuts', 'Control+V');
  });
});

describe('MenuItem with help', () => {
  it('describes the item with its help, marks it, and shows it beside the menu after 300 ms of focus', async () => {
    const user = userEvent.setup();
    render(
      <Menu label="Wall 3" trigger={<Button>Wall 3</Button>}>
        <MenuItem id="detach" shortcut="Ctrl+D" help="Later changes to the template will not reach it." helpVariant="warning">Detach from template</MenuItem>
        <MenuItem id="rename">Rename</MenuItem>
      </Menu>,
    );
    await user.click(screen.getByRole('button', { name: 'Wall 3' }));
    const item = screen.getByRole('menuitem', { name: 'Detach from template' });
    // Its name stays the label; the help is read after it, as a note is.
    expect(item).toHaveAccessibleDescription(/Warning: Later changes to the template will not reach it\./);
    const mark = item.querySelector('.datum-menu-item-help')!;
    expect(mark).toHaveAttribute('aria-hidden', 'true');
    expect(mark).toHaveAttribute('data-variant', 'warning');
    expect(item.querySelector('button, [tabindex="0"]')).toBeNull();
    await user.keyboard('{ArrowDown}');
    await waitFor(() => expect(item).toHaveFocus());
    // Shown for the eye; the menu keeps the rest of the page, the tooltip included, from assistive
    // technology, which reads the same text as the item's description.
    const tip = () => document.querySelector('.datum-tooltip');
    expect(tip()).toBeNull();
    await waitFor(() => expect(tip()).toHaveTextContent('Warning: Later changes to the template will not reach it.'));
    // The lead in medium weight, kept on a line with the first word.
    expect(tip()!.querySelector('.datum-help-lead')).toHaveTextContent('Warning:');
    expect(tip()!.textContent).toContain('Warning:\u00a0Later');
    await user.keyboard('{ArrowDown}');
    await waitFor(() => expect(tip()).toBeNull());
  });

  it("takes a warning's whole lead from the product", async () => {
    const user = userEvent.setup();
    render(
      <Menu label="壁 3" trigger={<Button>壁 3</Button>}>
        <MenuItem id="detach" help="テンプレートの変更は反映されなくなります。" helpVariant="warning" warningLead="注意：">テンプレートから切り離す</MenuItem>
      </Menu>,
    );
    await user.click(screen.getByRole('button', { name: '壁 3' }));
    const item = screen.getByRole('menuitem', { name: 'テンプレートから切り離す' });
    expect(item).toHaveAccessibleDescription('注意：テンプレートの変更は反映されなくなります。');
  });
});

describe('MenuItem, unavailable with a reason', () => {
  const EMPTY = 'The clipboard is empty';
  const tip = () => document.querySelector('.datum-tooltip');
  /** The menu's polite region: after the role="menu" element, inside the same popover. */
  const regionIn = (menu: HTMLElement) => menu.parentElement!.querySelector(':scope > [role="status"]')!;

  function Actions({ onAction }: { onAction?: (id: string) => void }) {
    return (
      <Menu label="Actions" onAction={onAction} trigger={<Button>Actions</Button>}>
        <MenuItem id="duplicate">Duplicate</MenuItem>
        <MenuItem id="paste" shortcut="Ctrl+V" unavailable reason={EMPTY}>Paste</MenuItem>
        <MenuItem id="detach" help="Later changes to the template will not reach it.">Detach from template</MenuItem>
        <Submenu id="move" label="Move to">
          <MenuItem id="layer">Another layer</MenuItem>
          <MenuItem id="group" unavailable reason="Nothing is grouped yet">A group</MenuItem>
        </Submenu>
      </Menu>
    );
  }

  it('describes the item with its reason, with no line and no mark on it, and a polite region in the popover, empty', async () => {
    const user = userEvent.setup();
    render(<Actions />);
    await user.click(screen.getByRole('button', { name: 'Actions' }));
    const paste = screen.getByRole('menuitem', { name: 'Paste' });
    expect(paste).toHaveAttribute('aria-disabled', 'true');
    expect(paste).toHaveAccessibleDescription(`${EMPTY} Ctrl+V`);
    expect(paste.querySelector('.datum-menu-item-note')).toBeNull();
    expect(paste.querySelector('.datum-menu-item-help')).toBeNull();
    const region = regionIn(screen.getByRole('menu', { name: 'Actions' }));
    expect(region).toBeEmptyDOMElement();
    expect(region.closest('.datum-popover')).not.toBeNull();
  });

  it('shows the reason at once on Enter, Space and a click, keeps the menu, says it each time, and runs nothing', async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();
    render(<Actions onAction={onAction} />);
    await user.click(screen.getByRole('button', { name: 'Actions' }));
    await user.keyboard('{ArrowDown}{ArrowDown}');
    const paste = screen.getByRole('menuitem', { name: 'Paste' });
    await waitFor(() => expect(paste).toHaveFocus());
    const region = regionIn(screen.getByRole('menu', { name: 'Actions' }));
    await user.keyboard('{Enter}');
    expect(tip()).toHaveTextContent(EMPTY);
    expect(region).toHaveTextContent(EMPTY);
    const first = region.firstElementChild;
    await user.keyboard(' ');
    expect(region).toHaveTextContent(EMPTY);
    expect(region.firstElementChild).not.toBe(first);
    await user.click(paste);
    expect(tip()).toHaveTextContent(EMPTY);
    expect(onAction).not.toHaveBeenCalled();
    expect(screen.getByRole('menu', { name: 'Actions' })).toBeInTheDocument();
  });

  it('closes a chosen reason on the first Escape and the menu on the second', async () => {
    const user = userEvent.setup();
    render(<Actions />);
    await user.click(screen.getByRole('button', { name: 'Actions' }));
    await user.keyboard('{ArrowDown}{ArrowDown}{Enter}');
    expect(tip()).toHaveTextContent(EMPTY);
    await user.keyboard('{Escape}');
    await waitFor(() => expect(tip()).toBeNull());
    const menu = screen.getByRole('menu', { name: 'Actions' });
    expect(regionIn(menu)).toBeEmptyDOMElement();
    expect(screen.getByRole('menuitem', { name: 'Paste' })).toHaveFocus();
    // Chosen again, it shows again.
    await user.keyboard('{Enter}');
    expect(tip()).toHaveTextContent(EMPTY);
    await user.keyboard('{Escape}{Escape}');
    await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument());
    await waitFor(() => expect(screen.getByRole('button', { name: 'Actions' })).toHaveFocus());
  });

  it('shows the reason after 300 ms on the item too; the first Escape is the tip\'s then as well, and a help\'s', async () => {
    const user = userEvent.setup();
    render(<Actions />);
    await user.click(screen.getByRole('button', { name: 'Actions' }));
    await user.keyboard('{ArrowDown}{ArrowDown}');
    expect(tip()).toBeNull();
    await waitFor(() => expect(tip()).toHaveTextContent(EMPTY));
    // Rest alone says nothing in the region: arriving read the description.
    expect(regionIn(screen.getByRole('menu', { name: 'Actions' }))).toBeEmptyDOMElement();
    // The tip lies over the page: it goes without the menu closing or focus moving (WCAG 1.4.13).
    await user.keyboard('{Escape}');
    expect(tip()).toBeNull();
    expect(screen.getByRole('menu', { name: 'Actions' })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: 'Paste' })).toHaveFocus();
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument());

    await user.click(screen.getByRole('button', { name: 'Actions' }));
    await user.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}');
    await waitFor(() => expect(tip()).toHaveTextContent('Later changes to the template will not reach it.'));
    await user.keyboard('{Escape}');
    expect(tip()).toBeNull();
    expect(screen.getByRole('menu', { name: 'Actions' })).toBeInTheDocument();
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument());
  });

  it('closes a chosen reason when an arrow key or a typed name moves on', async () => {
    const user = userEvent.setup();
    render(<Actions />);
    await user.click(screen.getByRole('button', { name: 'Actions' }));
    await user.keyboard('{ArrowDown}{ArrowDown}{Enter}');
    expect(tip()).toHaveTextContent(EMPTY);
    await user.keyboard('{ArrowUp}');
    await waitFor(() => expect(tip()).toBeNull());
    expect(regionIn(screen.getByRole('menu', { name: 'Actions' }))).toBeEmptyDOMElement();
    await user.keyboard('{ArrowDown}{Enter}');
    expect(tip()).toHaveTextContent(EMPTY);
    await user.keyboard('m');
    await waitFor(() => expect(screen.getByRole('menuitem', { name: 'Move to' })).toHaveFocus());
    await waitFor(() => expect(tip()).toBeNull());
  });

  it('works the same in a submenu, whose own region says it, and Escape then returns to the parent item', async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();
    render(<Actions onAction={onAction} />);
    await user.click(screen.getByRole('button', { name: 'Actions' }));
    await user.keyboard('{ArrowUp}{ArrowRight}');
    const layer = await screen.findByRole('menuitem', { name: 'Another layer' });
    await waitFor(() => expect(layer).toHaveFocus());
    await user.keyboard('{ArrowDown}{Enter}');
    const group = screen.getByRole('menuitem', { name: 'A group' });
    expect(tip()).toHaveTextContent('Nothing is grouped yet');
    expect(regionIn(group.closest('[role="menu"]') as HTMLElement)).toHaveTextContent('Nothing is grouped yet');
    expect(regionIn(screen.getByRole('menu', { name: 'Actions' }))).toBeEmptyDOMElement();
    await user.keyboard('{Escape}');
    await waitFor(() => expect(tip()).toBeNull());
    expect(group).toHaveFocus();
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.getByRole('menuitem', { name: 'Move to' })).toHaveFocus());
    expect(screen.getByRole('menu', { name: 'Actions' })).toBeInTheDocument();
    expect(onAction).not.toHaveBeenCalled();
  });

  it('in a menu bar\'s menu, says why and keeps the menu', async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();
    render(
      <MenuBar label="Application">
        <MenuBarMenu id="edit" label="Edit" onAction={onAction}>
          <MenuItem id="undo" shortcut="Ctrl+Z" unavailable reason="Nothing to undo">Undo</MenuItem>
          <MenuItem id="find">Find</MenuItem>
        </MenuBarMenu>
      </MenuBar>,
    );
    await user.tab();
    await user.keyboard('{Enter}');
    const undo = await screen.findByRole('menuitem', { name: 'Undo' });
    await waitFor(() => expect(undo).toHaveFocus());
    await user.keyboard('{Enter}');
    expect(tip()).toHaveTextContent('Nothing to undo');
    expect(regionIn(screen.getByRole('menu', { name: 'Edit' }))).toHaveTextContent('Nothing to undo');
    await user.keyboard('{Escape}');
    expect(screen.getByRole('menu', { name: 'Edit' })).toBeInTheDocument();
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.getByRole('menuitem', { name: 'Edit' })).toHaveFocus());
    expect(onAction).not.toHaveBeenCalled();
  });

  it('keeps a standing note as it is, and with a reason too the note shows and both describe the item', async () => {
    const user = userEvent.setup();
    render(
      <Menu label="Actions" trigger={<Button>Actions</Button>}>
        <MenuItem id="save" unavailable note="Saved 2 minutes ago" reason="Nothing has changed">Save</MenuItem>
        <MenuItem id="delete" disabled note="The ego vehicle cannot be deleted">Delete</MenuItem>
        <MenuItem id="detach" unavailable reason="It has no template" help="Later changes will not reach it.">Detach</MenuItem>
      </Menu>,
    );
    await user.click(screen.getByRole('button', { name: 'Actions' }));
    const save = screen.getByRole('menuitem', { name: 'Save' });
    expect(save.querySelector('.datum-menu-item-note')).toHaveTextContent('Saved 2 minutes ago');
    expect(save).toHaveAccessibleDescription('Saved 2 minutes ago Nothing has changed');
    expect(screen.getByRole('menuitem', { name: 'Delete' })).toHaveAccessibleDescription('The ego vehicle cannot be deleted');
    // With a help as well, the reason wins: it is what there is to say about a command that cannot run.
    const detach = screen.getByRole('menuitem', { name: 'Detach' });
    expect(detach).toHaveAccessibleDescription('It has no template');
    expect(detach.querySelector('.datum-menu-item-help')).toBeNull();
  });
});
