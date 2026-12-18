import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent as ReactMouseEvent, type ReactNode } from 'react';
import { MenuTrigger, Popover as AriaPopover, Pressable, useLocale } from 'react-aria-components';
import { useOverlayRoot } from '../../DatumRoot';
import { useNextInteraction } from '../../interaction';
import { isRtl } from '../../internal';
import { MenuActionContext, MenuLeaveContext, MenuList, type MenuAction } from '../../menuList';

/** A point in client pixels, as `clientX` and `clientY` give it: the viewport's, not a canvas's. */
export type ContextMenuPosition = { x: number; y: number };

/** What opened a context menu. One opened from the keyboard starts on its first item. */
export type ContextMenuSource = 'pointer' | 'keyboard';

export type ContextMenuProps = {
  /** Accessible name of the menu: what it is about, such as "Goal G3" or "Diagram". */
  label: string;
  open: boolean;
  /** Where it opens: the pointer, or a point the product chose, such as the selected node's. */
  position: ContextMenuPosition | null;
  /**
   * Called with `false` when it closes: Escape, a choice, a click outside, a wheel, a scroll of what
   * holds `anchor`, a window blur.
   */
  onOpenChange: (open: boolean) => void;
  /**
   * The element it was opened on: the row under the pointer, the canvas. Only a scroll that moves it
   * closes the menu, its own or an ancestor's, the page's included; another container's does not.
   * Without one, or once it has left the page, any scroll outside the menu closes it.
   */
  anchor?: Element | null;
  /** `keyboard` starts on the first item; `pointer` (the default) on the menu, as a click opens one. */
  openedBy?: ContextMenuSource;
  /**
   * Every item's id, as `Menu`'s, its submenus' included and never an unavailable one, and the point it
   * opened at as a rectangle, to anchor a consequence of the command.
   */
  onAction?: MenuAction;
  /** `MenuItem`, `MenuSection`, `MenuSeparator` and `Submenu`. */
  children: ReactNode;
};

/** The distance React Aria keeps an overlay from the viewport's edges. */
const VIEWPORT_EDGE = 12;
const within = (n: number, max: number) => Math.min(Math.max(n, 0), Math.max(max, 0));

/**
 * A menu opened at a point rather than from a button: the commands for what is under the pointer,
 * or for what has focus. Its items, keys and look are `Menu`'s: arrow keys, typeahead, Enter or
 * Space chooses, Escape closes and returns focus to where it was. It opens below and after the
 * point, and back from it near the end edge, and stays inside the viewport. A click outside it, a
 * wheel, a scroll of what holds the element it was opened on, and a window blur close it. A scroll of
 * another container does not, nor one the opening input caused (`useNextInteraction`).
 *
 * It is controlled: `useContextMenu` gives the props, and the handlers for the element it belongs
 * to. Render it beside that element, not inside it, so keys in the menu do not reach the element.
 */
