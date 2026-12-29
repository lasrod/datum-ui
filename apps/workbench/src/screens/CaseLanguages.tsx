import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import {
  ChoiceField,
  ConsequencePopover,
  Field,
  FieldAction,
  FieldLabel,
  FieldMenu,
  MenuItem,
  MenuSection,
  MenuSeparator,
  Panel,
  ReadOnlyField,
  Section,
  Status,
  StatusBar,
  StatusBarSpacer,
  Subject,
  Toggletip,
  languageName,
  type ChoiceFieldOption,
  type ChoiceFieldValue,
} from '@assurance-forge/datum-react';
import { useCopy } from '../lib/copy';

/**
 * Assurance Forge's element properties for a case in two languages (lasrod/assurance-forge#837, the
 * languages design accepted on 13 December 2026): the name and its language as one value, a description
 * field per language, other languages read-only, and a Status where the diagram shows another language
 * than the interface's. The rules that choose the second language and the shown one are the product's;
 * here they are a plain stand-in, so the parts can be seen working. Demonstration data throughout.
 */

/** A text and its language; `null` for a value with no language. */
export type LangText = { lang: string | null; text: string };
export type CaseElement = { id: string; name: { text: string; lang: string | null }; description: LangText[] };

export type LanguagesFixture = 'reference' | 'english' | 'stress';

const LONG_JA = [
  'ブレーキシステムは、乾いた平坦な路面で、規定の最高速度までのどの速度からでも、定格荷重の状態で、規定の距離以内に車両を停止させる。',
  'これは常用ブレーキと補助ブレーキの両方に当てはまる。補助ブレーキは常用ブレーキの回路を外した状態で試験し、停止距離はペダルを踏んだ時点から測る。',
].join('');

const FIXTURES: Record<LanguagesFixture, CaseElement> = {
  // (c) English and Japanese.
  reference: {
    id: 'G2',
    name: { text: 'Braking is acceptably safe', lang: 'en' },
    description: [
      { lang: 'en', text: 'The braking system stops the vehicle within the stated distance.' },
      { lang: 'ja', text: 'ブレーキシステムは、規定の距離以内で車両を停止させる。' },
    ],
  },
  // (a) with the English interface, (b) with the Japanese one.
  english: {
    id: 'G2',
    name: { text: 'Braking is acceptably safe', lang: 'en' },
    description: [{ lang: 'en', text: 'The braking system stops the vehicle within the stated distance.' }],
  },
  // (d) English, Japanese at length, German and a value with no language; a German name; a 200px dock.
  stress: {
    id: 'G2',
    name: { text: 'Bremsen ist hinreichend sicher', lang: 'de' },
    description: [
      { lang: 'en', text: 'The braking system stops the vehicle within the stated distance on a dry, level road.' },
      { lang: 'ja', text: LONG_JA },
      { lang: 'de', text: 'Die Bremsanlage hält das Fahrzeug innerhalb der angegebenen Strecke an.' },
      { lang: null, text: 'Stops within the stated distance.' },
    ],
  },
};

const primary = (lang: string | null) => (lang ?? '').split('-')[0]!.toLowerCase();

/**
 * The second language (the plan's LG4, simplified): the interface's if the texts hold it, else the
 * non-English language most texts hold, ties by order; with none, the interface's if it is not English.
 */
function secondLanguage(element: CaseElement, ui: string): string | null {
  const langs = [element.name.lang, ...element.description.map((d) => d.lang)].map(primary).filter((l) => l && l !== 'en');
  if (langs.includes(ui)) return ui;
  const counts = new Map<string, number>();
  for (const l of langs) counts.set(l, (counts.get(l) ?? 0) + 1);
  let best: string | null = null;
  for (const [l, n] of counts) if (best === null || n > (counts.get(best) ?? 0)) best = l;
  return best ?? (ui !== 'en' ? ui : null);
}

