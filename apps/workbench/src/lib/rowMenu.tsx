import { useState, type ReactNode } from 'react';
import { ContextMenu, MenuItem, MenuSeparator, useContextMenu, type ContextMenuTrigger } from '@assurance-forge/datum-react';

/**
 * A context menu on the rows of a list or a tree, as a product gives one (#252, decisions/0065): the trigger
 * props go on what holds the rows, and the menu is named after the row it was opened for, its delete too.
 * While it is open that row is marked. The commands are demonstration only: nothing is behind them.
 */
export function useRowMenu(): { triggerProps: ContextMenuTrigger['triggerProps']; menu: ReactNode; note: ReactNode } {
  const [row, setRow] = useState('');
  const [said, setSaid] = useState('Right-click a row, or press Shift+F10 on it, for its menu.');
  const menu = useContextMenu({
    onOpen: ({ target }) => {
      const name = target.closest('[role="option"], [role="treeitem"]')?.querySelector('.datum-list-item-label')?.textContent;
      if (!name) return false;
      setRow(name);
    },
  });
  const commands: Record<string, string> = { rename: 'Rename…', duplicate: 'Duplicate', delete: `Delete ${row}` };
  return {
    triggerProps: menu.triggerProps,
    menu: (
      <ContextMenu label={row} {...menu.menuProps}
        onAction={(id) => setSaid(`Chose ${commands[String(id)] ?? String(id)} for ${row}: nothing is behind it here.`)}>
        <MenuItem id="rename">{commands.rename}</MenuItem>
        <MenuItem id="duplicate">{commands.duplicate}</MenuItem>
        <MenuSeparator />
        <MenuItem id="delete" danger>{commands.delete}</MenuItem>
      </ContextMenu>
    ),
    note: <p className="wb-note" data-row-menu-said="">{said}</p>,
  };
}