export function ContextMenu({ label, open, position, onOpenChange, anchor = null, openedBy = 'pointer', onAction, children }: ContextMenuProps) {
  const root = useOverlayRoot();
  const { direction } = useLocale();
  const popover = useRef<HTMLElement>(null);
  const isOpen = open && position !== null;
  const x = position?.x ?? 0;
  const y = position?.y ?? 0;
  const change = useRef(onOpenChange);
  change.current = onOpenChange;
  const opened = useRef(anchor);
  opened.current = anchor;

  // What the menu was opened on has moved: a scroll of something that holds it. One of another
  // container moves nothing under the menu, and one in the two frames after it opened is the page's
  // answer to the opening, as when selecting a node scrolls its row into view.
  useNextInteraction(isOpen, () => change.current(false), {
    inside: (target) => !!target.closest('.datum-popover'),
    press: false,
    keys: false,
    wheel: false,
    blur: false,
    scroll: () => (opened.current?.isConnected ? opened.current : null),
  });

  // The point, kept inside the viewport. Where the menu would cross the end edge it opens back
  // from the point, as a platform's context menu does, rather than sliding under the pointer.
  const getTargetRect = useCallback(() => {
    const width = document.documentElement.clientWidth;
    const px = within(x, width);
    const py = within(y, document.documentElement.clientHeight);
    const size = popover.current?.offsetWidth ?? 0;
    const rtl = direction === 'rtl';
    const fits = rtl ? px - size >= VIEWPORT_EDGE : px + size <= width - VIEWPORT_EDGE;
    const fitsBack = rtl ? px + size <= width - VIEWPORT_EDGE : px - size >= VIEWPORT_EDGE;
    const back = !fits && fitsBack ? (rtl ? size : -size) : 0;
    return new DOMRect(px + back, py, 0, 0);
  }, [x, y, direction]);

  useEffect(() => {
    if (!isOpen) return;
    const close = () => change.current(false);
    const inMenu = (target: EventTarget | null) => target instanceof Element && !!target.closest('.datum-popover');
    // A wheel may pan a canvas without scrolling anything.
    const onWheel = (event: Event) => { if (!inMenu(event.target)) close(); };
    // React Aria closes on a primary press outside. A secondary press closes it too, so a right
    // click elsewhere opens a menu there, this one or the browser's.
    const onDown = (event: MouseEvent) => { if ((event.button !== 0 || event.ctrlKey) && !inMenu(event.target)) close(); };
    // The browser's own menu never opens over this one, from the pointer or the key.
    const onContext = (event: MouseEvent) => { if (inMenu(event.target)) event.preventDefault(); };
    document.addEventListener('wheel', onWheel, { capture: true, passive: true });
    document.addEventListener('mousedown', onDown, true);
    document.addEventListener('contextmenu', onContext, true);
    window.addEventListener('blur', close);
    return () => {
      document.removeEventListener('wheel', onWheel, { capture: true });
      document.removeEventListener('mousedown', onDown, true);
      document.removeEventListener('contextmenu', onContext, true);
      window.removeEventListener('blur', close);
    };
  }, [isOpen]);

  const action = useMemo(() => ({ onAction, anchor: () => ({ x, y, width: 0, height: 0 }) }), [onAction, x, y]);
  const leave = useMemo(() => ({ close: () => change.current(false), from: () => opened.current, fromFirst: true }), []);
  return (
    <MenuActionContext.Provider value={action}>
      <MenuLeaveContext.Provider value={leave}>
      {/* A new point is a new menu: React Aria places a menu once, when it opens. */}
      <MenuTrigger key={`${x} ${y}`} isOpen={isOpen} onOpenChange={onOpenChange}>
        {/* React Aria places a menu from its trigger, and a context menu has none in the page. This
            stands in for one, never shown, and names the menu; the place comes from the point. */}
        <Pressable isDisabled>
          <button type="button" hidden tabIndex={-1} aria-hidden="true">{label}</button>
        </Pressable>
        <AriaPopover {...root} ref={popover} className="datum-popover" data-kind="menu" placement="bottom start" offset={0} getTargetRect={getTargetRect}>
          <MenuList label={label} autoFocus={openedBy === 'keyboard' ? 'first' : undefined}>{children}</MenuList>
        </AriaPopover>
      </MenuTrigger>
      </MenuLeaveContext.Provider>
    </MenuActionContext.Provider>
  );
}

/** What a product learns when a context menu is asked for, before it opens. */
export type ContextMenuRequest = ContextMenuPosition & {
  source: ContextMenuSource;
  /** The element that has the trigger props: a canvas's host, a tree. */
  element: HTMLElement;
  /** What the event came to inside it: the row under the pointer, or the element with focus. */
  target: Element;
};

export type UseContextMenuOptions = {
  /**
   * Where the menu opens from the keyboard, in client pixels: on a canvas, the selected node. Return
   * `null` to leave it closed. By default, below the start of the element's active descendant or
   * focused child, else of the element, kept within the element's box.
   */
  keyboardPosition?: (element: HTMLElement) => ContextMenuPosition | null;
  /**
   * Called before it opens, to learn what it is about: hit-test a canvas at the point, select what is
   * there. Return `false` to leave it closed; a pointer then gets the browser's own menu.
   */
  onOpen?: (request: ContextMenuRequest) => boolean | void;
};

export type ContextMenuTrigger = {
  /** Spread onto the element the menu belongs to. Call them from its own handlers if it has some. */
  triggerProps: {
    onContextMenu: (event: ReactMouseEvent<HTMLElement>) => void;
    onKeyDown: (event: KeyboardEvent<HTMLElement>) => void;
  };
  /** Spread onto `ContextMenu`. */
  menuProps: Pick<ContextMenuProps, 'open' | 'position' | 'anchor' | 'openedBy' | 'onOpenChange'>;
  /**
   * Opens it at a point, without an event: from a toolbar's More button, say. `anchor` is the element
   * at that point, if a scroll elsewhere should leave the menu open.
   */
  openAt: (position: ContextMenuPosition, source?: ContextMenuSource, anchor?: Element | null) => void;
  close: () => void;
};

