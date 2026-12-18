import { useCallback, useEffect, useId, useRef, useState, type FocusEvent, type InputHTMLAttributes, type KeyboardEvent, type ReactNode, type Ref } from 'react';
import { FieldLabel } from '../../components/field/Field';
import { cx, ids, useUnavailableWarning } from '../../internal';
import { ReasonTip } from '../../components/unavailable-with-a-reason/Reason';
import { OptionName, type Option } from '../../option';
import { SegmentedControl } from '../../components/segmented-control/SegmentedControl';

/** The value: a text and the option it carries, such as a name and its language. One value, committed whole. */
export type ChoiceFieldValue<V extends string> = { text: string; choice: V };

/** Which part of the value a refusal is about: the text, the choice, or the two together. */
export type ChoiceFieldPart = 'text' | 'choice' | 'both';

/**
 * A refusal that says which part it is about, so that only that part is marked (#255): a name a file cannot
 * hold is the text's, a language the case does not offer is the choice's, a name taken in that language is both.
 */
export type ChoiceFieldRefusal = { reason: string; part: ChoiceFieldPart };

type Reply = string | ChoiceFieldRefusal | void;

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
  /** The stored value. When it changes while the field does not have focus, or cannot be edited, a draft goes. */
  value: ChoiceFieldValue<V>;
  /**
   * Called once with the text and the choice together, if either differs from `value`: on Enter, when focus
   * leaves the whole field, or when the field stops being editable with a draft just typed in it. So make the
   * field read-only first, with the `value` and the `onCommit` it had, and show something else in a later
   * render. Return a reason to refuse it, at
   * once or later: the draft stays, marked, with the reason under it, until it changes, and is not sent again
   * until then: Enter again, or leaving the field, is no new decision. A reason alone marks both parts; return
   * `{ reason, part }` to mark only the part it is about. A throw or a rejected
   * promise applied nothing: the draft stays, not applied, and the next Enter, leaving an editable field, or
   * its ceasing to be editable sends it again.
   */
  onCommit: (next: ChoiceFieldValue<V>) => Reply | Promise<Reply>;
  /**
   * A draft to start from, or, with `onDraftChange`, the draft the owner holds, so it outlives the field.
   * Undefined is no draft.
   */
  draft?: ChoiceFieldValue<V>;
  /** The draft changed; undefined when it is gone (committed, reverted, or back to the value). */
  onDraftChange?: (draft: ChoiceFieldValue<V> | undefined) => void;
  /** Helper text below the field. */
  hint?: ReactNode;
  /**
   * What a refusal may depend on besides the stored value, as a key: the state of the document the draft is
   * judged against. When it changes, a refusal shown is withdrawn, its mark and reason go, and the draft, still
   * not applied, is sent again by the next Enter or leaving, not by itself (#278). An answer to a draft sent
   * under an earlier key refuses nothing. Change it for a change made elsewhere, never as part of the commit
   * it answers: that would withdraw the refusal as soon as it is given.
   */
  question?: string | number;
  /** The owner's refusal, for a reason that arrives some other way. Marks the field invalid and replaces the hint. */
  error?: ReactNode;
  /** The part `error` is about, the only one marked: `'both'` by default. */
  errorPart?: ChoiceFieldPart;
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
  /** A `FieldMenu` at the label row's end, after the status, as on `Field`. Not drawn without the label row. */
  action?: ReactNode;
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

