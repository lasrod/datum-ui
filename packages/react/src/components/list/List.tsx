import { useEffect, useId, useImperativeHandle, useLayoutEffect, useRef, useState, type FocusEvent, type KeyboardEvent, type PointerEvent, type ReactNode, type Ref, type RefObject } from 'react';
import { focusRowInView, isMenuKey, KEY_TO_EVENT_MS } from '../../interaction';
import { CONTROLS, cx, ids, isGiven, nextIndex, shownText, shortMeta, textOf } from '../../internal';
import { OpenableMenu } from '../../components/menu/Menu';
import type { MenuAnchor } from '../../menuList';

export type ListItem<V extends string> = {
  value: V;
  label: ReactNode;
  icon?: ReactNode;
  meta?: ReactNode;
  /**
   * A second line under the label (decisions/0048, #136), such as a finding's marks. It describes the
   * option (`aria-describedby`) and is not part of its name. With one, the label wraps to two lines at
   * most and the second line to one, each cut with an ellipsis: give the full text elsewhere, such as
   * in the selected item's details. Over a description of two lines (`descriptionLines`) the label is whole.
   */
  description?: ReactNode;
  /**
   * A line under the description, or under the label where there is none, that explains the row, such as why a
   * search found it and where it is (decisions/0094). It wraps and is never cut. It describes the option after
   * the description, and is not part of its name.
   */
  detail?: ReactNode;
  /** 1-based nesting level for outliner-style indentation. */
  level?: number;
  disabled?: boolean;
};

/** A group of items under a heading (decisions/0048, #137). `id` keys it and is never shown. */
export type ListGroup<V extends string> = {
  id: string;
  heading: ReactNode;
  /** How many the group has in all, at the heading's end and in the group's name: "Some of the words 21". */
  count?: ReactNode;
  items: ReadonlyArray<ListItem<V>>;
  /** The rest of a long group, from an option at its end, while there is more to show. */
  more?: ListGroupMore;
};

/**
 * The last option of a group that has more items than it shows (decisions/0094). The arrows, Home and End reach it as
 * any option, and it is never selected: Enter, Space or a click calls `onMore`, and nothing else does. When the items
 * it asked for arrive, the focus goes from it to the first of them, unless the person has moved on.
 */
export type ListGroupMore = {
  /** Copy, such as "Show 50 more". */
  label: string;
  /** Give the group more items, then or later; leave `more` out of it once it shows them all. */
  /** Not called again until the product has rendered the list again, with the rows or, after a failure, without them. */
  onMore: () => void;
};

/** What a product can ask of a list from outside it, by `ref`. */
export type ListBoxHandle<V extends string> = {
  /** Scrolls an item's row into view, the least distance that shows it. It moves neither focus nor selection. */
  reveal: (value: V) => void;
  /**
   * Gives an item the focus and the Tab stop, in view, and selects and opens nothing. With no value, the selected item,
   * else the first available one. False, and nothing done, where the item is not in the list as drawn, or is unavailable:
   * after adding items, call it from an effect.
   */
  focus: (value?: V) => boolean;
};

type ListBoxCommon<V extends string> = {
  label: string;
  className?: string;
  ref?: Ref<ListBoxHandle<V>>;
  /** The lines an item's `description` may take before it is cut: 1 by default. For an excerpt, 2, under a label that is never cut. */
  descriptionLines?: 1 | 2;
  /**
   * ↑ on the first available item, in place of going round to the last: for a list under the field it belongs to, whose
   * ↓ came here. A held ↑ stops at the first item, and leaves with the next press.
   */
  onLeaveStart?: () => void;
  /**
   * For a list among the headings, text and fields of a padded page or panel: its labels line up with
   * them, and its rows reach 8px past them (decisions/0059). What holds it needs at least 8px of inline
   * padding. Without it the rows go from edge to edge of what holds the list.
   */
  inset?: boolean;
} & (
  | { items: ReadonlyArray<ListItem<V>>; groups?: never }
  /**
   * Groups under headings in one list, in place of `items`: one Tab stop, and the arrows, Home and End
   * cross from group to group. A group with no items is left out. Values are unique across the groups.
   */
  | { groups: ReadonlyArray<ListGroup<V>>; items?: never }
);

/**
 * A menu of commands on a row (decisions/0067, #253), from a "⋯" the list owns: on the selected row, after the list
 * in the Tab order, and, where the pointer can hover, on the row under it, which it opens without selecting.
 */
export type ListRowAction<V extends string> = {
  /**
   * Whether a row has commands now. Where it is false there is no "⋯" on the row and no Tab stop for one; the room at its
   * end stays, so the texts line up. Without it every available row has them.
   */
  when?: (item: ListItem<V>) => boolean;
  /** The menu's items for a row: `MenuItem`, `MenuSection`, `MenuSeparator` and `Submenu`. */
  children: (item: ListItem<V>) => ReactNode;
  /** Every item's id, the row's value, and the trigger, to anchor a consequence of the command. */
  onAction?: (id: string, value: V, anchor: MenuAnchor | null) => void;
  /**
   * The words round the row's name, for the trigger's and the menu's name: copy. `(name) => "Actions for " + name`
   * by default, "Actions for Sn1: Evidence is stale"; in Japanese give `(name) => `${name}の操作``.
   */
  actionLabel?: (name: string) => string;
  /** The whole name for a row, in place of the one made from its label: where the label is not text. */
  label?: (item: ListItem<V>) => string;
};

