import { createContext, useContext, useEffect, useMemo, useRef, useState, type FocusEvent, type KeyboardEvent, type ReactNode } from 'react';
import { MenuTrigger, Popover as AriaPopover, Pressable } from 'react-aria-components';
import { useOverlayRoot } from '../../DatumRoot';
import { quietFocusReturn, useInputTracking } from '../../focusReturn';
import { cx, isGiven, isRtl, nextIndex } from '../../internal';
import { MenuActionContext, MenuLeaveContext, MenuList, MnemonicMark, type MenuAction } from '../../menuList';
import { mnemonicKey, mnemonicOf, nextMnemonic } from '../../mnemonic';
import { OVERLAY_OFFSET } from '../../trigger';

type MenuBarState = {
  /**
   * The id of the open menu. `focus` is set when the bar opened it for a neighbour's arrow key,
   * so it starts on its first item; a menu opened from its own title decides for itself.
   */
  open: { id: string; focus?: 'first' } | null;
  setOpen: (next: MenuBarState['open'] | ((current: MenuBarState['open']) => MenuBarState['open'])) => void;
};

const MenuBarContext = createContext<MenuBarState | null>(null);
const BAR_ITEMS = ':scope > .datum-menubar-item';

type MenuBarProps = {
  /** Accessible name, e.g. "Application". */
  label: string;
  /** `MenuBarMenu`s, in order. */
  children: ReactNode;
  /**
   * What stands at the bar's end, outside the menu bar (decisions/0080): a `StatusBarButton` whose standing state opens
   * its dialog, such as "Agents: on", and a `.datum-meta` such as a file's name. Tab reaches it after the titles, whose
   * keys never do. It says nothing by itself: a change is said in the product's own polite region.
   */
  end?: ReactNode;
  /** A class on the bar, or with `end` on the row that holds both. */
  className?: string;
};

/**
 * WAI-ARIA menu bar: the application's commands, grouped under titles that are always in
 * view. One Tab stop; ← and → move between titles, Home and End jump, and a letter moves to
 * the next title that starts with it, or a title's mnemonic to that title. Enter, Space or ↓ opens a menu on its first item, ↑ on
 * its last. Inside an open menu, ← and → open the neighbouring menu, and Escape returns to
 * the title. With one menu open, pointing at another title opens that one instead.
 *
 * It is drawn in the page, not by the platform, so it is the same in a browser and in a
 * desktop shell. A shortcut on an item is text: binding the key is the application's.
 */
export function MenuBar({ label, children, end, className }: MenuBarProps) {
  const ref = useRef<HTMLDivElement>(null);
  const lastFocused = useRef<HTMLElement | null>(null);
  const [open, setOpen] = useState<MenuBarState['open']>(null);
  useInputTracking();
  const items = () => [...(ref.current?.querySelectorAll<HTMLElement>(BAR_ITEMS) ?? [])];

  // One title is tabbable: the one last focused, else the first.
  useEffect(() => {
    const all = items();
    const stop = all.find((item) => item === lastFocused.current) ?? all[0];
    all.forEach((item) => (item.tabIndex = item === stop ? 0 : -1));
  });

  const onFocus = (event: FocusEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;
    if (!target.matches?.('.datum-menubar-item') || !ref.current?.contains(target)) return;
    lastFocused.current = target;
    items().forEach((item) => (item.tabIndex = item === target ? 0 : -1));
  };

  // Escape returns to the title of the menu that was open, which after ← or → is not the
  // title that focus left.
  const openId = open?.id;
  const previous = useRef<string | undefined>(undefined);
  // Only when focus has nowhere else to be: a command that opened a dialog or moved focus
  // into a panel keeps it.
  useEffect(() => {
    const active = document.activeElement;
    // Adrift: on nothing, on a title, or still in the menu that is closing.
    const adrift = !active || active === document.body || !!ref.current?.contains(active) || !!active.closest('.datum-popover[data-kind="menu"]');
    if (openId === undefined && previous.current !== undefined && adrift) items().find((item) => item.dataset.menu === previous.current)?.focus();
    previous.current = openId;
  }, [openId]);

  // With a menu open, the pointer over another title opens that one. The open menu's
  // surface covers the page, so the titles are found by where they are, not by an event on them.
  useEffect(() => {
    if (openId === undefined) return;
    // A title under an open menu is not under the pointer: titles wrap, and a menu may cover a row of them.
    const under = (event: PointerEvent) => ((event.target as Element | null)?.closest?.('.datum-popover') ? undefined : items().find((item) => {
      const box = item.getBoundingClientRect();
      return event.clientX >= box.left && event.clientX < box.right && event.clientY >= box.top && event.clientY < box.bottom;
    }));
    const onMove = (event: PointerEvent) => {
      const id = event.pointerType === 'touch' ? undefined : under(event)?.dataset.menu;
      if (id !== undefined && id !== openId) setOpen({ id });
    };
    // A touch has no hover: a tap on another title opens it in one step.
    const onDown = (event: PointerEvent) => {
      const id = under(event)?.dataset.menu;
      if (id !== undefined && id !== openId) setOpen({ id });
    };
    document.addEventListener('pointermove', onMove, true);
    document.addEventListener('pointerdown', onDown, true);
    return () => {
      document.removeEventListener('pointermove', onMove, true);
      document.removeEventListener('pointerdown', onDown, true);
    };
  }, [openId]);

  // Keys reach here from the titles, and from an open menu, which is this bar's child in
  // React although it is drawn elsewhere. A key a title or a menu used itself never arrives:
  // Enter, Space, ↓ and ↑ on a title open its menu, and ← in a submenu closes it.
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const bar = ref.current;
    if (!bar || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    const all = items();
    const inBar = bar.contains(event.target as Node);
    if (!inBar) {
      // In a menu: ← and → open the neighbouring menu, on its first item.
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      const current = all.findIndex((item) => item.dataset.menu === open?.id);
      const index = current < 0 ? null : nextIndex(event.key, current, all.length, 'horizontal', () => true, isRtl(bar));
      const id = index === null ? undefined : all[index]?.dataset.menu;
      if (id === undefined) return;
      event.preventDefault();
      setOpen({ id, focus: 'first' });
      return;
    }
    const current = all.indexOf(event.target as HTMLElement);
    if (current < 0) return;
    let index = nextIndex(event.key, current, all.length, 'horizontal', () => true, isRtl(bar));
    // A mnemonic: the next title that has it, by the physical key, before typeahead (decisions/0073).
    const code = index === null ? mnemonicKey(event.nativeEvent) : undefined;
    const marked = code ? nextMnemonic(all, all[current]!, code) : undefined;
    if (marked) index = all.indexOf(marked);
    const composing = event.nativeEvent.isComposing || event.keyCode === 229;
    if (index === null && !composing && event.key.length === 1 && event.key !== ' ') {
      // A letter: the next title that starts with it, after this one.
      const letter = event.key.toLocaleLowerCase();
      const order = all.map((_, i) => (current + 1 + i) % all.length);
      index = order.find((i) => all[i]!.textContent?.trim().toLocaleLowerCase().startsWith(letter)) ?? null;
    }
    if (index === null) return;
    event.preventDefault();
    all[index]?.focus();
  };

  const bar = (
    <MenuBarContext.Provider value={{ open, setOpen }}>
      {/* eslint-disable-next-line jsx-a11y/interactive-supports-focus -- a composite: its one Tab stop is a title */}
      <div ref={ref} role="menubar" aria-label={label} className={cx('datum-menubar', !isGiven(end) && className)} onKeyDown={onKeyDown} onFocus={onFocus}>
        {children}
      </div>
    </MenuBarContext.Provider>
  );
  return isGiven(end) ? <div className={cx('datum-menubar-row', className)}>{bar}<div className="datum-menubar-end">{end}</div></div> : bar;
}

