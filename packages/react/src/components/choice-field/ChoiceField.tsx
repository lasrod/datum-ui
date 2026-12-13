import { useCallback, useEffect, useId, useRef, useState, type FocusEvent, type InputHTMLAttributes, type KeyboardEvent, type ReactNode, type Ref } from 'react';
import { FieldLabel } from '../../Field';
import { cx, ids, useUnavailableWarning } from '../../internal';
import { ReasonTip } from '../../Reason';
import { OptionName, SegmentedControl, type Option } from '../../Selection';

/** The value: a text and the option it carries, such as a name and its language. One value, committed whole. */
export type ChoiceFieldValue<V extends string> = { text: string; choice: V };

export type ChoiceFieldOption<V extends string> = Option<V> & {
  /** The `lang` the text takes while this option is chosen, when the options are languages. */
  lang?: string;
};

type ChoiceFieldCommon<V extends string> = {
  /** The choice's group name, read and not seen: "Name language". */
  choiceLegend: ReactNode;
  /**
   * The options, two to four, each a short code with what it stands for in `accessibleName` ("EN", "English").
   * With fewer than two there is nothing to choose: no choice is drawn, and the text keeps the one
   * option's `lang`.
   */
  options: ReadonlyArray<ChoiceFieldOption<V>>;
  /** The stored value. When it changes while the field does not have focus, a draft goes. */
  value: ChoiceFieldValue<V>;
  /**
   * Called once with the text and the choice together, on Enter or when focus leaves the whole field, if
   * either differs from `value`: also a draft typed before the field became read-only or unavailable, and at
   * once for one typed before it was disabled, since that takes the focus. Return a reason to refuse it, at once or later: the draft stays, marked,
   * with the reason under it, until it changes. A throw or a rejected promise applied nothing: the draft
   * stays, not applied, and the next Enter or leaving sends it again.
   */
  onCommit: (next: ChoiceFieldValue<V>) => string | void | Promise<string | void>;
  /**
   * A draft to start from, or, with `onDraftChange`, the draft the owner holds, so it outlives the field.
   * Undefined is no draft.
   */
  draft?: ChoiceFieldValue<V>;
  /** The draft changed; undefined when it is gone (committed, reverted, or back to the value). */
  onDraftChange?: (draft: ChoiceFieldValue<V> | undefined) => void;
  /** Helper text below the field. */
  hint?: ReactNode;
  /** The owner's refusal, for a reason that arrives some other way. Marks the field invalid and replaces the hint. */
  error?: ReactNode;
  /** Text prefix that marks the message as an error without relying on colour. Localise it. */
  errorLabel?: ReactNode;
  /** Read with a field that has a draft. "Not applied" by default. */
  pendingLabel?: string;
  /** Shown, not edited: the text can be read and copied, and the choice is its code. */
  readOnly?: boolean;
  /** Cannot be used here at all. */
  disabled?: boolean;
  /**
   * There, but it cannot be changed now: it keeps its Tab stops and says why, with `reason`, as an
   * unavailable segment does (decisions/0038). Use `disabled` for one that cannot become available here.
   */
  unavailable?: boolean;
  /** Why it is unavailable, in a few plain words. Used only while `unavailable`. */
  reason?: string;
  /** A `Toggletip` after the label, as on `Field`. */
  toggletip?: ReactNode;
  /**
   * A `Status` at the label row's end, the text's description, as on `Field`. Not drawn with `hideLabel`
   * or without a label: a grid's `FieldLabel` takes it, and its `statusId` comes here in `aria-describedby`.
   */
  status?: ReactNode;
  /**
   * More of the text's description, by id: the status of a `FieldLabel` that names it from a grid's label
   * cell (its `statusId`), which the field cannot see.
   */
  'aria-describedby'?: string;
  /** The choice's group, for a popover anchored to it, such as a consequence of a commit. */
  choiceRef?: Ref<HTMLFieldSetElement>;
  /** Passed to the input, for a test id or a placeholder. The field's own props win. */
  inputProps?: InputHTMLAttributes<HTMLInputElement> & { [data: `data-${string}`]: string | undefined };
  className?: string;
};

