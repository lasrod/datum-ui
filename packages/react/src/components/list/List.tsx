import { useEffect, useId, useLayoutEffect, useRef, useState, type FocusEvent, type KeyboardEvent, type PointerEvent, type ReactNode, type RefObject } from 'react';
import { focusRowInView } from '../../interaction';
import { CONTROLS, cx, nextIndex, shownText, shortMeta, textOf } from '../../internal';
import { Menu } from '../../components/menu/Menu';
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
   * in the selected item's details.
   */
  description?: ReactNode;
  /** 1-based nesting level for outliner-style indentation. */
  level?: number;
  disabled?: boolean;
};

/** A group of items under a heading (decisions/0048, #137). `id` keys it and is never shown. */
export type ListGroup<V extends string> = {
  id: string;
  heading: ReactNode;
  items: ReadonlyArray<ListItem<V>>;
};

type ListBoxCommon<V extends string> = {
  label: string;
  className?: string;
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
  /** Only in a selection list: an action list has no selected row to hold it. */
  rowAction?: never;
};

type ListBoxProps<V extends string> = ListBoxSelect<V> | ListBoxAction<V>;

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
  rowAction: ListRowAction<V> | undefined, items: ReadonlyArray<ListItem<V>>, value: V | null, list: RefObject<HTMLElement | null>,
) {
  const on = rowAction !== undefined;
  const frame = useRef<HTMLDivElement>(null);
  const main = useRef<HTMLButtonElement>(null);
  const second = useRef<HTMLButtonElement>(null);
  // The row under a pointer that can hover, when it is available, and where that pointer last was.
  const [hover, setHover] = useState<V | null>(null);
  const pointerAt = useRef<{ x: number; y: number } | null>(null);
  // The row a menu is open for, and whether it was opened from the row under the pointer.
  const [opened, setOpen] = useState<{ value: V; hover: boolean } | null>(null);
  // The pointer's row as its menu closes: its button stays until the focus is back from the menu, so it is
  // never lost with the button.
  const [closing, setClosing] = useState<V | null>(null);
  const found = value === null ? undefined : items.find((item) => item.value === value);
  // An unavailable row has no action, selected or under the pointer: its commands cannot run on it now.
  const selected = found && !found.disabled ? found : undefined;
  const pointed = (opened?.hover ? opened.value : null) ?? closing ?? hover;
  const pointedItem = pointed !== null && pointed !== value ? items.find((item) => item.value === pointed && !item.disabled) : undefined;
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
    if (!(had || node.getAttribute('aria-expanded') === 'true')) return;
    handBack(node);
  };
  // Once a closing menu has given the focus back: if it found nothing to land on (the trigger gone or hidden), the
  // list's Tab stop takes it.
  const handBack = (node: HTMLButtonElement) => {
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const active = document.activeElement;
      if (!active || active === document.body || !active.isConnected || (active === node && node.hidden)) {
        tabStopRef.current()?.focus({ preventScroll: true });
      }
    }));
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
    return item && !item.disabled ? item.value : null;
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
      <Menu key={`${pointer ? 'pointer' : 'selected'} ${item.value}`} label={name} tooltip={name} placement="bottom end"
        onAction={act ? (id, anchor) => act(id, item.value, anchor) : undefined}
        onOpenChange={(next) => {
          if (next) {
            setOpen({ value: item.value, hover: pointer });
            return;
          }
          setOpen(null);
          // The selected row's button may be hidden by now, its row scrolled out while the menu was open: the focus
          // the menu gives back then goes to the list.
          if (!pointer) {
            if (main.current) handBack(main.current);
            return;
          }
          // The pointer's button is not a Tab stop and goes with the pointer: the focus that comes back to it from
          // the menu goes on to the list.
          setClosing(item.value);
          requestAnimationFrame(() => requestAnimationFrame(() => {
            if (second.current && document.activeElement === second.current) tabStop()?.focus({ preventScroll: true });
            setClosing(null);
          }));
        }}
        trigger={(
          <button type="button" ref={pointer ? tracked.second : tracked.main} className="datum-list-row-action" aria-label={name}
            data-hover={pointer ? '' : undefined} tabIndex={pointer ? -1 : undefined}
            onFocus={(event) => { focused.current = event.currentTarget; }}
            onBlur={(event) => { if (focused.current === event.currentTarget) focused.current = null; }} />
        )}>
        {rowAction?.children(item)}
      </Menu>
    );
  };

  return {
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
          const next = item && !item.disabled ? item.value : null;
          if (next !== hover) setHover(next);
        }}
        onPointerLeave={() => {
          pointerAt.current = null;
          setHover(null);
        }}>
        {listElement}
        {/* With no row selected, or an unavailable one, the button is there, hidden, so the rows keep its room. */}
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
 * For an expandable hierarchy use `Tree`; `level` here only
 * indents a flat list.
 */
