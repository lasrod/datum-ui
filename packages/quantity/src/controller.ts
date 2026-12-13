// One quantity input's behaviour, as a small state machine with no framework and no
// DOM. @assurance-forge/datum-react renders it; bindQuantityInput gives it to a plain <input>, so a
// page with no build step gets the same rules rather than a second copy of them.
import { editText, formatNumber, formatQuantity, hasHiddenPrecision } from './format';
import { parseQuantity, typedDigits, type QuantityDef, type QuantityValue } from './parse';
import { quantityProblem, type QuantityProblem } from './problem';
import { stepQuantity } from './step';

export interface QuantityControllerOptions {
  /** Read on every use, so the owner can change them between events. */
  read: () => {
    def: QuantityDef;
    value: QuantityValue;
    /** Pending mode: the draft held by the owner, if there is one. */
    draft?: string;
    /** Text the grammar refuses and the owner accepts, such as a parameter reference. */
    acceptText?: (text: string) => boolean;
    /** The owner's refusal, for a reason that arrives after the commit. */
    error?: string;
    /** Immediate mode: false holds arrow steps for Enter or blur, as one commit. */
    commitSteps?: boolean;
  };
  /**
   * Pending mode: the draft changed. `undefined` means nothing is pending, because the
   * text is back to the stored value (a draft exists only if its value differs).
   */
  onDraft?: (text: string | undefined) => void;
  /** Pending mode: Enter was pressed, and the owner applies. */
  onEnter?: () => void;
  /**
   * Immediate mode: a valid changed value, as a number and as its text. Both null clears an
   * optional quantity; a null number with text is accepted text. Return a reason to refuse
   * it: the entry stays in the field, with that reason.
   */
  onCommit?: (value: number | null, text: string | null) => string | void;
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
  let openingStored: number | string | undefined;
  let composing = false;
  let revealed = false;
  let select = false;
  /** Immediate mode has no owner holding drafts, so a refused entry waits here. */
  let refused: string | undefined;
  /** Why the owner refused it, when it was the owner. */
  let refusal: string | undefined;
  /** The refusal at focus, so Escape restores a refused entry with its reason. */
  let openingRefusal: string | undefined;
  let attempts = 0;

  const stored = (value: QuantityValue) => (value.state === 'value' ? value.value : undefined);
  /** An unavailable value exists but cannot be known now, so nothing may be written over it. */
  const editable = () => options.read().value.state !== 'unavailable';
  /** What the owner's record holds, for telling whether it changed. */
  const recorded = (value: QuantityValue) => (value.state === 'text' ? value.text : stored(value));
  const notify = () => options.onChange?.();

  const pendingText = () => options.read().draft ?? refused;

  /**
   * The text is still the stored value that focus opened with. Nobody entered it, so it is
   * not checked or committed: a stored value can be out of range, missing or hold more
   * digits than can be typed, and focus and blur alone must not turn that into an edit.
   */
  const untouched = (text: string) => text === opening && openingDraft === undefined;

  function problemOf(text: string) {
    const { def, acceptText } = options.read();
    if (parseQuantity(text, def).kind !== 'value' && acceptText?.(text.trim())) return null;
    return quantityProblem(text, def);
  }

  /** The stored value as editable text. */
  function storedText(value: QuantityValue, def: QuantityDef) {
    if (value.state === 'text') return value.text;
    const number = stored(value);
    return number === undefined ? '' : editText(number, def.displayDecimals);
  }

  /**
   * The stored value can change under a focused field: an Apply, or an Undo fired from it.
   * With no draft the text is not the person's work, so it follows the value. Text that was
   * showing the old value is replaced, and what Escape returns to moves either way.
   */
  function followStored() {
    if (editing === null || pendingText() !== undefined) return;
    const { def, value } = options.read();
    const now = recorded(value);
    if (now === openingStored) return;
    const parsed = parseQuantity(editing, def);
    const next = storedText(value, def);
    if (untouched(editing) || (parsed.kind === 'value' && parsed.value === openingStored)) editing = next;
    opening = next;
    openingDraft = openingRefusal = undefined;
    openingStored = now;
  }

