import { useCallback, useEffect, useId, useRef, type ComponentPropsWithRef, type KeyboardEvent, type ReactNode } from 'react';
import { assignRefs, cx, ids, isComposing } from '../../internal';
import { FieldMessage, useSaidError } from '../field/Field';
import { typeOver } from '../field/Suggestions';
import { Tooltip } from '../tooltip/Tooltip';

type OwnProps = {
  /** What is searched, in a word or two ("Find"): the field's name, not shown. Copy. */
  label: string;
  value: string;
  /** Every change of the text, also while an input method composes it: keep it, and draw it back in `value`. */
  onChange: (text: string) => void;
  /**
   * The text to search for: every change of it, but not while an input method composes, and once as the composition ends.
   * Wait for a rest in the typing yourself.
   */
  onSearch?: (text: string) => void;
  /** Enter, with the text now in the field. */
  onSubmit?: (text: string) => void;
  /** ↓: move the focus to the results, with a `ListBox`'s `ref.focus()`. */
  onMoveToResults?: () => void;
  /** Escape, which then goes no further, to a dialog round the field say. The text stays. */
  onEscape?: () => void;
  /** The name of the × that empties the field, and its tooltip. Copy. */
  clearLabel?: string;
  /** What is wrong with the text, such as its length. It takes the field's error boundary and is said, as a `Field`'s is. */
  error?: ReactNode;
  /** The error's prefix. Copy. */
  errorLabel?: string;
  /** A `Toggletip` after the field: what is searched, and how to write a phrase. */
  toggletip?: ReactNode;
};

export type SearchFieldProps = OwnProps & Omit<ComponentPropsWithRef<'input'>, keyof OwnProps | 'defaultValue' | 'type' | 'role' | 'size' | 'children'>;

/**
 * A text to search for, over a list of results that stays (decisions/0093): a search box, not a combobox, since the
 * results are a list of their own and not a popup that completes the text. A magnifier at its start, and, while there is
 * text, a × that empties it and keeps the focus. The × is no Tab stop: the keys empty the field as any text.
 *
 * Enter calls `onSubmit`, ↓ `onMoveToResults` and Escape `onEscape`, each only where given and with no modifier, once
 * while it is held. All belong to an input method while it composes, with the Enter that ends it. `onKeyDown` comes first, and one it prevents
 * does nothing here. The other props, and `ref`, are the `<input>`'s: `aria-controls` names the results.
 */
export function SearchField({
  label, value, onChange, onSearch, onSubmit, onMoveToResults, onEscape, clearLabel = 'Clear', error, errorLabel = 'Error', toggletip,
  id, className, ref, onKeyDown, onCompositionStart, onCompositionEnd, 'aria-describedby': describedBy, ...input
}: SearchFieldProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const messageId = `${inputId}-message`;
  const [said, unsay] = useSaidError(error, inputId, messageId);
  const field = useRef<HTMLInputElement>(null);
  const setField = useCallback((node: HTMLInputElement | null) => assignRefs(node, field, ref), [ref]);
  const composing = useRef(false);
  // The text searched for as a composition ended, until the browser is done with that event: Firefox may still send the
  // same text as input after it.
  const settled = useRef<{ text: string; timer: number } | null>(null);
  useEffect(() => () => window.clearTimeout(settled.current?.timer), []);

  const change = (text: string, midway: boolean) => {
    onChange(text);
    if (!midway && settled.current?.text !== text) onSearch?.(text);
  };

  const keyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    onKeyDown?.(event);
    if (event.defaultPrevented || composing.current || isComposing(event)) return;
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key === 'Enter' && onSubmit) {
      event.preventDefault();
      if (!event.repeat) onSubmit(event.currentTarget.value);
    } else if (event.key === 'ArrowDown' && onMoveToResults) {
      event.preventDefault();
      if (!event.repeat) onMoveToResults();
    } else if (event.key === 'Escape' && onEscape) {
      event.preventDefault();
      event.stopPropagation();
      if (!event.repeat) onEscape();
    }
  };

  const clear = () => {
    const node = field.current;
    if (!node) return;
    // A composition is ended first, or its text would be written back over the empty field.
    if (composing.current) node.blur();
    // Typed, so Ctrl+Z takes it back, and the field's own change is heard. It leaves the focus in the field.
    typeOver(node, '');
  };

  return (
    <div className={cx('datum-field', 'datum-search-field', className)} onBlur={said ? unsay : undefined}>
      <label className="datum-visually-hidden" htmlFor={inputId}>{label}</label>
      <div className="datum-search-field-row">
        <div className="datum-input-group">
          <input autoComplete="off" enterKeyHint="search" {...input} ref={setField} id={inputId} type="text" role="searchbox" className="datum-input"
            aria-invalid={error ? true : input['aria-invalid']} aria-describedby={ids(describedBy, error ? messageId : null)}
            value={value}
            onChange={(event) => change(event.target.value, composing.current || (event.nativeEvent as InputEvent).isComposing)}
            onCompositionStart={(event) => {
              composing.current = true;
              onCompositionStart?.(event);
            }}
            onCompositionEnd={(event) => {
              composing.current = false;
              const text = event.currentTarget.value;
              window.clearTimeout(settled.current?.timer);
              settled.current = { text, timer: window.setTimeout(() => { settled.current = null; }) };
              // Firefox may not have sent it as input yet: drawn again before that, the field would lose it.
              if (text !== value) onChange(text);
              onSearch?.(text);
              onCompositionEnd?.(event);
            }}
            onKeyDown={keyDown} />
          {value && !input.disabled && !input.readOnly ? (
            <Tooltip text={clearLabel} placement="top">
              {/* A press keeps the focus in the field. */}
              <button type="button" className="datum-search-field-clear" tabIndex={-1} aria-label={clearLabel} onMouseDown={(event) => event.preventDefault()} onClick={clear} />
            </Tooltip>
          ) : null}
        </div>
        {toggletip}
      </div>
      <FieldMessage id={messageId} error={error} errorLabel={errorLabel} said={said} />
    </div>
  );
}
