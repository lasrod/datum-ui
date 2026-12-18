import { useState } from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import {
  ContextMenu, DatumRoot, ListBox, MenuItem, MenuSection, MenuSeparator, Submenu, Tree, useContextMenu,
  type ContextMenuPosition, type ContextMenuRequest, type TreeNode,
} from '../../index';

const LEAF = 'A Solution is a leaf: nothing goes under it.';

/**
 * A diagram canvas with no DOM node per item, as Assurance Forge's is: right-clicking it, or the
 * menu key while it has focus, lists what can be added. Plain demonstration commands.
 */
function Diagram({ onAction, onOpen, keyboardPosition = () => ({ x: 120, y: 80 }), inside = false }: {
  onAction?: (id: string) => void;
  onOpen?: (request: ContextMenuRequest) => boolean | void;
  keyboardPosition?: ((element: HTMLElement) => ContextMenuPosition | null) | null;
  /** Render the menu inside the element it belongs to, which the docs advise against. */
  inside?: boolean;
}) {
  const menu = useContextMenu({ keyboardPosition: keyboardPosition ?? undefined, onOpen });
  const items = (
    <ContextMenu label="Goal G3" {...menu.menuProps} onAction={onAction}>
      <MenuSection title="Add">
        <MenuItem id="goal">Add Goal</MenuItem>
        <MenuItem id="strategy">Add Strategy</MenuItem>
        <MenuItem id="solution" unavailable reason={LEAF}>Add Solution</MenuItem>
        <MenuItem id="justification" disabled note="Only a strategy or a goal takes one.">Add Justification</MenuItem>
        <MenuItem id="context">Add Context</MenuItem>
      </MenuSection>
      <MenuSeparator />
      <Submenu id="more" label="More">
        <MenuItem id="copy">Copy identifier</MenuItem>
      </Submenu>
      <MenuItem id="delete" danger>Delete</MenuItem>
    </ContextMenu>
  );
  return (
    <>
      <button type="button">Before</button>
      {inside ? (
        <div tabIndex={0} aria-label="Diagram" role="application" {...menu.triggerProps}>{items}</div>
      ) : (
        <>
          <canvas tabIndex={0} aria-label="Diagram" {...menu.triggerProps} />
          {items}
        </>
      )}
    </>
  );
}

// An open menu hides the rest of the page from assistive technology.
const canvas = () => screen.getByLabelText('Diagram', { selector: 'canvas, [role=application]' });
const menu = () => screen.queryByRole('menu', { name: 'Goal G3' });
const item = (name: string) => screen.getByRole('menuitem', { name });
/** Past the two frames in which a scroll is still the opening input's own. */
const settled = () => new Promise((done) => setTimeout(done, 80));

