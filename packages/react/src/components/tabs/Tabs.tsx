import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { cx, isRtl, nextIndex } from '../../internal';
import type { Option } from '../../option';

type TabItem<V extends string> = Option<V> & { panel: ReactNode };

type TabsProps<V extends string> = {
  label: string;
  items: ReadonlyArray<TabItem<V>>;
  value?: V;
  defaultValue?: V;
  onChange?: (value: V) => void;
  /** Controls for the region as a whole, at the end of the tab row. Not tabs themselves. */
  actions?: ReactNode;
  className?: string;
  panelClassName?: string;
};

/**
 * WAI-ARIA tabs with automatic activation: arrow keys move focus and select,
 * Home/End jump, one Tab stop for the list. Panels not shown are unmounted.
 */
export function Tabs<V extends string>({
  label,
  items,
  value,
  defaultValue,
  onChange,
  actions,
  className,
  panelClassName,
}: TabsProps<V>) {
  const baseId = useId();
  const [internal, setInternal] = useState<V | undefined>(defaultValue ?? items[0]?.value);
  const selected = value ?? internal;
  const listRef = useRef<HTMLDivElement>(null);

  const select = (next: V) => {
    if (value === undefined) setInternal(next);
    onChange?.(next);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const current = items.findIndex((item) => item.value === selected);
    const index = nextIndex(event.key, current, items.length, 'horizontal', (i) => !items[i]?.disabled, isRtl(listRef.current));
    if (index === null) return;
    event.preventDefault();
    const item = items[index];
    if (!item) return;
    select(item.value);
    listRef.current?.querySelectorAll<HTMLElement>('[role="tab"]')[index]?.focus();
  };

  const active = items.find((item) => item.value === selected);
  const list = (
      // eslint-disable-next-line jsx-a11y/interactive-supports-focus -- a composite: its one Tab stop is the selected tab
      <div ref={listRef} className="datum-tabs" role="tablist" aria-label={label} onKeyDown={onKeyDown}>
        {items.map((item) => {
          const isSelected = item.value === selected;
          return (
            <button
              key={item.value}
              type="button"
              role="tab"
              id={`${baseId}-tab-${item.value}`}
              className="datum-tab"
              aria-selected={isSelected}
              aria-controls={isSelected ? `${baseId}-panel` : undefined}
              tabIndex={isSelected ? 0 : -1}
              disabled={item.disabled}
              onClick={() => select(item.value)}
            >
              {item.icon}
              {item.label}
            </button>
          );
        })}
      </div>
  );
  return (
    <div className={className}>
      {actions ? <div className="datum-tabs-bar">{list}<div className="datum-tabs-actions">{actions}</div></div> : list}
      {active ? (
        <div
          id={`${baseId}-panel`}
          role="tabpanel"
          aria-labelledby={`${baseId}-tab-${active.value}`}
          tabIndex={0}
          className={cx('datum-tab-panel', panelClassName)}
        >
          {active.panel}
        </div>
      ) : null}
    </div>
  );
}
