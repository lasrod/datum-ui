import { useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { cx, nextIndex } from '../../internal';

export type ListItem<V extends string> = {
  value: V;
  label: ReactNode;
  icon?: ReactNode;
  meta?: ReactNode;
  /** 1-based nesting level for outliner-style indentation. */
  level?: number;
  disabled?: boolean;
};

type ListBoxCommon<V extends string> = {
  label: string;
  items: ReadonlyArray<ListItem<V>>;
  className?: string;
};

/** Selection: the arrows, Home, End and a click choose an item, and the list shows which. */
type ListBoxSelect<V extends string> = ListBoxCommon<V> & {
  value: V | null;
  onChange: (value: V) => void;
  onAction?: never;
};

/**
 * Action (decisions/0047, #128): each item opens something, such as a recent file. The arrows, Home
 * and End move the focus only, and nothing is selected; Enter, Space or a click opens the focused item.
 */
type ListBoxAction<V extends string> = ListBoxCommon<V> & {
  onAction: (value: V) => void;
  value?: never;
  onChange?: never;
};

type ListBoxProps<V extends string> = ListBoxSelect<V> | ListBoxAction<V>;

/**
 * Single-selection list (WAI-ARIA listbox): one Tab stop, Up/Down/Home/End move
 * and select. Selection is marked on the inline-start edge.
 *
 * With `onAction` instead of `value` and `onChange`, a list of things to open (decisions/0047):
 * Up/Down/Home/End move the focus only, every option is `aria-selected="false"`, and Enter or
 * Space with no modifier, or a click, calls `onAction` with the focused item. A held key opens
 * once. The Tab stop stays on the last item focused, also after the window loses the focus, and
 * is never drawn as a selection.
 *
 * For an expandable hierarchy use `Tree`; `level` here only
 * indents a flat list.
 */
export function ListBox<V extends string>(props: ListBoxProps<V>) {
  const { label, items, className } = props;
  const action = props.onAction !== undefined;
  const ref = useRef<HTMLUListElement>(null);
  // An action list's Tab stop: the item last focused, kept when the focus leaves the list (a blur to
  // another window has no related target, and must not lose it).
  const [last, setLast] = useState<V | null>(null);
  const value = action ? null : props.value;
  const firstEnabled = items.findIndex((item) => !item.disabled);
  const selectedIndex = items.findIndex((item) => item.value === value);
  const lastIndex = action ? items.findIndex((item) => item.value === last && !item.disabled) : -1;
  const focusIndex = action
    ? (lastIndex >= 0 ? lastIndex : firstEnabled >= 0 ? firstEnabled : 0)
    : selectedIndex >= 0 ? selectedIndex : firstEnabled;

  const onKeyDown = (event: KeyboardEvent<HTMLUListElement>) => {
    if (action && (event.key === 'Enter' || event.key === ' ')) {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      event.preventDefault();
      if (event.repeat) return;
      const at = (event.target as HTMLElement).closest<HTMLElement>('[role="option"]');
      const item = at ? items[Number(at.dataset.index)] : undefined;
      if (item && !item.disabled) props.onAction(item.value);
      return;
    }
    const index = nextIndex(event.key, focusIndex, items.length, 'vertical', (i) => !items[i]?.disabled);
    if (index === null) return;
    event.preventDefault();
    const item = items[index];
    if (!item) return;
    if (action) setLast(item.value);
    else props.onChange(item.value);
    ref.current?.querySelectorAll<HTMLElement>('[role="option"]')[index]?.focus();
  };

  return (
    <ul ref={ref} role="listbox" aria-label={label} className={cx('datum-list', className)} onKeyDown={onKeyDown}
      data-action={action ? '' : undefined}>
      {items.map((item, index) => (
        <li
          key={item.value}
          role="option"
          className="datum-list-item"
          aria-selected={action ? false : item.value === value}
          aria-disabled={item.disabled || undefined}
          data-level={item.level}
          data-index={action ? index : undefined}
          tabIndex={index === focusIndex ? 0 : -1}
          onFocus={action ? () => setLast(item.value) : undefined}
          onClick={() => {
            if (item.disabled) return;
            if (props.onAction) props.onAction(item.value);
            else props.onChange(item.value);
          }}
        >
          {item.icon}
          <span className="datum-list-item-label">{item.label}</span>
          {item.meta ? <span className="datum-list-item-meta">{item.meta}</span> : null}
        </li>
      ))}
    </ul>
  );
}