export type ChoiceFieldProps<V extends string> = ChoiceFieldCommon<V> & (
  | {
    /** The field's label, over the choice and the text. It names the text. */
    label: ReactNode;
    /** Hide the label visually; it remains the text's name. */
    hideLabel?: boolean;
    id?: string;
  }
  | {
    label?: undefined;
    hideLabel?: never;
    /** The text's id, where a `FieldLabel` with this `htmlFor` names it, as the label cell of a grid. */
    id: string;
  }
);

const same = <V extends string>(a: ChoiceFieldValue<V>, b: ChoiceFieldValue<V>) => a.text === b.text && a.choice === b.choice;

const composing = (event: KeyboardEvent) => event.nativeEvent.isComposing || event.keyCode === 229;

/**
 * A single-line text whose value carries one of a few options, such as a name and its language
 * (decisions/0051). The choice comes first, at the field's height, and wraps above the text when the
 * field is narrow. Text and choice are one draft: pending together, reverted together by Escape, and
 * committed together, once, on Enter or when focus leaves the field.
 */
export function ChoiceField<V extends string>({
  label,
  hideLabel,
  id,
  choiceLegend,
  options,
  value,
  onCommit,
  draft: given,
  onDraftChange,
  hint,
  error,
  errorLabel = 'Error',
  pendingLabel = 'Not applied',
  readOnly,
  disabled,
  unavailable,
  reason,
  toggletip,
  status,
  'aria-describedby': describedBy,
  choiceRef,
  inputProps,
  className,
}: ChoiceFieldProps<V>) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const messageId = `${inputId}-message`;
  const pendingId = `${inputId}-pending`;
  const statusId = `${inputId}-status`;
  const codeId = `${inputId}-choice`;
  const reasonId = `${inputId}-reason`;
  const group = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const inputGroup = useRef<HTMLDivElement>(null);

  // The draft is the owner's when it says so, the field's otherwise.
  const controlled = onDraftChange !== undefined;
  const [own, setOwn] = useState<ChoiceFieldValue<V> | undefined>(given);
  const draft = controlled ? given : own;
  const shown = draft ?? value;
  const pending = !!draft && !same(draft, value);
  const [refused, setRefused] = useState<string | null>(null);
  const [said, setSaid] = useState<{ text: string; key: number } | null>(null);

  const editable = !readOnly && !disabled && !unavailable;
  const latest = useRef({ draft, value, controlled, onDraftChange, onCommit, editable, disabled });
  latest.current = { draft, value, controlled, onDraftChange, onCommit, editable, disabled };

  // Something was typed or chosen here and not sent yet: it is sent when focus leaves, also from a field that
  // has stopped being editable meanwhile (#199). Not a refused draft, nor one the owner gave.
  const unsent = useRef(false);
  // A disabled control has no focus, though the browser says so only a moment later.
  const focusIsIn = () => !latest.current.disabled && !!group.current?.contains(document.activeElement);

  const setDraft = useCallback((next: ChoiceFieldValue<V> | undefined) => {
    const { value: stored, controlled: isControlled, onDraftChange: tell } = latest.current;
    const kept = next && !same(next, stored) ? next : undefined;
    if (isControlled) tell?.(kept);
    else setOwn(kept);
  }, []);

  // The stored value changed (a commit, an undo): the field follows it, unless that would lose what is
  // being typed. A draft equal to the new value is gone either way.
  const seen = useRef(value);
  useEffect(() => {
    if (same(seen.current, value)) return;
    seen.current = value;
    const { draft: current } = latest.current;
    // What was typed for the value that went is never sent in place of the one that came.
    if (!latest.current.editable) unsent.current = false;
    if (!current) return;
    if (!focusIsIn() || same(current, value)) {
      unsent.current = false;
      setDraft(undefined);
      setRefused(null);
    }
  }, [value.text, value.choice, setDraft]); // eslint-disable-line react-hooks/exhaustive-deps

  const offered = options.length >= 2;
  const chosen = options.find((option) => option.value === shown.choice);

  const refuse = (text: string) => {
    setRefused(text);
    setSaid((last) => ({ text, key: (last?.key ?? 0) + 1 }));
  };

  // The value sent and not yet answered: Enter and then leaving the field send it once.
  const sent = useRef<ChoiceFieldValue<V> | null>(null);

  /** Sends the draft, if there is one to send; true when the field has a commit in hand. */
  const commit = () => {
    const { draft: current, value: stored, onCommit: send } = latest.current;
    unsent.current = false;
    if (!current || same(current, stored)) return false;
    if (sent.current && same(sent.current, current)) return true;
    sent.current = current;
    const answer = (reply: string | void) => {
      if (sent.current === current) sent.current = null;
      // An answer to an entry since changed says nothing about the entry there now.
      if (!latest.current.draft || !same(latest.current.draft, current)) return;
      if (typeof reply === 'string' && reply) refuse(reply);
      else {
        setRefused(null);
        setDraft(undefined);
      }
    };
    // A commit that fails, by a throw or a rejected promise, applied nothing: the draft stays, not applied,
    // to be sent again by the next Enter or leaving. The failure is the owner's to report.
    const failed = () => {
      if (sent.current === current) sent.current = null;
      unsent.current = focusIsIn();
    };
    let reply: string | void | Promise<string | void>;
    try {
      reply = send(current);
    } catch (thrown) {
      failed();
      throw thrown;
    }
    if (reply && typeof (reply as Promise<string | void>).then === 'function') (reply as Promise<string | void>).then(answer, failed);
    else answer(reply as string | void);
    return true;
  };

  /** Focus has left the field. */
  const leave = () => {
    if (latest.current.editable || unsent.current) commit();
  };

  // Disabling the field, or the choice going as it becomes read-only, takes the focus and React hears no blur.
  // After the effects, so that a value that came with it has taken the draft, and a throw is the owner's.
  const leaving = useRef(leave);
  leaving.current = leave;
  useEffect(() => {
    if (!editable) queueMicrotask(() => { if (unsent.current && !focusIsIn()) leaving.current(); });
  }, [editable]);

  const change = (next: ChoiceFieldValue<V>) => {
    unsent.current = true;
    setDraft(next);
    setRefused(null);
  };

  // The text is put back as typing puts it, so that it is a step of the browser's own undo: Ctrl+Z after an
  // Escape takes the Escape back. A value set by script is not in it, and an undo then mixes the two texts
  // (#187). `execCommand` is the only way to type into a field, and works on the one that has the focus. Where
  // there is none, the draft's going puts the text back by itself.
  const retyping = useRef(false);
  const retype = (text: string) => {
    const field = input.current;
    const had = document.activeElement;
    if (!field || field.value === text || typeof document.execCommand !== 'function') return;
    retyping.current = true;
    field.focus();
    field.select();
    document.execCommand(text ? 'insertText' : 'delete', false, text);
    if (had !== field && had instanceof HTMLElement) had.focus();
    retyping.current = false;
  };

  const radioOf = (choice: V) =>
    [...(group.current?.querySelectorAll<HTMLInputElement>('input[type="radio"]') ?? [])].find((radio) => radio.value === choice);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (composing(event)) return;
    if (event.key === 'Escape') {
      // Nothing to put back: the key goes on, to a dialog or a panel.
      if (!pending && !refused) return;
      event.preventDefault();
      event.stopPropagation();
      retype(value.text);
      unsent.current = false;
      setDraft(undefined);
      setRefused(null);
      // On the choice, the focus goes back with it: the radio chosen is the group's one Tab stop (#183).
      if ((event.target as HTMLElement).matches('input[type="radio"]')) radioOf(value.choice)?.focus();
    } else if (event.key === 'Enter' && !event.shiftKey && !event.altKey && !event.ctrlKey && !event.metaKey) {
      // Only a commit takes the key: with nothing to send, Enter goes on, to submit a dialog's form.
      if (commit()) event.preventDefault();
    }
  };

  // A press inside the field that leaves focus nowhere, as a click on a radio does in Safari, is not
  // leaving it yet. After the click, focus is in the field (a radio's change puts it there) or it has
  // left: a press on the gap, or on the segment already chosen in Safari, leaves it on the page.
  const pressing = useRef(false);
  const onPointerDown = () => {
    pressing.current = true;
    const release = () => {
      pressing.current = false;
      removeEventListener('pointerup', release, true);
      removeEventListener('pointercancel', release, true);
      setTimeout(() => {
        if (!group.current?.contains(document.activeElement)) leave();
      });
    };
    addEventListener('pointerup', release, true);
    addEventListener('pointercancel', release, true);
  };
  const onBlur = (event: FocusEvent<HTMLDivElement>) => {
    const next = event.relatedTarget as Node | null;
    if (next && group.current?.contains(next)) return;
    if (!next && pressing.current) return;
    leave();
  };

  const choose = (choice: V) => {
    change({ text: shown.text, choice });
    // Focus follows the choice into the field, where a click on a radio does not give it.
    const radio = radioOf(choice);
    if (radio && !group.current?.contains(document.activeElement)) radio.focus();
  };

  useUnavailableWarning('ChoiceField', unavailable, !!reason);
  const why = unavailable && reason ? reason : undefined;
  const problem = refused ?? error;
  const message = problem ?? hint;
  const row = !!(toggletip || status) && !hideLabel && label !== undefined;

  const choice = !offered ? null : readOnly ? (
    <span id={codeId} className="datum-choice-field-value">
      {chosen ? <OptionName option={chosen} /> : null}
    </span>
  ) : (
    <SegmentedControl
      ref={choiceRef}
      legend={choiceLegend}
      options={why ? options.map((option) => ({ ...option, unavailable: option.unavailable ?? why })) : options}
      value={shown.choice}
      onChange={choose}
      disabled={disabled}
      aria-describedby={ids(pending ? pendingId : null, message ? messageId : null)}
    />
  );

  return (
    <div className={cx('datum-field', className)}>
      {label === undefined ? null : row ? (
        <FieldLabel htmlFor={inputId} toggletip={toggletip} status={status} statusId={statusId}>{label}</FieldLabel>
      ) : (
        <label className={hideLabel ? 'datum-visually-hidden' : 'datum-field-label'} htmlFor={inputId}>
          {label}
        </label>
      )}
      <div
        ref={group}
        className="datum-choice-field"
        data-state={pending ? 'pending' : undefined}
        onKeyDown={editable ? onKeyDown : undefined}
        onBlur={onBlur}
        onPointerDown={editable ? onPointerDown : undefined}
      >
        {choice}
        <div ref={inputGroup} className="datum-input-group">
          <input
            autoComplete="off"
            {...inputProps}
            ref={input}
            id={inputId}
            className="datum-input"
            type="text"
            lang={offered ? chosen?.lang : options[0]?.lang}
            value={shown.text}
            readOnly={readOnly || unavailable}
            disabled={disabled}
            aria-disabled={unavailable || undefined}
            aria-invalid={problem ? true : undefined}
            aria-describedby={ids(row && status ? statusId : null, describedBy, readOnly && offered ? codeId : null, pending ? pendingId : null, why ? reasonId : null, message ? messageId : null)}
            onChange={(event) => { if (editable && !retyping.current) change({ text: event.target.value, choice: shown.choice }); }}
          />
        </div>
        {why ? <ReasonTip id={reasonId} reason={why} control={input} hit={inputGroup} /> : null}
        {pending ? <span id={pendingId} className="datum-visually-hidden">{pendingLabel}</span> : null}
      </div>
      {/* A description changing on a focused field is not spoken, so a refusal is said here too, in a
          region in the page from the start; each refusal is a new element, so the same words are said again. */}
      <span role="status" className="datum-visually-hidden">{said && refused ? <span key={said.key}>{errorLabel}: {said.text}</span> : null}</span>
      {message ? (
        <p id={messageId} className="datum-field-message" data-tone={problem ? 'error' : undefined}>
          {problem ? <strong>{errorLabel}: </strong> : null}
          {message}
        </p>
      ) : null}
    </div>
  );
}