describe('ContextMenu', () => {
  it('opens at the pointer on a contextmenu event, in place of the browser\'s menu, on the menu itself', async () => {
    const onOpen = vi.fn();
    render(<Diagram onOpen={onOpen} />);
    const target = canvas();
    const shown = fireEvent.contextMenu(target, { clientX: 40, clientY: 60 });
    expect(shown).toBe(false);
    expect(menu()).toBeInTheDocument();
    expect(onOpen).toHaveBeenCalledWith(expect.objectContaining({ x: 40, y: 60, source: 'pointer', element: target, target }));
    await waitFor(() => expect(menu()).toHaveFocus());
    // Where it lands is checked in a real browser (interact.mjs): jsdom has no layout.
    expect(menu()!.closest('.datum-popover')).toHaveAttribute('data-kind', 'menu');
  });

  it('moves with the arrow keys and typeahead, skips a disabled item, and Escape returns focus to the element', async () => {
    const user = userEvent.setup();
    render(<Diagram />);
    // Focus was on the page, not the canvas: opening focuses the canvas, so Escape returns there.
    fireEvent.contextMenu(canvas(), { clientX: 40, clientY: 60 });
    await waitFor(() => expect(menu()).toHaveFocus());
    await user.keyboard('{ArrowDown}');
    expect(item('Add Goal')).toHaveFocus();
    await user.keyboard('{ArrowDown}{ArrowDown}');
    expect(item('Add Solution')).toHaveFocus();
    await user.keyboard('{ArrowDown}');
    expect(item('Add Context')).toHaveFocus();
    await user.keyboard('d');
    expect(item('Delete')).toHaveFocus();
    await user.keyboard('{Escape}');
    expect(menu()).not.toBeInTheDocument();
    await waitFor(() => expect(canvas()).toHaveFocus());
  });

  it('opens from Shift+F10 and the context-menu key at the point the product gives, on the first item', async () => {
    const user = userEvent.setup();
    const onOpen = vi.fn();
    const keyboardPosition = vi.fn(() => ({ x: 120, y: 80 }));
    render(<Diagram onOpen={onOpen} keyboardPosition={keyboardPosition} />);
    await user.tab();
    await user.tab();
    expect(canvas()).toHaveFocus();
    await user.keyboard('{Shift>}{F10}{/Shift}');
    expect(keyboardPosition).toHaveBeenCalledWith(canvas());
    expect(onOpen).toHaveBeenLastCalledWith(expect.objectContaining({ x: 120, y: 80, source: 'keyboard' }));
    await waitFor(() => expect(item('Add Goal')).toHaveFocus());
    await user.keyboard('{Escape}');
    await waitFor(() => expect(canvas()).toHaveFocus());

    await user.keyboard('{ContextMenu}');
    await waitFor(() => expect(item('Add Goal')).toHaveFocus());
    expect(onOpen).toHaveBeenCalledTimes(2);
  });

  it('chooses with Enter, reports the id, closes and returns focus', async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();
    render(<Diagram onAction={onAction} />);
    canvas().focus();
    await user.keyboard('{Shift>}{F10}{/Shift}');
    await waitFor(() => expect(item('Add Goal')).toHaveFocus());
    await user.keyboard('{ArrowDown}{Enter}');
    // With the point it opened at, as a rectangle: a consequence of the command is anchored there (0036).
    expect(onAction).toHaveBeenCalledWith('strategy', expect.objectContaining({ width: 0, height: 0 }));
    expect(menu()).not.toBeInTheDocument();
    await waitFor(() => expect(canvas()).toHaveFocus());
  });

  it('keeps an unavailable item in reach, described by its reason, and choosing it says why beside the menu and nothing else', async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();
    render(<Diagram onAction={onAction} />);
    fireEvent.contextMenu(canvas(), { clientX: 40, clientY: 60 });
    const solution = item('Add Solution');
    expect(solution).toHaveAttribute('aria-disabled', 'true');
    // No standing line: the menu is as narrow and its rows as even as without a reason.
    expect(solution.querySelector('.datum-menu-item-note')).toBeNull();
    expect(solution).toHaveAccessibleDescription(LEAF);
    const region = menu()!.parentElement!.querySelector(':scope > [role="status"]')!;
    expect(region).toBeEmptyDOMElement();
    await user.click(solution);
    expect(document.querySelector('.datum-tooltip')).toHaveTextContent(LEAF);
    expect(region).toHaveTextContent(LEAF);
    expect(onAction).not.toHaveBeenCalled();
    expect(menu()).toBeInTheDocument();
    // The first Escape is the reason's; the next closes the menu and returns focus.
    await user.keyboard('{Escape}');
    await waitFor(() => expect(document.querySelector('.datum-tooltip')).toBeNull());
    expect(menu()).toBeInTheDocument();
    await user.keyboard('{Escape}');
    await waitFor(() => expect(menu()).not.toBeInTheDocument());

    // A disabled item is skipped by the keys, but still says why, in a standing note.
    fireEvent.contextMenu(canvas(), { clientX: 40, clientY: 60 });
    const justification = item('Add Justification');
    expect(justification).toHaveAttribute('aria-disabled', 'true');
    expect(justification).toHaveTextContent('Only a strategy or a goal takes one.');
    expect(justification).toHaveAccessibleDescription('Only a strategy or a goal takes one.');
  });

  it('opens a submenu and reports a choice from it', async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();
    render(<Diagram onAction={onAction} />);
    canvas().focus();
    await user.keyboard('{Shift>}{F10}{/Shift}');
    await waitFor(() => expect(item('Add Goal')).toHaveFocus());
    await user.keyboard('{End}{ArrowUp}{ArrowRight}');
    await waitFor(() => expect(item('Copy identifier')).toHaveFocus());
    await user.keyboard('{Enter}');
    expect(onAction).toHaveBeenCalledWith('copy', expect.objectContaining({ width: 0, height: 0 }));
    await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument());
    await waitFor(() => expect(canvas()).toHaveFocus());
  });

  it.each([
    ['a click outside', async () => { await userEvent.setup().click(screen.getByRole('button', { name: 'Before', hidden: true })); }],
    ['a scroll', () => { fireEvent.scroll(document); }],
    ['a scroll of a container', () => { fireEvent.scroll(canvas().parentElement!); }],
    ['a wheel over the canvas', () => { fireEvent.wheel(canvas()); }],
    ['a window blur', () => { fireEvent.blur(window); }],
    ['a right press elsewhere', () => { fireEvent.mouseDown(screen.getByRole('button', { name: 'Before', hidden: true }), { button: 2 }); }],
  ])('closes on %s', async (_, act) => {
    render(<Diagram />);
    fireEvent.contextMenu(canvas(), { clientX: 40, clientY: 60 });
    expect(menu()).toBeInTheDocument();
    await settled();
    await act();
    await waitFor(() => expect(menu()).not.toBeInTheDocument());
  });

  it('stays open for a scroll of a container that does not hold what it was opened on (#48)', async () => {
    render(<><Diagram /><div data-testid="navigator" style={{ overflow: 'auto' }}><p>Row</p></div></>);
    fireEvent.contextMenu(canvas(), { clientX: 40, clientY: 60 });
    await settled();
    fireEvent.scroll(screen.getByTestId('navigator'));
    await settled();
    expect(menu()).toBeInTheDocument();
    fireEvent.scroll(canvas().parentElement!);
    await waitFor(() => expect(menu()).not.toBeInTheDocument());
  });

  it('stays open for a scroll the opening caused, in the frames after it', async () => {
    render(<Diagram />);
    fireEvent.contextMenu(canvas(), { clientX: 40, clientY: 60 });
    fireEvent.scroll(canvas().parentElement!);
    await settled();
    expect(menu()).toBeInTheDocument();
  });

  it('closes on any scroll outside it when opened at a point with no element', async () => {
    function At() {
      const at = useContextMenu();
      return (
        <>
          <button type="button" onClick={() => at.openAt({ x: 10, y: 10 })}>More</button>
          <div data-testid="elsewhere" />
          <ContextMenu label="Goal G3" {...at.menuProps}><MenuItem id="goal">Add Goal</MenuItem></ContextMenu>
        </>
      );
    }
    render(<At />);
    fireEvent.click(screen.getByRole('button', { name: 'More' }));
    await waitFor(() => expect(menu()).toBeInTheDocument());
    await settled();
    fireEvent.scroll(screen.getByTestId('elsewhere'));
    await waitFor(() => expect(menu()).not.toBeInTheDocument());
  });

  it('stays open for a scroll or a wheel inside it', async () => {
    render(<Diagram />);
    fireEvent.contextMenu(canvas(), { clientX: 40, clientY: 60 });
    fireEvent.scroll(menu()!);
    fireEvent.wheel(item('Add Goal'));
    await new Promise((done) => setTimeout(done, 50));
    expect(menu()).toBeInTheDocument();
  });

  it('gives no browser menu and no second menu for a right click on itself', () => {
    const onOpen = vi.fn();
    render(<Diagram onOpen={onOpen} />);
    fireEvent.contextMenu(canvas(), { clientX: 40, clientY: 60 });
    expect(fireEvent.contextMenu(item('Add Goal'))).toBe(false);
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(menu()).toBeInTheDocument();
  });

  it('opens again where a new right click lands', async () => {
    const onOpen = vi.fn();
    render(<Diagram onOpen={onOpen} />);
    fireEvent.contextMenu(canvas(), { clientX: 40, clientY: 60 });
    fireEvent.mouseDown(canvas(), { button: 2 });
    await waitFor(() => expect(menu()).not.toBeInTheDocument());
    fireEvent.contextMenu(canvas(), { clientX: 200, clientY: 90 });
    expect(onOpen).toHaveBeenLastCalledWith(expect.objectContaining({ x: 200, y: 90 }));
    expect(menu()).toBeInTheDocument();
  });

  it('stays closed when the product declines, and leaves the browser its menu', () => {
    render(<Diagram onOpen={() => false} />);
    expect(fireEvent.contextMenu(canvas(), { clientX: 40, clientY: 60 })).toBe(true);
    expect(menu()).not.toBeInTheDocument();
  });

  it('takes the contextmenu event that follows the key as the key, and does not move the menu', async () => {
    const user = userEvent.setup();
    const onOpen = vi.fn();
    render(<Diagram onOpen={onOpen} />);
    canvas().focus();
    await user.keyboard('{Shift>}{F10}{/Shift}');
    await waitFor(() => expect(item('Add Goal')).toHaveFocus());
    expect(fireEvent.contextMenu(canvas(), { clientX: 5, clientY: 5 })).toBe(false);
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(item('Add Goal')).toHaveFocus();
  });

  it('opens from the keyboard below the active descendant when the product gives no point', async () => {
    const user = userEvent.setup();
    const onOpen = vi.fn();
    function Tree() {
      const tree = useContextMenu({ onOpen });
      return (
        <>
          <div role="tree" aria-label="Outline" tabIndex={0} aria-activedescendant="row-2" {...tree.triggerProps}>
            <div role="treeitem" id="row-1" aria-selected="false">G1</div>
            <div role="treeitem" id="row-2" aria-selected="true">G2</div>
          </div>
          <ContextMenu label="G2" {...tree.menuProps}><MenuItem id="goal">Add Goal</MenuItem></ContextMenu>
        </>
      );
    }
    render(<Tree />);
    const box = (left: number, top: number, right: number, bottom: number) =>
      ({ x: left, y: top, left, top, right, bottom, width: right - left, height: bottom - top, toJSON() {} }) as DOMRect;
    const tree = screen.getByRole('tree');
    vi.spyOn(tree, 'getBoundingClientRect').mockReturnValue(box(10, 10, 410, 300));
    vi.spyOn(document.getElementById('row-2')!, 'getBoundingClientRect').mockReturnValue(box(26, 42, 410, 66));
    tree.focus();
    await user.keyboard('{Shift>}{F10}{/Shift}');
    expect(onOpen).toHaveBeenCalledWith(expect.objectContaining({ x: 26, y: 66, source: 'keyboard' }));
    await waitFor(() => expect(screen.getByRole('menuitem', { name: 'Add Goal' })).toHaveFocus());
  });

  it('ignores the keys and events of a menu rendered inside its element', async () => {
    const user = userEvent.setup();
    const onOpen = vi.fn();
    render(<Diagram onOpen={onOpen} inside />);
    canvas().focus();
    await user.keyboard('{Shift>}{F10}{/Shift}');
    await waitFor(() => expect(item('Add Goal')).toHaveFocus());
    await user.keyboard('{Shift>}{F10}{/Shift}');
    fireEvent.contextMenu(item('Add Goal'));
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(item('Add Goal')).toHaveFocus();
  });

  it('carries the theme, density and language of its root', () => {
    render(<DatumRoot theme="light" density="touch" lang="ja"><Diagram /></DatumRoot>);
    fireEvent.contextMenu(canvas(), { clientX: 40, clientY: 60 });
    const surface = menu()!.closest('.datum-popover')!;
    expect(surface).toHaveAttribute('data-datum-theme', 'light');
    expect(surface).toHaveAttribute('data-datum-density', 'touch');
    expect(surface).toHaveAttribute('lang', 'ja');
  });

  it('shows a note that is an address whole, in mono, breaking anywhere, as the item\'s description (#123)', async () => {
    const address = `https://wiki.example.org/display/SAF/${'HIL-run-0412/'.repeat(20)}results`;
    function Evidence() {
      const menu = useContextMenu({ keyboardPosition: () => ({ x: 120, y: 80 }) });
      return (
        <>
          <canvas tabIndex={0} aria-label="Diagram" {...menu.triggerProps} />
          <ContextMenu label="Solution Sn2" {...menu.menuProps}>
            <MenuItem id="open" note={address} noteMono>Open evidence</MenuItem>
            <MenuItem id="plain" note="Only a strategy or a goal takes one.">Add Context</MenuItem>
            <MenuItem id="hide" icon={<svg aria-hidden="true" />} note="MULT-001 · 162 problems">Hide problems like this</MenuItem>
          </ContextMenu>
        </>
      );
    }
    const user = userEvent.setup();
    render(<Evidence />);
    screen.getByLabelText('Diagram').focus();
    await user.keyboard('{Shift>}{F10}{/Shift}');
    const open = await screen.findByRole('menuitem', { name: 'Open evidence' });
    await waitFor(() => expect(open).toHaveFocus());
    expect(open).toHaveAccessibleDescription(address);
    const note = open.querySelector('.datum-menu-item-note')!;
    expect(note).toHaveAttribute('data-text', address);
    expect(note).toBeEmptyDOMElement();
    expect(note).toHaveClass('datum-mono');
    expect(note).toHaveAttribute('data-break', 'anywhere');
    // A note in words is not an address.
    const plain = screen.getByRole('menuitem', { name: 'Add Context' }).querySelector('.datum-menu-item-note')!;
    expect(plain).not.toHaveClass('datum-mono');
    expect(plain).not.toHaveAttribute('data-break');
    // With an icon: named by its label alone, described by its note, and in the structure the CSS lays out
    // as two lines with the icon on the first (#281): the icon first, the note inside the label.
    const hide = screen.getByRole('menuitem', { name: 'Hide problems like this' });
    expect(hide).toHaveAccessibleDescription('MULT-001 · 162 problems');
    expect(hide.firstElementChild?.tagName.toLowerCase()).toBe('svg');
    expect(hide.querySelector(':scope > .datum-menu-item-label > .datum-menu-item-note')).not.toBeNull();
  });
});

