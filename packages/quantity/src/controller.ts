// One quantity input's behaviour, as a small state machine with no framework and no
// DOM. @datum-ui/react renders it; bindQuantityInput gives it to a plain <input>, so a
// page with no build step gets the same rules rather than a second copy of them.
import { editText, formatNumber, formatQuantity, hasHiddenPrecision } from './format';
import { parseQuantity, type QuantityDef, type QuantityValue } from './parse';
import { quantityProblem, type QuantityProblem } from './problem';
import { stepQuantity } from './step';

export interface QuantityControllerOptions {
  /** Read on every use, so the owner can change them between events. */
  read: () => {
    def: QuantityDef;
    value: QuantityValue;
    /** Pending mode: the draft held by the owner, if there is one. */
    draft?: string;
  };
  /**
   * Pending mode: the draft changed. `undefined` means nothing is pending, because the
   * text is back to the stored value (a draft exists only if its value differs).
   */
  onDraft?: (text: string | undefined) => void;
  /** Pending mode: Enter was pressed, and the owner applies. */
  onEnter?: () => void;
  /** Immediate mode: a valid changed value. Null clears an optional quantity. */
  onCommit?: (value: number | null) => void;
  /** Something the view depends on changed. */
  onChange?: () => void;
}

export interface QuantityKey {
  key: string;
  shiftKey?: boolean;
  altKey?: boolean;
  isComposing?: boolean;
  keyCode?: number;
}

export interface QuantityView {
  text: string;
  pending: boolean;
  /** The problem to show now. Quiet ones wait for blur, Enter or Apply. */
  problem: QuantityProblem | null;
  /** The value the text currently means, for assistive technology. */
  valueNow: number | undefined;
  /** Set when the text would not read aloud correctly by itself. */
  mixed: boolean;
  /** Counts Enter presses, so a repeated problem can be announced again. */
  attempts: number;
  editable: boolean;
}

