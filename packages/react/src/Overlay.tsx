import {
  createContext,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type ComponentProps,
  type FocusEvent,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import {
  Dialog as AriaDialog,
  DialogTrigger,
  Focusable,
  Header,
  Heading,
  Menu as AriaMenu,
  MenuItem as AriaMenuItem,
  MenuSection as AriaMenuSection,
  MenuTrigger,
  Modal,
  ModalOverlay,
  Popover as AriaPopover,
  Pressable,
  Separator,
  SubmenuTrigger,
  Tooltip as AriaTooltip,
  TooltipTrigger,
  type Key,
  type Selection,
} from 'react-aria-components';
import { useOverlayRoot } from './DatumRoot';
import { cx, isRtl, nextIndex } from './internal';

/** One element that accepts a ref and its press or focus props, usually a DATUM Button. */
type PressableElement = ComponentProps<typeof Pressable>['children'];
type FocusableElement = ComponentProps<typeof Focusable>['children'];

/* Focus returns to the trigger when an overlay closes, and a browser may show that
 * return as keyboard focus even after a mouse click. The ring is for keyboard users,
 * so after pointer input the trigger keeps focus without it, until a key is pressed. */
let lastInput: 'pointer' | 'keyboard' = 'keyboard';

function useInputTracking() {
  useEffect(() => {
    const pointer = () => { lastInput = 'pointer'; };
    const keyboard = () => { lastInput = 'keyboard'; };
    document.addEventListener('pointerdown', pointer, true);
    document.addEventListener('keydown', keyboard, true);
    return () => {
      document.removeEventListener('pointerdown', pointer, true);
      document.removeEventListener('keydown', keyboard, true);
    };
  }, []);
}

function quietFocusReturn(open: boolean) {
  if (open || lastInput !== 'pointer') return;
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const element = document.activeElement;
    if (!(element instanceof HTMLElement) || !element.matches('.datum-button, .datum-statusbar-button, .datum-menubar-item')) return;
    element.dataset.quietFocus = '';
    const clear = () => {
      delete element.dataset.quietFocus;
      element.removeEventListener('keydown', clear);
      element.removeEventListener('blur', clear);
    };
    element.addEventListener('keydown', clear);
    element.addEventListener('blur', clear);
  }));
}

type Placement = 'top' | 'bottom' | 'start' | 'end' | 'top start' | 'top end' | 'bottom start' | 'bottom end';

/* --- Menu ------------------------------------------------------------------- */

type MenuProps = {
  /** Accessible name of the menu. */
  label: string;
  /** The button that opens it, usually a DATUM Button. */
  trigger: PressableElement;
  /** Shown on hover and focus: use with an icon-only trigger. */
  tooltip?: string;
  placement?: Placement;
  onAction?: (id: string) => void;
  children: ReactNode;
};

/** The menu's `onAction`, for every item in it and in its submenus. */
const MenuActionContext = createContext<((id: string) => void) | undefined>(undefined);

/**
 * Commands and options in a popup (WAI-ARIA menu button): arrow keys, typeahead,
 * Escape closes and returns focus to the trigger. Not for navigation or for
 * choosing a form value; use links or a select for those.
 */
export function Menu({ label, trigger, tooltip, placement = 'bottom start', onAction, children }: MenuProps) {
  const root = useOverlayRoot();
  useInputTracking();
  return (
    <MenuActionContext.Provider value={onAction}>
      <MenuTrigger onOpenChange={quietFocusReturn}>
        {tooltip ? (
          <TooltipTrigger delay={TOOLTIP_DELAY} closeDelay={TOOLTIP_CLOSE_DELAY}>
            <Pressable>{trigger}</Pressable>
            <AriaTooltip {...root} className="datum-tooltip" offset={TOOLTIP_OFFSET}>{tooltip}</AriaTooltip>
          </TooltipTrigger>
        ) : <Pressable>{trigger}</Pressable>}
        <AriaPopover {...root} className="datum-popover" data-kind="menu" placement={placement} offset={OVERLAY_OFFSET}>
          <AriaMenu aria-label={label} className="datum-menu">
            {children}
          </AriaMenu>
        </AriaPopover>
      </MenuTrigger>
    </MenuActionContext.Provider>
  );
}

