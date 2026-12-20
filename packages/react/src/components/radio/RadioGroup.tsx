import { useId, type ReactNode, type Ref } from 'react';
import { cx, ids } from '../../internal';
import { Radio } from './Radio';

/** One choice of a `RadioGroup` or a `RadioList`. */
export type RadioChoice<V extends string> = {
  value: V;
  /** Its name. */
  label: ReactNode;
  /** A line or two under the label: its description, not part of its name. */
  description?: ReactNode;
  /** A `Toggletip` after the label, outside its name. */
  toggletip?: ReactNode;
  /** It cannot be chosen here: out of the arrows' order. */
  disabled?: boolean;
  /**
   * Says why this choice exists but cannot be chosen now. It stays in the arrows' order, so the reason can be
   * reached, and choosing it does nothing but say the reason (decisions/0038).
   */
  unavailable?: string;
};

type RadioGroupProps<V extends string> = {
  /** The group's name, e.g. "When may an agent challenge?". Visually hidden unless `showLegend`. */
  legend: ReactNode;
  showLegend?: boolean;
  /**
   * A `Toggletip` after a shown legend's last word, hung over the choices as a field label's is. The group is
   * named by the legend's text alone, so the mark is not in its name. Not drawn without `showLegend`.
   */
  toggletip?: ReactNode;
  choices: ReadonlyArray<RadioChoice<V>>;
  /** The chosen value, or `null` for none: no radio is checked, and none is chosen for the person. */
  value: V | null;
  /** Called with a choice that can be chosen. An unavailable one never arrives. */
  onChange: (value: V) => void;
  name?: string;
  disabled?: boolean;
  /** An answer is needed (`aria-required` on the group). Said, not drawn, until the product sets `error`. */
  required?: boolean;
  /** Helper text under the choices. */
  hint?: ReactNode;
  /** Error text. Sets aria-invalid, draws the open radios' rings in the error colour, describes the group and replaces the hint. */
  error?: ReactNode;
  /** Invalid, with the message elsewhere: aria-invalid and the error rings, and no message of its own. */
  invalid?: boolean;
  /** Text prefix that marks the message as an error without relying on colour. Localise it. */
  errorLabel?: ReactNode;
  /** Ids of text that describes the question. Read before the message. */
  'aria-describedby'?: string;
  className?: string;
  /** The group, a `<fieldset>`. */
  ref?: Ref<HTMLFieldSetElement>;
};

/**
 * One choice among a few, stacked, each with its label and, where it helps, a description and a toggletip
 * (decisions/0072). Native radios with one name: one Tab stop, the arrows move and choose, and with none chosen
 * Tab reaches the first (Shift+Tab the last) and chooses nothing. A choice cannot be cleared. For a few short
 * modes side by side, use `SegmentedControl`; for a long list across groups, `RadioList`.
 */
export function RadioGroup<V extends string>({
  legend, showLegend, toggletip, choices, value, onChange, name, disabled, required, hint, error, invalid,
  errorLabel = 'Error', 'aria-describedby': describedBy, className, ref,
}: RadioGroupProps<V>) {
  const auto = useId();
  const messageId = `${auto}-message`;
  const legendId = `${auto}-legend`;
  const message = error ?? hint;
  // A legend names its group with all it holds, a mark's name too: with one, the group is named by the text.
  const row = !!toggletip && !!showLegend;
  return (
    <fieldset ref={ref} className={cx('datum-radio-group', className)} disabled={disabled} role="radiogroup"
      aria-labelledby={row ? legendId : undefined}
      aria-required={required ? true : undefined} aria-invalid={error || invalid ? true : undefined}
      aria-describedby={ids(describedBy, message ? messageId : null)}>
      {row ? (
        <legend className="datum-field-label-row"><span id={legendId} className="datum-field-label">{legend}</span>{toggletip}</legend>
      ) : (
        <legend className={showLegend ? 'datum-field-label' : 'datum-visually-hidden'}>{legend}</legend>
      )}
      {choices.map((choice) => (
        <Choice key={choice.value} choice={choice} name={name ?? auto} value={value} onChange={onChange} />
      ))}
      {message ? (
        <p id={messageId} className="datum-field-message" data-tone={error ? 'error' : undefined}>
          {error ? <strong>{errorLabel}: </strong> : null}
          {message}
        </p>
      ) : null}
    </fieldset>
  );
}

/** One choice of a group or a list: a `Radio` checked when its value is the chosen one. */
export function Choice<V extends string>({ choice, name, value, onChange }: { choice: RadioChoice<V>; name: string; value: V | null; onChange: (value: V) => void }) {
  return (
    <Radio name={name} value={choice.value} checked={choice.value === value} onChange={() => onChange(choice.value)}
      label={choice.label} description={choice.description} toggletip={choice.toggletip} disabled={choice.disabled}
      unavailable={!!choice.unavailable} reason={choice.unavailable} />
  );
}
