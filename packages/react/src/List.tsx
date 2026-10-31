import { useRef, type KeyboardEvent, type ReactNode } from 'react';
import { cx, nextIndex } from './internal';

export type ListItem<V extends string> = {
  value: V;
  label: ReactNode;
  icon?: ReactNode;
  meta?: ReactNode;
  /** 1-based nesting level for outliner-style indentation. */
  level?: number;
  disabled?: boolean;
};

type ListBoxProps<V extends string> = {
  label: string;
  items: ReadonlyArray<ListItem<V>>;
  value: V | null;
  onChange: (value: V) => void;
  className?: string;
};

/**
 * Single-selection list (WAI-ARIA listbox): one Tab stop, Up/Down/Home/End move
 * and select. Selection is marked on the inline-start edge.
 *
 * For an expandable hierarchy use a tree pattern instead; `level` here only
 * indents a flat list.
 */
export function ListBox<V extends string>({ label, items, value, onChange, className }: ListBoxProps<V>) {
  const ref = useRef<HTMLUListElement>(null);
  const selectedIndex = items.findIndex((item) => item.value === value);
  const focusIndex = selectedIndex >= 0 ? selectedIndex : items.findIndex((item) => !item.disabled);

  const onKeyDown = (event: KeyboardEvent<HTMLUListElement>) => {
    const index = nextIndex(event.key, focusIndex, items.length, 'vertical', (i) => !items[i]?.disabled);
    if (index === null) return;
    event.preventDefault();
    const item = items[index];
    if (!item) return;
    onChange(item.value);
    ref.current?.querySelectorAll<HTMLElement>('[role="option"]')[index]?.focus();
  };

  return (
    <ul ref={ref} role="listbox" aria-label={label} className={cx('datum-list', className)} onKeyDown={onKeyDown}>
      {items.map((item, index) => (
        <li
          key={item.value}
          role="option"
          className="datum-list-item"
          aria-selected={item.value === value}
          aria-disabled={item.disabled || undefined}
          data-level={item.level}
          tabIndex={index === focusIndex ? 0 : -1}
          onClick={() => !item.disabled && onChange(item.value)}
        >
          {item.icon}
          <span className="datum-list-item-label">{item.label}</span>
          {item.meta ? <span className="datum-list-item-meta">{item.meta}</span> : null}
        </li>
      ))}
    </ul>
  );
}