/** A reply's refusal, if it is one. A reason alone is about the pair. */
const refusalOf = (reply: Reply): ChoiceFieldRefusal | null =>
  typeof reply === 'string' ? (reply ? { reason: reply, part: 'both' } : null) : reply && reply.reason ? reply : null;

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
  question,
  hint,
  error,
  errorPart = 'both',
  errorLabel = 'Error',
  pendingLabel = 'Not applied',
  readOnly,
  disabled,
  unavailable,
  reason,
  toggletip,
  status,
  action,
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
  const [refused, setRefused] = useState<ChoiceFieldRefusal | null>(null);
  // The draft the owner refused, and the stored value it was refused against, while its refusal is shown:
  // leaving the field or pressing Enter again on it is no new decision, so it is not sent, nor its refusal said,
  // again (#255). A new stored value is a new question, and the draft is sent again.
  const refusedDraft = useRef<{ draft: ChoiceFieldValue<V>; against: ChoiceFieldValue<V> } | null>(null);
  const clearRefusal = () => {
    refusedDraft.current = null;
    setRefused(null);
  };
  const [said, setSaid] = useState<{ text: string; key: number } | null>(null);

  const editable = !readOnly && !disabled && !unavailable;
  const latest = useRef({ draft, value, controlled, onDraftChange, onCommit, editable, question });
  latest.current = { draft, value, controlled, onDraftChange, onCommit, editable, question };
  // Something was typed or chosen here, and has not been sent: not a refused draft, nor one the owner gave.
  const unsent = useRef(false);

  const setDraft = useCallback((next: ChoiceFieldValue<V> | undefined) => {
    const { value: stored, controlled: isControlled, onDraftChange: tell } = latest.current;
    const kept = next && !same(next, stored) ? next : undefined;
    if (isControlled) tell?.(kept);
    else setOwn(kept);
  }, []);

  // The stored value changed (a commit, an undo): the field follows it, unless that would lose what is
  // being typed, which nothing is in a field that cannot be edited. A draft equal to the new value is gone
  // either way.
  const seen = useRef(value);
  useEffect(() => {
    if (same(seen.current, value)) return;
    seen.current = value;
    const { draft: current, editable: typing } = latest.current;
    const focused = !!group.current?.contains(document.activeElement);
    if (!current) return;
    if (!typing || !focused || same(current, value)) {
      unsent.current = false;
      setDraft(undefined);
      clearRefusal();
    }
  }, [value.text, value.choice, setDraft]); // eslint-disable-line react-hooks/exhaustive-deps

  // The owner's question changed: a refusal of the old one no longer holds, and the draft is sent again (#278).
  const asked = useRef(question);
  useEffect(() => {
    if (Object.is(asked.current, question)) return;
    asked.current = question;
    if (!refusedDraft.current) return;
    clearRefusal();
    unsent.current = true;
  }, [question]);

  const offered = options.length >= 2;
  const chosen = options.find((option) => option.value === shown.choice);

  const refuse = (refusal: ChoiceFieldRefusal, draft: ChoiceFieldValue<V>, against: ChoiceFieldValue<V>) => {
    unsent.current = false;
    refusedDraft.current = { draft, against };
    setRefused(refusal);
    setSaid((last) => ({ text: refusal.reason, key: (last?.key ?? 0) + 1 }));
  };

  // The value sent and not yet answered, and the question it was sent under: Enter and then leaving the field
  // send it once. Under a new question it is a new send.
  const sent = useRef<{ draft: ChoiceFieldValue<V>; question: typeof question } | null>(null);

  /** Sends the draft, if there is one to send; true when the field has a commit in hand, or a refused draft. */
  const commit = () => {
    const { draft: current, value: stored, onCommit: send, question: of } = latest.current;
    unsent.current = false;
    if (!current || same(current, stored)) return false;
    if (sent.current && same(sent.current.draft, current) && Object.is(sent.current.question, of)) return true;
    const held = refusedDraft.current;
    if (held && same(held.draft, current) && same(held.against, stored)) return true;
    const ticket = { draft: current, question: of };
    sent.current = ticket;
    const answer = (reply: Reply) => {
      if (sent.current === ticket) sent.current = null;
      // An answer to an entry since changed says nothing about the entry there now.
      if (!latest.current.draft || !same(latest.current.draft, current)) return;
      const refusal = refusalOf(reply);
      // A refusal of a question since changed is no answer to the one there now: the draft waits to be sent again.
      if (refusal && !Object.is(latest.current.question, of)) unsent.current = true;
      else if (refusal) refuse(refusal, current, stored);
      else {
        clearRefusal();
        setDraft(undefined);
      }
    };
    // A commit that fails, by a throw or a rejected promise, applied nothing: the draft stays, not applied,
    // to be sent again by the next Enter or leaving, or when the field stops being editable. The failure is the owner's to report.
    const failed = () => {
      if (sent.current !== ticket) return;
      sent.current = null;
      unsent.current = true;
    };
    let reply: Reply | Promise<Reply>;
    try {
      reply = send(current);
    } catch (thrown) {
      failed();
      throw thrown;
    }
    if (reply && typeof (reply as Promise<Reply>).then === 'function') (reply as Promise<Reply>).then(answer, failed);
    else answer(reply as Reply);
    return true;
  };

  // A field that stops being editable takes no more typing, and may lose the focus with no blur that React
  // hears, so what was typed is sent now, before the owner can render another value (#199). Only a throw waits:
  // out of the effect it is reported, and does not take the page down.
  useEffect(() => {
    if (editable || !unsent.current) return;
    try {
      commit();
    } catch (thrown) {
      queueMicrotask(() => { throw thrown; });
    }
  }, [editable]); // eslint-disable-line react-hooks/exhaustive-deps

  const change = (next: ChoiceFieldValue<V>) => {
    unsent.current = true;
    setDraft(next);
    clearRefusal();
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
      setDraft(undefined);
      clearRefusal();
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
        if (latest.current.editable && !group.current?.contains(document.activeElement)) commit();
      });
    };
    addEventListener('pointerup', release, true);
    addEventListener('pointercancel', release, true);
  };
  const onBlur = (event: FocusEvent<HTMLDivElement>) => {
    const next = event.relatedTarget as Node | null;
    if (next && group.current?.contains(next)) return;
    if (!next && pressing.current) return;
    commit();
  };

  const choose = (choice: V) => {
    // Unavailable with no reason, the segments still take a click.
    if (!editable) return;
    change({ text: shown.text, choice });
    // Focus follows the choice into the field, where a click on a radio does not give it.
    const radio = radioOf(choice);
    if (radio && !group.current?.contains(document.activeElement)) radio.focus();
  };

  useUnavailableWarning('ChoiceField', unavailable, !!reason);
  const why = unavailable && reason ? reason : undefined;
  const problem = refused?.reason ?? error;
  const message = problem ?? hint;
  // Only the part a refusal is about is marked, by colour and by aria-invalid alike (#255). Where no choice is
  // drawn, the text is the only part there is.
  const part = problem ? (refused?.part ?? errorPart) : null;
  const choiceDrawn = offered && !readOnly;
  const textInvalid = !!part && (part !== 'choice' || !choiceDrawn);
  const choiceInvalid = !!part && part !== 'text' && choiceDrawn;
  const row = !!(toggletip || status || action) && !hideLabel && label !== undefined;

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
      invalid={choiceInvalid}
      aria-describedby={ids(pending ? pendingId : null, message ? messageId : null)}
    />
  );

  return (
    <div className={cx('datum-field', className)}>
      {label === undefined ? null : row ? (
        <FieldLabel htmlFor={inputId} toggletip={toggletip} status={status} statusId={statusId} action={action}>{label}</FieldLabel>
      ) : (
        <label className={hideLabel ? 'datum-visually-hidden' : 'datum-field-label'} htmlFor={inputId}>
          {label}
        </label>
      )}
      {/* eslint-disable-next-line jsx-a11y/no-static-element-interactions -- the field's keys and presses reach its own input and radios, which take them */}
      <div
        ref={group}
        className="datum-choice-field"
        data-state={pending ? 'pending' : undefined}
        onKeyDown={editable ? onKeyDown : undefined}
        onBlur={editable ? onBlur : undefined}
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
            aria-invalid={textInvalid || undefined}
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
