import { CaretDemo } from './CaretDemo';
import { Fragment, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Copy, Trash2, Unlink } from 'lucide-react';
import { Button, Dialog, Field, FieldAction, FieldCommand, FieldLabel, FieldMenu, MenuItem, MenuSection, MenuSeparator, ReadOnlyField, Status, Toggletip, languageName } from '@assurance-forge/datum-react';
import { COPY, useCopy } from '../../lib/copy';
import { Block, Example, Matrix } from '../../lib/specimen';
import { FieldActionList } from './FieldActionListSpecimen';

/* --- Field with suggestions (decisions/0081) ------------------------------------ */

const APPROVAL = {
  en: { label: 'Approval status', values: ['Draft', 'In review', 'Approved', 'Released'], hint: 'Your own words, or one of the usual ones.', error: 'Enter a status.', free: 'Signed off by the board',
    none: 'Nothing committed yet.', committed: (text: string) => `Committed: ${text || '(empty)'}`, open: 'Edit status…', close: 'Close' },
  ja: { label: '承認状況', values: ['下書き', 'レビュー中', '承認済み', 'リリース済み'], hint: '自由に入力するか、よく使う値から選びます。', error: '状況を入力してください。', free: '委員会で承認',
    none: 'まだ確定していません。', committed: (text: string) => `確定：${text || '（空）'}`, open: '状況を編集…', close: '閉じる' },
};
const useApproval = () => APPROVAL[useCopy() === COPY.ja ? 'ja' : 'en'];

/** Forces a state on the field's box, which draws it, once it has rendered. */
function ForcedBox({ force, children }: { force?: string; children: ReactNode }) {
  return <div ref={(el) => { if (force) el?.querySelector('.datum-input-group')?.setAttribute('data-force', force); }}>{children}</div>;
}

function SuggestionStates() {
  const c = useCopy();
  const w = useApproval();
  const rows: Array<[string, (disabled?: boolean) => ReactNode]> = [
    ['a usual value', (disabled) => <Field label={w.label} suggestions={w.values} defaultValue={w.values[1]} disabled={disabled} />],
    ['any other text', (disabled) => <Field label={w.label} suggestions={w.values} defaultValue={w.free} hint={w.hint} disabled={disabled} />],
    ['invalid', (disabled) => <Field label={w.label} suggestions={w.values} error={w.error} errorLabel={c.levels.error} disabled={disabled} />],
  ];
  return (
    <div className="wb-surface wb-matrix wb-prose-states" style={{ ['--cols' as string]: PROSE_STATES.length }} data-testid="suggestion-states">
      <span />
      {PROSE_STATES.map(([state]) => <span key={state} className="wb-matrix-head" lang="en">{state}</span>)}
      {rows.map(([name, field]) => (
        <Fragment key={name}><span className="wb-matrix-head" lang="en">{name}</span>{PROSE_STATES.map(([state, how]) => <ForcedBox key={state} force={how.force}>{field(how.disabled)}</ForcedBox>)}</Fragment>
      ))}
    </div>
  );
}

/** A product's own commit: Enter or leaving takes the text, Escape puts the last one back. */
function SuggestionDemo({ id }: { id?: string }) {
  const w = useApproval();
  const [stored, setStored] = useState(w.values[0]!);
  const [draft, setDraft] = useState(stored);
  const [times, setTimes] = useState(0);
  const commit = () => { if (draft !== stored) { setStored(draft); setTimes((n) => n + 1); } };
  return (
    <div data-testid={id ? undefined : 'suggestion-demo'} style={{ inlineSize: '16rem', maxInlineSize: '100%' }}>
      <Field id={id} label={w.label} suggestions={w.values} value={draft} onChange={(event) => setDraft(event.target.value)} onBlur={commit}
        onKeyDown={(event) => {
          if (event.nativeEvent.isComposing) return;
          if (event.key === 'Enter') commit();
          if (event.key === 'Escape' && draft !== stored) { event.stopPropagation(); setDraft(stored); }
        }} />
      <p className="datum-meta" data-times={times}>{times ? w.committed(stored) : w.none}</p>
    </div>
  );
}

