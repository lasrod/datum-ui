import { createContext, useContext, useEffect, useRef, type ReactNode, type RefObject } from 'react';
import { Menu as AriaMenu } from 'react-aria-components';
import type { AnchorRect } from './components/anchored-tooltip/AnchoredTooltip';
import { Said, useSaid } from './components/unavailable-with-a-reason/Reason';
import { mnemonicDrawn, mnemonicKey, nextMnemonic } from './mnemonic';
import { nextTabStop } from './tabStops';

/*
 * A menu's list of items and what its items read from around it, which a menu, a menu bar's menus and a
 * context menu share: where the command came from, how Tab leaves, and where a reason is said.
 */

/**
 * Where a menu's command came from, once the menu has closed and its item has gone: the menu's trigger,
 * a menu bar's title, or the point a context menu opened at. A consequence of the command is anchored
 * there, where focus also returns (decisions/0036, D7).
 */
export type MenuAnchor = Element | AnchorRect;

export type MenuAction = (id: string, anchor: MenuAnchor | null) => void;

/** The menu's `onAction`, for every item in it and in its submenus, and where the menu came from. */
export const MenuActionContext = createContext<{ onAction?: MenuAction; anchor: () => MenuAnchor | null }>({ anchor: () => null });

/**
 * How Tab leaves an open menu (#273): `close` shuts the menu and every submenu of it, and `from` is where Tab
 * is counted from if the focus has gone nowhere once it closed, the trigger. With `fromFirst`, `from` counts
 * whenever it is there: a context menu is about what it was opened on, not about what had the focus before.
 */
type MenuLeave = { close: () => void; from: () => Element | null; fromFirst?: boolean };
export const MenuLeaveContext = createContext<MenuLeave | null>(null);

/**
 * Tab and Shift+Tab in an open menu run no item: they close it and its submenus, and move the focus on from the
 * element it went back to, as the WAI-ARIA menu button does. Escape is the key that stays. Past the page's last
 * stop the focus stays on the trigger: React Aria gives the focus back after the key, so the browser's own Tab
 * cannot be let through to leave the page.
 */
function useTabLeaves(menu: RefObject<HTMLDivElement | null>) {
  const leave = useContext(MenuLeaveContext);
  useEffect(() => {
    const element = menu.current;
    if (!element || !leave) return undefined;
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Tab' || event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return;
      event.preventDefault();
      event.stopPropagation();
      const backward = event.shiftKey;
      const fallback = leave.from();
      leave.close();
      // React Aria gives the focus back once the popover has gone, a frame or two later.
      let frames = 0;
      const step = () => {
        const active = document.activeElement;
        const back = !!active && active !== document.body && !active.closest('.datum-popover[data-kind="menu"]');
        if (!back && frames++ < 6) {
          requestAnimationFrame(step);
          return;
        }
        const anchor = fallback?.isConnected ? fallback : null;
        const at = leave.fromFirst && anchor ? anchor : back ? active : anchor;
        if (at) nextTabStop(at, backward)?.focus();
      };
      requestAnimationFrame(step);
    };
    element.addEventListener('keydown', onKey, true);
    return () => element.removeEventListener('keydown', onKey, true);
  }, [menu, leave]);
}

/**
 * A mnemonic key moves the focus to the next item of this menu that has it, as typeahead does, and runs nothing
 * (#333, decisions/0073): an item whose label starts with its letter draws no mark, so a key that ran it would
 * look like typeahead and act. A disabled item is skipped, as the arrow keys skip it; an unavailable one is
 * reached. A key no item of this menu has goes on to typeahead. Before React Aria's typeahead, which listens at
 * the root: a letter a mnemonic takes does not also search.
 */
function useMnemonics(menu: RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const element = menu.current;
    if (!element) return undefined;
    const onKey = (event: globalThis.KeyboardEvent) => {
      const code = mnemonicKey(event);
      const from = event.target as Element;
      // A submenu drawn inside this menu's element has its own.
      if (!code || from.closest('[role="menu"]') !== element) return;
      const items = [...element.querySelectorAll<HTMLElement>('[data-mnemonic]')]
        .filter((item) => item.closest('[role="menu"]') === element && !item.hasAttribute('data-disabled'));
      const next = nextMnemonic(items, from, code);
      if (!next) return;
      event.preventDefault();
      event.stopPropagation();
      next.focus();
    };
    element.addEventListener('keydown', onKey, true);
    return () => element.removeEventListener('keydown', onKey, true);
  }, [menu]);
}

/** Says an unavailable item's reason when it is chosen, in the menu's own polite region. */
export const MenuSayContext = createContext<(text: string | null) => void>(() => {});

/**
 * A menu's items, and beside them a polite region that is in the popover, empty, from the moment it
 * opens. React Aria hides what is outside an open menu's popover from assistive technology, the reason's
 * tooltip included, so a chosen unavailable item says why here (decisions/0038).
 */
export function MenuList({ label, autoFocus, children }: { label?: string; autoFocus?: boolean | 'first' | 'last'; children: ReactNode }) {
  const [said, say] = useSaid();
  const menu = useRef<HTMLDivElement>(null);
  useTabLeaves(menu);
  useMnemonics(menu);
  return (
    <MenuSayContext.Provider value={say}>
      <AriaMenu ref={menu} aria-label={label} className="datum-menu" autoFocus={autoFocus}>
        {children}
      </AriaMenu>
      <Said said={said} />
    </MenuSayContext.Provider>
  );
}

/**
 * "(F)" after a label that does not start with its mnemonic, drawn from data-key: its characters are not text in
 * the item or the title, so its name stays the label (decisions/0073). After the whole label, an ellipsis too: a
 * mark inside the label's element would put an element boundary in the name, which jsdom reads as a space.
 */
export function MnemonicMark({ label, mnemonic }: { label: string | undefined; mnemonic: string | undefined }) {
  return mnemonic && mnemonicDrawn(label, mnemonic) ? <span className="datum-menu-mnemonic" data-key={mnemonic} aria-hidden="true" /> : null;
}
