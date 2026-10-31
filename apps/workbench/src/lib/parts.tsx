// Product-shaped compositions shared by the Compositions page and the screen
// mock-ups. Each is built only from @datum-ui/react parts — if one needs a
// one-off style, that is a sign a component is missing.
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Crosshair, Pause, Play, RotateCcw, Square } from 'lucide-react';
import {
  Button,
  ChartGroup,
  Checkbox,
  Field,
  Panel,
  ProgressBar,
  PropertyGrid,
  PropertyRow,
  Section,
  SegmentedControl,
  Steps,
  Tabs,
  TimeSeriesChart,
  Toolbar,
  ToolbarGroup,
  type StepState,
} from '@datum-ui/react';
import { useCopy } from './copy';

/** Format with a real minus sign and fixed decimals, so values never jump in width. */
export function fmt(value: number, decimals: number) {
  const text = Math.abs(value).toFixed(decimals);
  const [int = '0', frac] = text.split('.');
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return `${value < 0 ? '−' : ''}${grouped}${frac ? `.${frac}` : ''}`;
}

export function formatClock(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${String(m).padStart(2, '0')}:${s.toFixed(2).padStart(5, '0')}`;
}

/** A simulated clock that only runs while `playing`. */
export function useSimClock(playing: boolean, rate: number) {
  // Start well into the run, so a 20 s telemetry window opens full.
  const [t, setT] = useState(32.4);
  const last = useRef<number | null>(null);
  useEffect(() => {
    if (!playing) {
      last.current = null;
      return;
    }
    let frame = 0;
    const tick = (now: number) => {
      if (last.current !== null) setT((v) => v + ((now - last.current!) / 1000) * rate);
      last.current = now;
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, rate]);
  return [t, setT] as const;
}

/* --- Shared simulation clock ----------------------------------------------
 * One clock per screen, so the playback strip drives everything that shows
 * simulation state: telemetry values and charts. Without a provider, each
 * part runs its own clock. */

type Rate = '0.5' | '1' | '2' | '4';

interface Sim {
  t: number;
  playing: boolean;
  rate: Rate;
  setPlaying: (playing: boolean) => void;
  setRate: (rate: Rate) => void;
  seek: (t: number) => void;
}

const SimContext = createContext<Sim | null>(null);

function useLocalSim(initiallyPlaying: boolean, active: boolean): Sim {
  const [playing, setPlaying] = useState(initiallyPlaying);
  const [rate, setRate] = useState<Rate>('1');
  const [t, seek] = useSimClock(active && playing, Number(rate));
  return { t, playing, rate, setPlaying, setRate, seek };
}

export function SimProvider({ playing = false, children }: { playing?: boolean; children: ReactNode }) {
  const sim = useLocalSim(playing, true);
  // The setters are stable, so the value only changes with time, state or rate.
  const value = useMemo(() => sim, [sim.t, sim.playing, sim.rate]);
  return <SimContext.Provider value={value}>{children}</SimContext.Provider>;
}

/** The screen's clock, or a private one that starts `playing`. */
export function useSim(playing = true): Sim {
  const shared = useContext(SimContext);
  const local = useLocalSim(playing, shared === null);
  return shared ?? local;
}

/** Mock ego and lead-vehicle signals: smooth motion with a little sensor noise. */
export const signals = {
  egoSpeed: (t: number) => 42 + Math.sin(t * 0.7) * 9.3 + Math.sin(t * 7.3) * 0.25,
  targetSpeed: (t: number) => 46 + Math.sin(t * 0.31 + 1) * 4.5,
  acceleration: (t: number) => Math.cos(t * 0.7) * 1.81 + Math.sin(t * 5.1) * 0.06,
  heading: (t: number) => (87.5 + Math.sin(t * 0.2) * 14 + 360) % 360,
  s: (t: number) => 1204.375 + t * 11.7,
  lateral: (t: number) => -1.25 + Math.sin(t) * 0.08 + Math.sin(t * 3.7) * 0.01,
};

/**
 * Playback: state, simulation time, speed and the actions that affect them,
 * consolidated in one strip (DESIGN-SPEC §5). Stop/Restart say what they act on.
 */
export function PlaybackStrip() {
  const c = useCopy();
  const { t, playing, rate, setPlaying, setRate, seek } = useSim(false);
  return (
    <Toolbar label={c.scenario}>
      <ToolbarGroup aria-label={c.scenario}>
        <Button variant={playing ? 'secondary' : 'primary'} icon={playing ? <Pause /> : <Play />} onClick={() => setPlaying(!playing)}>
          {playing ? c.pause : c.play}
        </Button>
        <Button variant="ghost" icon={<Square fill="currentColor" />} onClick={() => { setPlaying(false); seek(0); }}>{c.stopScenario}</Button>
        <Button variant="ghost" iconOnly icon={<RotateCcw />} aria-label={c.restartScenario} title={c.restartScenario} onClick={() => seek(0)} />
      </ToolbarGroup>
      <ToolbarGroup>
        <span className="datum-toolbar-label">{c.simTime}</span>
        {/* Fixed-width readout: tabular digits + reserved width, so it never jitters. */}
        <output className="datum-mono" aria-live="off" style={{ minInlineSize: '9ch', textAlign: 'end' }}>
          {formatClock(t)}
        </output>
      </ToolbarGroup>
      <ToolbarGroup>
        <span className="datum-toolbar-label" aria-hidden="true">{c.speed}</span>
        <SegmentedControl legend={c.speed} value={rate} onChange={setRate}
          options={[{ value: '0.5', label: '½×' }, { value: '1', label: '1×' }, { value: '2', label: '2×' }, { value: '4', label: '4×' }]} />
      </ToolbarGroup>
    </Toolbar>
  );
}

/** Camera modes are exclusive (segmented); Recenter is an action beside them. */
export function CameraControls() {
  const c = useCopy();
  const [mode, setMode] = useState<'chase' | 'cockpit' | 'free'>('chase');
  return (
    <div style={{ display: 'flex', gap: 'var(--datum-space-4)', alignItems: 'center' }}>
      <SegmentedControl legend={c.camera} value={mode} onChange={setMode}
        options={[{ value: 'chase', label: c.chase }, { value: 'cockpit', label: c.cockpit }, { value: 'free', label: c.free }]} />
      <Button iconOnly icon={<Crosshair />} aria-label={c.recenter} title={c.recenter} />
    </div>
  );
}

/** Live telemetry: values update every frame but columns never move. */
export function Telemetry() {
  const c = useCopy();
  const { t } = useSim();
  return (
    <PropertyGrid>
      <PropertyRow label={c.velocity} value={fmt(signals.egoSpeed(t), 1)} unit="km/h" />
      <PropertyRow label={c.acceleration} value={fmt(signals.acceleration(t), 2)} unit="m/s²" />
      <PropertyRow label={c.heading} value={fmt(signals.heading(t), 1)} unit="°" />
      <PropertyRow label="s" value={fmt(signals.s(t), 3)} unit="m" />
      <PropertyRow label="t" value={fmt(signals.lateral(t), 3)} unit="m" />
      <PropertyRow label={c.lane} value="−1" />
    </PropertyGrid>
  );
}

const WINDOW = 20;

/** The window before `t`, so charts open with context instead of empty. */
function history(t: number, read: (t: number) => number[]) {
  const samples = [];
  for (let u = Math.max(0, t - WINDOW); u < t; u += 1 / 30) samples.push({ t: u, values: read(u) });
  return samples;
}

const speedOf = (t: number) => [signals.egoSpeed(t), signals.targetSpeed(t)];
const accelerationOf = (t: number) => [signals.acceleration(t)];
const lateralOf = (t: number) => [signals.lateral(t)];

/**
 * Real-time telemetry plots: small multiples on one time axis, never a second
 * y-axis. Velocity compares ego with the lead vehicle against the limit.
 * Hovering or arrow-keying any plot inspects the same moment in all of them.
 */
export function TelemetryCharts({ layout = 'stack', height = '5.5rem' }: { layout?: 'stack' | 'row'; height?: string }) {
  const c = useCopy();
  const { t } = useSim();
  // History is read once, on mount; after that the charts receive live samples.
  const [initial] = useState(() => ({ speed: history(t, speedOf), acceleration: history(t, accelerationOf), lateral: history(t, lateralOf) }));
  // Stacked charts share the bottom chart's time labels; side by side, each needs its own.
  const ownAxis = layout === 'row';
  const common = { window: WINDOW, height, formatTime: formatClock, emptyLabel: c.waitingForData };
  return (
    <ChartGroup layout={layout}>
      <TimeSeriesChart {...common} title={c.velocity} unit="km/h"
        series={[{ label: c.ego }, { label: c.target1 }]}
        sample={{ t, values: speedOf(t) }} initialSamples={initial.speed}
        references={[{ value: 50, label: `${c.speedLimit} 50` }]}
        formatValue={(v) => fmt(v, 1)} timeAxis={ownAxis} />
      <TimeSeriesChart {...common} title={c.acceleration} unit="m/s²"
        series={[{ label: c.ego }]} includeZero
        sample={{ t, values: accelerationOf(t) }} initialSamples={initial.acceleration}
        formatValue={(v) => fmt(v, 2)} timeAxis={ownAxis} />
      <TimeSeriesChart {...common} title={c.lateralOffset} unit="m"
        series={[{ label: c.ego }]}
        sample={{ t, values: lateralOf(t) }} initialSamples={initial.lateral}
        formatValue={(v) => fmt(v, 3)} />
    </ChartGroup>
  );
}

/* --- Startup ---------------------------------------------------------------- */

/**
 * Simulation Studio starting up: overall progress, the step it is on, and each
 * step's state in text. The running variant loops so the motion can be seen;
 * `failed` stops at the runtime connection and offers a way forward.
 */
export function StartupPanel({ failed = false }: { failed?: boolean }) {
  const c = useCopy();
  const total = c.steps.length;
  const [progress, setProgress] = useState(failed ? 1.4 : 0);

  useEffect(() => {
    if (failed) {
      setProgress(1.4);
      return;
    }
    let frame = 0;
    let last: number | null = null;
    const tick = (now: number) => {
      const dt = last === null ? 0 : (now - last) / 1000;
      last = now;
      // About 1.7 s per step; hold "done" for a moment, then start again.
      setProgress((p) => (p >= total + 1 ? 0 : p + dt * 0.6));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [failed, total]);

  const reached = Math.min(total, progress);
  const finished = reached >= total;
  const current = Math.min(total - 1, Math.floor(reached));
  const state = (i: number): StepState => {
    if (finished || i < current) return 'done';
    if (i > current) return failed ? 'skipped' : 'waiting';
    return failed ? 'failed' : 'current';
  };
  const stateLabel: Record<StepState, string> = { done: c.done, current: c.inProgress, waiting: c.waiting, failed: c.failed, skipped: c.notRun };
  const step = c.steps[current] ?? '';

  return (
    <Panel title="Simulation Studio" level={2}>
      <div style={{ display: 'grid', gap: 'var(--datum-space-16)', padding: 'var(--datum-space-16)' }}>
        <p className="datum-meta" style={{ margin: 0 }}>{c.project} · v0.9.2</p>
        {/* Whole 5% steps: a progress bar that changes many times a second makes NVDA beep. */}
        <ProgressBar label={failed ? c.startFailed : c.starting} value={Math.floor((reached / total) * 20) * 5}
          tone={failed ? 'error' : undefined}
          detail={failed ? `${c.error}: ${c.runtimeFailed}` : finished ? c.done : `${c.stepOf(current + 1, total)} · ${step}`} />
        <Steps aria-label={c.starting} stateLabels={stateLabel} steps={c.steps.map((label, i) => ({ label, state: state(i) }))} />
        {failed ? (
          <div style={{ display: 'flex', gap: 'var(--datum-space-8)', justifyContent: 'flex-end' }}>
            <Button>{c.openLog}</Button>
            <Button variant="primary">{c.retry}</Button>
          </div>
        ) : null}
        {/* Step changes are announced politely; the percentage is not, it changes too often.
            The region must be mounted before its text changes, or nothing is announced. */}
        <p role="status" className="datum-visually-hidden">
          {failed ? `${c.startFailed}. ${step}: ${c.runtimeFailed}` : finished ? c.done : step}
        </p>
      </div>
    </Panel>
  );
}

/** Inspector: tabs × collapsible sections × property rows × fields, in one docked panel. */
export function Inspector() {
  const c = useCopy();
  const [controller, setController] = useState<'default' | 'external' | 'none'>('default');
  return (
    <Panel title={`${c.inspector} · ${c.ego}`} level={2} actions={<Button variant="ghost" iconOnly icon={<Crosshair />} aria-label={c.recenter} />}>
      <Tabs label={c.inspector}
        items={[
          {
            value: 'props', label: c.properties, panel: (
              <>
                <Section title={c.position}>
                  <PropertyGrid>
                    <PropertyRow label="Road" value="road_0412" mono />
                    <PropertyRow label={c.lane} value="−1" />
                    <PropertyRow label="s"><Field label="s" hideLabel unit="m" numeric defaultValue="1204.375" /></PropertyRow>
                    <PropertyRow label="t"><Field label="t" hideLabel unit="m" numeric defaultValue="-1.250" /></PropertyRow>
                    <PropertyRow label={c.heading}><Field label={c.heading} hideLabel unit="°" numeric defaultValue="87.5" /></PropertyRow>
                  </PropertyGrid>
                </Section>
                <Section title={c.behaviour}>
                  <PropertyGrid>
                    <PropertyRow label={c.targetSpeed}>
                      <Field label={c.targetSpeed} hideLabel unit="km/h" numeric defaultValue="50" />
                    </PropertyRow>
                    <PropertyRow label={c.laneWidth}>
                      <Field label={c.laneWidth} hideLabel unit="m" numeric defaultValue="1.20" error="≥ 2.50 m" errorLabel={c.error} />
                    </PropertyRow>
                    <PropertyRow label={c.controller}>
                      <SegmentedControl legend={c.controller} value={controller} onChange={setController}
                        options={[{ value: 'default', label: 'Default' }, { value: 'external', label: 'External' }, { value: 'none', label: 'None' }]} />
                    </PropertyRow>
                  </PropertyGrid>
                  <Checkbox label={c.showHidden} />
                </Section>
                <Section title={c.telemetry} defaultOpen={false}>
                  <Telemetry />
                </Section>
              </>
            ),
          },
          { value: 'events', label: c.events, panel: <p className="datum-meta" style={{ padding: 12, margin: 0 }}>No events bound to this entity.</p> },
        ]} />
      <div style={{ display: 'flex', gap: 'var(--datum-space-8)', justifyContent: 'flex-end', padding: 'var(--datum-space-12)' }}>
        <Button>{c.reset}</Button>
        <Button variant="primary">{c.apply}</Button>
      </div>
    </Panel>
  );
}
