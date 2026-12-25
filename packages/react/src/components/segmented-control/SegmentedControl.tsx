import { useId, useRef, type ReactNode, type Ref } from 'react';
import { useFocusRing } from 'react-aria';
import { cx, ids } from '../../internal';
import { ariaKeyShortcuts } from '../../keyshortcuts';
import { OptionName, type Option } from '../../option';
import { PropertyRow } from '../../components/property-grid/PropertyGrid';
import { ReasonTip } from '../../components/unavailable-with-a-reason/Reason';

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
  /**
   * A key that does the same as the group from elsewhere in the window, as it is shown ("F8", "Ctrl+Shift+L"): quiet
   * text after the segments, which describes the group (#372, decisions/0082). The product handles the key.
   */
  shortcut?: string;
  /**
   * The shortcut's ARIA form ("Control+Shift+L"), where it is not read from `shortcut`: a localised one, or a key
   * that is not drawn.
   */
  'aria-keyshortcuts'?: string;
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
  ...group
}: SegmentedProps<V>) {
  const legendId = useId();
  // A legend names its group with all it holds, a mark's name too: with one, the group is named by the text.
  const row = !!toggletip && !!showLegend;
  return (
    <Group {...group} labelledBy={row ? legendId : undefined}>
      {row ? (
        <legend className="datum-field-label-row"><span id={legendId} className="datum-field-label">{legend}</span>{toggletip}</legend>
      ) : (
        <legend className={showLegend ? 'datum-field-label' : 'datum-visually-hidden'}>{legend}</legend>
      )}
    </Group>
  );
}

export type SegmentedRowProps<V extends string> = Omit<SegmentedProps<V>, 'showLegend' | 'legend' | 'toggletip'> & {
  /** The group's name, shown as the row's label. */
  legend: ReactNode;
  /** A `Toggletip` after the label's last word, in the label cell. It is not in the group's name. */
  toggletip?: ReactNode;
};

/**
 * A segmented control as a row of a `PropertyGrid`: its legend and toggletip in the label column, the segments
 * at the value column's edge, as wide as their labels need (#348). A narrow panel stacks it as it stacks every row.
 * The label cell names the group, so there is no `<legend>`, which could not leave its fieldset for the cell.
 * `className` is the row's, and `ref` the group's.
 */
export function SegmentedRow<V extends string>({ legend, toggletip, className, ...group }: SegmentedRowProps<V>) {
  const labelId = useId();
  return (
    <PropertyRow className={className} label={<><span id={labelId}>{legend}</span>{toggletip}</>}>
      <Group {...group} labelledBy={labelId} />
    </PropertyRow>
  );
}

/** The radio group itself, for both: `children` is its legend, where it has one. */
function Group<V extends string>({
  labelledBy,
  children,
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
  shortcut,
  'aria-keyshortcuts': keyShortcuts,
  className,
  ref,
}: Omit<SegmentedProps<V>, 'legend' | 'showLegend' | 'toggletip'> & { labelledBy?: string; children?: ReactNode }) {
  const autoName = useId();
  const messageId = `${autoName}-message`;
  const shortcutId = `${autoName}-shortcut`;
  const message = error ?? hint;
  return (
    <fieldset ref={ref} className={cx('datum-segmented-group', className)} disabled={disabled} role="radiogroup"
      aria-labelledby={labelledBy}
      aria-required={required ? true : undefined} aria-invalid={error || invalid ? true : undefined}
      aria-describedby={ids(describedBy, message ? messageId : null, shortcut ? shortcutId : null)}
      aria-keyshortcuts={keyShortcuts ?? ariaKeyShortcuts(shortcut)}>
      {children}
      <div className="datum-segmented">
      {options.map((option) => (
        <Segment key={option.value} option={option} group={name ?? autoName} checked={option.value === value} onChange={onChange} />
      ))}
      </div>
      {shortcut ? <kbd id={shortcutId} className="datum-segmented-shortcut">{shortcut}</kbd> : null}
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
  // WebKit drops :focus-visible from a radio an arrow key moved to: the ring is also drawn from data-focus-visible.
  const { focusProps, isFocusVisible } = useFocusRing();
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
        data-focus-visible={isFocusVisible || undefined}
        {...focusProps}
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
