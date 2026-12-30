import { useState, type ReactNode } from 'react';
import { ContextMenu, MenuItem, MenuSeparator, Submenu, treeTarget, useContextMenu, type ContextMenuTrigger } from '@assurance-forge/datum-react';

/**
 * A context menu on the rows of a list or a tree, as a product gives one (#252, decisions/0065): the trigger
 * props go on what holds the rows, and the menu is named after the row it was opened for, its delete too.
 * While it is open that row is marked. The commands are demonstration only: nothing is behind them. Delete on a
 * row says what it would delete, the row's part when that has the focus (decisions/0068).
 */
export function useRowMenu(): { triggerProps: ContextMenuTrigger['triggerProps']; menu: ReactNode; note: ReactNode } {
  const [row, setRow] = useState('');
  const [said, setSaid] = useState('Right-click a row, or press Shift+F10 on it, for its menu.');
  const menu = useContextMenu({
    onOpen: ({ target, source }) => {
      // A tree row's part (decisions/0068), from a key while it has the focus: the menu is the part's.
      const row = target.closest('[role="option"], [role="treeitem"]');
      const name = treeTarget(target, source)?.part ? row?.getAttribute('aria-label') : row?.querySelector('.datum-list-item-label')?.textContent;
      if (!name) return false;
      setRow(name);
    },
  });
  const commands: Record<string, string> = { rename: 'Rename…', duplicate: 'Duplicate', top: 'Move to the top', end: 'Move to the end', delete: `Delete ${row}` };
  const triggerProps: ContextMenuTrigger['triggerProps'] = {
    ...menu.triggerProps,
    onKeyDown(event) {
      menu.triggerProps.onKeyDown(event);
      if (event.defaultPrevented || event.key !== 'Delete') return;
      const row = (event.target as Element).closest('[role="option"], [role="treeitem"]');
      const name = treeTarget(event.target)?.part ? row?.getAttribute('aria-label') : row?.querySelector('.datum-list-item-label')?.textContent;
      if (name) setSaid(`Delete ${name}: nothing is behind it here.`);
    },
  };
  return {
    triggerProps,
    menu: (
      <ContextMenu label={row} {...menu.menuProps}
        onAction={(id) => setSaid(`Chose ${commands[String(id)] ?? String(id)} for ${row}: nothing is behind it here.`)}>
        <MenuItem id="rename">{commands.rename}</MenuItem>
        <MenuItem id="duplicate">{commands.duplicate}</MenuItem>
        <Submenu id="move" label="Move to"><MenuItem id="top">The top</MenuItem><MenuItem id="end">The end</MenuItem></Submenu>
        <MenuSeparator />
        <MenuItem id="delete" danger>{commands.delete}</MenuItem>
      </ContextMenu>
    ),
    note: <p className="wb-note" data-row-menu-said="">{said}</p>,
  };
}
