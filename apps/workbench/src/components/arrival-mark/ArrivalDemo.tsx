import { useState } from 'react';
import { ArrivalMark, Button, ListBox } from '@assurance-forge/datum-react';
import { useCopy } from '../../lib/copy';

/** Two reviews with their counts. The buttons stand in for what would file a finding while a person looks elsewhere. */
export function ArrivalDemo() {
  const ja = useCopy().lang.locale === 'ja';
  const [selected, setSelected] = useState('R2');
  const [counts, setCounts] = useState<Record<string, number>>({ R1: 5, R2: 3 });
  const items = Object.entries(counts).map(([id, n]) => ({
    value: id,
    label: ja ? `レビュー ${id}` : `Review ${id}`,
    meta: <ArrivalMark value={n}>{ja ? `指摘 ${n} 件` : `${n} findings`}</ArrivalMark>,
  }));
  return (
    <div className="wb-surface" data-arrival-demo="" style={{ maxInlineSize: '24rem' }}>
      <ListBox label={ja ? 'レビュー' : 'Reviews'} items={items} value={selected} onChange={setSelected} />
      <div className="wb-row">
        {Object.keys(counts).map((id) => (
          <Button key={id} onClick={() => setCounts((now) => ({ ...now, [id]: now[id]! + 1 }))}>{ja ? `${id} に追加` : `Add to ${id}`}</Button>
        ))}
      </div>
    </div>
  );
}
