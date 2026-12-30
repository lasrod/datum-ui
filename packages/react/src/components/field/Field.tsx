import { createContext, useCallback, useContext, useEffect, useId, useRef, useState, type ComponentPropsWithRef, type CSSProperties, type ReactNode } from 'react';
import { assignRef, cx, ids, textOf, useUnavailableWarning } from '../../internal';
import { useRootLang } from '../../DatumRoot';
import { LanguageLabel, langOf, languageDetail, spokenLanguage, type LanguageProps } from './language';
import { Menu } from '../../components/menu/Menu';
import type { MenuAction } from '../../menuList';
import { SuggestTextarea, type CaretSuggestions } from './CaretSuggestions';
import { SuggestInput } from './Suggestions';
import { ReasonTip } from '../../components/unavailable-with-a-reason/Reason';
import { Tooltip } from '../../components/tooltip/Tooltip';

type FieldCommon = LanguageProps & {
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
  /**
   * A `Status` in the label row, outside the `<label>`, at the row's end: something true of the value, such
   * as "Shown". It is the control's description, not part of its name, and not a Tab stop (decisions/0051).
   * Not drawn with `hideLabel`: give a `FieldLabel` its `status` in a grid's label cell instead.
   */
  status?: ReactNode;
  /**
   * A `FieldMenu` at the label row's end, after the toggletip and the status: commands on this field, from an
   * icon-only trigger named for it ("Actions for Description EN, English", decisions/0066). Or, where the field has
   * one command, a `FieldCommand`, drawn the same (#309). One per row. A Tab stop between the mark and the control.
   * Not drawn with `hideLabel`: give a grid's `FieldLabel` its `action` instead.
   */
  action?: ReactNode;
  /**
   * Under the field, after its message: a `FieldAction`, a quiet text button for a command about the field
   * that opens something, such as "Add a language…". It is described by the field's label (decisions/0066).
   */
  after?: ReactNode;
  /**
   * Error text. Sets aria-invalid and replaces the hint. An error that appears, or changes, while the field has
   * focus is also said once in a polite region, since a description that changes under focus is not read (#251).
   */
  error?: ReactNode;
  /** Text prefix that marks the message as an error without relying on colour. Localise it. */
  errorLabel?: ReactNode;
  /** Monospace, for a value that is an identifier or a code rather than words, such as "en-GB". */
  mono?: boolean;
};

type SingleLineFieldProps = FieldCommon & Omit<ComponentPropsWithRef<'input'>, 'size'> & {
  multiline?: false;
  /** Unit suffix shown inside the control boundary, e.g. "m", "km/h", "°". */
  unit?: ReactNode;
  /** Right-aligned tabular digits for comparable numbers. */
  numeric?: boolean;
  suggestions?: never;
  rows?: never;
  maxRows?: never;
};

type SuggestingFieldProps = Omit<SingleLineFieldProps, 'unit' | 'numeric' | 'suggestions'> & {
  /**
   * A few usual values, offered from a chevron in the field or with ↓, beside any text a person types
   * (decisions/0081). All of them are offered whatever is typed. One chosen is typed for them, so `onChange` hears it,
   * and Enter and leaving commit it as they do a typed text. In the value's language. Where only these values are
   * allowed, use a `Select`; for commands, a `FieldMenu`.
   */
  suggestions: ReadonlyArray<string>;
  unit?: never;
  numeric?: never;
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
  /** A trigger and a list of plain-text completions at the caret (decisions/0086). */
  suggestions?: CaretSuggestions;
};

export type FieldProps = SingleLineFieldProps | SuggestingFieldProps | MultiLineFieldProps;

const ROWS = 3;
const MAX_ROWS = 10;

/**
 * Labelled text or quantity input, or with `multiline` a text area for prose. The unit lives inside the
 * boundary so the value/unit pair reads as one quantity and units line up down a panel.
 */