/** Selection: the arrows, Home, End and a click choose an item, and the list shows which. */
type ListBoxSelect<V extends string> = ListBoxCommon<V> & {
  value: V | null;
  onChange: (value: V) => void;
  onAction?: never;
  /**
   * `manual` where choosing an item does much, such as opening it in another view (decisions/0093): the arrows, Home, End
   * and typing a name move the focus only, and Enter, Space or a click calls `onChange` with the item, also when it is
   * the selected one already. The selected item stays marked while the focus goes along the others.
   * `automatic`, the default: the selection follows the focus.
   */
  activation?: 'automatic' | 'manual';
  /** A menu of commands on the selected row, and on the row under the pointer (decisions/0067). */
  rowAction?: ListRowAction<V>;
};

/**
 * Action (decisions/0047, #128): each item opens something, such as a recent file. The arrows, Home
 * and End move the focus only, and nothing is selected; Enter, Space or a click opens the focused item.
 */
type ListBoxAction<V extends string> = ListBoxCommon<V> & {
  onAction: (value: V) => void;
  value?: never;
  onChange?: never;
  /** An action list's arrows only move already, and it has no selected row. */
  activation?: never;
  /** Only in a selection list: an action list has no selected row to hold it. */
  rowAction?: never;
};

type ListBoxProps<V extends string> = ListBoxSelect<V> | ListBoxAction<V>;

/** An item as the list draws it: a group's `more` is an option too, in its place among the items, and never a value. */
type Row<V extends string> = ListItem<V> & { more?: { group: ListGroup<V>; onMore: () => void } };

/** A group's items and its `more`, in order. */
const rowsOf = <V extends string>(group: ListGroup<V>): ReadonlyArray<Row<V>> => group.more
  ? [...group.items, { value: `datum-more:${group.id}` as V, label: group.more.label, more: { group, onMore: group.more.onMore } }]
  : group.items;

/** How long after a key the next one still adds to the name being typed, as in a `Tree`. */
const TYPEAHEAD_MS = 500;

/**
 * Where the focus goes back to after the items change under it (#145, decisions/0050): in a selection list
 * whose value changed in the same change, the newly selected item if it is available; else the item with
 * the value that had the focus, if it is still there and available; else the selected item, in a selection
 * list; else the item now at the place it had, the last if the list is shorter, or the nearest available one
 * after it, then before it. When no item is available, the item that had the focus if it is still there,
 * else the selected item, else the first (decisions/0052). -1 when the list is empty.
 */
function refocusIndex<V extends string>(
  items: ReadonlyArray<ListItem<V>>, value: V, place: number, selectedIndex: number, selectionChanged: boolean,
): number {
  const selected = selectedIndex >= 0 && !items[selectedIndex]?.disabled;
  if (selectionChanged && selected) return selectedIndex;
  const same = items.findIndex((item) => item.value === value);
  if (same >= 0 && !items[same]?.disabled) return same;
  if (selected) return selectedIndex;
  const at = Math.min(Math.max(place, 0), items.length - 1);
  for (let i = at; i < items.length; i++) if (!items[i]?.disabled) return i;
  for (let i = at - 1; i >= 0; i--) if (!items[i]?.disabled) return i;
  return items.length > 0 ? Math.max(same >= 0 ? same : selectedIndex, 0) : -1;
}

/** The most frames a closing menu is waited for to give the focus back. */
const MENU_GONE_FRAMES = 120;

const ACTION_LABEL = (name: string) => `Actions for ${name}`;

/** A pointer that can rest on a row without pressing it: a mouse or a trackpad, not a touch screen. */
const canHover = () => typeof window !== 'undefined' && typeof window.matchMedia === 'function'
  && window.matchMedia('(hover: hover) and (pointer: fine)').matches;

declare const process: { env: { NODE_ENV?: string } };

/**
 * A row action's state and placement (decisions/0067): which row's menu is open, the row under a pointer that can
 * hover, and the buttons' places on their rows, kept as the rows scroll, wrap, resize or are drawn again.
 */
