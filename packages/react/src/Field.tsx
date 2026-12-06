import { useId, type ComponentPropsWithRef, type ReactNode } from 'react';
import { cx } from './internal';

type FieldProps = Omit<ComponentPropsWithRef<'input'>, 'size'> & {
  label: ReactNode;
  /** Hide the label visually; it remains the accessible name. Use inside property grids. */
  hideLabel?: boolean;
  /**
   * Helper text shown below the control: an instruction someone needs to fill it correctly, such as a
   * format, unit or range (WCAG 3.3.2). Background they may want is a `toggletip` instead.
   */
  hint?: ReactNode;
  /** A `Toggletip` beside the label, never inside it, so it does not join the field's name. */
  toggletip?: ReactNode;
  /** Error text. Sets aria-invalid and replaces the hint. */
  error?: ReactNode;
  /** Text prefix that marks the message as an error without relying on colour. Localise it. */
  errorLabel?: ReactNode;
  /** Unit suffix shown inside the control boundary, e.g. "m", "km/h", "°". */
  unit?: ReactNode;
  /** Right-aligned tabular digits for comparable numbers. */
  numeric?: boolean;
};

/**
 * Labelled text or quantity input. The unit lives inside the boundary so the
 * value/unit pair reads as one quantity and units line up down a panel.
 */
export function Field({
  label,
  hideLabel,
  hint,
  error,
  errorLabel = 'Error',
  unit,
  numeric,
  toggletip,
  id,
  className,
  ...input
}: FieldProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const messageId = `${inputId}-message`;
  const unitId = `${inputId}-unit`;
  const message = error ?? hint;
  // The unit is part of the value's meaning, so it is announced, not hidden.
  const describedBy = [unit ? unitId : null, message ? messageId : null].filter(Boolean).join(' ') || undefined;
  return (
    <div className={cx('datum-field', className)}>
      {toggletip && !hideLabel ? (
        <div className="datum-field-label-row">
          <label className="datum-field-label" htmlFor={inputId}>{label}</label>
          {toggletip}
        </div>
      ) : (
        <label className={hideLabel ? 'datum-visually-hidden' : 'datum-field-label'} htmlFor={inputId}>
          {label}
        </label>
      )}
      <div className="datum-input-group">
        <input
          id={inputId}
          className="datum-input"
          data-numeric={numeric ? '' : undefined}
          inputMode={numeric ? 'decimal' : undefined}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          {...input}
        />
        {unit ? (
          <span id={unitId} className="datum-input-unit">
            {unit}
          </span>
        ) : null}
      </div>
      {message ? (
        <p id={messageId} className="datum-field-message" data-tone={error ? 'error' : undefined}>
          {error ? <strong>{errorLabel}: </strong> : null}
          {message}
        </p>
      ) : null}
    </div>
  );
}

type CheckboxProps = Omit<ComponentPropsWithRef<'input'>, 'type'> & {
  label: ReactNode;
  indeterminate?: boolean;
  /**
   * A `Toggletip` after the label. It sits beside the `<label>`, never inside it: a button inside would
   * join the checkbox's name ("Snap to grid More information").
   */
  toggletip?: ReactNode;
};

export function Checkbox({ label, indeterminate, toggletip, className, ref, ...input }: CheckboxProps) {
  if (toggletip) {
    return (
      <span className={cx('datum-checkbox-group', className)}>
        <Checkbox label={label} indeterminate={indeterminate} ref={ref} {...input} />
        {toggletip}
      </span>
    );
  }
  return (
    <label className={cx('datum-checkbox', className)}>
      <input
        type="checkbox"
        ref={(node) => {
          if (node) node.indeterminate = !!indeterminate;
          if (typeof ref === 'function') ref(node);
          else if (ref) ref.current = node;
        }}
        {...input}
      />
      <span>{label}</span>
    </label>
  );
}
