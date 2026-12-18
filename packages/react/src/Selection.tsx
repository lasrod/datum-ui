import { useId, useRef, useState, type KeyboardEvent, type ReactNode, type Ref } from 'react';
import { cx, ids, isRtl, nextIndex } from './internal';
import { ReasonTip } from './components/unavailable-with-a-reason/Reason';

export type Option<V extends string> = {
  value: V;
  label: ReactNode;
  /**
   * What a label that is a code or an abbreviation stands for: "English" for "EN". Read after the label and
   * not seen, so the name is "EN English" and starts with what is seen, which is what a person says to a
   * voice command (WCAG 2.5.3). Where it starts with the label itself ("JA（日本語）"), it is the whole name.
   * It is the whole name of a label that is not text, too.
   */
  accessibleName?: string;
  icon?: ReactNode;
  disabled?: boolean;
  /**
   * Says why this option exists but cannot be chosen now. It stays in the keyboard
   * order, so the reason can be reached, and choosing it does nothing.
   */
  unavailable?: string;
};

/** An option's label as seen, and its name as read: see `accessibleName`. */
export function OptionName({ option: { label, accessibleName } }: { option: Pick<Option<string>, 'label' | 'accessibleName'> }) {
  // One element, so a label of several nodes is one item in its row: the row's gap is the icon's (#211).
  if (!accessibleName) return <span>{label}</span>;
  return (
    <>
      <span aria-hidden="true">{label}</span>
      <span className="datum-visually-hidden">
        {typeof label === 'string' && !accessibleName.startsWith(label) ? `${label} ${accessibleName}` : accessibleName}
      </span>
    </>
  );
}

type SegmentedProps<V extends string> = {
  /** Accessible group name, e.g. "Camera mode". Visually hidden unless showLegend. */
  legend: ReactNode;
  showLegend?: boolean;
  /**
   * A `Toggletip` after a shown legend's last word, hung over the choice as a field label's is (#247). The group
   * is named by the legend's text alone, so the mark is in its name neither. Not drawn without `showLegend`.
   */
  toggletip?: ReactNode;
  options: ReadonlyArray<Option<V>>;
  /** The chosen value, or `null` for none: no radio is checked, as for a question not yet answered. */
  value: V | null;
  /** Called with an option that can be chosen. An unavailable one never arrives. */
  onChange: (value: V) => void;
  name?: string;
  disabled?: boolean;
  /**
   * An answer is needed (`aria-required` on the group). It looks as any group does: "not yet
   * answered" stays neutral until the product sets `error`. The browser does not block a form for it.
   */
  required?: boolean;
  /** Helper text shown below the control. */
  hint?: ReactNode;
  /** Error text. Sets aria-invalid, draws the error boundary, describes the group and replaces the hint. */
  error?: ReactNode;
  /**
   * Invalid, with the message elsewhere: aria-invalid and the error boundary, and no message of its own. For a
   * group whose owner describes it, as a `ChoiceField` does when its choice is what was refused.
   */
  invalid?: boolean;
  /** Text prefix that marks the message as an error without relying on colour. Localise it. */
  errorLabel?: ReactNode;
  /** Ids of text that describes the question, such as the statement it is about. Read before the message. */
  'aria-describedby'?: string;
  className?: string;
  /** The group, a `<fieldset>`: for a popover anchored to the choice, such as a consequence of it. */
  ref?: Ref<HTMLFieldSetElement>;
};

/**
 * Mutually exclusive modes (camera Chase/Cockpit/Free, units, view modes), or a question with a few
 * answers. Built on native radios: arrow keys, form participation and screen-reader semantics come
 * from the platform. The fieldset is the radio group, so it carries required, invalid and its
 * description. Not for actions — use Buttons for those.
 */
export function SegmentedControl<V extends string>({
  legend,
  showLegend,
  toggletip,
  options,
  value,
  onChange,
  name,
  disabled,
  required,
  hint,
  error,
  invalid,
  errorLabel = 'Error',
  'aria-describedby': describedBy,
  className,
  ref,
}: SegmentedProps<V>) {
  const autoName = useId();
  const messageId = `${autoName}-message`;
  const legendId = `${autoName}-legend`;
  const message = error ?? hint;
  // A legend names its group with all it holds, a mark's name too: with one, the group is named by the text.
  const row = !!toggletip && !!showLegend;
  return (
    <fieldset ref={ref} className={cx('datum-segmented-group', className)} disabled={disabled} role="radiogroup"
      aria-labelledby={row ? legendId : undefined}
      aria-required={required ? true : undefined} aria-invalid={error || invalid ? true : undefined}
      aria-describedby={ids(describedBy, message ? messageId : null)}>
      {row ? (
        <legend className="datum-field-label-row"><span id={legendId} className="datum-field-label">{legend}</span>{toggletip}</legend>
      ) : (
        <legend className={showLegend ? 'datum-field-label' : 'datum-visually-hidden'}>{legend}</legend>
      )}
      <div className="datum-segmented">
      {options.map((option) => (
        <Segment key={option.value} option={option} group={name ?? autoName} checked={option.value === value} onChange={onChange} />
      ))}
      </div>
      {message ? (
        <p id={messageId} className="datum-field-message" data-tone={error ? 'error' : undefined}>
          {error ? <strong>{errorLabel}: </strong> : null}
          {message}
        </p>
      ) : null}
    </fieldset>
  );
}

function Segment<V extends string>({ option, group, checked, onChange }: { option: Option<V>; group: string; checked: boolean; onChange: (value: V) => void }) {
  const label = useRef<HTMLLabelElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const reasonId = useId();
  const reason = option.unavailable;
  return (
    <label ref={label} data-unavailable={reason ? '' : undefined}>
      <input
        ref={input}
        type="radio"
        name={group}
        value={option.value}
        checked={checked}
        disabled={option.disabled}
        aria-disabled={reason ? true : undefined}
        aria-labelledby={reason ? `${reasonId}-name` : undefined}
        aria-describedby={reason ? reasonId : undefined}
        onChange={() => { if (!reason) onChange(option.value); }}
      />
      <span id={reason ? `${reasonId}-name` : undefined}>
        {option.icon}
        <OptionName option={option} />
      </span>
      {/* An unavailable segment says why as an unavailable button does (decisions/0038): the same tip,
          timing, Escape and polite region. Inside the label, since the input is named by the span
          above and not by the label's text. An arrow key clicks the radio it moves to: that is
          arriving, so it opens the reason and says nothing. The tip stands clear of the group's block
          end, not the segment's, level with the tip of a button beside the group. */}
      {reason ? (
        <ReasonTip id={reasonId} reason={reason} control={input} hit={label} arrowsClick
          clearOf={() => label.current?.closest('.datum-segmented')} />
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
