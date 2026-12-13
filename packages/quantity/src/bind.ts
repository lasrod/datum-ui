// The vanilla route: the same controller on a plain <input>, for a page with no
// framework and no build step (the geodata viewer). Markup and styling are the page's,
// in .datum-quantity from @assurance-forge/datum-css; this adds behaviour only.
import { createQuantityController } from './controller';
import { inputModeFor, toQuantityValue, type QuantityDef, type QuantityValue } from './parse';
import { describeQuantityProblem, type QuantityProblem } from './problem';

export interface BindQuantityOptions {
  def: QuantityDef;
  value: number | null | QuantityValue;
  /**
   * Called with a valid changed value on Enter, on blur and on each arrow step. Return a
   * reason to refuse it: the entry stays, with that reason.
   */
  onCommit: (value: number | null, text: string | null) => string | void;
  /** Text the grammar refuses and the page accepts, such as a parameter reference. */
  acceptText?: (text: string) => boolean;
  /** False holds arrow steps for Enter or blur, as one commit. */
  commitSteps?: boolean;
  /** Words for a problem. Copy is the page's: pass the translation. */
  describeProblem?: (problem: QuantityProblem) => string;
  /** Where the message goes: role="status", mounted from the start, and in aria-describedby. */
  message?: HTMLElement | null;
  /** Spoken for an empty field. Copy is the page's. */
  missingLabel?: string;
  /** Shown and spoken when a selection set disagrees. */
  mixedLabel?: string;
  /** Shown and spoken when the value exists but cannot be known now. */
  unavailableLabel?: string;
}

/** Gives an <input> the quantity rules. Returns a handle to update or remove them. */
export function bindQuantityInput(input: HTMLInputElement, options: BindQuantityOptions) {
  let value = toQuantityValue(options.value);
  let error: string | undefined;
  const render = () => {
    const view = controller.view();
    const { missingLabel = 'No value', mixedLabel = 'Mixed', unavailableLabel = 'Unavailable' } = options;
    // An unavailable value is read-only: it says so in the field, and nothing is written over it.
    const text = view.editable ? view.text : unavailableLabel;
    if (input.value !== text) input.value = text;
    input.readOnly = !view.editable;
    if (view.editable) input.removeAttribute('aria-readonly');
    else input.setAttribute('aria-readonly', 'true');
    const { def } = options;
    if (view.valueNow === undefined) input.removeAttribute('aria-valuenow');
    else input.setAttribute('aria-valuenow', String(view.valueNow));
    // Text such as $Top has no aria-valuenow, so the value text says what the field holds.
    input.setAttribute('aria-valuetext', !view.editable ? unavailableLabel : view.mixed ? mixedLabel : view.text || missingLabel);
    if (view.problem) input.setAttribute('aria-invalid', 'true');
    else input.removeAttribute('aria-invalid');
    if (options.message) {
      const reason = value.state === 'unavailable' ? value.reason ?? '' : '';
      const text = view.problem ? (options.describeProblem ?? describeQuantityProblem)(view.problem) : reason;
      // The trailing space toggles, so the same problem is announced on another attempt.
      options.message.textContent = text && view.problem && view.attempts % 2 ? `${text}\u00a0` : text;
    }
    if (!def.wrap && def.min !== undefined && !def.minExclusive) input.setAttribute('aria-valuemin', String(def.min));
    if (!def.wrap && def.max !== undefined) input.setAttribute('aria-valuemax', String(def.max));
  };
  const controller = createQuantityController({
    read: () => ({ def: options.def, value, error, acceptText: options.acceptText, commitSteps: options.commitSteps }),
    onCommit: (next, text) => {
      const reason = options.onCommit(next, text);
      if (!reason) value = next === null && text !== null ? { state: 'text', text } : toQuantityValue(next);
      return reason;
    },
    onChange: render,
  });

  input.setAttribute('role', 'spinbutton');
  input.autocomplete = 'off';
  if (options.def.required === true) input.setAttribute('aria-required', 'true');
  // Accepted text such as $Top needs keys a numeric keypad does not have.
  input.setAttribute('inputmode', options.acceptText ? 'text' : inputModeFor(options.def));

  const listeners: Array<[string, EventListener]> = [
    ['focus', () => {
      controller.focus();
      if (controller.takeSelectRequest()) input.select();
    }],
    ['blur', () => controller.blur()],
    ['input', () => controller.input(input.value)],
    ['compositionstart', () => controller.compositionStart()],
    ['compositionend', () => controller.compositionEnd(input.value)],
    ['keydown', (event) => {
      if (!controller.keyDown(event as KeyboardEvent)) return;
      event.preventDefault();
      // An Escape used here puts the text back; it must not also close what the field is in (#171).
      if ((event as KeyboardEvent).key === 'Escape') event.stopPropagation();
    }],
  ];
  for (const [name, listener] of listeners) input.addEventListener(name, listener);
  render();

  return {
    setValue(next: number | null | QuantityValue) {
      value = toQuantityValue(next);
      render();
    },
    /** The page's refusal, for a reason that arrives after the commit. */
    setError(message: string | undefined) {
      error = message;
      render();
    },
    destroy() {
      for (const [name, listener] of listeners) input.removeEventListener(name, listener);
    },
  };
}