export function createQuantityController(options: QuantityControllerOptions) {
  /** The live text while focused. Never rewritten behind the person's back. */
  let editing: string | null = null;
  /** The text at focus, for Escape. */
  let opening = '';
  /** The draft at focus, so Escape can return to it. */
  let openingDraft: string | undefined;
  /** The stored value at focus. A commit since then moves what Escape returns to. */
  let openingStored: number | undefined;
  let composing = false;
  let revealed = false;
  let select = false;
  /** Immediate mode has no owner holding drafts, so a refused entry waits here. */
  let refused: string | undefined;
  let attempts = 0;

  const stored = (value: QuantityValue) => (value.state === 'value' ? value.value : undefined);
  const notify = () => options.onChange?.();

  const pendingText = () => options.read().draft ?? refused;

  /**
   * The text is still the stored value that focus opened with. Nobody entered it, so it is
   * not checked or committed: a stored value can be out of range, missing or hold more
   * digits than can be typed, and focus and blur alone must not turn that into an edit.
   */
  const untouched = (text: string) => text === opening && openingDraft === undefined;

  /**
   * The stored value can change under a focused field: an Apply, or an Undo fired from it.
   * With no draft the text is not the person's work, so it follows the value. Text that was
   * showing the old value is replaced, and what Escape returns to moves either way.
   */
  function followStored() {
    if (editing === null || pendingText() !== undefined) return;
    const { def, value } = options.read();
    const now = stored(value);
    if (now === openingStored) return;
    const parsed = parseQuantity(editing, def);
    const next = now === undefined ? '' : editText(now, def.displayDecimals);
    if (untouched(editing) || (parsed.kind === 'value' && parsed.value === openingStored)) editing = next;
    opening = next;
    openingDraft = undefined;
    openingStored = now;
  }

  /** What a field shows without focus. */
  function resting() {
    const { def, value } = options.read();
    const draft = pendingText();
    if (draft !== undefined) return draftResting(draft, def);
    const number = stored(value);
    return number === undefined ? '' : formatQuantity(number, def);
  }

  /** A valid draft takes the field's display form at its typed precision; an invalid one stays verbatim. */
  function draftResting(text: string, def: QuantityDef) {
    const parsed = parseQuantity(text, def);
    if (parsed.kind !== 'value' || quantityProblem(text, def)) return text;
    const decimals = Math.max(def.displayDecimals, parsed.text.split('.')[1]?.length ?? 0);
    return formatNumber(parsed.value, decimals);
  }

  /** The text to edit: plain, and with every stored digit. */
  function openingText() {
    const { def, value } = options.read();
    const draft = pendingText();
    if (draft !== undefined) {
      const parsed = parseQuantity(draft, def);
      return parsed.kind === 'value' ? parsed.text : draft;
    }
    const number = stored(value);
    return number === undefined ? '' : editText(number, def.displayDecimals);
  }

  function changed(text: string) {
    if (untouched(text)) return false;
    const { def, value } = options.read();
    const parsed = parseQuantity(text, def);
    const number = stored(value);
    const same = parsed.kind === 'value' ? parsed.value === number
      : text.trim() === '' && value.state !== 'value' && number === undefined;
    return !same;
  }

  function report(text: string) {
    options.onDraft?.(changed(text) ? text : undefined);
  }

  function commit(text: string) {
    const { def } = options.read();
    if (!options.onCommit) return;
    if (untouched(text)) {
      refused = undefined;
      return;
    }
    if (quantityProblem(text, def)) {
      refused = text;
      return;
    }
    refused = undefined;
    if (!changed(text)) return;
    const parsed = parseQuantity(text, def);
    options.onCommit(parsed.kind === 'value' ? parsed.value : null);
  }

  return {
    focus() {
      const { def, value } = options.read();
      const draft = pendingText();
      opening = openingText();
      openingDraft = draft;
      openingStored = stored(value);
      editing = opening;
      revealed = draft !== undefined && quantityProblem(draft, def) !== null;
      // The text only changes shape if digits or groups were hidden: select it, so the
      // change cannot strand a caret. A plain value keeps the browser's own behaviour.
      const number = stored(value);
      select = draft === undefined && number !== undefined && hasHiddenPrecision(number, def.displayDecimals);
      notify();
    },
    /** One-shot: the owner selects the input's text after rendering the opening text. */
    takeSelectRequest() {
      const requested = select;
      select = false;
      return requested;
    },
    compositionStart() {
      composing = true;
    },
    compositionEnd(text: string) {
      composing = false;
      this.input(text);
    },
    input(text: string) {
      editing = text;
      if (revealed && !quantityProblem(text, options.read().def)) revealed = false;
      if (!composing) report(text);
      notify();
    },
    /** Returns true when the key was used, so the owner prevents its default. */
    keyDown(event: QuantityKey) {
      // Enter that confirms an IME conversion is not Enter.
      if (composing || event.isComposing || event.keyCode === 229) return false;
      followStored();
      const { def } = options.read();
      const text = editing ?? resting();
      if (event.key === 'Enter') {
        revealed = true;
        attempts += 1;
        if (options.onCommit) commit(text);
        else options.onEnter?.();
        notify();
        return true;
      }
      if (event.key === 'Escape') {
        if (editing === null || editing === opening) return false;
        editing = opening;
        revealed = false;
        refused = options.onCommit ? openingDraft : undefined;
        options.onDraft?.(openingDraft);
        notify();
        return true;
      }
      const up = event.key === 'ArrowUp' || event.key === 'PageUp';
      const down = event.key === 'ArrowDown' || event.key === 'PageDown';
      if (!up && !down) return false;
      const big = event.key.startsWith('Page') || event.shiftKey;
      const next = stepQuantity(text, up ? 1 : -1, def, big ? 1 : event.altKey ? -1 : 0);
      if (next === null) return true;
      editing = next;
      revealed = false;
      if (options.onCommit) commit(next);
      else report(next);
      notify();
      return true;
    },
    blur() {
      const text = editing;
      editing = null;
      revealed = false;
      composing = false;
      if (text !== null) {
        if (options.onCommit) commit(text);
        else if (options.read().draft !== undefined || changed(text)) {
          const { def } = options.read();
          const parsed = parseQuantity(text, def);
          // Normalised at its typed precision: 12.5 for １２．５. Invalid stays verbatim.
          if (changed(text)) options.onDraft?.(parsed.kind === 'value' ? parsed.text.replace(/\.$/, '') : text);
        }
      }
      notify();
    },
    /** Apply or a similar outside attempt reveals what was quiet. */
    reveal() {
      revealed = true;
      notify();
    },
    view(): QuantityView {
      followStored();
      const { def, value } = options.read();
      const draft = pendingText();
      const focused = editing !== null;
      const text = editing ?? resting();
      const live = editing !== null && !untouched(editing) ? editing : draft;
      const checked = live === undefined ? null : quantityProblem(live, def);
      // A draft in a field without focus always shows its problem.
      const problem = checked && (!checked.quiet || !focused || revealed) ? checked : null;
      const parsed = live === undefined ? null : parseQuantity(live, def);
      const number = stored(value);
      return {
        text,
        pending: options.read().draft !== undefined,
        problem,
        valueNow: parsed ? (parsed.kind === 'value' && !checked ? parsed.value : undefined) : number,
        mixed: value.state === 'mixed' && live === undefined,
        attempts,
        editable: value.state !== 'unavailable',
      };
    },
  };
}

export type QuantityController = ReturnType<typeof createQuantityController>;