type MenuItemProps = {
  id: string;
  children: ReactNode;
  icon?: ReactNode;
  /** The keyboard shortcut, shown as text. It does not bind the key. */
  shortcut?: string;
  /** Destructive: says so in colour as well as in its wording. */
  danger?: boolean;
  /** Skipped by the arrow keys. Use it for an item that cannot become available here. */
  disabled?: boolean;
  /**
   * There, but not available now (aria-disabled): it keeps its place in the arrow-key order, so
   * its `note` is read, and choosing it does nothing. Like `Button`'s `unavailable`. Not for
   * an option in a `MenuSection` with `selection`: leave those out of reach with `disabled`.
   */
  unavailable?: boolean;
  /** Reads the plain text of the item, for items with icons or a shortcut. */
  textValue?: string;
  /** Why it is disabled or unavailable. A reason is content: it stays readable on the item. */
  note?: string;
  onAction?: () => void;
};

export function MenuItem({ id, children, icon, shortcut, danger, disabled, unavailable, textValue, note, onAction }: MenuItemProps) {
  const menuAction = useContext(MenuActionContext);
  return (
    <AriaMenuItem id={id} className="datum-menu-item" data-tone={danger ? 'error' : undefined} isDisabled={disabled}
      shouldCloseOnSelect={unavailable ? false : undefined}
      render={unavailable ? (props) => <div {...(props as ComponentProps<'div'>)} aria-disabled="true" /> : undefined}
      textValue={textValue ?? (typeof children === 'string' ? children : undefined)}
      onAction={unavailable ? undefined : () => { onAction?.(); menuAction?.(id); }}>
      {icon}
      <span className="datum-menu-item-label">
        {children}
        {note ? <span className="datum-menu-item-note">{note}</span> : null}
      </span>
      {shortcut ? <kbd className="datum-menu-shortcut">{shortcut}</kbd> : null}
    </AriaMenuItem>
  );
}

type MenuSectionProps = {
  /** Heading of the group. Omit for a group with no heading, and name it with `label`. */
  title?: ReactNode;
  label?: string;
  /** One choice (radio items), or independent options (checkbox items). */
  selection?: 'single' | 'multiple';
  selected?: readonly string[];
  onSelectionChange?: (selected: string[]) => void;
  children: ReactNode;
};

export function MenuSection({ title, label, selection, selected, onSelectionChange, children }: MenuSectionProps) {
  const change = (keys: Selection) => {
    if (keys !== 'all') onSelectionChange?.([...keys].map(String));
  };
  return (
    <AriaMenuSection className="datum-menu-section" aria-label={label} selectionMode={selection}
      selectedKeys={selected as Iterable<Key> | undefined} onSelectionChange={selection ? change : undefined}>
      {title ? <Header className="datum-menu-heading">{title}</Header> : null}
      {children}
    </AriaMenuSection>
  );
}

export function MenuSeparator() {
  return <Separator className="datum-menu-separator" />;
}

type SubmenuProps = {
  id: string;
  /** The item that opens it. It also names the submenu. */
  label: ReactNode;
  icon?: ReactNode;
  disabled?: boolean;
  /** The plain text of the label, when it is not a string. */
  textValue?: string;
  /** The submenu's items, sections and further submenus. */
  children: ReactNode;
};

/**
 * An item that opens a further menu beside it: → or Enter opens it and moves in, ← or Escape
 * returns to the item, and the pointer may cross to it diagonally. Its items report to the
 * same `onAction` as the menu's own. Keep to two levels where you can: each is a step further
 * from the command.
 */