function useRowAction<V extends string>(
  rowAction: ListRowAction<V> | undefined, items: ReadonlyArray<Row<V>>, value: V | null, list: RefObject<HTMLElement | null>,
  /** Gives a row the focus and the Tab stop, in view; false when it is gone or unavailable. */
  landOn: RefObject<(value: V) => boolean>,
) {
  const on = rowAction !== undefined;
  const frame = useRef<HTMLDivElement>(null);
  const main = useRef<HTMLButtonElement>(null);
  const second = useRef<HTMLButtonElement>(null);
  const [openers] = useState(() => ({ main: { current: null as (() => void) | null }, second: { current: null as (() => void) | null } }));
  // The row under a pointer that can hover, when it is available, and where that pointer last was.
  const [hover, setHover] = useState<V | null>(null);
  const pointerAt = useRef<{ x: number; y: number } | null>(null);
  // The row a menu is open for, whether from the second button, on a row that is not selected, and whether by the menu key.
  const [opened, setOpen] = useState<{ value: V; hover: boolean; key: boolean } | null>(null);
  // The row whose menu the menu key asked for, until it opens. `byKey` is that menu, until it has given the focus back.
  const [asked, setAsked] = useState<V | null>(null);
  const byKey = useRef<V | null>(null);
  // The pointer's row as its menu closes: its button stays until the focus is back from the menu, so it is
  // never lost with the button.
  const [closing, setClosing] = useState<V | null>(null);
  const acts = (item: Row<V>) => !item.disabled && (rowAction?.when?.(item) ?? true);
  const found = value === null ? undefined : items.find((item) => item.value === value);
  // An unavailable row, or one the product says has no commands, has no action, selected or under the pointer.
  const selected = found && acts(found) ? found : undefined;
  const pointed = (opened?.hover ? opened.value : null) ?? asked ?? closing ?? hover;
  const pointedItem = pointed !== null && pointed !== value ? items.find((item) => item.value === pointed && acts(item)) : undefined;
  // A menu whose trigger is gone, because its row was unselected, selected, removed or made unavailable, is closed:
  // nothing is marked for it and nothing acts on another row.
  const open = opened && (opened.hover ? pointedItem?.value === opened.value : selected?.value === opened.value) ? opened : null;
  // eslint-disable-next-line react-hooks/exhaustive-deps -- runs after every render on purpose, and sets state only behind its guard
  useLayoutEffect(() => {
    if (opened && !open) setOpen(null);
  });
  const tabStop = () => list.current?.querySelector<HTMLElement>('[role="option"][tabindex="0"]') ?? undefined;

  // A trigger that goes while it has the focus, or while its menu is open, which gives the focus back to it, would
  // leave the focus on nothing: it goes to the list's Tab stop instead, once the menu has given it back.
  // Which button has the focus, by its own focus and blur, since a button taken out of the page says nothing.
  const focused = useRef<HTMLButtonElement | null>(null);
  const lostWith = (node: HTMLButtonElement) => {
    const had = focused.current === node || node.contains(document.activeElement);
    if (focused.current === node) focused.current = null;
    const wasOpen = node.getAttribute('aria-expanded') === 'true';
    if (had || wasOpen) handBack(node, wasOpen ? rowOf.current : null);
  };
  // The row whose menu opened last.
  const rowOf = useRef<V | null>(null);
  // How many menus have opened, so one that closed knows whether another has opened since.
  const openings = useRef(0);
  // Once a closing menu has given the focus back: if it found nothing to land on (the trigger gone or hidden), or, with
  // `always`, its trigger, which is no place to stay, the row the menu was for takes it. If that has gone, the list's
  // Tab stop does.
  // The menu may take longer than a frame to go, and gives the focus back a frame after that: it is waited for while
  // the focus is still in it, and two frames more. A menu opened since then has the focus, and its own closing.
  const handBack = (node: HTMLButtonElement | null, row: V | null, always = false, then?: () => void) => {
    const opening = openings.current;
    let left = MENU_GONE_FRAMES;
    let settled = 0;
    const look = () => {
      const active = document.activeElement;
      if (openings.current !== opening) {
        then?.();
        return;
      }
      settled = active?.closest('[role="menu"]') ? 0 : settled + 1;
      if (settled < 2 && left > 0) {
        left -= 1;
        requestAnimationFrame(look);
        return;
      }
      if (!active || active === document.body || !active.isConnected || (active === node && (always || node.hidden))) {
        if (row === null || !landOn.current(row)) focusRowInView(tabStopRef.current());
      }
      then?.();
    };
    requestAnimationFrame(look);
  };
  // One ref function per button for the hook's life, so its cleanup runs when the button goes, not on every render.
  const tabStopRef = useRef(tabStop);
  tabStopRef.current = tabStop;
  const [tracked] = useState(() => {
    // Called with null when the button goes: through Menu's trigger the ref is a plain callback, with no cleanup.
    const track = (slot: RefObject<HTMLButtonElement | null>) => {
      let last: HTMLButtonElement | null = null;
      return (node: HTMLButtonElement | null) => {
        if (node) {
          last = node;
          slot.current = node;
          return;
        }
        if (last) lostWith(last);
        if (slot.current === last) slot.current = null;
        last = null;
      };
    };
    return { main: track(main), second: track(second) };
  });

  // Each button in the middle of its row, from the rows as drawn; hidden while its row is scrolled out of a list
  // that scrolls, unless its menu is open, which is anchored to it; and the focus, if it had it, back to the list.
  const place = useRef(() => {});
  place.current = () => {
    const box = frame.current;
    const rows = list.current;
    if (!box || !rows) return;
    const clips = getComputedStyle(rows).overflowY !== 'visible';
    const view = rows.getBoundingClientRect();
    const top = clips ? view.top + rows.clientTop : -Infinity;
    const bottom = clips ? top + rows.clientHeight : Infinity;
    const from = box.getBoundingClientRect().top;
    for (const [button, item] of [[main.current, selected], [second.current, pointedItem]] as const) {
      if (!button || !item) continue;
      const row = rows.querySelector<HTMLElement>(`[role="option"][data-index="${items.indexOf(item)}"]`);
      button.hidden = false;
      const at = row?.getBoundingClientRect();
      // Under a coarse pointer it is as high as its row, up to 48px (list.css).
      if (at) button.style.setProperty('--datum-row-block-size', `${at.height}px`);
      const size = button.offsetHeight;
      const y = at ? at.top + (at.height - size) / 2 : 0;
      button.style.insetBlockStart = `${y - from}px`;
      if ((at && y >= top - 0.5 && y + size <= bottom + 0.5) || button.getAttribute('aria-expanded') === 'true') continue;
      if (document.activeElement === button) tabStop()?.focus({ preventScroll: true });
      button.hidden = true;
    }
  };
  // The row under a pointer that can hover, from where it is: also after the rows moved under a pointer at rest.
  const hovered = (x: number, y: number): V | null => {
    const target = document.elementFromPoint(x, y);
    if (!target || target.closest('.datum-list-row-action')) return hover;
    const row = target.closest<HTMLElement>('[role="option"]');
    const item = row && list.current?.contains(row) ? items[Number(row.dataset.index)] : undefined;
    return item && !item.disabled && !item.more ? item.value : null;
  };
  const rehover = useRef(() => {});
  rehover.current = () => {
    const at = pointerAt.current;
    if (!at) return;
    const next = hovered(at.x, at.y);
    if (next !== hover) setHover(next);
  };
  // Every option is watched for a change of size, as it is drawn: one drawn again, in another group or after a
  // change, is watched from then on, and one that has gone is let go.
  const watch = useRef<{ observer: ResizeObserver; options: Set<Element> } | null>(null);
  useLayoutEffect(() => {
    if (!on) return;
    place.current();
    const watching = watch.current;
    const rows = list.current;
    if (!watching || !rows) return;
    const now = new Set<Element>(rows.querySelectorAll('[role="option"]'));
    for (const option of watching.options) if (!now.has(option)) watching.observer.unobserve(option);
    for (const option of now) if (!watching.options.has(option)) watching.observer.observe(option);
    watching.options = now;
  });
  useEffect(() => {
    const rows = list.current;
    const box = frame.current;
    if (!on || !rows || !box) return undefined;
    const again = () => place.current();
    const scrolled = () => {
      place.current();
      rehover.current();
    };
    rows.addEventListener('scroll', scrolled, { passive: true });
    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(again);
      observer.observe(box);
      observer.observe(rows);
      const options = new Set<Element>(rows.querySelectorAll('[role="option"]'));
      options.forEach((option) => observer.observe(option));
      watch.current = { observer, options };
    }
    return () => {
      rows.removeEventListener('scroll', scrolled);
      watch.current?.observer.disconnect();
      watch.current = null;
    };
  }, [on, list]);

  const nameOf = (item: ListItem<V>) => rowAction?.label?.(item) ?? (rowAction?.actionLabel ?? ACTION_LABEL)(textOf(item.label).trim());
  const unnamed = on && !rowAction.label && [selected, pointedItem].some((item) => item && !textOf(item.label).trim());
  useEffect(() => {
    if (!unnamed) return;
    let development = false;
    try {
      development = process.env.NODE_ENV !== 'production';
    } catch {
      development = false;
    }
    if (development) console.warn('DATUM: a ListBox row action is named from the text of its row\'s label. This label is not text: give rowAction a `label`.');
  }, [unnamed]);

  const menu = (item: ListItem<V>, pointer: boolean) => {
    const name = nameOf(item);
    const act = rowAction?.onAction;
    return (
      <OpenableMenu key={`${pointer ? 'pointer' : 'selected'} ${item.value}`} label={name} tooltip={name} placement="bottom end" opener={pointer ? openers.second : openers.main}
        onAction={act ? (id, anchor) => act(id, item.value, anchor) : undefined}
        onOpenChange={(next) => {
          const key = byKey.current === item.value;
          if (next) {
            rowOf.current = item.value;
            openings.current += 1;
            setAsked(null);
            setOpen({ value: item.value, hover: pointer, key });
            return;
          }
          setOpen(null);
          byKey.current = null;
          // The selected row's button keeps the focus the menu gives back to it, unless it is hidden by now, its row
          // scrolled out while the menu was open, or the row had the focus when the menu key opened it.
          if (!pointer) {
            handBack(main.current, item.value, key);
            return;
          }
          // The second button is not a Tab stop and goes with the pointer: the focus goes on to its row.
          setClosing(item.value);
          handBack(second.current, item.value, true, () => setClosing((row) => (row === item.value ? null : row)));
        }}
        trigger={(
          <button type="button" ref={pointer ? tracked.second : tracked.main} className="datum-list-row-action" aria-label={name}
            aria-keyshortcuts="Shift+F10"
            data-hover={pointer && asked !== item.value && !(opened?.key && opened.value === item.value) ? '' : undefined} tabIndex={pointer ? -1 : undefined}
            onFocus={(event) => { focused.current = event.currentTarget; }}
            onBlur={(event) => { if (focused.current === event.currentTarget) focused.current = null; }} />
        )}>
        {rowAction?.children(item)}
      </OpenableMenu>
    );
  };

  const hasMenu = (item: Row<V>) => on && !item.more && acts(item);
  // The menu key's menu opens once its button is drawn and placed, and shown, or it would have no place.
  const openFrom = (button: HTMLButtonElement | null, open: (() => void) | null) => {
    if (button) button.hidden = false;
    open?.();
  };
  useEffect(() => {
    if (asked === null) return;
    if (second.current && pointedItem?.value === asked) openFrom(second.current, openers.second.current);
    else byKey.current = null;
    setAsked(null);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- once for each ask, with the button of that render
  }, [asked]);
  // Some platforms send a `contextmenu` event after the key: it is spent on this menu, so neither the browser's nor the
  // product's own menu opens over it.
  const spend = useRef(() => {});
  useEffect(() => () => spend.current(), []);
  const spendContextMenu = () => {
    spend.current();
    const until = (event: MouseEvent) => {
      const { pointerType } = event as MouseEvent & { pointerType?: string };
      if (pointerType) return;
      event.preventDefault();
      event.stopPropagation();
      spend.current();
    };
    const timer = setTimeout(() => spend.current(), KEY_TO_EVENT_MS);
    document.addEventListener('contextmenu', until, true);
    spend.current = () => {
      clearTimeout(timer);
      document.removeEventListener('contextmenu', until, true);
      spend.current = () => {};
    };
  };

  return {
    hasMenu,
    /** Opens a row's menu for the menu key; false when the row has none. */
    openByKey: (item: Row<V>): boolean => {
      if (!hasMenu(item)) return false;
      spendContextMenu();
      byKey.current = item.value;
      if (selected?.value === item.value) openFrom(main.current, openers.main.current);
      else setAsked(item.value);
      return true;
    },
    /** What the list's options take: the row under the pointer's look, and the mark of the row a menu is open for. */
    optionProps: (item: ListItem<V>) => on ? {
      'data-hover': hover === item.value && open?.value !== item.value ? '' : undefined,
      'data-context-target': open?.value === item.value ? '' : undefined,
    } : {},
    /** The list in its frame, with the buttons after it; the list alone without a row action. */
    frame: (listElement: ReactNode) => on ? (
      <div ref={frame} className="datum-list-frame"
        onPointerMove={(event: PointerEvent<HTMLDivElement>) => {
          if (event.pointerType === 'touch' || !canHover()) return;
          pointerAt.current = { x: event.clientX, y: event.clientY };
          const target = event.target as Element;
          if (target.closest('.datum-list-row-action')) return;
          const row = target.closest<HTMLElement>('[role="option"]');
          const item = row && list.current?.contains(row) ? items[Number(row.dataset.index)] : undefined;
          const next = item && !item.disabled && !item.more ? item.value : null;
          if (next !== hover) setHover(next);
        }}
        onPointerLeave={() => {
          pointerAt.current = null;
          setHover(null);
        }}>
        {listElement}
        {/* With no row selected, or one with no action, the button is there, hidden, so the rows keep its room. */}
        {selected ? menu(selected, false) : <button type="button" className="datum-list-row-action" hidden tabIndex={-1} />}
        {pointedItem ? menu(pointedItem, true) : null}
      </div>
    ) : listElement,
  };
}

