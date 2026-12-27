import { Fragment, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { ChoiceField, languageName, type ChoiceFieldOption, type ChoiceFieldValue } from '@assurance-forge/datum-react';
import { useCopy } from '../../lib/copy';
import { Block } from '../../lib/specimen';

type Lang = 'en' | 'ja' | 'de';

/** An element's name in three languages: plain demonstration data. */
const NAMES: Record<Lang, string> = {
  en: 'Braking is acceptably safe',
  ja: 'ブレーキは十分に安全である',
  de: 'Bremsen ist hinreichend sicher',
};

/** The options, each a code with its name in the interface's language. */
function useOptions(langs: readonly Lang[]): ChoiceFieldOption<Lang>[] {
  const locale = useCopy().lang.locale;
  return langs.map((lang) => ({ value: lang, label: lang.toUpperCase(), accessibleName: languageName(lang, locale), lang }));
}

/**
 * Forces one state on one part of what it holds, after it renders: the text's box, or the checked
 * segment. A matrix forces one control per cell; forcing the cell would focus the text and every
 * segment at once, which cannot happen.
 */
function Forced({ part, force, children }: { part?: string; force?: string; children: ReactNode }) {
  const own = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const target = part ? own.current?.querySelector(part) : null;
    if (target && force) target.setAttribute('data-force', force);
    return () => target?.removeAttribute('data-force');
  });
  return <div ref={own}>{children}</div>;
}

const COLUMNS: Array<[string, { part?: string; force?: string }]> = [
  ['default', {}],
  ['hover, text', { part: '.datum-input-group', force: 'hover' }],
  ['focus, text', { part: '.datum-input-group', force: 'focus' }],
  ['focus, choice', { part: '.datum-segmented > label:has(> input:checked)', force: 'focus' }],
];

/** Every state of the field, one row each, with one part forced per cell. */
function ChoiceFieldMatrix() {
  const c = useCopy();
  const l = c.lang;
  const two = useOptions(['en', 'ja']);
  const three = useOptions(['en', 'ja', 'de']);
  const base = { label: l.name, choiceLegend: l.nameLanguage, errorLabel: c.levels.error, pendingLabel: c.notApplied, onCommit: () => undefined };
  const en: ChoiceFieldValue<Lang> = { text: NAMES.en, choice: 'en' };
  const rows: Array<[string, () => ReactNode]> = [
    ['rest', () => <ChoiceField<Lang> {...base} options={two} value={en} />],
    ['pending, text', () => <ChoiceField<Lang> {...base} options={two} value={en} draft={{ text: `${NAMES.en}, as tested`, choice: 'en' }} />],
    ['pending, choice', () => <ChoiceField<Lang> {...base} options={two} value={en} draft={{ text: NAMES.en, choice: 'ja' }} />],
    ['refused, text', () => <ChoiceField<Lang> {...base} options={two} value={en} draft={{ text: 'Braking', choice: 'en' }} error={l.taken} errorPart="text" />],
    ['refused, choice', () => <ChoiceField<Lang> {...base} options={two} value={en} draft={{ text: NAMES.en, choice: 'ja' }} error={l.noJapanese} errorPart="choice" />],
    ['refused, pair', () => <ChoiceField<Lang> {...base} options={two} value={en} draft={{ text: NAMES.ja, choice: 'ja' }} error={l.takenInJapanese} />],
    ['hint', () => <ChoiceField<Lang> {...base} options={two} value={en} hint={l.hint} />],
    ['a third language', () => <ChoiceField<Lang> {...base} options={three} value={{ text: NAMES.de, choice: 'de' }} />],
    ['read-only', () => <ChoiceField<Lang> {...base} options={two} value={en} readOnly />],
    ['unavailable', () => <ChoiceField<Lang> {...base} options={two} value={en} unavailable reason={l.reviewing} />],
    ['disabled', () => <ChoiceField<Lang> {...base} options={two} value={en} disabled />],
  ];
  return (
    <div className="wb-surface wb-matrix wb-choice-states" style={{ ['--cols' as string]: COLUMNS.length }} data-testid="choice-field-states">
      <span />
      {COLUMNS.map(([name]) => <span key={name} className="wb-matrix-head" lang="en">{name}</span>)}
      {rows.map(([name, render]) => (
        <Fragment key={name}>
          <span className="wb-matrix-head" lang="en">{name}</span>
          {/* A disabled field takes no focus and no hover, so those cells show it at rest. */}
          {COLUMNS.map(([column, forced]) => <Forced key={column} {...(name === 'disabled' ? {} : forced)}>{render()}</Forced>)}
        </Fragment>
      ))}
    </div>
  );
}

/** A working field: commits once, refuses an empty name, and says what is stored. */
function ChoiceFieldDemo() {
  const c = useCopy();
  const l = c.lang;
  const options = useOptions(['en', 'ja']);
  const [value, setValue] = useState<ChoiceFieldValue<Lang>>({ text: NAMES.en, choice: 'en' });
  const [commits, setCommits] = useState(0);
  return (
    <div className="wb-choice-demo" data-choice-demo="live">
      <ChoiceField<Lang> label={l.name} choiceLegend={l.nameLanguage} options={options} value={value} hint={l.hint}
        errorLabel={c.levels.error} pendingLabel={c.notApplied}
        onCommit={(next) => {
          if (next.text.trim() === '') return l.enterName;
          setValue(next);
          setCommits((n) => n + 1);
          return undefined;
        }} />
      <div style={{ inlineSize: '11rem' }} data-choice-demo="narrow">
        <ChoiceField<Lang> label={l.name} choiceLegend={l.nameLanguage} options={options} value={value}
          errorLabel={c.levels.error} pendingLabel={c.notApplied}
          onCommit={(next) => { setValue(next); setCommits((n) => n + 1); }} />
      </div>
      <p className="datum-meta" role="status" data-testid="choice-stored">
        {`${value.choice.toUpperCase()}: ${value.text}`} · {commits}
      </p>
    </div>
  );
}

/** The Choice field block on the Components page. */
export function ChoiceFieldSpecimen() {
  return (
    <Block title="Choice field" id="choice-field" group="Fields and choices" note="A single-line text whose value carries one of a few options, such as a name and its language (decisions/0051). The choice is a segmented control at the field's height, before the text, and wraps above it when the field is narrow (the second field is 11rem). Text and choice are one draft: both boundaries dash while either differs from what is stored; Escape puts both back; Enter, or focus leaving the whole field, commits both as one value, once, and never during an input method's composition. Each option shows a code and is named by the language, in the interface's language; the text takes the chosen option's lang. Tab reaches the choice (arrows inside), then the text. Refused, the boundary of the part the owner's reason is about takes the error colour (the text, the choice, or both for the pair), with the reason under the field; a part not refused keeps its dash. Read-only shows the code as text. Unavailable keeps its Tab stops and says why.">
      <div className="wb-surface"><ChoiceFieldDemo /></div>
      <ChoiceFieldMatrix />
    </Block>
  );
}
