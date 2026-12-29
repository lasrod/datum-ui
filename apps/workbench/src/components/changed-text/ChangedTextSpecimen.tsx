import { useState } from 'react';
import { ChangedText, Table, type TableColumn } from '@assurance-forge/datum-react';
import { useCopy } from '../../lib/copy';
import { Block } from '../../lib/specimen';

const edits = [
  { id: 'T1', before: '18 m', after: '21 m' },
  { id: 'T2', before: '24 m', after: '23 m' },
];

export function ChangedTextSpecimen() {
  const ja = useCopy().lang.locale === 'ja';
  const [selected, setSelected] = useState<string | null>('T1');
  const columns: TableColumn<typeof edits[number]>[] = [
    { id: 'id', header: ja ? '試験' : 'Test', rowHeader: true, width: '5rem', cell: (row) => row.id },
    { id: 'distance', header: ja ? '停止距離' : 'Stopping distance', cell: (row) => (
      <>
        <ChangedText change="removed" spokenLabel={ja ? '削除：' : 'Removed:'}>{row.before}</ChangedText>{' '}
        <ChangedText change="added" spokenLabel={ja ? '追加：' : 'Added:'}>{row.after}</ChangedText>
      </>
    ) },
  ];
  return (
    <Block title="Changed text" id="changed-text" group="Text and values" note="A line through the old text and two lines under the new. The cells also carry spoken labels.">
      <div className="wb-surface" data-testid="changed-text" style={{ maxInlineSize: '20rem' }}>
        <div className="wb-row">
          {ja
            ? <span>試験場所は<ChangedText change="removed">東口</ChangedText> <ChangedText change="added">西口</ChangedText>です。</span>
            : <span>The test starts at the <ChangedText change="removed">east</ChangedText> <ChangedText change="added">west</ChangedText> gate.</span>}
        </div>
        <Table label={ja ? '試験の変更' : 'Test changes'} rows={edits} columns={columns} getRowId={(row) => row.id}
          selected={selected} onSelect={setSelected} />
      </div>
    </Block>
  );
}
