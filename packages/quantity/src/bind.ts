// The vanilla route: the same controller on a plain <input>, for a page with no
// framework and no build step (the geodata viewer). Markup and styling are the page's,
// in .datum-quantity from @datum-ui/css; this adds behaviour only.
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
}

/** Gives an <input> the quantity rules. Returns a handle to update or remove them. */
export function bindQuantityInput(input: HTMLInputElement, options: BindQuantityOptions) {
  let value = toQuantityValue(options.value);
  let error: string | undefined;
  const render = () => {
    const view = controller.view();
    if (input.value !== view.text) input.value = view.text;
    const { def } = options;
    if (view.valueNow === undefined) input.removeAttribute('aria-valuenow');
    else input.setAttribute('aria-valuenow', String(view.valueNow));
    if (view.problem) input.setAttribute('aria-invalid', 'true');
    else input.removeAttribute('aria-invalid');
    if (options.message) {
      const text = view.problem ? (options.describeProblem ?? describeQuantityProblem)(view.problem) : '';
      // The trailing space toggles, so the same problem is announced on another attempt.
      options.message.textContent = text && view.attempts % 2 ? `${text}\u00a0` : text;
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
  input.inputMode = inputModeFor(options.def);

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
      if (controller.keyDown(event as KeyboardEvent)) event.preventDefault();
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