/** The language a text is shown in (LG5): the interface's if it has one, else English, else the first. */
function shownLanguage(values: LangText[], ui: string): string | null | undefined {
  const has = (l: string) => values.some((v) => primary(v.lang) === l && v.text !== '');
  if (has(ui)) return ui;
  if (has('en')) return 'en';
  return values.find((v) => v.text !== '')?.lang;
}

/** The value a text is shown from: the first with text in the shown language, by primary subtag (en-GB is English). */
export function showingValue(values: LangText[], shown: string | null | undefined): LangText | undefined {
  return shown === undefined ? undefined : values.find((v) => primary(v.lang) === primary(shown) && v.text !== '');
}

/**
 * An edit to one stored value, found by its own tag: en-GB stays en-GB, and a second English value is kept.
 * Emptying it removes it; with no value under that tag, a new one is added (LG1).
 */
export function editDescription(values: LangText[], tag: string, text: string): LangText[] {
  const at = values.findIndex((v) => v.lang === tag);
  const next = [...values];
  if (at === -1) { if (text !== '') next.push({ lang: tag, text }); }
  else if (text === '') next.splice(at, 1);
  else next[at] = { lang: tag, text };
  return next;
}

const NO_TAG = 'none';

type Copy = ReturnType<typeof useCopy>['lang'];

/**
 * A language field's "⋯" menu (decisions/0066): the field's own commands, then, under a separator, the whole text's,
 * headed for it. Which commands a field offers is the product's; here they are a plain stand-in, and choosing one
 * says there is nothing behind it.
 */
function DescriptionMenu({ lang, other, editable, l, onChose }: { lang: string | null; other: string | null; editable: boolean; l: Copy; onChose: (text: string) => void }) {
  const named = (tag: string | null) => (tag === null || primary(tag) === '' ? l.noLanguage : languageName(tag, l.locale));
  const items: Array<[string, string]> = [
    ...(editable && other ? [['move', l.moveTo(named(other))], ['swap', l.swapWith(named(other))]] as Array<[string, string]> : []),
    ...(!editable ? [['english', l.makeEnglish]] as Array<[string, string]> : []),
    ['remove', l.removeText(named(lang))],
  ];
  const all: [string, string] = ['all', l.removeAll];
  const text = new Map([...items, all]);
  return (
    <FieldMenu actionLabel={l.actionsFor} onAction={(id) => onChose(text.get(id) ?? id)}>
      {items.map(([id, label]) => <MenuItem key={id} id={id}>{label}</MenuItem>)}
      <MenuSeparator />
      <MenuSection title={l.allLanguages}><MenuItem id={all[0]}>{all[1]}</MenuItem></MenuSection>
    </FieldMenu>
  );
}

/**
 * One description field: its own draft, applied by Ctrl+Enter (Cmd+Enter on a Mac), with the focus kept, or
 * when focus leaves it; Escape puts back the stored text.
 * `lang` is the stored value's own tag (en-GB stays en-GB); `testId` names it by its primary subtag.
 */
function DescriptionField({ lang, testId, stored, status, onCommit, action, after }: {
  lang: string; testId: string; stored: string; status: boolean; onCommit: (text: string) => void; action?: ReactNode; after?: ReactNode;
}) {
  const c = useCopy();
  const l = c.lang;
  const [draft, setDraft] = useState<string | null>(null);
  const text = draft ?? stored;
  const commit = () => { if (draft !== null) { onCommit(draft); setDraft(null); } };
  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.nativeEvent.isComposing) return;
    if (event.key === 'Escape' && draft !== null) {
      event.preventDefault();
      event.stopPropagation();
      setDraft(null);
    } else if (event.key === 'Enter' && (event.ctrlKey || event.metaKey) && !event.shiftKey && !event.altKey) {
      event.preventDefault();
      commit();
    }
  };
  return (
    <Field multiline rows={2} label={l.description} language={lang} languageLabel={l.spoken} noLanguageLabel={l.noLanguage}
      status={status ? <Status>{l.shown}</Status> : undefined} action={action} after={after}
      value={text} onChange={(event) => setDraft(event.target.value === stored ? null : event.target.value)}
      onKeyDown={onKeyDown}
      onBlur={commit}
      data-testid={`description-${testId}`} />
  );
}

