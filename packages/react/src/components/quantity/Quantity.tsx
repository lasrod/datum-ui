import {
  useId,
  useLayoutEffect,
  useReducer,
  useRef,
  useState,
  type InputHTMLAttributes,
  type MouseEvent,
  type ReactNode,
} from 'react';
import {
  createQuantityController,
  describeQuantityProblem,
  formatQuantity,
  inputModeFor,
  toQuantityValue,
  type QuantityDef,
  type QuantityProblem,
  type QuantityValue,
} from '@assurance-forge/datum-quantity';
import { FieldLabel } from '../../components/field/Field';
import { PropertyRow } from '../../components/property-grid/PropertyGrid';
import { cx } from '../../internal';

export interface QuantityFieldProps {
  label: ReactNode;
  /** Hide the label visually; it remains the accessible name. Use inside property grids. */
  hideLabel?: boolean;
  /**
   * A `Toggletip` after the label, beside the `<label>` and never in it, so the input keeps one label and its
   * name is the label's text, as a `Field`'s (#242). Not drawn with `hideLabel`: in a property grid, give
   * the row's label the mark.
   */
  toggletip?: ReactNode;
  def: QuantityDef;
  /** The stored value. Null, or a QuantityValue, for missing, unavailable and mixed. */
  value: number | null | QuantityValue;
  /** Pending mode: the draft, held by the owner so it can outlive this field. */
  draft?: string;
  /** Pending mode: the draft changed. Undefined means the text is back to the stored value. */
  onDraftChange?: (text: string | undefined) => void;
  /** Pending mode: Enter was pressed. */
  onEnter?: () => void;
  /**
   * Immediate mode: a valid changed value, on Enter, on blur and on each arrow step. A null
   * number with text is accepted text. Return a reason to refuse it: the entry stays, with it.
   */
  onCommit?: (value: number | null, text: string | null) => string | void;
  /** Immediate mode: false holds arrow steps for Enter or blur, as one commit and one undo step. */
  commitSteps?: boolean;
  /** Text the grammar refuses and the owner accepts, such as a parameter reference. */
  acceptText?: (text: string) => boolean;
  /** The owner's refusal, for a reason that arrives after the commit. */
  error?: string;
  /** Passed to the input, for a test id, `title` or `placeholder`. The field's own props win. */
  inputProps?: InputHTMLAttributes<HTMLInputElement> & { [data: `data-${string}`]: string | undefined };
  /** Helper text below the control. */
  hint?: ReactNode;
  /** Words for a problem. Copy is a prop: pass the translation. */
  describeProblem?: (problem: QuantityProblem) => ReactNode;
  /** Text prefix that marks the message as an error without relying on colour. */
  errorLabel?: ReactNode;
  /** Announced on a field with a draft, e.g. "Not applied". */
  pendingLabel?: string;
  /** Shown when a selection set disagrees. */
  mixedLabel?: string;
  /** Shown when the value cannot be known now. */
  unavailableLabel?: string;
  /** Announced for an empty field. */
  missingLabel?: string;
  disabled?: boolean;
  id?: string;
  className?: string;
}

/**
 * Direct entry of a value with a unit: display and editing keep one geometry, typed
 * text is never rewritten while it has focus, and arrow keys step from the stored value.
 * The rules live in @assurance-forge/datum-quantity, so a page without React gets the same ones.
 *
 * Pending mode: pass `draft` and `onDraftChange`. Immediate mode: pass `onCommit`.
 */
