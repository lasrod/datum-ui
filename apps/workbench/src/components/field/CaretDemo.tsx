import { useState } from 'react';
import { Field } from '@assurance-forge/datum-react';
import { useCopy } from '../../lib/copy';

export function CaretDemo() {
  const ja = useCopy().lang.locale === 'ja';
  const [value, setValue] = useState('');
  return (
    <div className="wb-surface" data-caret-demo="" style={{ maxInlineSize: '22rem', padding: 'var(--datum-space-12)' }}>
      <Field multiline rows={3} maxRows={3} label={ja ? '試験記録' : 'Test notes'}
        hint={ja ? '[ を入力して測定地点を選択します。' : 'Type [ to insert a measurement point.'}
        value={value} onChange={(event) => setValue(event.target.value)}
        suggestions={{
          trigger: '[',
          items: [
            { label: ja ? '東口' : 'East gate', text: '[P1]' },
            { label: ja ? '橋' : 'Bridge', text: '[P2]' },
            { label: ja ? '公園' : 'Park', text: '[P3]' },
          ],
          countLabel: ja ? (n) => `${n} 件` : undefined,
        }} />
    </div>
  );
}