export function Field({
  label, hideLabel, hint, error, errorLabel = 'Error', mono, toggletip, status, action, after, id, className,
  language, languageName, locale, languageLabel, noLanguageLabel, 'aria-describedby': describedBy, ...props
}: FieldProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const messageId = `${inputId}-message`;
  const unitId = `${inputId}-unit`;
  const statusId = `${inputId}-status`;
  const detailId = `${inputId}-language`;
  const labelId = `${inputId}-label`;
  const message = error ?? hint;
  const [said, unsay] = useSaidError(error, inputId, messageId);
  const languageProps = { language, languageName, locale, languageLabel, noLanguageLabel };
  const row = (toggletip || status || action) && !hideLabel;
  const detail = languageDetail(language);
  // Status first: "Description, English", then "Shown" (this field's, or a grid label's given in
  // aria-describedby), then the full tag, the unit and the message. A given description adds to these.
  const described = (...own: Array<string | null | false | undefined>) =>
    ids(row && status ? statusId : null, describedBy, detail ? detailId : null, ...own);
  let control: ReactNode;
  if (props.multiline) {
    const { multiline: _multiline, rows = ROWS, maxRows = MAX_ROWS, style, suggestions, ...textarea } = props;
    const unbounded = maxRows === null || maxRows === Infinity;
    // The lines are the CSS's to use: rows for a browser without field-sizing, the properties for one with it.
    const lines = {
      ...(rows === ROWS ? null : { '--datum-textarea-rows': rows }),
      ...(unbounded || maxRows === MAX_ROWS ? null : { '--datum-textarea-max-rows': maxRows }),
    };
    const area = {
      id: inputId, className: cx('datum-input', mono && 'datum-mono'), rows, lang: langOf(language),
      'data-max-rows': unbounded ? 'none' : undefined,
      'aria-invalid': error ? true : undefined,
      'aria-describedby': described(message ? messageId : null),
      style: Object.keys(lines).length ? { ...lines, ...style } as CSSProperties : style,
      ...textarea,
    };
    control = suggestions ? <SuggestTextarea {...area} suggestions={suggestions} labelId={labelId} /> : <textarea {...area} />;
  } else if (props.suggestions?.length) {
    const { multiline: _multiline, unit: _unit, numeric: _numeric, suggestions, ...input } = props;
    control = (
      <SuggestInput suggestions={suggestions} labelId={labelId} className={cx('datum-input', mono && 'datum-mono')} lang={langOf(language)}
        aria-invalid={error ? true : undefined} aria-describedby={described(message ? messageId : null)} {...input} id={inputId} />
    );
  } else {
    const { multiline: _multiline, unit, numeric, suggestions: _suggestions, ...input } = props;
    control = (
      <div className="datum-input-group">
        <input
          id={inputId}
          className={cx('datum-input', mono && 'datum-mono')}
          lang={langOf(language)}
          data-numeric={numeric ? '' : undefined}
          inputMode={numeric ? 'decimal' : undefined}
          aria-invalid={error ? true : undefined}
          // The unit is part of the value's meaning, so it is announced, not hidden.
          aria-describedby={described(unit ? unitId : null, message ? messageId : null)}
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
    <div className={cx('datum-field', className)} onBlur={said ? unsay : undefined}>
      {row ? (
        <FieldLabel htmlFor={inputId} labelId={labelId} toggletip={toggletip} status={status} statusId={statusId} action={action}
          {...languageProps}>{label}</FieldLabel>
      ) : (
        <label id={labelId} className={hideLabel ? 'datum-visually-hidden' : 'datum-field-label'} htmlFor={inputId}>
          <LanguageLabel {...languageProps}>{label}</LanguageLabel>
        </label>
      )}
      {control}
      {detail ? <span id={detailId} className="datum-visually-hidden">{detail}</span> : null}
      <FieldMessage id={messageId} hint={hint} error={error} errorLabel={errorLabel} said={said} />
      {after ? <FieldContext.Provider value={labelId}>{after}</FieldContext.Provider> : null}
    </div>
  );
}

/** The one message under a control, the hint or the error in its place, and the region that says an error (#251). Not exported from the package. */
export function FieldMessage({ id, hint, error, errorLabel, said }: {
  id: string; hint?: ReactNode; error?: ReactNode; errorLabel: ReactNode; said: ReturnType<typeof useSaidError>[0];
}) {
  const message = error ?? hint;
  return (
    <>
      {/* A description changing on a focused field is not spoken, so an error that comes while it has focus is
          said here, in a region in the page from the start; each is a new element, so the same words are said
          again for a new error (#251). It holds nothing once the error has gone, in the same render. */}
      <span role="status" className="datum-visually-hidden">{said && error ? <span key={said.key}>{errorLabel}: {said.text}</span> : null}</span>
      {message ? (
        <p id={id} className="datum-field-message" data-tone={error ? 'error' : undefined}>
          {error ? <strong>{errorLabel}: </strong> : null}
          {message}
        </p>
      ) : null}
    </>
  );
}

/**
 * The error to say, when one appears or changes while the field's control has focus: the WCAG 4.1.3 status
 * message of a field checked as it is typed. Compared by its text, so an error given as new elements each render
 * is not said again; one that comes while the focus is elsewhere is read as the description when it arrives.
 */
export function useSaidError(error: ReactNode, controlId: string, messageId: string) {
  const [said, setSaid] = useState<{ text: string; key: number } | null>(null);
  // Undefined until the first render is in: an error the field starts with is its description, read when the
  // focus arrives, autofocus included, and is not said again.
  const last = useRef<string | null | undefined>(undefined);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- runs after every render on purpose: it compares the message as rendered, and sets state only when it changed
  useEffect(() => {
    const message = error ? document.getElementById(messageId) : null;
    // The message's own words, after its prefix.
    const text = message ? (message.textContent ?? '').slice(message.querySelector('strong')?.textContent?.length ?? 0).trim() : null;
    const first = last.current === undefined;
    if (text === last.current) return;
    last.current = text;
    if (first) return;
    // Said only under focus; otherwise the region holds nothing, so it never keeps words the field no longer shows.
    if (text && document.activeElement?.id === controlId) setSaid((before) => ({ text, key: (before?.key ?? 0) + 1 }));
    else setSaid(null);
  });
  // Once the focus has left, what was said is in the description: the region empties, so nothing is read twice.
  const leave = useCallback(() => setSaid(null), []);
  return [said, leave] as const;
}

export type FieldLabelProps = Omit<ComponentPropsWithRef<'div'>, 'children'> & LanguageProps & {
  /** The id of the control it labels. */
  htmlFor: string;
  /** The label's text. */
  children: ReactNode;
  /** A `Toggletip` after the label's last word, beside the `<label>`, never inside it. */
  toggletip?: ReactNode;
  /**
   * A `Status` at the row's end, outside the `<label>`, so it is not part of the control's name: something
   * true of the value, such as "Shown" (decisions/0051). Give it `statusId` and put that id in the
   * control's `aria-describedby`, so it is read as the control's description. Not a Tab stop.
   */
  status?: ReactNode;
  /** The id of the status's wrapper, for the control's `aria-describedby`. */
  statusId?: string;
  /** An id for the `<label>` itself, for a control named by `aria-labelledby`. */
  labelId?: string;
  /**
   * A `FieldMenu`, or a single `FieldCommand` (#309), at the row's end, after the toggletip and the status, so the
   * order seen is the order Tab takes: the mark, the action, then the control (decisions/0066). One per row.
   */
  action?: ReactNode;
};

/**
 * A field's label row: the `<label>`, a toggletip's mark after its last word, and a status at the row's
 * end. `Field` draws it; use it on its own as the label cell of a product's own label | field grid, where
 * its line is centred on the field's first line and the mark's hit area stays in the label column
 * (decisions/0042). Above a control of your own, put it in a `.datum-field`. With `language`, the label
 * shows the language's code and its name says the language (decisions/0051); give the control `lang`.
 */
export function FieldLabel({
  htmlFor, children, toggletip, status, statusId, labelId, action, className,
  language, languageName, locale, languageLabel, noLanguageLabel, ...row
}: FieldLabelProps) {
  const languageProps = { language, languageName, locale, languageLabel, noLanguageLabel };
  const spoken = useSpokenLabel(children, languageProps);
  // A label whose words are not text in it (a translation component) gives a menu no name: null, so it warns.
  const name = textOf(children).trim() ? spoken : null;
  // A command in the row is described by the label, so the label has an id whether or not one is given.
  const ownId = useId();
  const id = labelId ?? (action ? ownId : undefined);
  return (
    <div className={cx('datum-field-label-row', className)} {...row}>
      <label id={id} className="datum-field-label" htmlFor={htmlFor}>
        <LanguageLabel {...languageProps}>{children}</LanguageLabel>
      </label>
      {toggletip}
      {status ? <span id={statusId} className="datum-field-label-status">{status}</span> : null}
      {action ? <RowAction name={name} labelId={id!}>{action}</RowAction> : null}
    </div>
  );
}

/** The label's name as it is read, the language included: "Description EN, English", 「説明 EN（英語）」. */
function useSpokenLabel(label: ReactNode, language: LanguageProps): string {
  const root = useRootLang();
  return `${textOf(label).trim()}${spokenLanguage(language, root)?.spoken ?? ''}`;
}

/** The spoken name of the label row a `FieldMenu` is in. */
const FieldLabelContext = createContext<string | null>(null);
/** The id of the label of the field a `FieldAction` is under, or of the row a `FieldCommand` is in. */
const FieldContext = createContext<string | null>(null);

/** What the row's action takes from its label: a menu its name, a command its description. */
function RowAction({ name, labelId, children }: { name: string | null; labelId: string; children: ReactNode }) {
  return (
    <FieldLabelContext.Provider value={name}>
      <FieldContext.Provider value={labelId}>{children}</FieldContext.Provider>
    </FieldLabelContext.Provider>
  );
}

const ACTION_LABEL = (name: string) => `Actions for ${name}`;

export type FieldMenuProps = {
  /** `MenuItem`, `MenuSection`, `MenuSeparator` and `Submenu`: the field's own commands first, then, under a
   * separator, a section headed for the whole text where there are commands on it (decisions/0066). */
  children: ReactNode;
  /** Every item's id, and the trigger, to anchor a consequence of the command, as on `Menu`. */
  onAction?: MenuAction;
  /**
   * The words round the field's name, for the trigger's and the menu's name: copy. `(name) => "Actions for " + name`
   * by default, "Actions for Description EN, English"; in Japanese give `(name) => `${name}の操作``.
   */
  actionLabel?: (name: string) => string;
  /**
   * The whole name, in place of the one made from the label: where the label is not text, or where the
   * commands act on more than the field ("Actions for Description 2, all its languages").
   */
  label?: string;
};

/**
 * A menu of commands on one field, from an icon-only trigger at its label row's end: give it to `action` on
 * `Field`, `FieldLabel`, `ReadOnlyField` or `ChoiceField`. The trigger is drawn as the toggletip's mark is over a
 * control, quiet at rest, and is named, as the menu is, from the field's label; its name shows as a tooltip.
 * The menu opens below with its end on the trigger's end, and above where it does not fit (decisions/0066).
 */
export function FieldMenu({ children, onAction, actionLabel = ACTION_LABEL, label }: FieldMenuProps) {
  const field = useContext(FieldLabelContext);
  const name = label ?? actionLabel(field ?? '');
  useUnnamedMenuWarning(label === undefined && field === null);
  return (
    <Menu label={name} tooltip={name} placement="bottom end" onAction={onAction}
      trigger={<button type="button" className="datum-field-label-action" aria-label={name} />}>
      {children}
    </Menu>
  );
}

declare const process: { env: { NODE_ENV?: string } };

/** In development, a `FieldMenu` with no name: outside a label row, or under a label that is not text, without `label`. */
function useUnnamedMenuWarning(unnamed: boolean) {
  useEffect(() => {
    if (!unnamed) return;
    let development = false;
    try {
      development = process.env.NODE_ENV !== 'production';
    } catch {
      development = false;
    }
    if (development) console.warn('DATUM: a FieldMenu is named from the text of the label it is beside. This one is not beside a label that is text: give it `label`.');
  }, [unnamed]);
}

export type FieldCommandProps = Omit<ComponentPropsWithRef<'button'>, 'children' | 'aria-label'> & {
  /** The command, in a few words ("Stop citing"): its name, and its tooltip. Copy. */
  label: string;
  /** Its 16px icon, an `<svg>` drawn with `currentColor`, such as a Lucide icon. Its stroke is set to the row's. */
  icon: ReactNode;
  /**
   * Unavailable but still focusable and announced (aria-disabled), so it can say why with `reason` (decisions/0038).
   * A press does nothing else.
   */
  unavailable?: boolean;
  /**
   * Why it is unavailable, in a few plain words. Used only while `unavailable`; it shows instead of its name
   * tooltip, under the field's control and clear of it, as an unavailable control's reason stands under it.
   */
  reason?: string;
};

/**
 * One command on a field, where a menu of one would hide it (#309): an icon-only button at its label row's end,
 * drawn and hung exactly as a `FieldMenu`'s trigger is (`.datum-field-label-action`), with its own icon in place of the
 * ellipsis. Give it to `action` on `Field`, `FieldLabel`, `ReadOnlyField` or `ChoiceField`, in place of a `FieldMenu`.
 * Its name is `label`, shown as its tooltip above it, and it is described by the field's label, as a `FieldAction`
 * under the field is. A `<button>` with no popup: it runs the command.
 */
export function FieldCommand({ label, icon, ...button }: FieldCommandProps) {
  return (
    <Tooltip text={label} placement="top">
      <CommandButton {...button} aria-label={label}>{icon}</CommandButton>
    </Tooltip>
  );
}

/** The command's button, with its reason; `unavailable` and `reason` are read from its props by the tooltip. */
function CommandButton({
  className, type = 'button', unavailable, reason, onClick, ref, children, 'aria-describedby': describedBy, ...button
}: ComponentPropsWithRef<'button'> & { unavailable?: boolean; reason?: string }) {
  const labelId = useContext(FieldContext);
  const own = useRef<HTMLButtonElement>(null);
  const setRef = useCallback((node: HTMLButtonElement | null) => {
    own.current = node;
    assignRef(ref, node);
  }, [ref]);
  const reasonId = useId();
  const why = unavailable && reason ? reason : undefined;
  useUnavailableWarning('FieldCommand', unavailable, !!reason || !!describedBy);
  return (
    <>
      <button ref={setRef} type={type} className={cx('datum-field-label-action', className)} aria-disabled={unavailable || undefined}
        aria-describedby={ids(describedBy, labelId, why && reasonId)} onClick={unavailable ? (event) => event.preventDefault() : onClick} {...button}>
        {children}
      </button>
      {/* Clear of the field's control, which starts where the command's hit area ends: not over its value. */}
      {why ? <ReasonTip id={reasonId} reason={why} control={own} clearOf={() => own.current?.closest('.datum-field-label-row')?.nextElementSibling} /> : null}
    </>
  );
}

export type FieldActionProps = ComponentPropsWithRef<'button'> & {
  /**
   * Unavailable but still focusable and announced (aria-disabled), so it can say why with `reason`: at the end of a
   * list that cannot grow, it keeps its place and its Tab stop (decisions/0038). A press does nothing else.
   */
  unavailable?: boolean;
  /**
   * Why it is unavailable, in a few plain words ("A case holds up to 2 descriptions"). Used only while
   * `unavailable`. It is the action's description, and shows under it on hover, keyboard focus and a press, as an
   * unavailable `Button`'s does.
   */
  reason?: string;
};

/**
 * A quiet text button under a field, for a command about it that opens something, such as "Add a language…", or at
 * the end of a list of groups of fields, to add an item there inline ("Add a description", #288). Set at the size
 * of the field labels round it, the link colour, its first letter on the field's edge; its box is a list row tall.
 * A `<button>`, since it does something here rather than go somewhere. Under a `Field` or `ReadOnlyField` (their
 * `after`) it is described by the field's label; at a list's end give it `aria-describedby` at the list's name, or
 * nothing where its words name the item (decisions/0066).
 */
export function FieldAction({
  className, type = 'button', unavailable, reason, onClick, ref, 'aria-describedby': describedBy, ...button
}: FieldActionProps) {
  const labelId = useContext(FieldContext);
  const own = useRef<HTMLButtonElement>(null);
  const setRef = useCallback((node: HTMLButtonElement | null) => {
    own.current = node;
    assignRef(ref, node);
  }, [ref]);
  const reasonId = useId();
  const why = unavailable && reason ? reason : undefined;
  useUnavailableWarning('FieldAction', unavailable, !!reason || !!describedBy);
  return (
    <>
      <button ref={setRef} type={type} className={cx('datum-field-action', className)} aria-disabled={unavailable || undefined}
        aria-describedby={ids(describedBy, labelId, why && reasonId)} onClick={unavailable ? (event) => event.preventDefault() : onClick} {...button} />
      {why ? <ReasonTip id={reasonId} reason={why} control={own} /> : null}
    </>
  );
}

export type ReadOnlyFieldProps = Omit<ComponentPropsWithRef<'div'>, 'children'> & LanguageProps & {
  label: ReactNode;
  /** The value, as text. It is not a control: it takes no focus, and its words can be selected and copied. */
  children: ReactNode;
  /** A `Toggletip` after the label, as on `FieldLabel`. */
  toggletip?: ReactNode;
  /** A `Status` at the label row's end, the group's description, as on `FieldLabel`. */
  status?: ReactNode;
  /** A `FieldMenu` or a `FieldCommand` at the label row's end, after the status, as on `FieldLabel`. */
  action?: ReactNode;
  /** Under the value: a `FieldAction`, described by the label, as on `Field`. */
  after?: ReactNode;
  /** Monospace, for an identifier or a code, as on `Field`. */
  mono?: boolean;
};

/**
 * A value shown and not edited, where a field would be: a label above its text, with the label's language
 * (decisions/0051). It is a group named by the label, and the text has `lang`, so a screen reader reads it
 * in its language. Not a Tab stop: a value that can be changed elsewhere is not a control here.
 */
export function ReadOnlyField({
  label, children, toggletip, status, action, after, mono, id, className,
  language, languageName, locale, languageLabel, noLanguageLabel, 'aria-describedby': describedBy, ...rest
}: ReadOnlyFieldProps) {
  const autoId = useId();
  const base = id ?? autoId;
  const detail = languageDetail(language);
  const languageProps = { language, languageName, locale, languageLabel, noLanguageLabel };
  const name = useSpokenLabel(label, languageProps);
  return (
    <div role="group" id={id} className={cx('datum-field', className)} aria-labelledby={`${base}-label`}
      aria-describedby={ids(status ? `${base}-status` : null, describedBy, detail ? `${base}-language` : null)} {...rest}>
      <div className="datum-field-label-row">
        <span id={`${base}-label`} className="datum-field-label">
          <LanguageLabel {...languageProps}>{label}</LanguageLabel>
        </span>
        {toggletip}
        {status ? <span id={`${base}-status`} className="datum-field-label-status">{status}</span> : null}
        {action ? <RowAction name={name} labelId={`${base}-label`}>{action}</RowAction> : null}
      </div>
      <p className={cx('datum-field-value', mono && 'datum-mono')} lang={langOf(language)}>{children}</p>
      {detail ? <span id={`${base}-language`} className="datum-visually-hidden">{detail}</span> : null}
      {after ? <FieldContext.Provider value={`${base}-label`}>{after}</FieldContext.Provider> : null}
    </div>
  );
}
