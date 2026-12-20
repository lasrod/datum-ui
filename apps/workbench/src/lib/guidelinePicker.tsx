// Assurance Forge's finding dialog, its guideline: a finding cites one guideline, chosen from the passes of a
// review, filtered by typing. Plain demonstration data: the passes, identifiers and rules are fixture values,
// not the Safety Case Core Guidelines.
import { useMemo, useState } from 'react';
import { Button, Field, RadioList, type RadioListGroup } from '@assurance-forge/datum-react';
import { COPY, useCopy } from './copy';

type Lang = 'en' | 'ja';
const useLang = (): Lang => (useCopy() === COPY.ja ? 'ja' : 'en');

type Rule = [id: string, title: Record<Lang, string>, rule: Record<Lang, string>];

const PASSES: Array<{ id: string; name: Record<Lang, string>; rules: Rule[] }> = [
  { id: 'structure', name: { en: 'Pass 1 · Structure', ja: 'パス1 · 構造' }, rules: [
    ['G1.1', { en: 'Goal states one claim', ja: 'ゴールは一つの主張' }, { en: 'A goal is one claim that can be true or false.', ja: 'ゴールは真偽を判定できる一つの主張です。' }],
    ['G1.2', { en: 'Strategy is one line', ja: '戦略は一行' }, { en: 'A strategy says how its goal is broken down, in one line.', ja: '戦略はゴールの分解方法を一行で述べます。' }],
    ['G1.3', { en: 'Context is referenced', ja: 'コンテキストを参照する' }, { en: 'Every context a goal relies on is attached to it.', ja: 'ゴールが依拠するコンテキストはすべてゴールに付けます。' }],
    ['G1.4', { en: 'No orphan nodes', ja: '孤立したノードがない' }, { en: 'Every node except the top goal supports another.', ja: '最上位ゴール以外のノードは、ほかのノードを支えます。' }],
  ] },
  { id: 'clarity', name: { en: 'Pass 2 · Clarity', ja: 'パス2 · 明確さ' }, rules: [
    ['G2.1', { en: 'Terms are defined', ja: '用語を定義する' }, { en: 'A term with a specific meaning has a context that defines it.', ja: '特定の意味を持つ用語には、それを定義するコンテキストがあります。' }],
    ['G2.2', { en: 'No vague qualifiers', ja: 'あいまいな修飾語がない' }, { en: 'Words such as adequate or sufficient name their criterion.', ja: '「十分な」などの語は、その基準を示します。' }],
    ['G2.3', { en: 'Claims are in the present', ja: '主張は現在形' }, { en: 'A goal states what is the case, not what will be done.', ja: 'ゴールは、行う予定ではなく、成り立っていることを述べます。' }],
  ] },
  { id: 'evidence', name: { en: 'Pass 3 · Evidence', ja: 'パス3 · エビデンス' }, rules: [
    ['G3.1', { en: 'Solution names its work product', ja: 'ソリューションは作業成果物を示す' }, { en: 'A solution gives the work product and where it is found.', ja: 'ソリューションは作業成果物とその場所を示します。' }],
    ['G3.2', { en: 'Evidence covers the claim', ja: 'エビデンスが主張を覆う' }, { en: 'The cited evidence supports the whole of its goal.', ja: '引用したエビデンスがゴール全体を支えます。' }],
    ['G3.3', { en: 'Evidence is current', ja: 'エビデンスが最新' }, { en: 'The work product cited is the version that was assessed.', ja: '引用した作業成果物は評価した版です。' }],
  ] },
];

/** A guideline a finding cannot cite in this fixture: it says why, and choosing it does nothing. */
const RETIRED = 'G2.3';

const WORDS = {
  en: {
    title: 'Edit finding', hint: 'A finding cites one guideline. This one cited several before that rule: choose the one it is about.',
    filter: 'Filter guidelines', filterHint: 'G2, or a word', guideline: 'Guideline', retired: 'Retired in this version of the guidelines',
    none: (q: string) => `No guideline matches “${q}”.`, cancel: 'Cancel', save: 'Save', choose: 'Choose a guideline to cite',
  },
  ja: {
    title: '指摘を編集', hint: '指摘が引用するガイドラインは一つです。この指摘はその規則の前に複数を引用していました。対象のものを選んでください。',
    filter: 'ガイドラインを絞り込む', filterHint: 'G2 または語句', guideline: 'ガイドライン', retired: 'このバージョンのガイドラインで廃止されました',
    none: (q: string) => `「${q}」に一致するガイドラインはありません。`, cancel: 'キャンセル', save: '保存', choose: '引用するガイドラインを選んでください',
  },
};

/**
 * The dialog as it opens, shown in place: none chosen, since the finding cited several and the person decides
 * which. Typing filters; a pass with no match is left out, the chosen guideline stays in its pass while it does
 * not match, so a choice is never hidden, and with no match at all the list says so in one sentence.
 */
export function GuidelinePickerSpecimen({ filter: initialFilter = '' }: { filter?: string }) {
  const lang = useLang();
  const w = WORDS[lang];
  const [filter, setFilter] = useState(initialFilter);
  const [guideline, setGuideline] = useState<string | null>(null);
  const needle = filter.trim().toLocaleLowerCase();
  const groups = useMemo<RadioListGroup<string>[]>(() => PASSES.map((pass) => ({
    id: pass.id,
    legend: pass.name[lang],
    choices: pass.rules
      .filter(([id, title, rule]) => id === guideline || !needle
        || [id, title[lang], rule[lang]].some((text) => text.toLocaleLowerCase().includes(needle)))
      .map(([id, title, rule]) => ({
        value: id,
        label: <><span className="datum-mono">{id}</span> {title[lang]}</>,
        description: rule[lang],
        unavailable: id === RETIRED ? w.retired : undefined,
      })),
  })), [lang, needle, guideline, w.retired]);
  return (
    <div className="datum-dialog wb-static-overlay wb-guideline-specimen" role="group" aria-label={w.title}>
      <div className="datum-dialog-content">
        <h3 className="datum-dialog-title">{w.title}</h3>
        <div className="datum-dialog-body">
          <p>{w.hint}</p>
          <div className="wb-guideline">
            <Field label={w.filter} value={filter} onChange={(event) => setFilter(event.target.value)} placeholder={w.filterHint} />
            <RadioList className="wb-guideline-list" label={w.guideline} groups={groups} value={guideline} onChange={setGuideline}
              emptyLabel={w.none(filter.trim())} />
          </div>
        </div>
        <div className="datum-dialog-actions">
          <Button>{w.cancel}</Button>
          <Button variant="primary" unavailable={!guideline} reason={guideline ? undefined : w.choose}>{w.save}</Button>
        </div>
      </div>
    </div>
  );
}
