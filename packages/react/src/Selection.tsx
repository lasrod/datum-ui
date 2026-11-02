import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Tooltip as AriaTooltip, TooltipTriggerStateContext } from 'react-aria-components';
import { useOverlayRoot } from './DatumRoot';
import { cx, isRtl, nextIndex } from './internal';
import { TOOLTIP_CLOSE_DELAY } from './Overlay';

export type Option<V extends string> = {
  value: V;
  label: ReactNode;
  icon?: ReactNode;
  disabled?: boolean;
  /**
   * Says why this option exists but cannot be chosen now. It stays in the keyboard
   * order, so the reason can be reached, and choosing it does nothing.
   */
  unavailable?: string;
};

type SegmentedProps<V extends string> = {
  /** Accessible group name, e.g. "Camera mode". Visually hidden unless showLegend. */
  legend: ReactNode;
  showLegend?: boolean;
  options: ReadonlyArray<Option<V>>;
  value: V;
  onChange: (value: V) => void;
  name?: string;
  disabled?: boolean;
  className?: string;
};

/**
 * Mutually exclusive modes (camera Chase/Cockpit/Free, units, view modes).
 * Built on native radios: arrow keys, form participation and screen-reader
 * semantics come from the platform. Not for actions — use Buttons for those.
 */
export function SegmentedControl<V extends string>({
  legend,
  showLegend,
  options,
  value,
  onChange,
  name,
  disabled,
  className,
}: SegmentedProps<V>) {
  const autoName = useId();
  return (
    <fieldset className={cx('datum-segmented-group', className)} disabled={disabled}>
      <legend className={showLegend ? 'datum-field-label' : 'datum-visually-hidden'}>{legend}</legend>
      <div className="datum-segmented">
      {options.map((option) => (
        <Segment key={option.value} option={option} group={name ?? autoName} checked={option.value === value} onChange={onChange} />
      ))}
      </div>
    </fieldset>
  );
}

function Segment<V extends string>({ option, group, checked, onChange }: { option: Option<V>; group: string; checked: boolean; onChange: (value: V) => void }) {
  const label = useRef<HTMLLabelElement>(null);
  const [explaining, setExplaining] = useState(false);
  const reasonId = useId();
  const root = useOverlayRoot();
  const reason = option.unavailable;
  const closing = useRef<ReturnType<typeof setTimeout>>(undefined);
  const show = () => {
    clearTimeout(closing.current);
    setExplaining(true);
  };
  const hide = () => {
    clearTimeout(closing.current);
    setExplaining(false);
  };
  // Delayed, and cancelled by reaching the tooltip, so a pointer can move onto its text.
  const leave = () => {
    clearTimeout(closing.current);
    closing.current = setTimeout(() => setExplaining(document.activeElement === label.current?.control), TOOLTIP_CLOSE_DELAY);
  };
  useEffect(() => () => clearTimeout(closing.current), []);
  // Escape dismisses it wherever focus is: it may be open from hovering (WCAG 1.4.13).
  useEffect(() => {
    if (!explaining) return;
    const onKey = (event: globalThis.KeyboardEvent) => { if (event.key === 'Escape') hide(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [explaining]);
  return (
    <label ref={label} data-unavailable={reason ? '' : undefined}
      onPointerEnter={reason ? show : undefined}
      onPointerLeave={reason ? leave : undefined}>
      <input
        type="radio"
        name={group}
        value={option.value}
        checked={checked}
        disabled={option.disabled}
        aria-disabled={reason ? true : undefined}
        aria-labelledby={reason ? `${reasonId}-name` : undefined}
        aria-describedby={reason ? reasonId : undefined}
        onChange={() => { if (!reason) onChange(option.value); }}
        onFocus={reason ? show : undefined}
        onBlur={reason ? hide : undefined}
      />
      <span id={reason ? `${reasonId}-name` : undefined}>
        {option.icon}
        {option.label}
      </span>
      {/* Always present, because it is the input's description. What shows on hover and
          focus is the overlay, which flips to stay on screen. */}
      {reason ? <small id={reasonId} className="datum-visually-hidden">{reason}</small> : null}
      {reason ? (
        <TooltipTriggerStateContext.Provider value={{ isOpen: explaining, open: show, close: leave, shouldSkipAnimation: false }}>
          <AriaTooltip {...root} triggerRef={label} className="datum-tooltip" placement="bottom" offset={4}>{reason}</AriaTooltip>
        </TooltipTriggerStateContext.Provider>
      ) : null}
    </label>
  );
}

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
