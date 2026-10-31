import { useState, type ReactNode } from 'react';
import { Crosshair, Pause, Play, RotateCcw, Square, Video } from 'lucide-react';
import {
  Button,
  Checkbox,
  Field,
  ListBox,
  ProgressBar,
  PropertyGrid,
  PropertyRow,
  SegmentedControl,
  Status,
  Steps,
  Tabs,
  TimeSeriesChart,
  type ButtonVariant,
  type ChartCursor,
} from '@datum-ui/react';
import { fmt, formatClock, signals } from '../lib/parts';

const STATES = ['default', 'hover', 'pressed', 'focus', 'disabled'] as const;
type State = (typeof STATES)[number];

/** One matrix cell: forces a pseudo-state on its contents for display. */
function Cell({ state, children }: { state: State; children: ReactNode }) {
  const force = state === 'hover' ? 'hover' : state === 'pressed' ? 'hover active' : state === 'focus' ? 'focus' : undefined;
  return <div data-force={force}>{children}</div>;
}

function Matrix({ rows, cols = STATES }: { rows: Array<[string, (state: State) => ReactNode]>; cols?: readonly State[] }) {
  return (
    <div className="wb-surface wb-matrix" style={{ ['--cols' as string]: cols.length }}>
      <span />
      {cols.map((c) => (
        <span key={c} className="wb-matrix-head">{c}</span>
      ))}
      {rows.map(([name, render]) => (
        <Row key={name} name={name} render={render} cols={cols} />
      ))}
    </div>
  );
}

function Row({ name, render, cols }: { name: string; render: (s: State) => ReactNode; cols: readonly State[] }) {
  return (
    <>
      <span className="wb-matrix-head">{name}</span>
      {cols.map((c) => (
        <Cell key={c} state={c}>{render(c)}</Cell>
      ))}
    </>
  );
}

function Block({ title, children, note }: { title: string; children: ReactNode; note?: ReactNode }) {
  return (
    <section className="wb-block">
      <h2>{title}</h2>
      {note ? <p>{note}</p> : null}
      {children}
    </section>
  );
}

function Example({ caption, children, force }: { caption: string; children: ReactNode; force?: string }) {
  return (
    <div className="wb-example" data-force={force}>
      <span className="wb-matrix-head">{caption}</span>
      {children}
    </div>
  );
}

// A recorded, paused 20 s window, so the chart states are still enough to compare.
const recorded = Array.from({ length: 601 }, (_, i) => {
  const t = 4 + i / 30;
  return { t, values: [signals.egoSpeed(t), signals.targetSpeed(t)] };
});
const recordedAcceleration = recorded.map(({ t }) => ({ t, values: [signals.acceleration(t)] }));
const speedSeries = [{ label: 'Ego' }, { label: 'Target 1' }];
const chart = { window: 20, height: '5rem', formatTime: (t: number) => formatClock(t) };
const PINNED: ChartCursor = { at: 'window', fraction: 0.62 };

/** Shows the cursor at rest, and still answers the keyboard and pointer. */
function InspectingChart({ children }: { children: (cursor: ChartCursor, onChange: (c: ChartCursor | null) => void) => ReactNode }) {
  const [cursor, setCursor] = useState<ChartCursor>(PINNED);
  return <>{children(cursor, (next) => setCursor(next ?? PINNED))}</>;
}

