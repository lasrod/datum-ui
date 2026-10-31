// Product-shaped compositions shared by the Compositions page and the screen
// mock-ups. Each is built only from @datum-ui/react parts — if one needs a
// one-off style, that is a sign a component is missing.
import { useEffect, useRef, useState } from 'react';
import { Crosshair, Pause, Play, RotateCcw, Square } from 'lucide-react';
import {
  Button,
  Checkbox,
  Field,
  Panel,
  PropertyGrid,
  PropertyRow,
  Section,
  SegmentedControl,
  Tabs,
  Toolbar,
  ToolbarGroup,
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
  const [t, setT] = useState(12.4);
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

/**
 * Playback: state, simulation time, speed and the actions that affect them,
 * consolidated in one strip (DESIGN-SPEC §5). Stop/Restart say what they act on.
 */
export function PlaybackStrip() {
  const c = useCopy();
  const [playing, setPlaying] = useState(false);
  const [rate, setRate] = useState<'0.5' | '1' | '2' | '4'>('1');
  const [t, setT] = useSimClock(playing, Number(rate));
  return (
    <Toolbar label={c.scenario}>
      <ToolbarGroup aria-label={c.scenario}>
        <Button variant={playing ? 'secondary' : 'primary'} icon={playing ? <Pause /> : <Play />} onClick={() => setPlaying(!playing)}>
          {playing ? c.pause : c.play}
        </Button>
        <Button variant="ghost" icon={<Square fill="currentColor" />} onClick={() => { setPlaying(false); setT(0); }}>{c.stopScenario}</Button>
        <Button variant="ghost" iconOnly icon={<RotateCcw />} aria-label={c.restartScenario} title={c.restartScenario} onClick={() => setT(0)} />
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
export function Telemetry({ live = true }: { live?: boolean }) {
  const c = useCopy();
  const [t] = useSimClock(live, 1);
  const v = 42 + Math.sin(t * 0.7) * 9.3;
  const a = Math.cos(t * 0.7) * 1.8;
  const h = (87.5 + Math.sin(t * 0.2) * 14 + 360) % 360;
  return (
    <PropertyGrid>
      <PropertyRow label={c.velocity} value={fmt(v, 1)} unit="km/h" />
      <PropertyRow label={c.acceleration} value={fmt(a, 2)} unit="m/s²" />
      <PropertyRow label={c.heading} value={fmt(h, 1)} unit="°" />
      <PropertyRow label="s" value={fmt(1204.375 + t * 11.7, 3)} unit="m" />
      <PropertyRow label="t" value={fmt(-1.25 + Math.sin(t) * 0.08, 3)} unit="m" />
      <PropertyRow label={c.lane} value="−1" />
    </PropertyGrid>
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
                <Section title="Telemetry" defaultOpen={false}>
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