/**
 * Single-selection list (WAI-ARIA listbox): one Tab stop, Up/Down/Home/End move
 * and select. Selection is marked on the inline-start edge. With nothing selected, Down selects
 * the first available item and Up the last, as a native list box does (decisions/0049), and Enter or
 * Space the focused one (decisions/0052). Typing a name goes to the next item whose label starts with
 * it. With no available item the first still holds the Tab stop, so the list can be read.
 *
 * With `onAction` instead of `value` and `onChange`, a list of things to open (decisions/0047):
 * Up/Down/Home/End move the focus only, every option is `aria-selected="false"`, and Enter or
 * Space with no modifier, or a click, calls `onAction` with the focused item. A held key opens
 * once. The Tab stop stays on the last item focused, also after the window loses the focus, and
 * is never drawn as a selection.
 *
 * An item's `description` is a second line, read as the option's description (decisions/0048). With
 * `groups` in place of `items`, the options stand in groups, each named by its heading, which is never
 * focused: the list keeps one Tab stop and the keys move through every group's items in order.
 *
 * When the items change under the focus (decisions/0050), the focus stays on its item, also when the
 * item moves to another group; if the item goes, the focus goes to the item now at its place. Only
 * when the focus was in the list: it is never taken from anything else.
 *
 * `rowAction`, in a selection list, gives the selected row a menu of commands from a "⋯" at its end (decisions/0067):
 * a button after the list, next in the Tab order, named for the row ("Actions for Sn1: Evidence is stale"), as its
 * menu is. Every row keeps room for it, so no label moves as it does. Where the pointer can hover, the row under it
 * has one too, not a Tab stop, which opens that row's menu without selecting it. The row a menu is open for has
 * `data-context-target` while it is open. The list is then in a `.datum-list-frame`, and `className` stays on the list.
 *
 * `activation="manual"`, in a selection list, is an action list's keys with a selection (decisions/0093): the arrows move
 * the focus, and Enter, Space or a click chooses, the selected item too. The Tab stop is the item last focused; when
 * `value` changes while the focus is elsewhere, it is the selected item again. Items that go under the focus leave it on
 * the item now at their place, not on the selected one, which the person had moved away from.
 *
 * For an expandable hierarchy use `Tree`; `level` here only
 * indents a flat list.
 */