type MenuBarMenuProps = {
  id: string;
  /** The title in the bar. It also names the menu. */
  label: string;
  /**
   * One letter or digit that moves the focus to the title, matched by the physical key (`KeyF` for "F"), so it
   * works under any keyboard layout and with an input method on: a title typeahead cannot reach, such as ファイル,
   * is reached by F. It opens nothing, as typeahead does. Drawn after a title that does not start with it, as
   * ファイル(F), and not part of the name (decisions/0073).
   */
  mnemonic?: string;
  /** Every item's id, and the title, to anchor a consequence of the command. */
  onAction?: MenuAction;
  /**
   * The menu has opened or closed, however that came about. Use it to ask what an item's availability needs
   * only when someone opens the menu: the item is `unavailable` with its reason until the answer is in. From
   * one menu to another, the one that closes says so first.
   */
  onOpenChange?: (open: boolean) => void;
  /** `MenuItem`, `MenuSection`, `MenuSeparator` and `Submenu`. */
  children: ReactNode;
};

/** One title in a `MenuBar`, and the menu it opens. */
export function MenuBarMenu({ id, label, mnemonic, onAction, onOpenChange, children }: MenuBarMenuProps) {
  const bar = useContext(MenuBarContext);
  if (!bar) throw new Error('MenuBarMenu must be inside a MenuBar.');
  const root = useOverlayRoot();
  const title = useRef<HTMLButtonElement>(null);
  const action = useMemo(() => ({ onAction, anchor: () => title.current }), [onAction]);
  const isOpen = bar.open?.id === id;
  const { setOpen } = bar;
  // Closing clears only this menu: another may have opened in the same moment.
  const closed = (current: MenuBarState['open']) => (current?.id === id ? null : current);
  const change = (next: boolean) => {
    setOpen(next ? { id } : closed);
    quietFocusReturn(next);
  };
  // From the state, not from the events, as the bar opens menus too. React runs every cleanup before the new
  // effects, so the menu that closes says so before the next one opens, whichever is first in the bar.
  const tell = useRef(onOpenChange);
  tell.current = onOpenChange;
  useEffect(() => {
    if (!isOpen) return undefined;
    tell.current?.(true);
    return () => tell.current?.(false);
  }, [isOpen]);
  // A menu that leaves the bar while open does not leave the bar thinking one is open.
  useEffect(() => () => setOpen((current) => (current?.id === id ? null : current)), [id, setOpen]);
  const leave = useMemo(() => ({ close: () => change(false), from: () => title.current }), [id, setOpen]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <MenuActionContext.Provider value={action}>
      <MenuLeaveContext.Provider value={leave}>
      <MenuTrigger isOpen={isOpen} onOpenChange={change}>
        <Pressable>
          <button ref={title} type="button" role="menuitem" className="datum-menubar-item" data-menu={id}
            data-mnemonic={mnemonicOf(mnemonic)} tabIndex={-1}>{label}<MnemonicMark label={label} mnemonic={mnemonicOf(mnemonic)} /></button>
        </Pressable>
        <AriaPopover {...root} className="datum-popover" data-kind="menu" placement="bottom start" offset={OVERLAY_OFFSET}>
          <MenuList label={label} autoFocus={isOpen ? bar.open?.focus : undefined}>{children}</MenuList>
        </AriaPopover>
      </MenuTrigger>
      </MenuLeaveContext.Provider>
    </MenuActionContext.Provider>
  );
}
