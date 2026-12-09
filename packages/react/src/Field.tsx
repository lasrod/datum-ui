import { useCallback, useEffect, useId, useRef, type ComponentPropsWithRef, type CSSProperties, type ReactNode } from 'react';
import { assignRef, cx, ids, useUnavailableWarning } from './internal';
import { ReasonTip } from './Reason';

type FieldCommon = {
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
};

type SingleLineFieldProps = FieldCommon & Omit<ComponentPropsWithRef<'input'>, 'size'> & {
  multiline?: false;
  /** Unit suffix shown inside the control boundary, e.g. "m", "km/h", "°". */
  unit?: ReactNode;
  /** Right-aligned tabular digits for comparable numbers. */
  numeric?: boolean;
  rows?: never;
  maxRows?: never;
};

type MultiLineFieldProps = FieldCommon & Omit<ComponentPropsWithRef<'textarea'>, 'rows'> & {
  /** Prose: a text area that grows with its text up to `maxRows` lines, then scrolls (decisions/0042). */
  multiline: true;
  /** The lines it shows when empty or short: its least height. 3 by default. */
  rows?: number;
  /** The lines it grows to before it scrolls: 10 by default. `null` lets it grow with its text without limit. */
  maxRows?: number | null;
  /** A quantity is a single-line field, or a `QuantityField`. */
  unit?: never;
  numeric?: never;
};

export type FieldProps = SingleLineFieldProps | MultiLineFieldProps;

const ROWS = 3;
const MAX_ROWS = 10;

/**
 * Labelled text or quantity input, or with `multiline` a text area for prose. The unit lives inside the
 * boundary so the value/unit pair reads as one quantity and units line up down a panel.
 */
export function Field({ label, hideLabel, hint, error, errorLabel = 'Error', toggletip, id, className, ...props }: FieldProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const messageId = `${inputId}-message`;
  const unitId = `${inputId}-unit`;
  const message = error ?? hint;
  let control: ReactNode;
  if (props.multiline) {
    const { multiline: _multiline, rows = ROWS, maxRows = MAX_ROWS, style, ...textarea } = props;
    const unbounded = maxRows === null || maxRows === Infinity;
    // The lines are the CSS's to use: rows for a browser without field-sizing, the properties for one with it.
    const lines = {
      ...(rows === ROWS ? null : { '--datum-textarea-rows': rows }),
      ...(unbounded || maxRows === MAX_ROWS ? null : { '--datum-textarea-max-rows': maxRows }),
    };
    control = (
      <textarea
        id={inputId}
        className="datum-input"
        rows={rows}
        data-max-rows={unbounded ? 'none' : undefined}
        aria-invalid={error ? true : undefined}
        aria-describedby={ids(message ? messageId : null)}
        style={Object.keys(lines).length ? { ...lines, ...style } as CSSProperties : style}
        {...textarea}
      />
    );
  } else {
    const { multiline: _multiline, unit, numeric, ...input } = props;
    control = (
      <div className="datum-input-group">
        <input
          id={inputId}
          className="datum-input"
          data-numeric={numeric ? '' : undefined}
          inputMode={numeric ? 'decimal' : undefined}
          aria-invalid={error ? true : undefined}
          // The unit is part of the value's meaning, so it is announced, not hidden.
          aria-describedby={ids(unit ? unitId : null, message ? messageId : null)}
          {...input}
        />
        {unit ? (
          <span id={unitId} className="datum-input-unit">
            {unit}
          </span>
        ) : null}
      </div>
    );
  }
  return (
    <div className={cx('datum-field', className)}>
      {toggletip && !hideLabel ? (
        <FieldLabel htmlFor={inputId} toggletip={toggletip}>{label}</FieldLabel>
      ) : (
        <label className={hideLabel ? 'datum-visually-hidden' : 'datum-field-label'} htmlFor={inputId}>
          {label}
        </label>
      )}
      {control}
      {message ? (
        <p id={messageId} className="datum-field-message" data-tone={error ? 'error' : undefined}>
          {error ? <strong>{errorLabel}: </strong> : null}
          {message}
        </p>
      ) : null}
    </div>
  );
}

export type FieldLabelProps = Omit<ComponentPropsWithRef<'div'>, 'children'> & {
  /** The id of the control it labels. */
  htmlFor: string;
  /** The label's text. */
  children: ReactNode;
  /** A `Toggletip` after the label's last word, beside the `<label>`, never inside it. */
  toggletip?: ReactNode;
  /** An id for the `<label>` itself, for a control named by `aria-labelledby`. */
  labelId?: string;
};

/**
 * A field's label row: the `<label>`, and a toggletip's mark after its last word. `Field` draws it; use it
 * on its own as the label cell of a product's own label | field grid, where its line is centred on the
 * field's first line and the mark's hit area stays in the label column (decisions/0042). Above a control
 * of your own, put it in a `.datum-field`.
 */
export function FieldLabel({ htmlFor, children, toggletip, labelId, className, ...row }: FieldLabelProps) {
  return (
    <div className={cx('datum-field-label-row', className)} {...row}>
      <label id={labelId} className="datum-field-label" htmlFor={htmlFor}>{children}</label>
      {toggletip}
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
  /**
   * There, but it cannot be changed now (aria-disabled): it looks as a disabled one does, keeps its
   * Tab stop, its focus ring and its mark, and a click or Space does nothing but say why, with
   * `reason`. Use `disabled` for one that cannot become available here.
   */
  unavailable?: boolean;
  /**
   * Why it is unavailable, in a few plain words. Used only while `unavailable`. It is the checkbox's
   * description, and shows under the row, box and label, on hover, on keyboard focus and on a press
   * (decisions/0038).
   */
  reason?: string;
};

export function Checkbox({ label, indeterminate, toggletip, unavailable, reason, className, ref, 'aria-describedby': describedBy, ...input }: CheckboxProps) {
  const row = useRef<HTMLLabelElement>(null);
  const own = useRef<HTMLInputElement>(null);
  const setRef = useCallback((node: HTMLInputElement | null) => {
    own.current = node;
    assignRef(ref, node);
  }, [ref]);
  const reasonId = useId();
  const why = unavailable && reason ? reason : undefined;
  useUnavailableWarning('Checkbox', unavailable, !!reason || !!describedBy);
  // aria-disabled does not stop a native checkbox. A click anywhere on the row, which is also Space on
  // the box, is cancelled on the label: the box stays as it was, checked, unchecked or mixed. It goes
  // no further, so React never takes the click for a change: it reads a checkbox's new state from the
  // click itself, before the browser has put a cancelled one back.
  useEffect(() => {
    const label = row.current;
    if (!unavailable || !label) return undefined;
    const cancel = (event: MouseEvent) => {
      event.preventDefault();
      event.stopPropagation();
    };
    label.addEventListener('click', cancel);
    return () => label.removeEventListener('click', cancel);
  }, [unavailable]);
  const box = (
    <>
      <label ref={row} className={cx('datum-checkbox', toggletip ? undefined : className)}>
        <input
          type="checkbox"
          ref={(node) => {
            if (node) node.indeterminate = !!indeterminate;
            setRef(node);
          }}
          aria-disabled={unavailable || undefined}
          aria-describedby={ids(describedBy, why && reasonId)}
          {...input}
        />
        <span>{label}</span>
      </label>
      {/* After the label, not in it: the reason describes the checkbox and is no part of its name. */}
      {why ? <ReasonTip id={reasonId} reason={why} control={own} hit={row} /> : null}
    </>
  );
  return toggletip ? <span className={cx('datum-checkbox-group', className)}>{box}{toggletip}</span> : box;
}
