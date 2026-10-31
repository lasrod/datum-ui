// Product-shaped compositions shared by the Compositions page and the screen
// mock-ups. Each is built only from @datum-ui/react parts — if one needs a
// one-off style, that is a sign a component is missing.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { CircleStop, Crosshair, Pause, Play, RotateCcw } from 'lucide-react';
import {
  Button,
  ChartGroup,
  Panel,
  ProgressBar,
  PropertyGrid,
  PropertyRow,
  SegmentedControl,
  Steps,
  TimeSeriesChart,
  Toolbar,
  ToolbarGroup,
  Tooltip,
  type StepState,
} from '@datum-ui/react';
import { formatNumber } from '@datum-ui/quantity';
import { useCopy } from './copy';
import { FIELDS, SCENE, type Scene } from './studioModel';
import { laneOf, runState, RUN_LENGTH, telemetry } from './studioRun';

/** The one display format: a real minus sign and fixed decimals, so values never jump in width. */
export const fmt = formatNumber;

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
      if (last.current !== null) setT((v) => Math.min(RUN_LENGTH, v + ((now - last.current!) / 1000) * rate));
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
  /** Counts seeks: a jump in time means history must be read again. */
  revision: number;
}

const SimContext = createContext<Sim | null>(null);

function useLocalSim(initiallyPlaying: boolean, active: boolean): Sim {
  const [playing, setPlaying] = useState(initiallyPlaying);
  const [rate, setRate] = useState<Rate>('1');
  const [t, setT] = useSimClock(active && playing, Number(rate));
  const [revision, setRevision] = useState(0);
  const seek = useCallback((next: number) => {
    setT(Math.max(0, Math.min(RUN_LENGTH, next)));
    setRevision((n) => n + 1);
  }, [setT]);
  // The run ends: the clock holds there, and the state word says so.
  useEffect(() => {
    if (t >= RUN_LENGTH) setPlaying(false);
  }, [t]);
  return { t, playing, rate, setPlaying, setRate, seek, revision };
}

export function SimProvider({ playing = false, children }: { playing?: boolean; children: ReactNode }) {
  const sim = useLocalSim(playing, true);
  // The setters are stable, so the value only changes with time, state or rate.
  const value = useMemo(() => sim, [sim.t, sim.playing, sim.rate, sim.revision]);
  return <SimContext.Provider value={value}>{children}</SimContext.Provider>;
}

/** The screen's clock, or a private one that starts `playing`. */
export function useSim(playing = true): Sim {
  const shared = useContext(SimContext);
  const local = useLocalSim(playing, shared === null);
  return shared ?? local;
}

/**
 * Playback: state, simulation time, speed and the actions that affect them,
 * consolidated in one strip (DESIGN-SPEC §5). Stop/Restart say what they act on.
 */