function SuggestionDialog() {
  const w = useApproval();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>{w.open}</Button>
      <Dialog title={w.label} open={open} onOpenChange={setOpen} initialFocus="suggestion-in-dialog" actions={(close) => <Button onClick={close}>{w.close}</Button>}>
        <SuggestionDemo id="suggestion-in-dialog" />
      </Dialog>
    </>
  );
}

/* --- Multi-line field (decisions/0042) ------------------------------------------ */

const PROSE_STATES: Array<[string, { force?: string; disabled?: boolean }]> = [
  ['default', {}], ['hover', { force: 'hover' }], ['focus', { force: 'focus' }], ['disabled', { disabled: true }],
];

/** Each state forced on the text area alone, so a mark beside its label keeps its own. */
function MultilineMatrix() {
  const c = useCopy();
  const p = c.prose;
  const rows: Array<[string, (state: { force?: string; disabled?: boolean }) => ReactNode]> = [
    ['short', ({ force, disabled }) => <Field multiline label={p.label} defaultValue={p.short} disabled={disabled} data-force={force} />],
    ['long, past 10 lines', ({ force, disabled }) => <Field multiline label={p.label} defaultValue={p.long} disabled={disabled} data-force={force} />],
    ['toggletip and hint', ({ force, disabled }) => (
      <Field multiline label={p.label} defaultValue={p.short} hint={p.hint} disabled={disabled} data-force={force}
        toggletip={<Toggletip label={p.more}>{p.help}</Toggletip>} />
    )],
    ['invalid', ({ force, disabled }) => <Field multiline label={p.label} defaultValue="" hint={p.hint} error={p.error} errorLabel={c.levels.error} disabled={disabled} data-force={force} />],
  ];
  return (
    <div className="wb-surface wb-matrix wb-prose-states" style={{ ['--cols' as string]: PROSE_STATES.length }} data-testid="multiline-states">
      <span />
      {PROSE_STATES.map(([state]) => <span key={state} className="wb-matrix-head" lang="en">{state}</span>)}
      {rows.map(([name, render]) => (
        <Fragment key={name}>
          <span className="wb-matrix-head" lang="en">{name}</span>
          {PROSE_STATES.map(([state, s]) => <div key={state}>{render(s)}</div>)}
        </Fragment>
      ))}
    </div>
  );
}

/**
 * A product's own label | field grid, with `FieldLabel` as the label cell: each label's line on its
 * field's first line, the mark's hit area in the label column. The grid is the product's layout CSS.
 */
/**
 * A single-line input with no input group, as plain HTML may draw one: refused, it takes the error boundary and
 * its ring moves outside, as a group's does (#254).
 */