export function ListBox<V extends string>(props: ListBoxProps<V>) {
  const { label, className, inset, descriptionLines = 1, onLeaveStart } = props;
  const groups = props.groups?.filter((group) => group.items.length > 0);
  // Every item in order, across the groups: the keys and the Tab stop work on this.
  const items: ReadonlyArray<Row<V>> = groups ? groups.flatMap(rowsOf) : props.items ?? [];
  const action = props.onAction !== undefined;
  // The arrows move the focus only, and a press acts: an action list, and a selection list with manual activation.
  const roves = action || props.activation === 'manual';
  const id = useId();
  const ref = useRef<HTMLElement>(null);
  // The Tab stop where the arrows only move the focus: the item last focused, kept when the focus leaves the list (a
  // blur to another window has no related target, and must not lose it).
  const [last, setLast] = useState<V | null>(null);
  // A selection list's Tab stop while nothing available is selected, once the focus was given back to an
  // item after its own went (#145), or moved from there by a choice the product has not taken. It holds
  // only while `value` is what it was then: any new value, the product's own included, ends it. `apart`: it holds beside
  // an available selected item too, on what the focus reaches without selecting it (decisions/0094).
  const [caret, setCaret] = useState<{ item: V; value: V | null; apart?: boolean } | null>(null);
  // The group whose `more` was pressed and how many items it had, until the first one more is drawn.
  const asked = useRef<{ group: string; count: number } | null>(null);
  // The groups whose `more` was called since the product last rendered the list: a second press adds nothing. Its next
  // render, with the rows or without them, ends that. The list's own renders keep the same props.
  const calling = useRef<{ props: ListBoxProps<V>; groups: string[] }>({ props, groups: [] });
  // Whether the last single click was on a `more`: the click after it, of a double click, may be on a row that came there.
  const clickedMore = useRef(false);
  // The option that has the focus, while the focus is in the list (#145). An option that moves to another
  // group is mounted again under that group, and one that goes is removed: either way the browser leaves
  // the focus on the page's body, and the effect below gives it back.
  const held = useRef<{ element: HTMLElement; value: V } | null>(null);
  // The items and the value as last drawn, to find where the option that had the focus stood, and whether
  // the product chose another item in the same change.
  const drawn = useRef(items);
  const drawnValue = useRef<V | null | undefined>(action ? null : props.value);
  // The item an Enter or Space is pressing, for the pressed look, until the key comes up.
  const [pressed, setPressed] = useState<V | null>(null);
  const value = action ? null : props.value;
  const landOn = useRef<(wanted: V) => boolean>(() => false);
  const row = useRowAction(action ? undefined : props.rowAction, items, value, ref, landOn);
  const firstEnabled = items.findIndex((item) => !item.disabled);
  const selectedIndex = items.findIndex((item) => item.value === value);
  // A new value ends the caret for good, so a value cleared again later starts from the first (decisions/0049).
  if (caret && caret.value !== value) setCaret(null);
  // An unavailable item holds the Tab stop only when no item is available, so a list that is unavailable for
  // a moment keeps the user's place.
  const holds = (item: Row<V>) => !item.disabled || firstEnabled < 0;
  const lastIndex = roves ? items.findIndex((item) => item.value === last && holds(item)) : -1;
  const selectedAvailable = selectedIndex >= 0 && !items[selectedIndex]?.disabled;
  const caretIndex = !roves && caret && caret.value === value && (caret.apart || !selectedAvailable)
    ? items.findIndex((item) => item.value === caret.item && holds(item)) : -1;
  // With no available item, the first: the list is still reached and read, and says it is unavailable (#129).
  const first = Math.max(firstEnabled, 0);
  const focusIndex = roves
    ? (lastIndex >= 0 ? lastIndex : selectedAvailable ? selectedIndex : first)
    : caretIndex >= 0 ? caretIndex : selectedIndex >= 0 ? selectedIndex : first;

  // After the items change, give the focus back if the change lost it (#145, decisions/0050): its option
  // was mounted again under another group, removed, or moved and not given back. Only when the focus was in
  // the list and is now nowhere, so it is never taken from anything else.
  // eslint-disable-next-line react-hooks/exhaustive-deps -- runs after every render on purpose, and sets state only behind its guard
  useLayoutEffect(() => {
    const was = held.current;
    const before = drawn.current;
    const valueBefore = drawnValue.current;
    drawn.current = items;
    drawnValue.current = value;
    // A value other than the one the name being typed chose, such as the product's own, ends that choice.
    if (value !== valueBefore && value !== typed.current.chosen) typed.current.chosen = null;
    // With manual activation, an item selected from elsewhere is where the next Tab arrives.
    if (roves && value !== valueBefore && !was) setLast(null);
    const active = document.activeElement;
    // More items came where a group's `more` stood: the focus goes to the first of them, if it is still on that option
    // or was lost with it.
    const waiting = asked.current;
    const group = waiting ? groups?.find((each) => each.id === waiting.group) : undefined;
    const added = group?.items[waiting!.count];
    if (waiting && (added || !group)) asked.current = null;
    if (added && was?.value === `datum-more:${waiting!.group}` && (!active || active === document.body || active === was.element)) {
      const at = items.indexOf(added);
      const open = items.findIndex((item, i) => i >= at && !item.disabled);
      land(open >= 0 ? open : at);
      return;
    }
    if (!was) return;
    if (active === was.element || (active && active !== document.body)) return;
    held.current = null;
    const index = refocusIndex(items, was.value, before.findIndex((item) => item.value === was.value),
      roves ? -1 : selectedIndex, !roves && value !== valueBefore);
    const item = items[index];
    if (!item) return;
    // The Tab stop goes with the focus: where the arrows only move it, the item focused; else the selected item,
    // or the item the focus is given to when that is another.
    if (roves) setLast(item.value);
    else if (index !== selectedIndex) setCaret({ item: item.value, value, apart: caret?.apart });
    focusRowInView(options()?.[index]);
  });

  // Over a lost window focus the list keeps hold of its option, which the focus comes back to. Anything the
  // user does elsewhere on the page when they come back lets go of it: a press, or a focus, outside the list.
  useEffect(() => {
    const outside = (event: Event) => {
      if (held.current && !(event.target instanceof Node && ref.current?.contains(event.target))) held.current = null;
    };
    const back = () => {
      if (held.current && !ref.current?.contains(document.activeElement)) held.current = null;
    };
    document.addEventListener('pointerdown', outside, true);
    document.addEventListener('focusin', outside, true);
    window.addEventListener('focus', back);
    return () => {
      document.removeEventListener('pointerdown', outside, true);
      document.removeEventListener('focusin', outside, true);
      window.removeEventListener('focus', back);
    };
  }, []);

  const itemAt = (target: EventTarget) => {
    const at = (target as HTMLElement).closest<HTMLElement>('[role="option"]');
    return at ? items[Number(at.dataset.index)] : undefined;
  };
  const plain = (event: KeyboardEvent) => !(event.altKey || event.ctrlKey || event.metaKey || event.shiftKey);

  const options = () => ref.current?.querySelectorAll<HTMLElement>('[role="option"]');

  /** Gives an item the focus and the Tab stop, and selects nothing. */
  const land = (index: number) => {
    const item = items[index];
    if (!item) return;
    if (roves) setLast(item.value);
    else setCaret(index === selectedIndex ? null : { item: item.value, value, apart: true });
    focusRowInView(options()?.[index]);
  };

  landOn.current = (wanted) => {
    const index = items.findIndex((item) => item.value === wanted);
    if (!items[index] || items[index].disabled) return false;
    land(index);
    return true;
  };

  // One handle for the list's life, so a `ref` that keeps it in state is set once. Its methods are the latest.
  const latest = useRef<ListBoxHandle<V>>(null);
  latest.current = {
    reveal: (wanted) => {
      options()?.[items.findIndex((item) => item.value === wanted)]?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
    },
    focus: (wanted) => {
      const index = wanted !== undefined ? items.findIndex((item) => item.value === wanted) : selectedAvailable ? selectedIndex : firstEnabled;
      return items[index] !== undefined && landOn.current(items[index].value);
    },
  };
  // The same object for a `ref` that changes too: React makes the handle again for each new `ref`, as an inline one is.
  const [stable] = useState<ListBoxHandle<V>>(() => ({
    reveal: (wanted) => latest.current?.reveal(wanted),
    focus: (wanted) => latest.current?.focus(wanted) ?? false,
  }));
  useImperativeHandle(props.ref, () => stable, [stable]);

  // Typing a name (#129): the next available item whose label starts with it. The label is read from the
  // page, since it may be any node, without its visually hidden text; never the meta, the second line or a group's heading.
  const typed = useRef<{ text: string; at: number; chosen: V | null }>({ text: '', at: 0, chosen: null });
  const typing = () => typed.current.text !== '' && Date.now() - typed.current.at <= TYPEAHEAD_MS;
  const typeahead = (key: string, from: number): number | null => {
    const more = typing();
    const text = (more ? typed.current.text : '') + key.toLocaleLowerCase();
    typed.current = { text, at: Date.now(), chosen: more ? typed.current.chosen : null };
    // A repeated letter goes through the items that start with it.
    const query = [...text].every((c) => c === text[0]) ? text[0]! : text;
    const start = query.length === 1 ? from + 1 : Math.max(from, 0);
    const names = options();
    for (let i = 0; i < items.length; i++) {
      const index = (start + i) % items.length;
      if (items[index]?.disabled || items[index]?.more) continue;
      const label = names?.[index]?.querySelector('.datum-list-item-label');
      // A label with nothing but hidden text, beside an icon, is found by that.
      const name = label ? shownText(label).trim() || (label.textContent ?? '').trim() : '';
      if (name.toLocaleLowerCase().startsWith(query)) return index;
    }
    return null;
  };

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    // A key on a control inside an item, such as a toggletip in its meta, or in what that control opened,
    // is the control's (#177).
    if (!(event.target as Element).matches('[role="option"]')) return;
    // With nothing selected, a selection list's keys start from before the first item, as a native list
    // box's do (#140). Not when the focus was given back to an item after its own went (#145): the keys go
    // on from there.
    const unselected = !roves && selectedIndex < 0 && caretIndex < 0;
    // A space within a name being typed is part of it; on its own it is a press.
    if (event.key.length === 1 && (event.key !== ' ' || typing())
      && !(event.altKey || event.ctrlKey || event.metaKey || event.nativeEvent.isComposing)) {
      const index = typeahead(event.key, unselected ? -1 : focusIndex);
      if (event.key === ' ') event.preventDefault();
      if (index === null) return;
      event.preventDefault();
      // A longer name that still fits the item chosen says nothing new: the choice is said once. What this
      // name chose last comes before `value`, which a product may set later.
      const found = items[index]!.value;
      if (!roves && !caret?.apart && found === (typed.current.chosen ?? value)) focusRowInView(options()?.[index]);
      else goTo(index);
      typed.current.chosen = found;
      return;
    }
    if (event.key !== 'Shift') typed.current.text = '';
    // The menu key opens the row's own menu, where it has one; else the key is the product's or the browser's.
    if (isMenuKey(event)) {
      const item = itemAt(event.target);
      if (item && (event.repeat ? row.hasMenu(item) : row.openByKey(item))) event.preventDefault();
      return;
    }
    if (roves && (event.key === 'Enter' || event.key === ' ')) {
      if (!plain(event)) return;
      // Space never scrolls the page. It opens when it comes up, as a button's does: opened on the way
      // down, a dialog the product opens would take the key's release on its first button.
      event.preventDefault();
      if (event.repeat) return;
      const item = itemAt(event.target);
      if (!item || item.disabled) return;
      setPressed(item.value);
      if (event.key === 'Enter') press(item);
      return;
    }
    if (event.key === 'Enter' || event.key === ' ') {
      // Chooses the focused item when it is not the one chosen already (#148): Tab, then Enter. The event
      // still bubbles, for an action of the product's own; Space never scrolls the page.
      if (!plain(event)) return;
      const item = itemAt(event.target);
      const chooses = item !== undefined && !item.disabled && (item.more !== undefined || item.value !== value);
      if (event.key === ' ' || chooses) event.preventDefault();
      if (chooses && !event.repeat) press(item);
      return;
    }
    if (onLeaveStart && event.key === 'ArrowUp' && plain(event) && itemAt(event.target) === items[first]) {
      event.preventDefault();
      if (!event.repeat) onLeaveStart();
      return;
    }
    // Down selects the first available item, the one holding the Tab stop, and Up the last (#140).
    const key = unselected && event.key === 'ArrowDown' ? 'Home' : unselected && event.key === 'ArrowUp' ? 'End' : event.key;
    const index = nextIndex(key, focusIndex, items.length, 'vertical', (i) => !items[i]?.disabled);
    if (index === null) return;
    event.preventDefault();
    goTo(index);
  };

  /** Moves the focus to an item, and in a selection list that follows the focus selects it. */
  const goTo = (index: number) => {
    const item = items[index];
    if (!item) return;
    // Back on the selected item from one that was not selected on the way: nothing new is chosen.
    if (roves || item.more || (caret?.apart && index === selectedIndex)) {
      land(index);
      return;
    }
    select(item.value);
    focusRowInView(options()?.[index]);
  };

  /** What Enter, Space or a click on an item does. */
  const press = (item: Row<V>) => {
    if (item.more) {
      const { group, onMore } = item.more;
      asked.current = { group: group.id, count: group.items.length };
      if (!roves) setCaret({ item: item.value, value, apart: true });
      const already = calling.current.props === props ? calling.current.groups : [];
      if (already.includes(group.id)) return;
      onMore();
      calling.current = { props, groups: [...already, group.id] };
    } else if (props.onAction) props.onAction(item.value);
    else if (roves) props.onChange(item.value);
    else select(item.value);
  };

  // A choice from the item the focus was given back to carries that Tab stop to the item chosen, in case
  // the product does not take it; once it does, the new value ends it.
  const select = (chosen: V) => {
    if (action) return;
    if (caretIndex >= 0) setCaret({ item: chosen, value, apart: caret?.apart });
    props.onChange(chosen);
  };

  const option = (item: Row<V>, index: number) => {
    const described = isGiven(item.description) && item.description !== '';
    const detailed = isGiven(item.detail) && item.detail !== '';
    const text = described || detailed;
    const labelId = text ? `${id}-${index}-label` : undefined;
    const metaId = text && item.meta ? `${id}-${index}-meta` : undefined;
    const descriptionId = described ? `${id}-${index}-description` : undefined;
    const detailId = detailed ? `${id}-${index}-detail` : undefined;
    const itemLabel = <span className="datum-list-item-label" id={labelId}>{item.label}</span>;
    return (
      // eslint-disable-next-line jsx-a11y/click-events-have-key-events -- a press on the row; its keys are the listbox's, on the option
      <li
        key={item.value}
        role="option"
        className="datum-list-item"
        aria-selected={action ? false : item.value === value}
        aria-disabled={item.disabled || undefined}
        // With lines under it, the name is the label (and meta) alone, and the lines its description.
        aria-labelledby={labelId ? [labelId, metaId].filter(Boolean).join(' ') : undefined}
        aria-describedby={ids(descriptionId, detailId)}
        data-level={item.level}
        data-index={index}
        data-more={item.more ? '' : undefined}
        data-pressed={roves && pressed === item.value ? '' : undefined}
        {...row.optionProps(item)}
        tabIndex={index === focusIndex ? 0 : -1}
        onFocus={(event) => {
          held.current = { element: event.currentTarget, value: item.value };
          if (!item.more) asked.current = null;
          if (roves) setLast(item.value);
        }}
        // Where the arrows only move the focus, an unavailable item does not take it from a click, so they and
        // the Tab stop go on from the item that had it.
        onMouseDown={roves && item.disabled ? (event) => event.preventDefault() : undefined}
        onClick={(event) => {
          // So is a click, which Enter or Space on the control also makes.
          const at = event.target as Element;
          if (!event.currentTarget.contains(at) || at.closest(`${CONTROLS}, [role="option"]`) !== event.currentTarget) return;
          if (item.disabled) return;
          // The next letter starts a new name.
          typed.current.text = '';
          // Once per press: the second click of a double click opens nothing more.
          if (event.detail > 1 && (roves || item.more || clickedMore.current)) return;
          clickedMore.current = item.more !== undefined;
          press(item);
        }}
      >
        {item.icon}
        {text ? (
          <span className="datum-list-item-text">
            {itemLabel}
            {described ? <span className="datum-list-item-description" id={descriptionId}>{item.description}</span> : null}
            {detailed ? <span className="datum-list-item-detail" id={detailId}>{item.detail}</span> : null}
          </span>
        ) : itemLabel}
        {item.meta ? <span className="datum-list-item-meta" id={metaId} {...shortMeta(item.meta)}>{item.meta}</span> : null}
      </li>
    );
  };

  const listProps = {
    role: 'listbox',
    'aria-label': label,
    className: cx('datum-list', className),
    onKeyDown,
    onKeyUp: roves ? (event: KeyboardEvent<HTMLElement>) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      const item = itemAt(event.target);
      const was = pressed;
      setPressed(null);
      // Only the Space that went down on this item, with no modifier, opens it.
      if (event.key === ' ' && plain(event) && item && !item.disabled && item.value === was) press(item);
    } : undefined,
    onBlur: (event: FocusEvent<HTMLElement>) => {
      if (roves) setPressed(null);
      const to = event.relatedTarget as Node | null;
      if (to && ref.current?.contains(to)) return;
      const was = held.current;
      if (to) {
        held.current = null;
        return;
      }
      // No related target: a click on the page, which leaves the focus on its body, or the window losing
      // the focus, which leaves it on the option. Once the focus has settled, only the first lets go.
      queueMicrotask(() => {
        if (held.current === was && was && document.activeElement !== was.element) held.current = null;
      });
    },
    'data-action': action ? '' : undefined,
    'data-activation': roves && !action ? 'manual' : undefined,
    'data-description-lines': descriptionLines === 2 ? 2 : undefined,
    'data-inset': inset ? '' : undefined,
  };

  if (groups) {
    // The WAI-ARIA listbox with grouped options: a group's first row is its heading, presentational, and
    // names the group. A <div> holds the groups, since a <ul> may hold only <li>.
    let at = 0;
    return row.frame(
      <div ref={ref as RefObject<HTMLDivElement>} {...listProps}>
        {groups.map((group, g) => {
          const headingId = `${id}-group-${g}`;
          const first = at;
          const rows = rowsOf(group);
          at += rows.length;
          return (
            <ul key={group.id} role="group" className="datum-list-group" aria-labelledby={headingId}>
              <li role="presentation" className="datum-list-heading" id={headingId}>
                {isGiven(group.count)
                  // A space between the two, so the group's name has them apart.
                  ? <><span className="datum-list-heading-text">{group.heading}</span>{' '}<span className="datum-list-heading-count">{group.count}</span></>
                  : group.heading}
              </li>
              {rows.map((item, i) => option(item, first + i))}
            </ul>
          );
        })}
      </div>,
    );
  }

  return row.frame(
    <ul ref={ref as RefObject<HTMLUListElement>} {...listProps}>
      {items.map(option)}
    </ul>,
  );
}