  /** What a field shows without focus. */
  function resting() {
    const { def, value } = options.read();
    const draft = pendingText();
    if (draft !== undefined) return draftResting(draft, def);
    if (value.state === 'text') return value.text;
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
    return storedText(value, def);
  }

  function changed(text: string) {
    if (untouched(text)) return false;
    const { def, value } = options.read();
    const parsed = parseQuantity(text, def);
    const number = stored(value);
    const same = parsed.kind === 'value' ? parsed.value === number
      : value.state === 'text' ? text.trim() === value.text
      : text.trim() === '' && value.state !== 'value' && number === undefined;
    return !same;
  }

  function report(text: string) {
    options.onDraft?.(changed(text) ? text : undefined);
  }

  function commit(text: string) {
    if (!options.onCommit) return;
    if (!editable()) {
      refused = refusal = undefined;
      return;
    }
    refusal = undefined;
    if (untouched(text)) {
      refused = undefined;
      return;
    }
    if (problemOf(text)) {
      refused = text;
      return;
    }
    refused = undefined;
    if (!changed(text)) return;
    const parsed = parseQuantity(text, options.read().def);
    const reason = parsed.kind === 'value'
      ? options.onCommit(parsed.value, typedDigits(parsed.text, options.read().def))
      : options.onCommit(null, text.trim() || null);
    if (reason) {
      refused = text;
      refusal = reason;
    }
  }

  return {
    focus() {
      // Nothing opens for editing: the field shows that the value is unavailable.
      if (!editable()) {
        notify();
        return;
      }
      const { def, value } = options.read();
      const draft = pendingText();
      opening = openingText();
      openingDraft = draft;
      openingRefusal = refusal;
      openingStored = recorded(value);
      editing = opening;
      revealed = draft !== undefined && problemOf(draft) !== null;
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
      if (!editable()) {
        notify();
        return;
      }
      editing = text;
      refusal = undefined;
      if (revealed && !problemOf(text)) revealed = false;
      if (!composing) report(text);
      notify();
    },
    /** Returns true when the key was used, so the owner prevents its default. */
    keyDown(event: QuantityKey) {
      // Enter that confirms an IME conversion is not Enter.
      if (composing || event.isComposing || event.keyCode === 229) return false;
      if (!editable()) return false;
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
        if (editing === null) return false;
        if (editing === opening) {
          if (refused === undefined) return false;
          // The field opened on a refused entry, and only this reaches the stored value.
          const { def, value } = options.read();
          editing = opening = storedText(value, def);
          openingDraft = openingRefusal = undefined;
          openingStored = recorded(value);
          refused = refusal = undefined;
          revealed = false;
          notify();
          return true;
        }
        editing = opening;
        revealed = false;
        // A refused entry comes back with the reason it was refused for.
        refused = options.onCommit ? openingDraft : undefined;
        refusal = refused === undefined ? undefined : openingRefusal;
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
      refusal = undefined;
      if (!options.onCommit) report(next);
      else if (options.read().commitSteps !== false) commit(next);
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
          if (changed(text)) options.onDraft?.(parsed.kind === 'value' ? typedDigits(parsed.text, def) : text);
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
      const { def, value, error } = options.read();
      const draft = pendingText();
      const focused = editing !== null;
      const text = editing ?? resting();
      const live = editing !== null && !untouched(editing) ? editing : draft;
      const checked = live === undefined ? null : problemOf(live);
      const owner = refusal ?? error;
      // A draft in a field without focus always shows its problem.
      const problem = checked && (!checked.quiet || !focused || revealed) ? checked
        : owner ? { code: 'owner' as const, message: owner, quiet: false as const } : null;
      const parsed = live === undefined ? null : parseQuantity(live, def);
      const number = stored(value);
      return {
        text,
        pending: options.read().draft !== undefined,
        problem,
        // An entry that is refused, by the rules or the owner, is not the quantity's value.
        valueNow: parsed ? (parsed.kind === 'value' && !checked && !owner ? parsed.value : undefined) : number,
        mixed: value.state === 'mixed' && live === undefined,
        attempts,
        editable: value.state !== 'unavailable',
      };
    },
  };
}

export type QuantityController = ReturnType<typeof createQuantityController>;
