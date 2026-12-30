import { Fragment, useState, type ReactNode } from 'react';
import { SearchField, Toggletip } from '@assurance-forge/datum-react';
import { useCopy } from '../../lib/copy';
import { Block, Example } from '../../lib/specimen';

const WORDS = {
  en: { find: 'Find', placeholder: 'Identifier or words', clear: 'Clear', text: 'sensor failure', about: 'About Find', help: 'Put a phrase in quotes: "single failure".',
    long: 'Too long: at most 12 characters', error: 'Error', idle: 'Nothing done yet.', searched: (t: string) => `Searched: ${t || '(empty)'}`,
    submitted: (t: string) => `Enter: ${t || '(empty)'}`, moved: '↓: to the results', left: 'Escape: left the field' },
  ja: { find: '検索', placeholder: '識別子または語', clear: 'クリア', text: 'センサー 故障', about: '検索について', help: '語句は引用符で囲みます: "単一故障"。',
    long: '長すぎます（12 文字まで）', error: 'エラー', idle: 'まだ何もしていません。', searched: (t: string) => `検索した語: ${t || '（空）'}`,
    submitted: (t: string) => `Enter: ${t || '（空）'}`, moved: '↓: 結果へ', left: 'Escape: 欄を離れました' },
};
const useWords = () => WORDS[useCopy().lang.locale === 'ja' ? 'ja' : 'en'];

const STATES: Array<[string, { box?: string; clear?: string; disabled?: boolean }]> = [
  ['default', {}], ['hover', { box: 'hover' }], ['focus', { box: 'focus' }], ['× hover', { clear: 'hover' }], ['× pressed', { clear: 'hover active' }], ['disabled', { disabled: true }],
];

/** Forces a state on the field's box, or on the button in it, once it has rendered. */
function Forced({ box, clear, children }: { box?: string; clear?: string; children: ReactNode }) {
  return (
    <div ref={(el) => {
      if (box) el?.querySelector('.datum-input-group')?.setAttribute('data-force', box);
      if (clear) el?.querySelector('.datum-search-field-clear')?.setAttribute('data-force', clear);
    }}>{children}</div>
  );
}

function SearchFieldMatrix() {
  const w = useWords();
  const common = { label: w.find, placeholder: w.placeholder, clearLabel: w.clear, errorLabel: w.error, onChange: () => {} };
  const rows: Array<[string, (disabled?: boolean) => ReactNode]> = [
    ['empty', (disabled) => <SearchField {...common} value="" disabled={disabled} />],
    ['with text', (disabled) => <SearchField {...common} value={w.text} disabled={disabled} />],
    ['toggletip', (disabled) => <SearchField {...common} value={w.text} disabled={disabled} toggletip={<Toggletip label={w.about}>{w.help}</Toggletip>} />],
    ['invalid', (disabled) => <SearchField {...common} value={w.text} error={w.long} disabled={disabled} />],
  ];
  return (
    <div className="wb-surface wb-matrix wb-prose-states" style={{ ['--cols' as string]: STATES.length }} data-testid="search-field-states">
      <span />
      {STATES.map(([state]) => <span key={state} className="wb-matrix-head" lang="en">{state}</span>)}
      {rows.map(([name, field]) => (
        <Fragment key={name}>
          <span className="wb-matrix-head" lang="en">{name}</span>
          {STATES.map(([state, how]) => <Forced key={state} box={how.box} clear={how.clear}>{field(how.disabled)}</Forced>)}
        </Fragment>
      ))}
    </div>
  );
}

/** Says what the field called, last and how many times: the checks read it. */
function SearchFieldDemo() {
  const w = useWords();
  const [text, setText] = useState('');
  const [said, setSaid] = useState<string | null>(null);
  const [searches, setSearches] = useState<string[]>([]);
  return (
    <div style={{ inlineSize: '16rem', maxInlineSize: '100%' }} data-testid="search-field-demo">
      <SearchField label={w.find} placeholder={w.placeholder} clearLabel={w.clear} errorLabel={w.error} value={text} onChange={setText}
        error={text.length > 12 ? w.long : undefined}
        toggletip={<Toggletip label={w.about}>{w.help}</Toggletip>}
        onSearch={(next) => { setSearches((before) => [...before, next]); setSaid(w.searched(next)); }}
        onSubmit={(next) => setSaid(w.submitted(next))} onMoveToResults={() => setSaid(w.moved)} onEscape={() => setSaid(w.left)} />
      <p className="datum-meta" data-searches={JSON.stringify(searches)} data-said="">{said ?? w.idle}</p>
    </div>
  );
}

export function SearchFieldSpecimen() {
  return (
    <Block title="Search field" id="search-field" group="Fields and choices" note="A text to search for, over results that stay: a search box, not a combobox (decisions/0093). A magnifier at the start; while there is text, a × that empties it and keeps the focus, and is no Tab stop. Enter submits, ↓ goes to the results and Escape leaves, and none of them while an input method composes. The Find and its results composition puts it over a list.">
      <SearchFieldMatrix />
      <div className="wb-examples">
        <Example caption="Type, press Enter, ↓ and Escape: the line under it says what was called">
          <SearchFieldDemo />
        </Example>
      </div>
    </Block>
  );
}
