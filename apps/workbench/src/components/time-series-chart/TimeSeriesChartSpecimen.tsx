import { useState, type ReactNode } from 'react';
import { ChartGroup, TimeSeriesChart, type ChartCursor } from '@assurance-forge/datum-react';
import { fmt, formatClock } from '../../lib/parts';
import { recording } from '../../lib/recording';
import { Block, Example } from '../../lib/specimen';

// A recorded, paused 20 s window, so the chart states are still enough to compare.
const recorded = Array.from({ length: 601 }, (_, i) => {
  const t = 4 + i / 30;
  return { t, values: [recording.egoSpeed(t), recording.target1Speed(t)] };
});
const recordedAcceleration = recorded.map(({ t }) => ({ t, values: [recording.acceleration(t)] }));
const speedSeries = [{ label: 'Ego' }, { label: 'Target 1' }];
const chart = { window: 20, height: '5rem', formatTime: (t: number) => formatClock(t) };
const PINNED: ChartCursor = { at: 'window', fraction: 0.62 };

/** Shows the cursor at rest, and still answers the keyboard and pointer. */
function InspectingChart({ children }: { children: (cursor: ChartCursor, onChange: (c: ChartCursor | null) => void) => ReactNode }) {
  const [cursor, setCursor] = useState<ChartCursor>(PINNED);
  return <>{children(cursor, (next) => setCursor(next ?? PINNED))}</>;
}

/** The Time-series chart block on the Components page. */
export function TimeSeriesChartSpecimen() {
  return (
    <Block title="Time-series chart" id="time-series-chart" group="Status and data" note="Live telemetry plots: thin lines, hairline grid, an end mark on the latest value. Values sit in the header in text colours; the series colour is only on the key. At most three series per plot. The plot is a slider over time: focus it and use the arrow keys, Home and End to inspect; Escape leaves.">
      <div className="wb-surface wb-examples">
        <Example caption="two series + reference">
          <TimeSeriesChart {...chart} title="Velocity" unit="km/h" series={speedSeries} initialSamples={recorded} references={[{ value: 60, label: 'Speed limit', kind: 'limit', displayValue: '60' }, { value: 50, label: 'Set speed', kind: 'target', displayValue: '50' }]} />
        </Example>
        <Example caption="inspecting (cursor)">
          <InspectingChart>
            {(cursor, onChange) => (
              <TimeSeriesChart {...chart} title="Velocity" unit="km/h" series={speedSeries} initialSamples={recorded} references={[{ value: 60, label: 'Speed limit', kind: 'limit', displayValue: '60' }, { value: 50, label: 'Set speed', kind: 'target', displayValue: '50' }]} cursor={cursor} onCursorChange={onChange} />
            )}
          </InspectingChart>
        </Example>
        <Example caption="compact header">
          <ChartGroup fill>
            <TimeSeriesChart {...chart} title="Speed" unit="km/h" series={speedSeries} initialSamples={recorded} references={[{ value: 60, label: 'Speed limit', kind: 'limit', displayValue: '60' }]} />
          </ChartGroup>
        </Example>
        <Example caption="one series, zero line" force="focus">
          <TimeSeriesChart {...chart} title="Acceleration" unit="m/s²" series={[{ label: 'Ego' }]} initialSamples={recordedAcceleration} includeZero formatValue={(v) => fmt(v, 2)} />
        </Example>
        <Example caption="empty">
          <TimeSeriesChart {...chart} title="Lateral offset" unit="m" series={[{ label: 'Ego' }]} />
        </Example>
      </div>
    </Block>
  );
}