/**
 * A list and a tree whose rows have a context menu, as a product wraps them: the trigger props on what
 * holds the list. Plain demonstration rows; the menu's command does nothing.
 */
function Rows() {
  const [entity, setEntity] = useState<string | null>('ego');
  const [step, setStep] = useState<string | null>('init');
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(() => new Set(['story']));
  const menu = useContextMenu();
  const nodes: TreeNode<string>[] = [
    { value: 'init', label: 'Init' },
    { value: 'story', label: 'Cut-in', children: [{ value: 'change', label: 'Change lane' }] },
  ];
  return (
    <>
      <div {...menu.triggerProps}>
        <h3>Entities</h3>
        <ListBox label="Entities" value={entity} onChange={setEntity} items={[
          { value: 'ego', label: 'Ego' },
          { value: 'ped', label: 'Pedestrian 3' },
          { value: 't1', label: 'Target 1' },
        ]} />
        <Tree label="Storyboard" nodes={nodes} selected={step} onSelect={setStep} expanded={expanded} onExpandedChange={setExpanded} />
      </div>
      <ContextMenu label="Row" {...menu.menuProps}><MenuItem id="delete">Delete</MenuItem></ContextMenu>
    </>
  );
}

const marked = () => Array.from(document.querySelectorAll('[data-context-target]'));