export function QuantityField({
  label,
  hideLabel,
  toggletip,
  def,
  value,
  draft,
  onDraftChange,
  onEnter,
  onCommit,
  commitSteps,
  acceptText,
  error,
  inputProps,
  hint,
  describeProblem = describeQuantityProblem,
  errorLabel = 'Error',
  pendingLabel = 'Not applied',
  mixedLabel = 'Mixed',
  unavailableLabel = 'Unavailable',
  missingLabel = 'No value',
  disabled,
  id,
  className,
}: QuantityFieldProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const unitId = `${inputId}-unit`;
  const messageId = `${inputId}-message`;
  const pendingId = `${inputId}-pending`;
  const input = useRef<HTMLInputElement>(null);
  const [, rerender] = useReducer((n: number) => n + 1, 0);

  const stored = toQuantityValue(value);
  const latest = useRef({ def, stored, draft, onDraftChange, onEnter, onCommit, commitSteps, acceptText, error });
  latest.current = { def, stored, draft, onDraftChange, onEnter, onCommit, commitSteps, acceptText, error };
  const [controller] = useState(() => createQuantityController({
    read: () => {
      const { stored: current, onDraftChange: _draft, onEnter: _enter, onCommit: _commit, ...rest } = latest.current;
      return { ...rest, value: current };
    },
    onDraft: (text) => latest.current.onDraftChange?.(text),
    onEnter: () => latest.current.onEnter?.(),
    onCommit: onCommit ? (next, text) => latest.current.onCommit?.(next, text) : undefined,
    onChange: rerender,
  }));

  // Opening text with hidden digits replaces what was there, so it arrives selected.
  useLayoutEffect(() => {
    if (controller.takeSelectRequest()) input.current?.select();
  });

  const view = controller.view();
  const row = !!toggletip && !hideLabel;

  // The whole boundary is a target, including the unit.
  const focusFromBoundary = (event: MouseEvent<HTMLDivElement>) => {
    if (event.target === input.current || disabled) return;
    event.preventDefault();
    input.current?.focus();
  };

  if (stored.state === 'unavailable') {
    return (
      <div className={cx('datum-quantity-cell', className)}>
        {hideLabel ? null : row ? (
          <div className="datum-field-label-row"><span className="datum-field-label">{label}</span>{toggletip}</div>
        ) : <span className="datum-field-label">{label}</span>}
        <div className="datum-quantity" data-state="unavailable" data-unitless={def.unit === '' ? '' : undefined}>
          <span className="datum-quantity-value">
            {hideLabel ? <span className="datum-visually-hidden">{label}: </span> : null}
            {unavailableLabel}
          </span>
        </div>
        {stored.reason ? <p className="datum-field-message">{stored.reason}</p> : null}
      </div>
    );
  }

  const message = view.problem?.code === 'owner' ? view.problem.message : view.problem ? describeProblem(view.problem) : hint;
  const unitless = def.unit === '';
  const describedBy = [unitless ? null : unitId, view.pending ? pendingId : null, message ? messageId : null].filter(Boolean).join(' ') || undefined;
  const spoken = view.problem ? <>{label}: {errorLabel}: {message}{view.attempts % 2 ? '\u00a0' : ''}</> : null;
  return (
    <div className={cx('datum-quantity-cell', className)}>
      {row ? <FieldLabel htmlFor={inputId} toggletip={toggletip}>{label}</FieldLabel> : (
        <label className={hideLabel ? 'datum-visually-hidden' : 'datum-field-label'} htmlFor={inputId}>{label}</label>
      )}
      {/* eslint-disable-next-line jsx-a11y/no-static-element-interactions -- a press on the boundary gives the focus to the input, which takes the keys */}
      <div className="datum-quantity" data-editable="" data-unitless={unitless ? '' : undefined} data-state={view.pending ? 'pending' : undefined} onMouseDown={focusFromBoundary}>
        <input
          {...inputProps}
          ref={input}
          id={inputId}
          className="datum-quantity-input"
          role="spinbutton"
          // Accepted text such as $Top needs keys a numeric keypad does not have; the owner may still choose.
          inputMode={inputProps?.inputMode ?? (acceptText ? 'text' : inputModeFor(def))}
          autoComplete="off"
          spellCheck={false}
          value={view.text}
          placeholder={view.mixed ? mixedLabel : inputProps?.placeholder}
          disabled={disabled}
          aria-invalid={view.problem ? true : undefined}
          aria-describedby={describedBy}
          aria-required={def.required === true || undefined}
          aria-valuenow={view.valueNow}
          aria-valuetext={view.mixed ? mixedLabel : view.text || missingLabel}
          aria-valuemin={def.wrap || def.minExclusive ? undefined : def.min}
          aria-valuemax={def.wrap ? undefined : def.max}
          onFocus={() => controller.focus()}
          onBlur={() => controller.blur()}
          onChange={(event) => controller.input(event.target.value)}
          onCompositionStart={() => controller.compositionStart()}
          onCompositionEnd={(event) => controller.compositionEnd(event.currentTarget.value)}
          onKeyDown={(event) => {
            const key = { key: event.key, shiftKey: event.shiftKey, altKey: event.altKey, isComposing: event.nativeEvent.isComposing, keyCode: event.keyCode };
            if (!controller.keyDown(key)) return;
            event.preventDefault();
            // An Escape used here puts the text back; it must not also close the dialog the field is in (#171).
            if (event.key === 'Escape') event.stopPropagation();
          }}
        />
        {unitless ? null : <span id={unitId} className="datum-quantity-unit">{def.unit}</span>}
        {view.pending ? <span id={pendingId} className="datum-visually-hidden">{pendingLabel}</span> : null}
      </div>
      {/* A description changing on a focused field is not spoken, so the problem is said
          here, in a region mounted from the start. Its text toggles a trailing space, so
          another attempt says it again. */}
      <span role="status" className="datum-visually-hidden">{spoken}</span>
      {message ? (
        <p id={messageId} className="datum-field-message" data-tone={view.problem ? 'error' : undefined}>
          {view.problem ? <strong>{errorLabel}: </strong> : null}
          {message}
        </p>
      ) : null}
    </div>
  );
}

export interface QuantityRowProps {
  label: ReactNode;
  /** A `Toggletip` after the label's last word, in the row's label cell (#242). */
  toggletip?: ReactNode;
  def: Pick<QuantityDef, 'unit' | 'displayDecimals' | 'min' | 'max' | 'wrap'>;
  value: number | null | QuantityValue;
  missingLabel?: string;
  mixedLabel?: string;
  unavailableLabel?: string;
}

/** A read-only quantity on a property grid's tracks, with the same states as a field. */
export function QuantityRow({
  label: text,
  toggletip,
  def,
  value,
  missingLabel = 'No value',
  mixedLabel = 'Mixed',
  unavailableLabel = 'Unavailable',
}: QuantityRowProps) {
  const stored = toQuantityValue(value);
  // The label cell is a <dt>, not a <label>: the mark can follow the text in it and names nothing.
  const label = toggletip ? <>{text}{toggletip}</> : text;
  if (stored.state === 'value') return <PropertyRow label={label} value={formatQuantity(stored.value, def)} unit={def.unit} />;
  if (stored.state === 'text') return <PropertyRow label={label} value={stored.text} unit={def.unit} />;
  if (stored.state === 'unavailable') return <PropertyRow label={label} value={unavailableLabel} />;
  if (stored.state === 'mixed') return <PropertyRow label={label} value={mixedLabel} unit={def.unit} />;
  return <PropertyRow label={label} unit={def.unit} missingLabel={missingLabel} />;
}