export function ListBox<V extends string>(props: ListBoxProps<V>) {
  const { label, className, inset } = props;
  const groups = props.groups?.filter((group) => group.items.length > 0);
  // Every item in order, across the groups: the keys and the Tab stop work on this.
  const items: ReadonlyArray<ListItem<V>> = groups ? groups.flatMap((group) => group.items) : props.items ?? [];
  const action = props.onAction !== undefined;
  const id = useId();
  const ref = useRef<HTMLElement>(null);
  // An action list's Tab stop: the item last focused, kept when the focus leaves the list (a blur to
  // another window has no related target, and must not lose it).
  const [last, setLast] = useState<V | null>(null);
  // A selection list's Tab stop while nothing available is selected, once the focus was given back to an
  // item after its own went (#145), or moved from there by a choice the product has not taken. It holds
  // only while `value` is what it was then: any new value, the product's own included, ends it.
  const [caret, setCaret] = useState<{ item: V; value: V | null } | null>(null);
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
  const row = useRowAction(action ? undefined : props.rowAction, items, value, ref);
  const firstEnabled = items.findIndex((item) => !item.disabled);
  const selectedIndex = items.findIndex((item) => item.value === value);
  // A new value ends the caret for good, so a value cleared again later starts from the first (decisions/0049).
  if (caret && caret.value !== value) setCaret(null);
  // An unavailable item holds the Tab stop only when no item is available, so a list that is unavailable for
  // a moment keeps the user's place.
  const holds = (item: ListItem<V>) => !item.disabled || firstEnabled < 0;
  const lastIndex = action ? items.findIndex((item) => item.value === last && holds(item)) : -1;
  const selectedAvailable = selectedIndex >= 0 && !items[selectedIndex]?.disabled;
  const caretIndex = !action && !selectedAvailable && caret && caret.value === value
    ? items.findIndex((item) => item.value === caret.item && holds(item)) : -1;
  // With no available item, the first: the list is still reached and read, and says it is unavailable (#129).
  const first = Math.max(firstEnabled, 0);
  const focusIndex = action
    ? (lastIndex >= 0 ? lastIndex : first)
    : selectedAvailable ? selectedIndex : caretIndex >= 0 ? caretIndex : selectedIndex >= 0 ? selectedIndex : first;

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
    if (!was) return;
    const active = document.activeElement;
    if (active === was.element || (active && active !== document.body)) return;
    held.current = null;
    const index = refocusIndex(items, was.value, before.findIndex((item) => item.value === was.value),
      action ? -1 : selectedIndex, !action && value !== valueBefore);
    const item = items[index];
    if (!item) return;
    // The Tab stop goes with the focus: an action list's is the item focused; a selection list's is the
    // selected item, or the item the focus is given to when that is another.
    if (action) setLast(item.value);
    else if (index !== selectedIndex) setCaret({ item: item.value, value });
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
      if (items[index]?.disabled) continue;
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
    const unselected = !action && selectedIndex < 0 && caretIndex < 0;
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
      if (!action && found === (typed.current.chosen ?? value)) focusRowInView(options()?.[index]);
      else goTo(index);
      typed.current.chosen = found;
      return;
    }
    if (event.key !== 'Shift') typed.current.text = '';
    if (action && (event.key === 'Enter' || event.key === ' ')) {
      if (!plain(event)) return;
      // Space never scrolls the page. It opens when it comes up, as a button's does: opened on the way
      // down, a dialog the product opens would take the key's release on its first button.
      event.preventDefault();
      if (event.repeat) return;
      const item = itemAt(event.target);
      if (!item || item.disabled) return;
      setPressed(item.value);
      if (event.key === 'Enter') props.onAction(item.value);
      return;
    }
    if (!action && (event.key === 'Enter' || event.key === ' ')) {
      // Chooses the focused item when it is not the one chosen already (#148): Tab, then Enter. The event
      // still bubbles, for an action of the product's own; Space never scrolls the page.
      if (!plain(event)) return;
      const item = itemAt(event.target);
      const chooses = item !== undefined && !item.disabled && item.value !== value;
      if (event.key === ' ' || chooses) event.preventDefault();
      if (chooses && !event.repeat) select(item.value);
      return;
    }
    // Down selects the first available item, the one holding the Tab stop, and Up the last (#140).
    const key = unselected && event.key === 'ArrowDown' ? 'Home' : unselected && event.key === 'ArrowUp' ? 'End' : event.key;
    const index = nextIndex(key, focusIndex, items.length, 'vertical', (i) => !items[i]?.disabled);
    if (index === null) return;
    event.preventDefault();
    goTo(index);
  };

  /** Moves the focus to an item, and in a selection list selects it. */
  const goTo = (index: number) => {
    const item = items[index];
    if (!item) return;
    if (action) setLast(item.value);
    else select(item.value);
    focusRowInView(options()?.[index]);
  };

  // A choice from the item the focus was given back to carries that Tab stop to the item chosen, in case
  // the product does not take it; once it does, the new value ends it.
  const select = (chosen: V) => {
    if (action) return;
    if (caretIndex >= 0) setCaret({ item: chosen, value });
    props.onChange(chosen);
  };

  const option = (item: ListItem<V>, index: number) => {
    const text = item.description != null && item.description !== false && item.description !== '';
    const labelId = text ? `${id}-${index}-label` : undefined;
    const metaId = text && item.meta ? `${id}-${index}-meta` : undefined;
    const descriptionId = text ? `${id}-${index}-description` : undefined;
    const itemLabel = <span className="datum-list-item-label" id={labelId}>{item.label}</span>;
    return (
      // eslint-disable-next-line jsx-a11y/click-events-have-key-events -- a press on the row; its keys are the listbox's, on the option
      <li
        key={item.value}
        role="option"
        className="datum-list-item"
        aria-selected={action ? false : item.value === value}
        aria-disabled={item.disabled || undefined}
        // With a second line, the name is the label (and meta) alone, and the line its description.
        aria-labelledby={labelId ? [labelId, metaId].filter(Boolean).join(' ') : undefined}
        aria-describedby={descriptionId}
        data-level={item.level}
        data-index={index}
        data-pressed={action && pressed === item.value ? '' : undefined}
        {...row.optionProps(item)}
        tabIndex={index === focusIndex ? 0 : -1}
        onFocus={(event) => {
          held.current = { element: event.currentTarget, value: item.value };
          if (action) setLast(item.value);
        }}
        // An unavailable item in an action list does not take the focus from a click, so the arrows and
        // the Tab stop go on from the item that had it.
        onMouseDown={action && item.disabled ? (event) => event.preventDefault() : undefined}
        onClick={(event) => {
          // So is a click, which Enter or Space on the control also makes.
          const at = event.target as Element;
          if (!event.currentTarget.contains(at) || at.closest(`${CONTROLS}, [role="option"]`) !== event.currentTarget) return;
          if (item.disabled) return;
          // The next letter starts a new name.
          typed.current.text = '';
          if (props.onAction) {
            // Once per press: the second click of a double click opens nothing more.
            if (event.detail <= 1) props.onAction(item.value);
          } else select(item.value);
        }}
      >
        {item.icon}
        {text ? (
          <span className="datum-list-item-text">
            {itemLabel}
            <span className="datum-list-item-description" id={descriptionId}>{item.description}</span>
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
    onKeyUp: action ? (event: KeyboardEvent<HTMLElement>) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      const item = itemAt(event.target);
      const was = pressed;
      setPressed(null);
      // Only the Space that went down on this item, with no modifier, opens it.
      if (event.key === ' ' && plain(event) && item && !item.disabled && item.value === was) props.onAction?.(item.value);
    } : undefined,
    onBlur: (event: FocusEvent<HTMLElement>) => {
      if (action) setPressed(null);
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
          at += group.items.length;
          return (
            <ul key={group.id} role="group" className="datum-list-group" aria-labelledby={headingId}>
              <li role="presentation" className="datum-list-heading" id={headingId}>{group.heading}</li>
              {group.items.map((item, i) => option(item, first + i))}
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