/** `element` replaces the fixture's element, for a test of values the fixtures do not hold. */
export function CaseLanguagesScreen({ fixture = 'reference', element }: { fixture?: LanguagesFixture; element?: CaseElement }) {
  const c = useCopy();
  return <CaseLanguagesFrame key={`${fixture}-${c.lang.locale}`} fixture={fixture} start={element ?? FIXTURES[fixture]} />;
}

function CaseLanguagesFrame({ fixture, start }: { fixture: LanguagesFixture; start: CaseElement }) {
  const c = useCopy();
  const fields = useId();
  const l = c.lang;
  const ui = l.locale;
  const [element, setElement] = useState<CaseElement>(start);
  const [replaced, setReplaced] = useState<{ before: CaseElement['name']; key: number } | null>(null);
  const [chose, setChose] = useState<string | null>(null);
  const choiceRef = useRef<HTMLFieldSetElement>(null);
  // A Tab stop only while it has more than it shows, so a key can scroll it (WCAG 2.1.1).
  const diagram = useRef<HTMLElement>(null);
  const [scrolls, setScrolls] = useState(false);
  useEffect(() => {
    const el = diagram.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const sizes = new ResizeObserver(() => setScrolls(el.scrollHeight > el.clientHeight + 1));
    for (const each of [el, ...el.children]) sizes.observe(each);
    return () => sizes.disconnect();
  }, []);

  const second = useMemo(() => secondLanguage(element, ui), [element, ui]);
  const nameLang = element.name.lang === null ? NO_TAG : primary(element.name.lang);
  const name = (lang: string) => (lang === NO_TAG ? l.noLanguage : languageName(lang, ui));
  const langs = ['en', ...(second ? [second] : [])];
  if (!langs.includes(nameLang)) langs.push(nameLang);
  const options: ChoiceFieldOption<string>[] = langs.map((lang) => ({
    value: lang,
    label: lang === NO_TAG ? l.noneShort : lang.toUpperCase(),
    accessibleName: name(lang),
    lang: lang === NO_TAG ? '' : lang,
  }));
  // With no second language and an English name there is nothing to choose: the panel is as it was.
  const offered = options.length >= 2 ? options : options.slice(0, 1);

  const shown = shownLanguage(element.description, ui);
  // The value a text is shown from: the first in the shown language, by its primary subtag (en-GB is English).
  const showing = showingValue(element.description, shown);
  // Each editable field edits one stored value, the first in its language, under that value's own tag.
  const entryIn = (lang: string) => element.description.find((d) => primary(d.lang) === lang);
  const english = entryIn('en');
  const secondEntry = second ? entryIn(second) : undefined;
  const others = element.description.filter((d) => d !== english && d !== secondEntry);

  const setDescription = (tag: string, text: string) => {
    setElement((current) => ({ ...current, description: editDescription(current.description, tag, text) }));
  };

  const commitName = (next: ChoiceFieldValue<string>) => {
    if (next.text.trim() === '') return l.enterName;
    const before = element.name;
    const lang = next.choice === NO_TAG ? null : next.choice;
    setElement((current) => ({ ...current, name: { text: next.text, lang } }));
    if (primary(before.lang) !== primary(lang)) setReplaced({ before, key: (replaced?.key ?? 0) + 1 });
    return undefined;
  };

  const tag = { languageLabel: l.spoken, noLanguageLabel: l.noLanguage };
  const node = showing?.text ?? '';
  const menu = (lang: string | null, editable: boolean) => (
    <DescriptionMenu lang={lang} editable={editable} l={l} onChose={setChose}
      other={editable ? (lang !== null && primary(lang) === 'en' ? second : 'en') : null} />
  );
  // "Add a language…" goes under the last of the text's fields, whichever kind it is.
  const add = <FieldAction onClick={() => setChose(l.addLanguage)}>{l.addLanguage}</FieldAction>;
  return (
    <div className="scr-lg" data-fixture={fixture}>
      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- A scroll area takes a Tab stop, so a key can scroll it. */}
      <section ref={diagram} className="scr-lg-canvas" aria-label={l.diagram} tabIndex={scrolls ? 0 : undefined}>
        <div className="scr-lg-node" data-testid="diagram-node">
          <span className="datum-mono datum-meta">{element.id}</span>
          <span lang={element.name.lang ?? ''}>{element.name.text}</span>
          {node ? <span className="datum-meta" lang={showing?.lang ?? ''}>{node}</span> : null}
        </div>
        <p className="datum-meta scr-note">{l.canvasNote}</p>
      </section>

      <Panel title={<Subject name={element.id} kind={l.goal} />} className="scr-lg-dock" data-datum-region="">
        <Section title={c.properties}>
          <div className="scr-lg-grid">
            <FieldLabel htmlFor={`${fields}-id`}>{l.identifier}</FieldLabel>
            <div className="datum-field">
              <div className="datum-input-group"><input id={`${fields}-id`} className="datum-input datum-mono" defaultValue={element.id} autoComplete="off" /></div>
            </div>
            <FieldLabel htmlFor={`${fields}-name`}>{l.name}</FieldLabel>
            <ChoiceField<string> id={`${fields}-name`} choiceLegend={l.nameLanguage} options={offered} choiceRef={choiceRef}
              value={{ text: element.name.text, choice: nameLang }} onCommit={commitName}
              errorLabel={c.levels.error} pendingLabel={c.notApplied} inputProps={{ 'data-testid': 'name' }} />
          </div>
          <div className="scr-lg-texts">
            <DescriptionField lang={english?.lang ?? 'en'} testId="en" stored={english?.text ?? ''}
              status={!!showing && showing === english && ui !== 'en'} onCommit={(text) => setDescription(english?.lang ?? 'en', text)}
              action={menu(english?.lang ?? 'en', true)} after={!second && others.length === 0 ? add : undefined} />
            {second ? (
              <DescriptionField lang={secondEntry?.lang ?? second} testId={second} stored={secondEntry?.text ?? ''}
                status={!!showing && showing === secondEntry && ui !== second} onCommit={(text) => setDescription(secondEntry?.lang ?? second, text)}
                action={menu(secondEntry?.lang ?? second, true)} after={others.length === 0 ? add : undefined} />
            ) : null}
            {others.map((d, index) => (
              <ReadOnlyField key={`${d.lang}-${index}`} label={l.description} language={d.lang} {...tag}
                status={d === showing && primary(d.lang) !== ui ? <Status>{l.shown}</Status> : undefined}
                toggletip={index === 0 ? <Toggletip label={l.moreOthers}>{l.others}</Toggletip> : undefined}
                action={menu(d.lang, false)} after={index === others.length - 1 ? add : undefined}>
                {d.text}
              </ReadOnlyField>
            ))}
          </div>
        </Section>
      </Panel>

      <StatusBar className="scr-lg-status">
        <span>{l.interfaceIs(languageName(ui, ui))}</span>
        <span>{l.secondIs(second ? languageName(second, ui) : null)}</span>
        <span role="status">{chose ? l.chose(chose) : null}</span>
        <StatusBarSpacer />
        {fixture === 'stress' ? <span className="scr-lg-dock-note">{l.narrow}</span> : null}
      </StatusBar>

      <ConsequencePopover
        open={replaced !== null}
        anchor={choiceRef}
        message={replaced ? l.replaced(name(replaced.before.lang === null ? NO_TAG : primary(replaced.before.lang))) : ''}
        undo={{ label: c.undo, onUndo: () => { if (replaced) setElement((current) => ({ ...current, name: replaced.before })); } }}
        onClose={() => setReplaced(null)}
      />
    </div>
  );
}