export function PlaybackStrip() {
  const c = useCopy();
  const { t, playing, rate, setPlaying, setRate, seek } = useSim(false);
  const state = playing ? c.running : t === 0 ? c.stopped : c.paused;
  return (
    <Toolbar label={c.scenarioToolbar}>
      <ToolbarGroup aria-label={c.scenarioToolbar}>
        {/* Secondary: playback is not this screen's commit action. A primary fill here
            would compete with Apply, the one action that changes the scene. */}
        <Button icon={playing ? <Pause /> : <Play />} onClick={() => {
          if (!playing && t >= RUN_LENGTH) seek(0);
          setPlaying(!playing);
        }}>
          {playing ? c.pause : c.play}
        </Button>
        {/* Stop parks at the start; Restart runs from the start. */}
        <Button variant="ghost" icon={<CircleStop />} onClick={() => { setPlaying(false); seek(0); }}>{c.stopScenario}</Button>
        <Tooltip text={c.restartScenario}>
          <Button variant="ghost" iconOnly icon={<RotateCcw />} aria-label={c.restartScenario} onClick={() => { seek(0); setPlaying(true); }} />
        </Tooltip>
      </ToolbarGroup>
      <ToolbarGroup>
        {/* A word alone: the neutral status square would read as a stop symbol here. */}
        <span className="scr-playback-state"><span className="datum-visually-hidden">{c.playback}: </span>{state}</span>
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

export type CameraMode = 'chase' | 'cockpit' | 'free';

/**
 * Camera modes are exclusive (segmented); Recenter is an action beside them, and says
 * what it would centre on. In a plan schematic there is no cockpit, so that mode is
 * there, explained, and cannot be chosen.
 */
export function CameraControls({ mode, onModeChange, recenterLabel, recenterReason, onRecenter }: {
  mode: CameraMode;
  onModeChange: (mode: CameraMode) => void;
  recenterLabel: string;
  /** Why Recenter has nothing to do now. */
  recenterReason?: string;
  onRecenter: () => void;
}) {
  const c = useCopy();
  return (
    <div style={{ display: 'flex', gap: 'var(--datum-space-4)', alignItems: 'center' }}>
      <SegmentedControl legend={c.camera} value={mode} onChange={onModeChange}
        options={[{ value: 'chase', label: c.chase }, { value: 'cockpit', label: c.cockpit, unavailable: c.cockpitUnavailable }, { value: 'free', label: c.free }]} />
      <Tooltip text={recenterReason ?? recenterLabel}>
        <Button iconOnly icon={<Crosshair />} aria-label={recenterLabel} unavailable={recenterReason !== undefined} onClick={onRecenter} />
      </Tooltip>
    </div>
  );
}

/** Observed values at the clock: they update every frame, and the columns never move. */
export function Telemetry({ scene = SCENE }: { scene?: Scene }) {
  const c = useCopy();
  const { t } = useSim();
  const state = runState(scene, 'ego', t);
  const acceleration = telemetry(scene).acceleration(t)[0];
  const lane = state ? laneOf(state.t, scene.lane.laneWidth as number) : null;
  return (
    <PropertyGrid>
      <PropertyRow label={c.velocity} value={state ? fmt(state.speed, 1) : undefined} unit="km/h" />
      <PropertyRow label={c.acceleration} value={acceleration === undefined ? undefined : fmt(acceleration, 2)} unit="m/s²" />
      <PropertyRow label={c.heading} value={state ? fmt(state.heading, 1) : undefined} unit="°" />
      <PropertyRow label={c.sAlong} value={state ? fmt(state.s, 3) : undefined} unit="m" />
      <PropertyRow label={c.tLateral} value={state ? fmt(state.t, 3) : undefined} unit="m" />
      <PropertyRow label={c.lane} value={lane ? lane.replace('-', '−') : c.offRoad} />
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

/**
 * Real-time telemetry plots: small multiples on one time axis, never a second
 * y-axis. Speed compares ego with Target 1, the set speed ego was asked for and the
 * road's limit. All of it is the run of `scene`, so a changed scene is a new history.
 * Hovering or arrow-keying any plot inspects the same moment in all of them.
 *
 * With `fill`, the plots take the height the region has. Without it, `height` is theirs.
 */
export function TelemetryCharts({ scene = SCENE, revision = 0, layout = 'stack', fill, height = '5.5rem' }: {
  scene?: Scene;
  /** Changes when the scene does: the plotted history is no longer the run's. */
  revision?: number;
  layout?: 'stack' | 'row' | 'auto';
  fill?: boolean;
  height?: string;
}) {
  const c = useCopy();
  const sim = useSim();
  const { t } = sim;
  const run = useMemo(() => telemetry(scene), [scene]);
  const historyKey = `${sim.revision}:${revision}`;
  // History is read once per run and seek; after that the charts receive live samples.
  const initial = useMemo(
    () => ({ speed: history(t, run.speed), acceleration: history(t, run.acceleration), lateral: history(t, run.lateral) }),
    [historyKey],
  );
  const limit = scene.road.speedLimit as number;
  const set = scene.ego.setSpeed as number;
  const speedUnit = FIELDS.setSpeed.type === 'number' ? FIELDS.setSpeed.def.unit : '';
  const common = { window: WINDOW, height, formatTime: formatClock, emptyLabel: c.waitingForData, latestLabel: c.simTime, revision: historyKey };
  const ego = [{ label: c.egoShort }];
  return (
    <ChartGroup layout={layout} fill={fill} timeContext={{ latestLabel: c.simTime, inspectedLabel: c.inspecting, time: t, formatTime: formatClock }}>
      <TimeSeriesChart {...common} title={c.velocity} unit={speedUnit}
        series={[{ label: c.egoShort }, { label: c.target1 }]}
        sample={{ t, values: run.speed(t) }} initialSamples={initial.speed}
        references={[
          { value: limit, label: c.speedLimit, kind: 'limit', displayValue: fmt(limit, 0) },
          { value: set, label: c.egoSetSpeed, kind: 'target', displayValue: fmt(set, 0) },
        ]}
        formatValue={(v) => fmt(v, 1)} />
      <TimeSeriesChart {...common} title={c.acceleration} unit="m/s²"
        series={ego} includeZero
        sample={{ t, values: run.acceleration(t) }} initialSamples={initial.acceleration}
        formatValue={(v) => fmt(v, 2)} />
      <TimeSeriesChart {...common} title={c.lateralOffset} unit="m"
        series={ego}
        sample={{ t, values: run.lateral(t) }} initialSamples={initial.lateral}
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
      <div style={{ display: 'grid', gap: 'var(--datum-space-16)', padding: 'var(--datum-space-4) var(--datum-space-12) var(--datum-space-12)' }}>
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