export function ComponentsPage() {
  const [camera, setCamera] = useState<'chase' | 'cockpit' | 'free'>('chase');
  const [entity, setEntity] = useState<string | null>('ego');
  const [toggle, setToggle] = useState(true);

  const variants: ButtonVariant[] = ['secondary', 'primary', 'ghost', 'danger'];
  return (
    <div className="wb-page">
      <header>
        <h1 className="datum-heading">Components</h1>
        <p>Every component in every documented state. Switch theme, density and copy language in the top bar.</p>
      </header>

      <Block title="Button" note="One primary action per region. Danger is outlined: status colours are not validated as fills. Toggles use the selected treatment, not the action fill.">
        <Matrix
          rows={[
            ...variants.map((v): [string, (s: State) => ReactNode] => [
              v,
              (s) => (
                <Button variant={v} disabled={s === 'disabled'} icon={v === 'primary' ? <Play /> : undefined}>
                  {v === 'danger' ? 'Delete road' : v === 'primary' ? 'Run' : 'Apply'}
                </Button>
              ),
            ]),
            ['toggle on', (s) => <Button pressed disabled={s === 'disabled'}>Snap</Button>],
            ['icon only', (s) => <Button variant="ghost" iconOnly icon={<Crosshair />} aria-label="Recenter" disabled={s === 'disabled'} />],
          ]}
        />
        <div className="wb-surface wb-row">
          <Button loading>Saving</Button>
          <Button unavailable title="Connect a runtime first">Run on device</Button>
          <Button pressed={toggle} onClick={() => setToggle(!toggle)}>Toggle: {toggle ? 'on' : 'off'}</Button>
          <span className="datum-meta">Loading · aria-disabled (still focusable) · live toggle</span>
        </div>
      </Block>

      <Block title="Field" note="The unit sits inside the boundary and is announced with the value. Errors carry a text prefix, never colour alone.">
        <Matrix
          cols={['default', 'hover', 'focus', 'disabled']}
          rows={[
            ['text', (s) => <Field label="Name" defaultValue="Ego" disabled={s === 'disabled'} />],
            ['quantity', (s) => <Field label="Lane width" unit="m" numeric defaultValue="3.50" disabled={s === 'disabled'} />],
            ['invalid', (s) => <Field label="Lane width" unit="m" numeric defaultValue="1.20" error="Minimum 2.50 m" disabled={s === 'disabled'} />],
            ['hint', (s) => <Field label="Target speed" unit="km/h" numeric defaultValue="50" hint="Speed limit 60 km/h" disabled={s === 'disabled'} />],
          ]}
        />
      </Block>

      <Block title="Checkbox">
        <Matrix
          cols={['default', 'hover', 'focus', 'disabled']}
          rows={[
            ['unchecked', (s) => <Checkbox label="Show lanes" disabled={s === 'disabled'} />],
            ['checked', (s) => <Checkbox label="Show lanes" defaultChecked disabled={s === 'disabled'} />],
            ['mixed', (s) => <Checkbox label="All layers" indeterminate disabled={s === 'disabled'} />],
          ]}
        />
      </Block>

      <Block title="Segmented selector" note="Mutually exclusive modes. Native radios: arrow keys move the selection. Recenter is an action, so it is a button beside the group, not a segment.">
        <div className="wb-surface wb-row">
          <SegmentedControl legend="Camera" value={camera} onChange={setCamera}
            options={[
              { value: 'chase', label: 'Chase', icon: <Video /> },
              { value: 'cockpit', label: 'Cockpit' },
              { value: 'free', label: 'Free' },
            ]} />
          <Button variant="ghost" icon={<Crosshair />}>Recenter</Button>
          <SegmentedControl legend="Units" value="metric" onChange={() => {}}
            options={[{ value: 'metric', label: 'Metric' }, { value: 'imperial', label: 'Imperial', disabled: true }]} />
          <div data-force="focus">
            <SegmentedControl legend="Forced focus" value="a" onChange={() => {}}
              options={[{ value: 'a', label: 'Focus' }, { value: 'b', label: 'shown' }]} />
          </div>
        </div>
      </Block>

      <Block title="Tabs" note="Arrow keys move and select; one Tab stop. Selected tab shares the segmented control's block-end indicator edge.">
        <div className="wb-surface">
          <Tabs label="Bottom dock"
            items={[
              { value: 'diag', label: 'Diagnostics', panel: <p style={{ padding: 16, margin: 0 }}>Diagnostics panel</p> },
              { value: 'events', label: 'Events', panel: <p style={{ padding: 16, margin: 0 }}>Events panel</p> },
              { value: 'timeline', label: 'Timeline', panel: <p style={{ padding: 16, margin: 0 }}>Timeline panel</p> },
              { value: 'perf', label: 'Profiler', disabled: true, panel: null },
            ]} />
        </div>
      </Block>

      <Block title="List" note="Selection marks the inline-start edge (the list family's edge).">
        <div className="wb-surface" style={{ maxInlineSize: '20rem' }}>
          <ListBox label="Entities" value={entity} onChange={setEntity}
            items={[
              { value: 'ego', label: 'Ego', meta: 'vehicle' },
              { value: 't1', label: 'Target 1', meta: 'vehicle' },
              { value: 't1-route', label: 'Route', meta: 'trajectory', level: 2 },
              { value: 'ped', label: 'Pedestrian 3', meta: 'person' },
              { value: 'locked', label: 'Signal group (locked)', meta: 'signal', disabled: true },
            ]} />
        </div>
      </Block>

      <Block title="Status" note="Shape plus text, so status survives greyscale and forced colours. The brand accent is never used to mean healthy.">
        <div className="wb-surface wb-row">
          <Status>Idle</Status>
          <Status tone="success">Map validated</Status>
          <Status tone="warning">2 warnings</Status>
          <Status tone="error">Runtime disconnected</Status>
          <Status tone="info">Tiles loading</Status>
        </div>
      </Block>

      <Block title="Progress bar" note="The value is always text as well as a fill, so the track can stay quiet. Indeterminate travels (it stops with reduced motion) and still says what it is doing. Failed keeps the bar where it stopped, in the error colour, with a text-prefixed reason.">
        <div className="wb-surface wb-examples">
          <Example caption="started"><ProgressBar label="Loading road network" value={0} detail="Step 1 of 5 · road_0412.xodr" /></Example>
          <Example caption="partway"><ProgressBar label="Loading road network" value={45} detail="Step 3 of 5 · road_0412.xodr" /></Example>
          <Example caption="complete"><ProgressBar label="Loading road network" value={100} detail="Done" /></Example>
          <Example caption="steps as value"><ProgressBar label="Importing scenario" value={2} maxValue={5} valueLabel="2 of 5" /></Example>
          <Example caption="indeterminate"><ProgressBar label="Connecting to runtime" indeterminate detail="Waiting for port 7400" /></Example>
          <Example caption="failed"><ProgressBar label="Connecting to runtime" value={28} tone="error" detail="Error: Runtime did not answer within 10 s." /></Example>
          <Example caption="inline (status bar)"><ProgressBar inline label="Tiles" value={182} maxValue={240} valueLabel="182 of 240" /></Example>
          <Example caption="inline indeterminate"><ProgressBar inline label="Tiles" indeterminate /></Example>
        </div>
      </Block>

      <Block title="Steps" note="Stages of a long operation, each with its state as shape plus word. The current or failed step carries aria-current. Step names may wrap; state words do not.">
        <div className="wb-surface wb-examples">
          <Example caption="running">
            <Steps aria-label="Import" steps={[
              { label: 'Read file', state: 'done' },
              { label: 'Validate geometry against OpenDRIVE 1.8', state: 'current' },
              { label: 'Write map', state: 'waiting' },
            ]} />
          </Example>
          <Example caption="failed">
            <Steps aria-label="Import" steps={[
              { label: 'Read file', state: 'done' },
              { label: 'Validate geometry against OpenDRIVE 1.8', state: 'failed' },
              { label: 'Write map', state: 'skipped' },
            ]} />
          </Example>
          <Example caption="complete">
            <Steps aria-label="Import" steps={[
              { label: 'Read file', state: 'done' },
              { label: 'Validate geometry against OpenDRIVE 1.8', state: 'done' },
              { label: 'Write map', state: 'done' },
            ]} />
          </Example>
        </div>
      </Block>

      <Block title="Time-series chart" note="Live telemetry plots: 2px lines, hairline grid, an end dot on the latest value. Values sit in the header in text colours; the series colour is only on the line key. At most three series per plot. The plot is a slider over time: focus it and use the arrow keys, Home and End to inspect; Escape leaves.">
        <div className="wb-surface wb-examples">
          <Example caption="two series + reference">
            <TimeSeriesChart {...chart} title="Velocity" unit="km/h" series={speedSeries} initialSamples={recorded} references={[{ value: 50, label: 'Limit 50' }]} />
          </Example>
          <Example caption="inspecting (cursor)">
            <InspectingChart>
              {(cursor, onChange) => (
                <TimeSeriesChart {...chart} title="Velocity" unit="km/h" series={speedSeries} initialSamples={recorded} references={[{ value: 50, label: 'Limit 50' }]} cursor={cursor} onCursorChange={onChange} />
              )}
            </InspectingChart>
          </Example>
          <Example caption="one series, zero line" force="focus">
            <TimeSeriesChart {...chart} title="Acceleration" unit="m/s²" series={[{ label: 'Ego' }]} initialSamples={recordedAcceleration} includeZero formatValue={(v) => fmt(v, 2)} />
          </Example>
          <Example caption="empty">
            <TimeSeriesChart {...chart} title="Lateral offset" unit="m" series={[{ label: 'Ego' }]} />
          </Example>
        </div>
      </Block>

      <Block title="Property grid" note="Shared label | value | unit columns. Values right-align with tabular digits; minus is U+2212; a missing value is an explicit dash.">
        <div className="wb-surface" style={{ padding: 'var(--datum-space-12)', maxInlineSize: '24rem' }}>
          <PropertyGrid>
            <PropertyRow label="Road" value="road_0412" mono />
            <PropertyRow label="s" value="1 204.375" unit="m" />
            <PropertyRow label="t offset" value="−1.250" unit="m" />
            <PropertyRow label="Heading" value="87.5" unit="°" />
            <PropertyRow label="Elevation" unit="m" />
            <PropertyRow label="Lane width">
              <Field label="Lane width" hideLabel unit="m" numeric defaultValue="3.50" />
            </PropertyRow>
          </PropertyGrid>
        </div>
      </Block>

      <Block title="Icons in context" note="Placeholder set (Lucide, 1.5px stroke at 16px) until an icon construction is decided — see docs/decisions.">
        <div className="wb-surface wb-row">
          <Button variant="ghost" iconOnly icon={<Play />} aria-label="Play" />
          <Button variant="ghost" iconOnly icon={<Pause />} aria-label="Pause" />
          <Button variant="ghost" iconOnly icon={<Square fill="currentColor" />} aria-label="Stop" />
          <Button variant="ghost" iconOnly icon={<RotateCcw />} aria-label="Restart" />
        </div>
      </Block>
    </div>
  );
}