export function Submenu({ id, label, icon, disabled, textValue, children }: SubmenuProps) {
  const root = useOverlayRoot();
  return (
    <SubmenuTrigger>
      <AriaMenuItem id={id} className="datum-menu-item" isDisabled={disabled} textValue={textValue ?? (typeof label === 'string' ? label : undefined)}>
        {icon}
        <span className="datum-menu-item-label">{label}</span>
      </AriaMenuItem>
      <AriaPopover {...root} className="datum-popover" data-kind="menu" offset={SUBMENU_OFFSET} crossOffset={SUBMENU_CROSS_OFFSET}>
        <AriaMenu className="datum-menu">{children}</AriaMenu>
      </AriaPopover>
    </SubmenuTrigger>
  );
}

/* --- Menu bar ---------------------------------------------------------------- */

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
  className?: string;
};

/**
 * WAI-ARIA menu bar: the application's commands, grouped under titles that are always in
 * view. One Tab stop; ← and → move between titles, Home and End jump, and a letter moves to
 * the next title that starts with it. Enter, Space or ↓ opens a menu on its first item, ↑ on
 * its last. Inside an open menu, ← and → open the neighbouring menu, and Escape returns to
 * the title. With one menu open, pointing at another title opens that one instead.
 *
 * It is drawn in the page, not by the platform, so it is the same in a browser and in a
 * desktop shell. A shortcut on an item is text: binding the key is the application's.
 */
export function MenuBar({ label, children, className }: MenuBarProps) {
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
    if (index === null && event.key.length === 1 && event.key !== ' ') {
      // A letter: the next title that starts with it, after this one.
      const letter = event.key.toLocaleLowerCase();
      const order = all.map((_, i) => (current + 1 + i) % all.length);
      index = order.find((i) => all[i]!.textContent?.trim().toLocaleLowerCase().startsWith(letter)) ?? null;
    }
    if (index === null) return;
    event.preventDefault();
    all[index]?.focus();
  };

  return (
    <MenuBarContext.Provider value={{ open, setOpen }}>
      <div ref={ref} role="menubar" aria-label={label} className={cx('datum-menubar', className)} onKeyDown={onKeyDown} onFocus={onFocus}>
        {children}
      </div>
    </MenuBarContext.Provider>
  );
}

type MenuBarMenuProps = {
  id: string;
  /** The title in the bar. It also names the menu. */
  label: string;
  onAction?: (id: string) => void;
  /** `MenuItem`, `MenuSection`, `MenuSeparator` and `Submenu`. */
  children: ReactNode;
};

/** One title in a `MenuBar`, and the menu it opens. */
export function MenuBarMenu({ id, label, onAction, children }: MenuBarMenuProps) {
  const bar = useContext(MenuBarContext);
  if (!bar) throw new Error('MenuBarMenu must be inside a MenuBar.');
  const root = useOverlayRoot();
  const isOpen = bar.open?.id === id;
  const { setOpen } = bar;
  // Closing clears only this menu: another may have opened in the same moment.
  const closed = (current: MenuBarState['open']) => (current?.id === id ? null : current);
  const change = (next: boolean) => {
    setOpen(next ? { id } : closed);
    quietFocusReturn(next);
  };
  // A menu that leaves the bar while open does not leave the bar thinking one is open.
  useEffect(() => () => setOpen((current) => (current?.id === id ? null : current)), [id, setOpen]);
  return (
    <MenuActionContext.Provider value={onAction}>
      <MenuTrigger isOpen={isOpen} onOpenChange={change}>
        <Pressable>
          <button type="button" role="menuitem" className="datum-menubar-item" data-menu={id} tabIndex={-1}>{label}</button>
        </Pressable>
        <AriaPopover {...root} className="datum-popover" data-kind="menu" placement="bottom start" offset={OVERLAY_OFFSET}>
          <AriaMenu aria-label={label} className="datum-menu" autoFocus={isOpen ? bar.open?.focus : undefined}>
            {children}
          </AriaMenu>
        </AriaPopover>
      </MenuTrigger>
    </MenuActionContext.Provider>
  );
}

/* --- Tooltip ---------------------------------------------------------------- */