describe('useContextMenu marks the row it is open for (#252)', () => {
  it('marks the row under the pointer, not the selected one, and unmarks it when the menu closes', async () => {
    const user = userEvent.setup();
    render(<Rows />);
    const pedestrian = screen.getByRole('option', { name: 'Pedestrian 3' });
    fireEvent.contextMenu(pedestrian.firstElementChild!, { clientX: 40, clientY: 60 });
    await waitFor(() => expect(screen.getByRole('menu', { name: 'Row' })).toHaveFocus());
    expect(marked()).toEqual([pedestrian]);
    expect(pedestrian).toHaveAttribute('aria-selected', 'false');
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument());
    expect(marked()).toEqual([]);
  });

  it('moves the mark to the row a new right click lands on', async () => {
    render(<Rows />);
    // An open menu hides the rest of the page from assistive technology: find the rows first.
    const target = screen.getByRole('option', { name: 'Target 1' });
    fireEvent.contextMenu(screen.getByRole('option', { name: 'Pedestrian 3' }), { clientX: 40, clientY: 60 });
    fireEvent.contextMenu(target, { clientX: 40, clientY: 90 });
    await waitFor(() => expect(marked()).toEqual([target]));
  });

  it('marks the focused row for Shift+F10 and the context-menu key, a tree item as well as an option', async () => {
    const user = userEvent.setup();
    render(<Rows />);
    const target = screen.getByRole('option', { name: 'Target 1' });
    target.focus();
    await user.keyboard('{Shift>}{F10}{/Shift}');
    await waitFor(() => expect(screen.getByRole('menuitem', { name: 'Delete' })).toHaveFocus());
    expect(marked()).toEqual([target]);
    await user.keyboard('{Escape}');
    await waitFor(() => expect(target).toHaveFocus());
    expect(marked()).toEqual([]);

    const change = screen.getByRole('treeitem', { name: 'Change lane' });
    change.focus();
    await user.keyboard('{ContextMenu}');
    await waitFor(() => expect(screen.getByRole('menuitem', { name: 'Delete' })).toHaveFocus());
    expect(marked()).toEqual([change]);
    // A choice closes it, and the mark goes with it.
    await user.keyboard('{Enter}');
    await waitFor(() => expect(marked()).toEqual([]));
  });

  it('marks the selected row too, which then looks as it did, and the key marks the active descendant', async () => {
    const user = userEvent.setup();
    function Outline() {
      const menu = useContextMenu();
      return (
        <>
          <div role="tree" aria-label="Outline" tabIndex={0} aria-activedescendant="row-2" {...menu.triggerProps}>
            <div role="treeitem" id="row-1" aria-selected="false">G1</div>
            <div role="treeitem" id="row-2" aria-selected="true">G2</div>
          </div>
          <ContextMenu label="G2" {...menu.menuProps}><MenuItem id="goal">Add Goal</MenuItem></ContextMenu>
        </>
      );
    }
    render(<Outline />);
    screen.getByRole('tree').focus();
    await user.keyboard('{Shift>}{F10}{/Shift}');
    await waitFor(() => expect(screen.getByRole('menuitem', { name: 'Add Goal' })).toHaveFocus());
    expect(marked()).toEqual([document.getElementById('row-2')]);
    // A right click on the tree's own space, outside its rows, marks none, whatever its active descendant.
    // A fresh render, so no key just before makes the event read as the keyboard's.
    cleanup();
    render(<Outline />);
    fireEvent.contextMenu(screen.getByRole('tree'), { clientX: 40, clientY: 90 });
    expect(screen.getByRole('menuitem', { name: 'Add Goal' })).toBeInTheDocument();
    expect(marked()).toEqual([]);
  });

  it('unmarks the row when the component that has the menu goes', () => {
    const { unmount } = render(<Rows />);
    const pedestrian = screen.getByRole('option', { name: 'Pedestrian 3' });
    fireEvent.contextMenu(pedestrian, { clientX: 40, clientY: 60 });
    expect(pedestrian).toHaveAttribute('data-context-target');
    unmount();
    expect(pedestrian).not.toHaveAttribute('data-context-target');
  });

  it('marks nothing where there is no row: outside the rows, on a canvas, or opened at a point', async () => {
    const { unmount } = render(<Rows />);
    fireEvent.contextMenu(screen.getByRole('heading', { name: 'Entities' }), { clientX: 40, clientY: 20 });
    expect(screen.getByRole('menu', { name: 'Row' })).toBeInTheDocument();
    expect(marked()).toEqual([]);
    unmount();

    render(<Diagram />);
    fireEvent.contextMenu(canvas(), { clientX: 40, clientY: 60 });
    expect(menu()).toBeInTheDocument();
    expect(marked()).toEqual([]);
  });
});
