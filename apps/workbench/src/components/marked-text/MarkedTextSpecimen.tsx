import { MarkedText } from '@assurance-forge/datum-react';
import { useCopy } from '../../lib/copy';
import { Block, Matrix, type State } from '../../lib/specimen';

const TEXT = {
  en: { name: [{ text: 'Brake ' }, { text: 'sensor', found: true }], excerpt: [{ text: 'Pedal ' }, { text: 'sensor', found: true }, { text: 's, the control unit and the pump' }], place: 'Under G1' },
  ja: { name: [{ text: 'ブレーキ' }, { text: 'センサー', found: true }], excerpt: [{ text: 'ペダル' }, { text: 'センサー', found: true }, { text: '、制御ユニット、ポンプ' }], place: 'G1 の下' },
};

/** Marks in a row's name and in its description, as plain markup, with a state forced on the row. */
function MarkedRow({ selected, disabled }: { selected: boolean; disabled: boolean }) {
  const w = TEXT[useCopy().lang.locale === 'ja' ? 'ja' : 'en'];
  return (
    <ul className="datum-list" role="listbox" aria-label="Results" data-description-lines="2" style={{ maxInlineSize: '12rem' }}>
      <li className="datum-list-item" role="option" aria-selected={selected} aria-disabled={disabled || undefined} tabIndex={-1}>
        <span className="datum-list-item-text">
          <span className="datum-list-item-label"><MarkedText pieces={w.name} /></span>
          <span className="datum-list-item-description"><MarkedText pieces={w.excerpt} /></span>
          <span className="datum-list-item-detail">{w.place}</span>
        </span>
      </li>
    </ul>
  );
}

export function MarkedTextSpecimen() {
  const ja = useCopy().lang.locale === 'ja';
  return (
    <Block title="Marked text" id="marked-text" group="Text and values" note="What a search found, in a <mark>: heavier and underlined, so it shows without colour and on a selected row, with no fill of its own. In a secondary line it has the primary text colour. The text is read as if nothing were marked.">
      <div className="wb-surface wb-row" data-testid="marked-text">
        {ja
          ? <MarkedText pieces={[{ text: '車は' }, { text: '橋', found: true }, { text: 'の手前で停止しました。' }]} />
          : <MarkedText pieces={[{ text: 'The car stopped before the ' }, { text: 'bridge', found: true }, { text: '.' }]} />}
      </div>
      <Matrix rows={[
        ['in a row', (state: State) => <MarkedRow selected={false} disabled={state === 'disabled'} />],
        ['in the selected row', (state: State) => <MarkedRow selected disabled={state === 'disabled'} />],
      ]} />
    </Block>
  );
}