const TOOLTIP_DELAY = 600;
/** Long enough to move the pointer onto the tooltip, which keeps it open (WCAG 1.4.13). */
export const TOOLTIP_CLOSE_DELAY = 200;
const TOOLTIP_OFFSET = 4;
const OVERLAY_OFFSET = 4;
/**
 * A submenu shares its parent's boundary, and its first item is level with the item that opened
 * it: the menu's 4px padding from the item, and its padding and 1px boundary across.
 */
const SUBMENU_OFFSET = 4;
const SUBMENU_CROSS_OFFSET = -5;

type TooltipProps = {
  /** Plain text only. Anything interactive belongs in a Popover. */
  text: string;
  /** One focusable element, usually a DATUM Button. */
  children: FocusableElement;
  placement?: Placement;
};

/**
 * Names or explains a control, on hover and on keyboard focus; Escape dismisses it.
 * It is never the only route to essential information.
 */
export function Tooltip({ text, children, placement = 'bottom' }: TooltipProps) {
  const root = useOverlayRoot();
  return (
    <TooltipTrigger delay={TOOLTIP_DELAY} closeDelay={TOOLTIP_CLOSE_DELAY}>
      <Focusable>{children}</Focusable>
      <AriaTooltip {...root} className="datum-tooltip" placement={placement} offset={TOOLTIP_OFFSET}>{text}</AriaTooltip>
    </TooltipTrigger>
  );
}

/* --- Popover ---------------------------------------------------------------- */

type PopoverProps = {
  /** Accessible name of the content. */
  label: string;
  /** The button that opens it. */
  trigger: PressableElement;
  placement?: Placement;
  /** The content, or a function that receives `close`. */
  children: ReactNode | ((close: () => void) => ReactNode);
};

/**
 * Anchored, non-modal content that can hold controls. Focus moves in and returns
 * to the trigger; Escape or a click outside closes it.
 */
export function Popover({ label, trigger, placement = 'bottom start', children }: PopoverProps) {
  const root = useOverlayRoot();
  useInputTracking();
  return (
    <DialogTrigger onOpenChange={quietFocusReturn}>
      <Pressable>{trigger}</Pressable>
      <AriaPopover {...root} className="datum-popover" placement={placement} offset={OVERLAY_OFFSET}>
        <AriaDialog aria-label={label} className="datum-popover-content">
          {({ close }) => (typeof children === 'function' ? children(close) : children)}
        </AriaDialog>
      </AriaPopover>
    </DialogTrigger>
  );
}

/* --- Dialog ----------------------------------------------------------------- */

type DialogProps = {
  title: ReactNode;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Buttons, in reading order, with the main action last. Receives `close`. */
  actions: (close: () => void) => ReactNode;
  /** `alertdialog` for a consequence that needs a decision: it cannot be dismissed by clicking away. */
  role?: 'dialog' | 'alertdialog';
  children: ReactNode;
  className?: string;
};

/**
 * Modal: focus is held inside, Escape closes it, and focus returns to what opened
 * it. Use it when work must stop for a decision; otherwise prefer a Popover.
 */
export function Dialog({ title, open, onOpenChange, actions, role = 'dialog', children, className }: DialogProps) {
  const root = useOverlayRoot();
  const bodyId = useId();
  useInputTracking();
  const change = (next: boolean) => {
    quietFocusReturn(next);
    onOpenChange(next);
  };
  return (
    <ModalOverlay {...root} className="datum-dialog-scrim" isOpen={open} onOpenChange={change} isDismissable={role === 'dialog'}>
      <Modal className={cx('datum-dialog', className)}>
        <AriaDialog role={role} aria-describedby={bodyId} className="datum-dialog-content">
          {({ close }) => (
            <>
              <Heading slot="title" className="datum-dialog-title">{title}</Heading>
              <div id={bodyId} className="datum-dialog-body">{children}</div>
              <div className="datum-dialog-actions">{actions(close)}</div>
            </>
          )}
        </AriaDialog>
      </Modal>
    </ModalOverlay>
  );
}
