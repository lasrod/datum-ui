import { useState } from 'react';
import { ArrivalMark, Button } from '@assurance-forge/datum-react';
import { useCopy } from '../../lib/copy';
import { Block } from '../../lib/specimen';

/** The mark held at a moment of its half second, its first unless given. Plain markup, as a page without React has it. */
function Held({ children, at = 0 }: { children: string; at?: number }) {
  return <span className="datum-arrival" data-arrived="" style={{ animationPlayState: 'paused', animationDelay: `${-at}ms` }}>{children}</span>;
}

/** A count in a row's end, at rest and as it arrives, on a row and on the selected one. */
function Row({ held, selected, name, count }: { held: boolean; selected: boolean; name: string; count: string }) {
  return (
    <ul className="datum-list" role="listbox" aria-label={name}>
      <li className="datum-list-item" role="option" aria-selected={selected} tabIndex={-1}>
        <span className="datum-list-item-label">{name}</span>
        <span className="datum-list-item-meta">
          {/* At 120 ms: before about 110, secondary text on a selected row is under 4.5:1 (decisions/0099). */}
          {held ? <Held at={120}>{count}</Held> : <span className="datum-arrival">{count}</span>}
        </span>
      </li>
    </ul>
  );
}

export function ArrivalMarkSpecimen() {
  const ja = useCopy().lang.locale === 'ja';
  const [count, setCount] = useState(3);
  const words = (n: number) => ja ? `指摘 ${n} 件` : `${n} findings`;
  const name = ja ? 'レビュー R2' : 'Review R2';
  return (
    <Block title="Arrival mark" id="arrival-mark" group="Text and values" note="Something has just arrived: the ground of a count or a tag fades once, in 480 ms, when its value changes. Nothing when it is first shown, several changes within a second are one, and there is none with reduced motion or in forced colours. The second group holds it: the text at its first moment, the rows after 120 ms.">
      <div className="wb-surface wb-row" data-testid="arrival-mark">
        <Button onClick={() => setCount((n) => n + 1)}>{ja ? '指摘を 1 件追加' : 'Add a finding'}</Button>
        <ArrivalMark value={count}>{words(count)}</ArrivalMark>
      </div>
      <div className="wb-surface" data-arrival-matrix="" style={{ maxInlineSize: '24rem' }}>
        {[false, true].map((held) => (
          <div key={`${held}`}>
            <div className="wb-row">
              <span className="wb-matrix-head" lang="en">{held ? 'as it arrives' : 'at rest'}</span>
              {held ? <Held>{words(4)}</Held> : <span className="datum-arrival">{words(4)}</span>}
            </div>
            <Row held={held} selected={false} name={name} count={words(4)} />
            <Row held={held} selected name={name} count={words(4)} />
          </div>
        ))}
      </div>
    </Block>
  );
}
