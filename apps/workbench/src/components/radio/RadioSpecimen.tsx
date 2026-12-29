import { useState } from 'react';
import { Radio, RadioGroup, Toggletip, type RadioChoice } from '@assurance-forge/datum-react';
import { COPY, useCopy } from '../../lib/copy';
import { Block, Example, Matrix } from '../../lib/specimen';

type Lang = 'en' | 'ja';
const useLang = (): Lang => (useCopy() === COPY.ja ? 'ja' : 'en');

const WORDS = {
  en: {
    pass: 'Pass 1', reason: 'Needs a review profile',
    challenge: 'When may an agent challenge?', challengeHelp: 'An agent’s doubt is filed as a finding, for a person to review.',
    never: 'Never', neverText: 'Only a person raises a doubt about the argument.', neverHelp: 'Agents review, and never challenge.',
    asked: 'When asked', askedText: 'An agent challenges the nodes of a review request of kind challenge.', askedHelp: 'Choose Challenge when you ask for a review.',
    always: 'On every review', alwaysText: 'Each review pass also looks for doubts, and files them as findings.',
    scope: 'Scope', node: 'This node', branch: 'This node and the goals under it', caseScope: 'The whole case',
    choose: 'Choose a scope.', error: 'Error',
    more: (what: string) => `More information: ${what}`,
  },
  ja: {
    pass: 'パス1', reason: 'レビュープロファイルが必要です',
    challenge: 'エージェントが異議を申し立てられるとき', challengeHelp: 'エージェントの疑義は指摘として登録され、人がレビューします。',
    never: '申し立てない', neverText: '論証への疑義は人だけが提起します。', neverHelp: 'エージェントはレビューし、異議は申し立てません。',
    asked: '依頼されたとき', askedText: '種類が「異議」のレビュー依頼のノードに対して、エージェントが異議を申し立てます。', askedHelp: 'レビューを依頼するときに「異議」を選んでください。',
    always: 'すべてのレビューで', alwaysText: '各レビューパスでも疑義を探し、指摘として登録します。',
    scope: '範囲', node: 'このノード', branch: 'このノードとその下のゴール', caseScope: 'ケース全体',
    choose: '範囲を選んでください。', error: 'エラー',
    more: (what: string) => `詳細情報：${what}`,
  },
};

type Challenge = 'never' | 'asked' | 'always';
type Scope = 'node' | 'branch' | 'case';

/** One radio per cell, each its own group, so a cell never shows two radios in a state only one can have. */
function StateMatrix() {
  const w = WORDS[useLang()];
  return (
    <div data-radio-states="">
      <Matrix rows={[
        ['unchosen', (s) => <Radio name={`m-un-${s}`} label={w.pass} disabled={s === 'disabled'} />],
        ['chosen', (s) => <Radio name={`m-ch-${s}`} label={w.pass} defaultChecked disabled={s === 'disabled'} />],
        ['unavailable', (s) => <Radio name={`m-ua-${s}`} label={w.pass} unavailable reason={w.reason} disabled={s === 'disabled'} />],
        ['unavailable, chosen', (s) => <Radio name={`m-uc-${s}`} label={w.pass} defaultChecked unavailable reason={w.reason} disabled={s === 'disabled'} />],
      ]} />
    </div>
  );
}

/** A choice with a description and a (?) on each, none chosen at first, one unavailable. */
function ChallengeGroup() {
  const w = WORDS[useLang()];
  const [value, setValue] = useState<Challenge | null>(null);
  const choices: ReadonlyArray<RadioChoice<Challenge>> = [
    { value: 'never', label: w.never, description: w.neverText, toggletip: <Toggletip label={w.more(w.never)}>{w.neverHelp}</Toggletip> },
    { value: 'asked', label: w.asked, description: w.askedText, toggletip: <Toggletip label={w.more(w.asked)}>{w.askedHelp}</Toggletip> },
    { value: 'always', label: w.always, description: w.alwaysText, unavailable: w.reason },
  ];
  return (
    <div data-radio-demo="described">
      <RadioGroup legend={w.challenge} showLegend toggletip={<Toggletip label={w.more(w.challenge)}>{w.challengeHelp}</Toggletip>}
        choices={choices} value={value} onChange={setValue} />
    </div>
  );
}

/** A plain group, none chosen; then the same after the product found it unanswered. */
function ScopeGroup({ invalid }: { invalid?: boolean }) {
  const w = WORDS[useLang()];
  const [value, setValue] = useState<Scope | null>(null);
  const choices: ReadonlyArray<RadioChoice<Scope>> = [
    { value: 'node', label: w.node }, { value: 'branch', label: w.branch }, { value: 'case', label: w.caseScope },
  ];
  return (
    <div data-radio-demo={invalid ? 'invalid' : 'plain'}>
      <RadioGroup legend={w.scope} showLegend choices={choices} value={value} onChange={setValue} required
        error={invalid && !value ? w.choose : undefined} errorLabel={w.error} />
    </div>
  );
}

/** The Radio block on the Components page. */
export function RadioSpecimen() {
  return (
    <Block title="Radio" id="radio" group="Fields and choices" note="One choice among several, each a native radio with one name, its keys the browser's: one Tab stop, and the arrows move and choose. None chosen is allowed; Tab then reaches a radio and chooses nothing. Chosen is the ring and an 8px dot in the accent on the canvas; a radio never shows a mixed state. A description sits under the label, where it starts, and a (?) after the label's last word, its hit area kept to the label's line. The whole row is the target. Unavailable keeps its place in the arrows' order, its label and description dimmed, and choosing it says why and puts the choice back. Invalid draws the open rings in the error colour, with a prefixed message.">
      <StateMatrix />
      <div className="wb-surface wb-row wb-radio-examples">
        <Example caption="description and (?), none chosen"><ChallengeGroup /></Example>
        <Example caption="none chosen"><ScopeGroup /></Example>
        <Example caption="invalid"><ScopeGroup invalid /></Example>
      </div>
    </Block>
  );
}
