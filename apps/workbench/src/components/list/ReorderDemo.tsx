import { useState } from 'react';
import { ReorderableList } from '@assurance-forge/datum-react';
import { useCopy } from '../../lib/copy';

const STEPS = [
  { value: 'start', en: 'Start', ja: '開始', detail: '0 m', fixed: true },
  { value: 'gate', en: 'East gate', ja: '東口', detail: '120 m' },
  { value: 'bridge', en: 'Bridge', ja: '橋', detail: '240 m' },
  { value: 'park', en: 'Park', ja: '公園', detail: '360 m' },
];

/** The product owns the order. The first waypoint stays put. */
export function ReorderDemo() {
  const ja = useCopy().lang.locale === 'ja';
  const [steps, setSteps] = useState(STEPS);
  const [value, setValue] = useState('bridge');
  return (
    <div className="wb-surface" style={{ maxInlineSize: '20rem' }} data-reorder-demo="">
      <ReorderableList label={ja ? '経由地' : 'Waypoints'} value={value} onChange={setValue}
        items={steps.map((step) => ({
          value: step.value, label: ja ? step.ja : step.en, fixed: step.fixed,
          description: step.fixed ? (ja ? '位置固定' : 'Fixed position') : (ja ? '経由地' : 'Waypoint'), meta: step.detail,
        }))}
        moveUpLabel={ja ? '上に移動' : 'Move up'} moveDownLabel={ja ? '下に移動' : 'Move down'}
        positionLabel={ja ? (position, count) => `${count} 件中 ${position} 件目` : undefined}
        onMove={(id, to) => {
          const next = steps.filter((step) => step.value !== id);
          next.splice(to, 0, steps.find((step) => step.value === id)!);
          setSteps(next);
        }} />
    </div>
  );
}
