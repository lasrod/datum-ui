import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Button, DatumRoot, Menu, MenuBar, MenuBarMenu, MenuItem, MenuSection, Submenu } from '../../index';

describe('Menu', () => {
  function Demo({ onAction }: { onAction?: (id: string) => void }) {
    return (
      <Menu label="View" onAction={onAction} trigger={<Button>View</Button>}>
        <MenuItem id="one">One</MenuItem>
        <MenuItem id="two" disabled>Two</MenuItem>
        <MenuItem id="three">Three</MenuItem>
      </Menu>
    );
  }

  // The menu button's chevron and open surface are drawn from these attributes alone (decisions/0070).
  it('gives its trigger aria-haspopup for a menu, and aria-expanded that follows it', async () => {
    const user = userEvent.setup();
    render(<Demo />);
    const trigger = screen.getByRole('button', { name: 'View' });
    expect(trigger).toHaveAttribute('aria-haspopup', 'true');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await user.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
  });

  it('opens from the keyboard, skips disabled items and returns focus on Escape', async () => {
    const user = userEvent.setup();
    render(<Demo />);
    const trigger = screen.getByRole('button', { name: 'View' });
    await user.tab();
    await user.keyboard('{Enter}');
    expect(screen.getByRole('menu', { name: 'View' })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('menuitem', { name: 'One' })).toHaveFocus());
    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('menuitem', { name: 'Three' })).toHaveFocus();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    await waitFor(() => expect(trigger).toHaveFocus());
  });

  it('reports the chosen item and closes', async () => {
    const user = userEvent.setup();
    const chosen: string[] = [];
    render(<Demo onAction={(id) => chosen.push(id)} />);
    await user.click(screen.getByRole('button', { name: 'View' }));
    await user.click(screen.getByRole('menuitem', { name: 'Three' }));
    expect(chosen).toEqual(['three']);
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('exposes options as checkbox and radio items with their state', async () => {
    const user = userEvent.setup();
    render(
      <Menu label="Layout" trigger={<Button>Layout</Button>}>
        <MenuSection title="Panels" selection="multiple" selected={['a']}><MenuItem id="a">A</MenuItem><MenuItem id="b">B</MenuItem></MenuSection>
        <MenuSection title="Sizes" selection="single" selected={['c']}><MenuItem id="c">C</MenuItem></MenuSection>
      </Menu>,
    );
    await user.click(screen.getByRole('button', { name: 'Layout' }));
    expect(screen.getByRole('menuitemcheckbox', { name: 'A' })).toBeChecked();
    expect(screen.getByRole('menuitemcheckbox', { name: 'B' })).not.toBeChecked();
    expect(screen.getByRole('menuitemradio', { name: 'C' })).toBeChecked();
  });

  it('carries the theme of the root that opened it into the portal', async () => {
    const user = userEvent.setup();
    render(
      <DatumRoot theme="light" density="touch" lang="ja">
        <Menu label="View" trigger={<Button>View</Button>}><MenuItem id="one">One</MenuItem></Menu>
      </DatumRoot>,
    );
    await user.click(screen.getByRole('button', { name: 'View' }));
    const surface = screen.getByRole('menu').closest('.datum-popover')!;
    expect(surface).toHaveAttribute('data-datum-theme', 'light');
    expect(surface).toHaveAttribute('data-datum-density', 'touch');
    expect(surface).toHaveAttribute('lang', 'ja');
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
    // Emptied, then filled, so the same words are said again (#411).
    expect(region).toBeEmptyDOMElement();
    await waitFor(() => expect(region).toHaveTextContent(EMPTY));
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

  it('takes a note in elements, so its words can have a language of their own, drawn and in the description', async () => {
    const user = userEvent.setup();
    render(
      <Menu label="Problems" trigger={<Button>Problems</Button>}>
        <MenuItem id="hide" note={<>Rule 3: <span lang="ja" id="own">証拠がありません</span></>}>Hide</MenuItem>
        <MenuItem id="save" unavailable note={<span lang="ja">保存済み</span>} reason="Nothing has changed">Save</MenuItem>
      </Menu>,
    );
    await user.click(screen.getByRole('button', { name: 'Problems' }));
    const hide = screen.getByRole('menuitem', { name: 'Hide' });
    expect(hide).toHaveAccessibleDescription('Rule 3: 証拠がありません');
    const note = hide.querySelector('.datum-menu-item-note')!;
    // Drawn, as a plain note is: no text of the item, so no checker counts it in the visible name (#315).
    expect(note).toHaveTextContent('');
    expect(note).not.toHaveAttribute('data-text');
    expect([...note.querySelectorAll('[data-text]')].map((node) => [node.getAttribute('data-text'), node.closest('[lang]')?.getAttribute('lang') ?? null]))
      .toEqual([['Rule 3: ', null], ['証拠がありません', 'ja']]);
    expect(hide.querySelectorAll('#own')).toHaveLength(1);
    expect(hide.querySelector('.datum-visually-hidden [lang="ja"]')).toHaveTextContent('証拠がありません');
    expect(screen.getByRole('menuitem', { name: 'Save' })).toHaveAccessibleDescription('保存済み Nothing has changed');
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
    // The note is drawn from data-text, not text in the item, so a checker does not count it in the visible name (#315).
    const saveNote = save.querySelector('.datum-menu-item-note');
    expect(saveNote).toHaveAttribute('data-text', 'Saved 2 minutes ago');
    expect(saveNote).toHaveAttribute('aria-hidden', 'true');
    expect(saveNote).toBeEmptyDOMElement();
    expect(save).toHaveAccessibleDescription('Saved 2 minutes ago Nothing has changed');
    expect(screen.getByRole('menuitem', { name: 'Delete' })).toHaveAccessibleDescription('The ego vehicle cannot be deleted');
    // With a help as well, the reason wins: it is what there is to say about a command that cannot run.
    const detach = screen.getByRole('menuitem', { name: 'Detach' });
    expect(detach).toHaveAccessibleDescription('It has no template');
    expect(detach.querySelector('.datum-menu-item-help')).toBeNull();
  });
});

describe('MenuItem with a mnemonic (#333)', () => {
  function Demo({ onAction }: { onAction?: (id: string) => void }) {
    return (
      <Menu label="ファイル" onAction={onAction} trigger={<Button>ファイル</Button>}>
        <MenuItem id="new" mnemonic="N">新規…</MenuItem>
        <MenuItem id="open" mnemonic="o">開く…</MenuItem>
        <MenuItem id="close" mnemonic="C" disabled>閉じる</MenuItem>
        <MenuItem id="copy" mnemonic="C">コピー</MenuItem>
        <MenuItem id="clear" mnemonic="C" unavailable reason="Nothing is selected">クリア</MenuItem>
        <MenuItem id="rename">Rename</MenuItem>
        <MenuItem id="print" mnemonic="P">Print…</MenuItem>
        <Submenu id="export" label="エクスポート" mnemonic="E"><MenuItem id="pdf">PDF…</MenuItem></Submenu>
      </Menu>
    );
  }
  const item = (name: string) => screen.getByRole('menuitem', { name });
  const opened = async (onAction?: (id: string) => void) => {
    const user = userEvent.setup();
    render(<Demo onAction={onAction} />);
    await user.click(screen.getByRole('button', { name: 'ファイル' }));
    await waitFor(() => expect(screen.getByRole('menu', { name: 'ファイル' })).toBeInTheDocument());
    return user;
  };

  it('draws "(O)" after a label that does not start with it, hidden, and keeps the name to the label', async () => {
    await opened();
    const open = item('開く…');
    expect(open).toHaveAttribute('data-mnemonic', 'O');
    const mark = open.querySelector('.datum-menu-mnemonic');
    expect(mark).toHaveAttribute('data-key', 'O');
    expect(mark).toHaveAttribute('aria-hidden', 'true');
    expect(mark).toBeEmptyDOMElement();
    // After the whole label, outside the element that names the item.
    expect(mark?.previousElementSibling).toHaveTextContent('開く…');
    // A label that starts with its letter draws nothing more: "Print…", not "Print…(P)".
    expect(item('Print…').querySelector('.datum-menu-mnemonic')).toBeNull();
    expect(item('エクスポート').querySelector('.datum-menu-mnemonic')).toHaveAttribute('data-key', 'E');
    // No aria-keyshortcuts: the key works only while the menu is open, as typeahead does.
    expect(open).not.toHaveAttribute('aria-keyshortcuts');
  });

  it('moves the focus by the physical key and runs nothing; Enter runs it', async () => {
    const chosen: string[] = [];
    const user = await opened((id) => chosen.push(id));
    await user.keyboard('o');
    expect(item('開く…')).toHaveFocus();
    expect(chosen).toEqual([]);
    expect(screen.getByRole('menu')).toBeInTheDocument();
    // Another layout: the key in the place of O types щ, and its code is still KeyO.
    await user.keyboard('n');
    expect(item('新規…')).toHaveFocus();
    fireEvent.keyDown(document.activeElement!, { key: 'щ', code: 'KeyO' });
    expect(item('開く…')).toHaveFocus();
    // A submenu's item is reached as well, and its submenu stays closed.
    await user.keyboard('e');
    expect(item('エクスポート')).toHaveFocus();
    expect(screen.queryByRole('menuitem', { name: 'PDF…' })).not.toBeInTheDocument();
    await user.keyboard('o{Enter}');
    expect(chosen).toEqual(['open']);
  });

  it('cycles through the items that share a key, skipping a disabled one and reaching an unavailable one', async () => {
    const user = await opened();
    await user.keyboard('c');
    expect(item('コピー')).toHaveFocus();
    await user.keyboard('c');
    expect(item('クリア')).toHaveFocus();
    await user.keyboard('c');
    expect(item('コピー')).toHaveFocus();
  });

  it('ignores the key with Ctrl, Alt or Meta, and while an input method composes', async () => {
    const user = await opened();
    await user.keyboard('n');
    expect(item('新規…')).toHaveFocus();
    await user.keyboard('{Control>}o{/Control}{Alt>}o{/Alt}{Meta>}o{/Meta}');
    expect(item('新規…')).toHaveFocus();
    fireEvent.keyDown(document.activeElement!, { key: 'Process', code: 'KeyO', keyCode: 229 });
    expect(item('新規…')).toHaveFocus();
    fireEvent.keyDown(document.activeElement!, { key: 'o', code: 'KeyO', isComposing: true });
    expect(item('新規…')).toHaveFocus();
    // Shift is not a modifier here, as typeahead allows it.
    await user.keyboard('{Shift>}o{/Shift}');
    expect(item('開く…')).toHaveFocus();
  });

  it('leaves a key no item has to typeahead, which still reaches a label by its first letter', async () => {
    const user = await opened();
    await user.keyboard('r');
    expect(item('Rename')).toHaveFocus();
    // P is Print's mnemonic: the key goes to Print, which typeahead also would.
    await user.keyboard('p');
    expect(item('Print…')).toHaveFocus();
    // A key that is neither moves nothing.
    await user.keyboard('z');
    expect(item('Print…')).toHaveFocus();
  });
});

describe('MenuItem with a count (#428)', () => {
  it('has the count at its end and in its name, not in its label, and typeahead leaves it out', async () => {
    const user = userEvent.setup();
    render(
      <Menu label="Kinds" trigger={<Button>Kinds</Button>}>
        <MenuSection title="Kind" selection="multiple" selected={['goal']} onSelectionChange={() => {}}>
          <MenuItem id="goal" count={14}>Goal</MenuItem>
          <MenuItem id="context" count={0}>Context</MenuItem>
          <MenuItem id="solution">Solution</MenuItem>
        </MenuSection>
        <MenuItem id="all" count="1,204" shortcut="Ctrl+A" unavailable reason="Every kind is shown">All</MenuItem>
      </Menu>,
    );
    await user.click(screen.getByRole('button', { name: 'Kinds' }));
    const goal = screen.getByRole('menuitemcheckbox', { name: 'Goal 14' });
    expect(goal.querySelector('.datum-menu-item-label')).toHaveTextContent(/^Goal$/);
    expect(goal.lastElementChild).toHaveClass('datum-menu-item-count');
    expect(screen.getByRole('menuitemcheckbox', { name: 'Context 0' })).toBeInTheDocument();
    expect(screen.getByRole('menuitemcheckbox', { name: 'Solution' }).querySelector('.datum-menu-item-count')).toBeNull();
    const all = screen.getByRole('menuitem', { name: 'All 1,204' });
    expect(all).toHaveAttribute('aria-disabled', 'true');
    expect(all).toHaveAttribute('aria-keyshortcuts', 'Control+A');
    expect(all).toHaveAccessibleDescription('Every kind is shown Ctrl+A');
    await user.keyboard('1');
    expect(all).not.toHaveFocus();
    await user.keyboard('s');
    await waitFor(() => expect(screen.getByRole('menuitemcheckbox', { name: 'Solution' })).toHaveFocus());
  });
});

describe('Submenu, unavailable with a reason (#428)', () => {
  const WHY = 'Select an element first';
  const tip = () => document.querySelector('.datum-tooltip');
  const region = (name: string) => screen.getByRole('menu', { name }).parentElement!.querySelector(':scope > [role="status"]')!;
  function Filters({ unavailable = true, onAction }: { unavailable?: boolean; onAction?: (id: string) => void }) {
    return (
      <Menu label="Filters" onAction={onAction} trigger={<Button>Filters</Button>}>
        <MenuItem id="kind">Kind</MenuItem>
        <Submenu id="under" label="Under" unavailable={unavailable} reason={WHY}>
          <MenuItem id="g1">G1</MenuItem>
        </Submenu>
      </Menu>
    );
  }
  const under = () => screen.getByRole('menuitem', { name: 'Under' });

  it('keeps its place and its mark, and its reason is its description', async () => {
    const user = userEvent.setup();
    render(<Filters />);
    await user.click(screen.getByRole('button', { name: 'Filters' }));
    expect(under()).toHaveAttribute('aria-disabled', 'true');
    expect(under()).toHaveAttribute('aria-haspopup', 'menu');
    expect(under()).toHaveAttribute('aria-expanded', 'false');
    expect(under()).toHaveAccessibleDescription(WHY);
    await user.keyboard('{ArrowDown}{ArrowDown}');
    await waitFor(() => expect(under()).toHaveFocus());
    await waitFor(() => expect(tip()).toHaveTextContent(WHY));
    expect(region('Filters')).toBeEmptyDOMElement();
  });

  it.each([['Enter', '{Enter}'], ['Space', ' '], ['the arrow key that opens a submenu', '{ArrowRight}']])('on %s says why at once, opens nothing and keeps the menu', async (_, key) => {
    const user = userEvent.setup();
    const onAction = vi.fn();
    render(<Filters onAction={onAction} />);
    await user.click(screen.getByRole('button', { name: 'Filters' }));
    await user.keyboard('{ArrowDown}{ArrowDown}');
    await user.keyboard(key);
    expect(tip()).toHaveTextContent(WHY);
    expect(region('Filters')).toHaveTextContent(WHY);
    expect(screen.getAllByRole('menu')).toHaveLength(1);
    expect(under()).toHaveFocus();
    expect(onAction).not.toHaveBeenCalled();
    await user.keyboard('{Escape}');
    await waitFor(() => expect(tip()).toBeNull());
    expect(screen.getByRole('menu', { name: 'Filters' })).toBeInTheDocument();
  });

  it('opens nothing on a click or a hover longer than a submenu waits', async () => {
    const user = userEvent.setup();
    render(<Filters />);
    await user.click(screen.getByRole('button', { name: 'Filters' }));
    await user.hover(under());
    await waitFor(() => expect(tip()).toHaveTextContent(WHY));
    expect(screen.getAllByRole('menu')).toHaveLength(1);
    await user.click(under());
    expect(region('Filters')).toHaveTextContent(WHY);
    expect(screen.getAllByRole('menu')).toHaveLength(1);
  });

  it('changes while its menu is open: the focus stays on it, and an open submenu closes', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<Filters />);
    await user.click(screen.getByRole('button', { name: 'Filters' }));
    await user.keyboard('{ArrowDown}{ArrowDown}');
    await waitFor(() => expect(under()).toHaveFocus());
    rerender(<Filters unavailable={false} />);
    await waitFor(() => expect(under()).toHaveFocus());
    expect(under()).not.toHaveAttribute('aria-disabled');
    await user.keyboard('{ArrowRight}');
    await waitFor(() => expect(screen.getByRole('menuitem', { name: 'G1' })).toHaveFocus());
    rerender(<Filters />);
    await waitFor(() => expect(screen.queryByRole('menuitem', { name: 'G1' })).toBeNull());
    await waitFor(() => expect(under()).toHaveFocus());
  });

  it('in a section with a selection is no option, and choosing it changes no selection', async () => {
    const user = userEvent.setup();
    const onSelectionChange = vi.fn();
    render(
      <Menu label="Filters" trigger={<Button>Filters</Button>}>
        <MenuSection title="Kind" selection="multiple" selected={['goal']} onSelectionChange={onSelectionChange}>
          <MenuItem id="goal">Goal</MenuItem>
          <Submenu id="under" label="Under" unavailable reason={WHY}><MenuItem id="g1">G1</MenuItem></Submenu>
        </MenuSection>
      </Menu>,
    );
    await user.click(screen.getByRole('button', { name: 'Filters' }));
    expect(under()).not.toHaveAttribute('aria-checked');
    await user.click(under());
    expect(region('Filters')).toHaveTextContent(WHY);
    await user.keyboard('{Enter}');
    await user.keyboard(' ');
    expect(onSelectionChange).not.toHaveBeenCalled();
    expect(screen.getAllByRole('menu')).toHaveLength(1);
  });

  it('takes the focus from a submenu two deep, and opens again once it is available, after another has', async () => {
    const user = userEvent.setup();
    const Deep = ({ unavailable }: { unavailable: boolean }) => (
      <Menu label="Filters" trigger={<Button>Filters</Button>}>
        <Submenu id="under" label="Under" unavailable={unavailable} reason={WHY}>
          <Submenu id="more" label="More"><MenuItem id="deep">Deep</MenuItem></Submenu>
        </Submenu>
        <Submenu id="other" label="Other"><MenuItem id="o1">O1</MenuItem></Submenu>
      </Menu>
    );
    const { rerender } = render(<Deep unavailable={false} />);
    await user.click(screen.getByRole('button', { name: 'Filters' }));
    await user.keyboard('{ArrowDown}{ArrowRight}');
    await waitFor(() => expect(screen.getByRole('menuitem', { name: 'More' })).toHaveFocus());
    await user.keyboard('{ArrowRight}');
    await waitFor(() => expect(screen.getByRole('menuitem', { name: 'Deep' })).toHaveFocus());
    rerender(<Deep unavailable />);
    await waitFor(() => expect(screen.getAllByRole('menu')).toHaveLength(1));
    await waitFor(() => expect(under()).toHaveFocus());
    rerender(<Deep unavailable={false} />);
    await user.keyboard('{ArrowDown}{ArrowRight}');
    await waitFor(() => expect(screen.getByRole('menuitem', { name: 'O1' })).toHaveFocus());
    await user.keyboard('{ArrowLeft}');
    await waitFor(() => expect(screen.getByRole('menuitem', { name: 'Other' })).toHaveFocus());
    await user.keyboard('{ArrowUp}{ArrowRight}');
    await waitFor(() => expect(screen.getByRole('menuitem', { name: 'More' })).toHaveFocus());
  });

  it.each([['with a reason', WHY], ['with none', undefined]])('in a menu bar, → on one %s does not move to the next menu', async (_, reason) => {
    const user = userEvent.setup();
    render(
      <MenuBar label="Application">
        <MenuBarMenu id="edit" label="Edit"><Submenu id="under" label="Under" unavailable reason={reason}><MenuItem id="g1">G1</MenuItem></Submenu></MenuBarMenu>
        <MenuBarMenu id="view" label="View"><MenuItem id="reset">Reset</MenuItem></MenuBarMenu>
      </MenuBar>,
    );
    await user.tab();
    await user.keyboard('{Enter}');
    await waitFor(() => expect(under()).toHaveFocus());
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('menu', { name: 'Edit' })).toBeInTheDocument();
    expect(screen.queryByRole('menu', { name: 'View' })).toBeNull();
    expect(screen.queryByRole('menuitem', { name: 'G1' })).toBeNull();
  });

  it('in a menu bar, → on it says why and does not move to the next menu', async () => {
    const user = userEvent.setup();
    render(
      <MenuBar label="Application">
        <MenuBarMenu id="edit" label="Edit"><Submenu id="under" label="Under" unavailable reason={WHY}><MenuItem id="g1">G1</MenuItem></Submenu></MenuBarMenu>
        <MenuBarMenu id="view" label="View"><MenuItem id="reset">Reset</MenuItem></MenuBarMenu>
      </MenuBar>,
    );
    await user.tab();
    await user.keyboard('{Enter}');
    await waitFor(() => expect(under()).toHaveFocus());
    await user.keyboard('{ArrowRight}');
    expect(tip()).toHaveTextContent(WHY);
    expect(screen.getByRole('menu', { name: 'Edit' })).toBeInTheDocument();
    expect(screen.queryByRole('menu', { name: 'View' })).toBeNull();
  });
});