/** A keyboard's context-menu key, and Shift+F10, which Windows and Linux use for it. */
const isMenuKey = (event: KeyboardEvent) =>
  !event.altKey && !event.ctrlKey && !event.metaKey && (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10'));

/** How long after the menu key a `contextmenu` event still belongs to it. */
const KEY_TO_EVENT_MS = 1000;

/** What has focus in the element: its active descendant, else its focused child, else itself. */
function focusIn(element: HTMLElement): Element {
  const descendant = element.getAttribute('aria-activedescendant');
  const active = document.activeElement;
  return (descendant && document.getElementById(descendant))
    || (active instanceof Element && active !== element && element.contains(active) ? active : element);
}

/** The rows a context menu can be about: a list's options and a tree's items. */
const CONTEXT_ROW = '[role="option"], [role="treeitem"]';

/**
 * The row a menu is opened for, inside the element (#252): the one under the pointer, or the one with the
 * focus or that is the active descendant. None on a canvas, or anywhere outside a row.
 */
function contextRow(element: HTMLElement, from: Element): Element | null {
  // The keyboard's `from` is already the active descendant (focusIn); a pointer's is what it is on, so a
  // right click on a list's empty space marks no row, whatever the active descendant (found in review).
  const row = from.closest(CONTEXT_ROW);
  return row && element.contains(row) ? row : null;
}

/** Below the start of what has focus in the element, kept within the element's box. */
function belowFocus(element: HTMLElement): ContextMenuPosition {
  const focus = focusIn(element);
  const box = focus.getBoundingClientRect();
  const bounds = element.getBoundingClientRect();
  return {
    x: Math.min(Math.max(isRtl(element) ? box.right : box.left, bounds.left), bounds.right),
    y: Math.min(Math.max(box.bottom, bounds.top), bounds.bottom),
  };
}

/**
 * The pointer and keyboard handling a context menu needs, which React Aria does not have: a
 * `contextmenu` event (a right click, Ctrl+click, a long press where the platform sends one) opens it
 * at the pointer, and the context-menu key or Shift+F10 at `keyboardPosition`. It works on any
 * element, a canvas included, since the product decides what is under the point in `onOpen`.
 * Before opening, it focuses the element if it takes focus, so Escape returns there.
 *
 * While it is open, the list option or tree item it was opened for has `data-context-target` (#252,
 * decisions/0065): the row under the pointer, or for the key the row with the focus or the active
 * descendant. list.css outlines it when it is not the selected row. Nothing is marked where there is no
 * such row, as on a canvas, nor by `openAt`.
 */
export function useContextMenu(options: UseContextMenuOptions = {}): ContextMenuTrigger {
  const [state, setState] = useState<{ position: ContextMenuPosition; openedBy: ContextMenuSource; anchor: Element | null; row: Element | null } | null>(null);
  const latest = useRef(options);
  latest.current = options;
  const isOpen = useRef(false);
  isOpen.current = state !== null;
  const keyed = useRef(-Infinity);

  const request = useCallback((element: HTMLElement, target: EventTarget, position: ContextMenuPosition | null, source: ContextMenuSource) => {
    if (!position) return false;
    const on = target instanceof Element ? target : element;
    // Before anything moves the focus: from the key, the row is the one that has it.
    const row = contextRow(element, source === 'keyboard' ? focusIn(element) : on);
    if (latest.current.onOpen?.({ ...position, source, element, target: on }) === false) return false;
    if (element.tabIndex >= 0 && !element.contains(document.activeElement)) element.focus({ preventScroll: true });
    setState({ position, openedBy: source, anchor: on, row });
    return true;
  }, []);

  // The row it is open for is marked while it is open, and no longer once it closes, opens on another
  // row, or the hook's component goes. Before paint, so no frame shows the menu without its row.
  const row = state?.row ?? null;
  useLayoutEffect(() => {
    if (!row) return;
    row.setAttribute('data-context-target', '');
    return () => row.removeAttribute('data-context-target');
  }, [row]);
  const keyboardAt = (element: HTMLElement) => (latest.current.keyboardPosition ?? belowFocus)(element);

  const triggerProps = useMemo<ContextMenuTrigger['triggerProps']>(() => ({
    onKeyDown(event) {
      // An open menu rendered inside the element sends its keys here through React's tree.
      if (event.defaultPrevented || !isMenuKey(event) || !event.currentTarget.contains(event.target as Node)) return;
      keyed.current = performance.now();
      if (request(event.currentTarget, event.target, keyboardAt(event.currentTarget), 'keyboard')) event.preventDefault();
    },
    onContextMenu(event) {
      if (event.defaultPrevented || !event.currentTarget.contains(event.target as Node)) return;
      // The key sends this event too, after its keydown, on some platforms; Chromium marks one from
      // a key with no pointer type.
      const type = (event.nativeEvent as MouseEvent & { pointerType?: string }).pointerType;
      const fromKey = type === '' || (type === undefined && performance.now() - keyed.current < KEY_TO_EVENT_MS);
      keyed.current = -Infinity;
      if (fromKey && isOpen.current) { event.preventDefault(); return; }
      const position = fromKey ? keyboardAt(event.currentTarget) : { x: event.clientX, y: event.clientY };
      if (request(event.currentTarget, event.target, position, fromKey ? 'keyboard' : 'pointer')) event.preventDefault();
    },
  }), [request]);

  const close = useCallback(() => setState(null), []);
  const openAt = useCallback((position: ContextMenuPosition, source: ContextMenuSource = 'pointer', anchor: Element | null = null) => setState({ position, openedBy: source, anchor, row: null }), []);
  return {
    triggerProps,
    menuProps: {
      open: state !== null,
      position: state?.position ?? null,
      anchor: state?.anchor ?? null,
      openedBy: state?.openedBy ?? 'pointer',
      onOpenChange: (next: boolean) => { if (!next) close(); },
    },
    openAt,
    close,
  };
}