function StandaloneInput({ error, disabled }: { error?: string; disabled?: boolean }) {
  const id = useId();
  return (
    <div className="datum-field">
      <label className="datum-field-label" htmlFor={id}>Name</label>
      <input id={id} className="datum-input" defaultValue={error ? '' : 'Ego'} disabled={disabled}
        aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-message` : undefined} />
      {error ? <p id={`${id}-message`} className="datum-field-message" data-tone="error"><strong>Error: </strong>{error}</p> : null}
    </div>
  );
}

/** A field the product checks as it is typed, as a language tag is: a space is refused at once. */
function TypedCheckField() {
  const [tag, setTag] = useState('en');
  return (
    <div data-testid="typed-check-field">
      <Field mono label="Language tag" value={tag} onChange={(event) => setTag(event.target.value)}
        error={tag.includes(' ') ? 'A tag has no spaces, such as en-GB.' : undefined} errorLabel="Error" />
    </div>
  );
}

function FieldLabelGrid() {
  const p = useCopy().prose;
  const id = useId();
  return (
    <div className="wb-surface wb-label-grid" data-testid="field-label-grid">
      <FieldLabel htmlFor={`${id}-name`}>{p.name}</FieldLabel>
      <div className="datum-field"><div className="datum-input-group"><input id={`${id}-name`} className="datum-input" defaultValue="G3" /></div></div>
      <FieldLabel htmlFor={`${id}-text`} toggletip={<Toggletip label={p.more}>{p.help}</Toggletip>}>{p.label}</FieldLabel>
      <div className="datum-field">
        <textarea id={`${id}-text`} className="datum-input" rows={3} defaultValue={p.long} aria-describedby={`${id}-hint`} />
        <p id={`${id}-hint`} className="datum-field-message">{p.hint}</p>
      </div>
      <FieldLabel htmlFor={`${id}-owner`}>{p.owner}</FieldLabel>
      <div className="datum-field"><div className="datum-input-group"><input id={`${id}-owner`} className="datum-input" defaultValue={p.ownerValue} /></div></div>
    </div>
  );
}

/* --- A field in a language, and a status in its label row (decisions/0051) ------- */

/** Texts in their languages: plain demonstration data. */
const LANG_TEXT = {
  en: 'The braking system stops the vehicle within the stated distance.',
  ja: 'ブレーキシステムは、規定の距離以内で車両を停止させる。',
  de: 'Die Bremsanlage hält das Fahrzeug innerhalb der angegebenen Strecke an.',
  none: 'Stops within the stated distance.',
};

/** Each state forced on the control alone, so the status and mark beside its label keep their own. */
function LanguageFieldMatrix() {
  const c = useCopy();
  const l = c.lang;
  const tag = { languageLabel: l.spoken, noLanguageLabel: l.noLanguage };
  const shown = <Status>{l.shown}</Status>;
  const rows: Array<[string, (state: { force?: string; disabled?: boolean }) => ReactNode]> = [
    ['English', ({ force, disabled }) => <Field multiline rows={2} label={l.description} language="en" {...tag} defaultValue={LANG_TEXT.en} disabled={disabled} data-force={force} />],
    ['Japanese, shown', ({ force, disabled }) => <Field multiline rows={2} label={l.description} language="ja" {...tag} status={shown} defaultValue={LANG_TEXT.ja} disabled={disabled} data-force={force} />],
    ['empty, shown, mark', ({ force, disabled }) => (
      <Field multiline rows={2} label={l.description} language="ja" {...tag} status={shown} disabled={disabled} data-force={force}
        toggletip={<Toggletip label={c.prose.more}>{c.prose.help}</Toggletip>} />
    )],
    ['full tag en-GB', ({ force, disabled }) => <Field label={l.description} language="en-GB" {...tag} defaultValue={LANG_TEXT.en} disabled={disabled} data-force={force} />],
    ['no language', ({ force, disabled }) => <Field multiline rows={2} label={l.description} language={null} {...tag} defaultValue={LANG_TEXT.none} disabled={disabled} data-force={force} />],
    ['read-only, shown', () => <ReadOnlyField label={l.description} language="de" {...tag} status={shown}>{LANG_TEXT.de}</ReadOnlyField>],
  ];
  return (
    <div className="wb-surface wb-matrix wb-prose-states" style={{ ['--cols' as string]: PROSE_STATES.length }} data-testid="language-field-states">
      <span />
      {PROSE_STATES.map(([state]) => <span key={state} className="wb-matrix-head" lang="en">{state}</span>)}
      {rows.map(([name, render]) => (
        <Fragment key={name}>
          <span className="wb-matrix-head" lang="en">{name}</span>
          {PROSE_STATES.map(([state, s]) => <div key={state}>{render(s)}</div>)}
        </Fragment>
      ))}
    </div>
  );
}

/** The label cell of a product's own grid, with a language and a status, in a narrow column where the status drops. */
function LanguageLabelGrid() {
  const c = useCopy();
  const l = c.lang;
  const id = useId();
  const tag = { languageLabel: l.spoken, noLanguageLabel: l.noLanguage };
  return (
    <div className="wb-surface wb-label-grid" data-testid="language-label-grid">
      <FieldLabel htmlFor={`${id}-en`} language="en" {...tag}>{l.description}</FieldLabel>
      <div className="datum-field"><textarea id={`${id}-en`} className="datum-input" lang="en" defaultValue={LANG_TEXT.en} /></div>
      <FieldLabel htmlFor={`${id}-ja`} language="ja" {...tag} status={<Status>{l.shown}</Status>} statusId={`${id}-ja-status`}>{l.description}</FieldLabel>
      <div className="datum-field"><textarea id={`${id}-ja`} className="datum-input" lang="ja" aria-describedby={`${id}-ja-status`} defaultValue={LANG_TEXT.ja} /></div>
    </div>
  );
}

/* --- An action on a field: at its label row's end, or under it (decisions/0066) ----- */

const FIELD_ACTION_STATES: Array<[string, string | undefined]> = [
  ['rest', undefined], ['hover', 'hover'], ['focus', 'focus'], ['open', 'open'],
];

/**
 * A field with its state forced on the action alone, so the mark, the status and the control keep their own. Open
 * is aria-expanded with no menu, so the cells stay readable; the real menu opens from any cell.
 */
function ForcedFieldAction({ force, part = '.datum-field-label-action', children }: { force?: string; part?: string; children: ReactNode }) {
  const own = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const action = own.current?.querySelector(part);
    if (!action) return;
    if (force === 'open') action.setAttribute('aria-expanded', 'true');
    else if (force) action.setAttribute('data-force', force);
  }, [force, part]);
  return <div ref={own}>{children}</div>;
}

/** The menu a language field's action opens: its own commands, then the whole text's, under a heading for it. */
function LanguageFieldMenu({ language }: { language: string }) {
  const l = useCopy().lang;
  const other = language === 'en' ? 'ja' : 'en';
  return (
    <FieldMenu actionLabel={l.actionsFor}>
      <MenuItem id="move">{l.moveTo(languageName(other, l.locale))}</MenuItem>
      <MenuItem id="swap">{l.swapWith(languageName(other, l.locale))}</MenuItem>
      <MenuItem id="remove">{l.removeText(languageName(language, l.locale))}</MenuItem>
      <MenuSeparator />
      <MenuSection title={l.allLanguages}><MenuItem id="all">{l.removeAll}</MenuItem></MenuSection>
    </FieldMenu>
  );
}

function FieldActionMatrix() {
  const c = useCopy();
  const l = c.lang;
  const tag = { languageLabel: l.spoken, noLanguageLabel: l.noLanguage };
  const rows: Array<[string, () => ReactNode]> = [
    ['language field', () => <Field multiline rows={2} label={l.description} language="en" {...tag} defaultValue={LANG_TEXT.en} action={<LanguageFieldMenu language="en" />} />],
    ['mark and status', () => (
      <Field multiline rows={2} label={l.description} language="ja" {...tag} defaultValue={LANG_TEXT.ja} status={<Status>{l.shown}</Status>}
        toggletip={<Toggletip label={c.prose.more}>{c.prose.help}</Toggletip>} action={<LanguageFieldMenu language="ja" />} />
    )],
    ['read-only', () => <ReadOnlyField label={l.description} language="de" {...tag} action={<LanguageFieldMenu language="de" />}>{LANG_TEXT.de}</ReadOnlyField>],
    ['single line, no language', () => <Field label={l.name} defaultValue="Braking is acceptably safe" action={<LanguageFieldMenu language="en" />} />],
  ];
  return (
    <div className="wb-surface wb-matrix wb-prose-states" style={{ ['--cols' as string]: FIELD_ACTION_STATES.length }} data-testid="field-action-states">
      <span />
      {FIELD_ACTION_STATES.map(([state]) => <span key={state} className="wb-matrix-head" lang="en">{state}</span>)}
      {rows.map(([name, render]) => (
        <Fragment key={name}>
          <span className="wb-matrix-head" lang="en">{name}</span>
          {FIELD_ACTION_STATES.map(([state, force]) => <ForcedFieldAction key={state} force={force}>{render()}</ForcedFieldAction>)}
        </Fragment>
      ))}
    </div>
  );
}

const COMMAND_STATES: Array<[string, string | undefined]> = [
  ['rest', undefined], ['hover', 'hover'], ['focus', 'focus'], ['pressed', 'active'],
];

/** Cited files: plain demonstration data. */
const CITED = ['brake-test.pdf', 'hazard-log.xlsx'];

/**
 * One command at the label row's end (#309), drawn as the menu's trigger is, with its own icon. "Beside a menu" puts a
 * menu's trigger over a command, in one column, so the two can be compared on the same pixels; the last row is a
 * command that cannot run now, in each state.
 */
function FieldCommandMatrix() {
  const c = useCopy();
  const l = c.lang;
  const tag = { languageLabel: l.spoken, noLanguageLabel: l.noLanguage };
  const stop = <FieldCommand label={l.stopCiting} icon={<Unlink />} />;
  const rows: Array<[string, () => ReactNode]> = [
    ['read-only, cited', () => <ReadOnlyField mono label={l.evidence} action={stop}>{CITED[0]}</ReadOnlyField>],
    ['single line', () => <Field label={l.name} defaultValue="Braking is acceptably safe" action={<FieldCommand label={l.copyName} icon={<Copy />} />} />],
    ['after a mark', () => (
      <Field multiline rows={2} label={l.description} language="ja" {...tag} defaultValue={LANG_TEXT.ja}
        toggletip={<Toggletip label={c.prose.more}>{c.prose.help}</Toggletip>}
        action={<FieldCommand label={l.removeText(languageName('ja', l.locale))} icon={<Trash2 />} />} />
    )],
    ['beside a menu', () => (
      <div className="wb-field-list">
        <ReadOnlyField label={l.description} language="de" {...tag} action={<LanguageFieldMenu language="de" />}>{LANG_TEXT.de}</ReadOnlyField>
        <ReadOnlyField mono label={l.evidence} action={stop}>{CITED[0]}</ReadOnlyField>
      </div>
    )],
    ['unavailable', () => (
      <ReadOnlyField mono label={l.evidence} action={<FieldCommand label={l.stopCiting} icon={<Unlink />} unavailable reason={l.keepsCitations} />}>{CITED[1]}</ReadOnlyField>
    )],
  ];
  return (
    <div className="wb-surface wb-matrix wb-prose-states" style={{ ['--cols' as string]: COMMAND_STATES.length }} data-testid="field-command-states">
      <span />
      {COMMAND_STATES.map(([state]) => <span key={state} className="wb-matrix-head" lang="en">{state}</span>)}
      {rows.map(([name, render]) => (
        <Fragment key={name}>
          <span className="wb-matrix-head" lang="en">{name}</span>
          {COMMAND_STATES.map(([state, force]) => (
            <ForcedFieldAction key={state} force={force}
              part={name === 'beside a menu' ? '.datum-field-label-action:not([aria-haspopup])' : undefined}>{render()}</ForcedFieldAction>
          ))}
        </Fragment>
      ))}
    </div>
  );
}

/**
 * A panel's texts and citations: a menu on the description, a command on each cited file, one that can run and one
 * that cannot. Pressing says there is nothing behind it here.
 */
function CitedEvidence() {
  const l = useCopy().lang;
  const tag = { languageLabel: l.spoken, noLanguageLabel: l.noLanguage };
  const [chose, setChose] = useState<string | null>(null);
  return (
    <div className="wb-field-list-demo" data-testid="field-command-composition">
      <div className="wb-field-list">
        <Field multiline rows={2} label={l.description} language="en" {...tag} defaultValue={LANG_TEXT.en} action={<LanguageFieldMenu language="en" />} />
        <ReadOnlyField mono label={l.evidence} action={<FieldCommand label={l.stopCiting} icon={<Unlink />} onClick={() => setChose(l.stopCiting)} />}>{CITED[0]}</ReadOnlyField>
        <ReadOnlyField mono label={l.evidence} action={<FieldCommand label={l.stopCiting} icon={<Unlink />} unavailable reason={l.keepsCitations} />}>{CITED[1]}</ReadOnlyField>
      </div>
      <p className="datum-meta" role="status" data-testid="field-command-said">{chose ? l.chose(chose) : null}</p>
    </div>
  );
}

const TEXT_ACTION_STATES: Array<[string, string | undefined, boolean]> = [
  ['rest', undefined, false], ['hover', 'hover', false], ['focus', 'focus', false], ['unavailable', undefined, true], ['unavailable, focus', 'focus', true],
];

/** A product's labels at control size, from the one property the label row and the text action both read (#288). */
const RAISED_LABELS = {
  ['--datum-field-label-size' as string]: 'var(--datum-type-control-size)',
  ['--datum-field-label-line-height' as string]: 'var(--datum-type-control-line-height)',
};

function TextActionMatrix() {
  const whyId = useId();
  const l = useCopy().lang;
  const tag = { languageLabel: l.spoken, noLanguageLabel: l.noLanguage };
  const rows: Array<[string, (unavailable: boolean) => ReactNode]> = [
    ['under a field', (unavailable) => (
      <Field multiline rows={2} label={l.description} language="en" {...tag} defaultValue={LANG_TEXT.en}
        action={<LanguageFieldMenu language="en" />} after={<FieldAction unavailable={unavailable} aria-describedby={unavailable ? whyId : undefined}>{l.addLanguage}</FieldAction>} />
    )],
    ['labels at control size', (unavailable) => (
      <div style={RAISED_LABELS}>
        <Field multiline rows={2} label={l.description} language="en" {...tag} defaultValue={LANG_TEXT.en}
          action={<LanguageFieldMenu language="en" />} after={<FieldAction unavailable={unavailable} aria-describedby={unavailable ? whyId : undefined}>{l.addLanguage}</FieldAction>} />
      </div>
    )],
  ];
  return (
    <div className="wb-surface wb-matrix wb-prose-states" style={{ ['--cols' as string]: TEXT_ACTION_STATES.length }} data-testid="text-action-states">
      <span className="datum-visually-hidden" id={whyId}>{l.noLanguageToAdd}</span>
      <span />
      {TEXT_ACTION_STATES.map(([state]) => <span key={state} className="wb-matrix-head" lang="en">{state}</span>)}
      {rows.map(([name, render]) => (
        <Fragment key={name}>
          <span className="wb-matrix-head" lang="en">{name}</span>
          {TEXT_ACTION_STATES.map(([state, force, unavailable]) => (
            <ForcedFieldAction key={state} force={force} part=".datum-field-action">{render(unavailable)}</ForcedFieldAction>
          ))}
        </Fragment>
      ))}
    </div>
  );
}

/** At the end of a list of groups of fields (#288): one that works, and one whose list cannot grow. */
function FieldActionListStates() {
  return (
    <div className="wb-surface wb-field-list-states">
      <Example caption="adds an item: focus moves into it; Escape while it is empty removes it">
        <FieldActionList testId="field-action-list" />
      </Example>
      <Example caption="the list cannot grow: unavailable, with its reason">
        <FieldActionList max={2} testId="field-action-list-full" />
      </Example>
    </div>
  );
}

/** The Field's blocks on the Components page: "Field", "Multi-line field", "Field in a language" and "Field action". */
export function FieldSpecimen() {
  return (
    <>
      <Block title="Field" id="field" group="Fields and choices" note="Text entry. Errors carry a text prefix, never colour alone. A value with a unit is a quantity, below. The last two rows are plain HTML: an input with no input group has the same boundary, error colour and ring.">
        <Matrix
          cols={['default', 'hover', 'focus', 'disabled']}
          rows={[
            ['text', (s) => <Field label="Name" defaultValue="Ego" disabled={s === 'disabled'} />],
            ['invalid', (s) => <Field label="Name" defaultValue="" error="Enter a name." disabled={s === 'disabled'} />],
            ['hint', (s) => <Field label="Name" defaultValue="Ego" hint="Shown in the outliner" disabled={s === 'disabled'} />],
            ['code (mono)', (s) => <Field mono label="Language tag" defaultValue="zh-Hant-TW" disabled={s === 'disabled'} />],
            ['code, read-only', () => <ReadOnlyField mono label="Language tag">zh-Hant-TW</ReadOnlyField>],
            ['plain input, no group', (s) => <StandaloneInput disabled={s === 'disabled'} />],
            ['plain input, invalid', (s) => <StandaloneInput error="Enter a name." disabled={s === 'disabled'} />],
          ]}
        />
        <Example caption="checked as it is typed: an error that comes while the field has focus is said once (#251)">
          <TypedCheckField />
        </Example>
      </Block>

      <Block title="Field with suggestions" id="field-with-suggestions" group="Fields and choices" note="A text that may be anything, with a few usual values offered (decisions/0081). A select's chevron in the field says that values are here; ↓ or a press on it opens the list, and typing or focus alone never does. All of them are offered whatever is typed. One chosen is typed for the person, so Ctrl+Z takes it back, and Enter and leaving commit it as they do any text. Where only these values are allowed, use a select.">
        <SuggestionStates />
        <div className="wb-row">
          <Example caption="live: what the product hears"><SuggestionDemo /></Example>
          <Example caption="in a dialog: Escape closes the list first"><SuggestionDialog /></Example>
        </div>
      </Block>
      <Block title="Multi-line field" id="multi-line-field" group="Fields and choices" note="Prose: Field with multiline. It keeps its box, and grows with its text from 3 lines to 10, then scrolls inside the box, so a long text never pushes the hint and the next field out of reach. No resize grip: a box widened by hand would leave its dock. Its first line sits where a single-line field's text sits, so one line is one control tall. Where the browser cannot size a field to its content it keeps 3 lines and scrolls. Below it, FieldLabel as the label cell of a product's own label | field grid: each label's line is on its field's first line, and the mark's hit area stays in the label column.">
        <MultilineMatrix />
        <FieldLabelGrid />
      </Block>

      <Block title="Suggestions at the caret" id="suggestions-at-the-caret" group="Fields and choices" note="Type [ in the notes to choose a measurement point. Enter or Tab inserts its code. Escape keeps the text as typed.">
        <CaretDemo />
      </Block>

      <Block title="Field in a language" id="field-in-a-language" group="Fields and choices" note="A value in a language (decisions/0051): the label shows the primary subtag in capitals after a middle dot, and its name has the code, then the language in the interface's language, from Intl.DisplayNames ('Description EN, English'; 「説明 EN（英語）」). The control has lang. A full tag (en-GB) is in the description only. A value with no language says so and has lang=&quot;&quot;. A Status in the label row, outside the label, at the row's end, is the control's description ('Shown'), not part of its name and not a Tab stop; where the label leaves no room it takes a line of its own. Read-only is text in a group named by its label, not a Tab stop. Below, the label cell of a product's grid with both.">
        <LanguageFieldMatrix />
        <LanguageLabelGrid />
      </Block>

      <Block title="Field action" id="field-action" group="Fields and choices" note="Commands on one field (decisions/0066). At the label row's end, a menu trigger drawn as the mark beside a label is over a control: text.secondary at rest, text.primary on hover, focus and open, a chip 2px round the glyph, the focus ring on the chip's inner edge, and a 24px hit area that ends on the control's top edge. It comes after the mark and the status, in the row and in the Tab order, and is named from the label as it is read ('Actions for Description EN, English'; 「説明 EN（英語）の操作」). Its menu opens below with its end on the trigger's end, above where it does not fit: the field's own commands, then under a separator the whole text's, headed for it. Where a field has one command, a FieldCommand takes the menu's place (#309): the same button, hung and drawn the same, with the command's own icon at the same stroke, named by the command and described by the label; unavailable, it keeps its Tab stop and says why. Under a field, a quiet text action for a command that opens something, such as Add a language…: its first letter on the field's edge, the link colour, underlined on hover, its focus ring 1px round the words, its box a list row tall. It is set at the labels' size: with labels raised to control size by --datum-field-label-size it is raised with them. Unavailable, it keeps its Tab stop and says why. Last, a text action at the end of a list of groups of fields, adding an item there (#288): one group gap after the last group, and more space after it than before. Open each menu here; nothing is behind the commands.">
        <FieldActionMatrix />
        <FieldCommandMatrix />
        <div className="wb-surface wb-field-list-states">
          <Example caption="one command on a row where a menu of one would hide it (#309): the menu's trigger, with the command's icon">
            <CitedEvidence />
          </Example>
        </div>
        <TextActionMatrix />
        <FieldActionListStates />
      </Block>
    </>
  );
}
