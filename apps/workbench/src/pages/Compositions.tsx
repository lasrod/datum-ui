import type { ReactNode } from 'react';
import { CameraControls, Inspector, PlaybackStrip, Telemetry } from '../lib/parts';

function Block({ title, note, children }: { title: string; note: ReactNode; children: ReactNode }) {
  return (
    <section className="wb-block">
      <h2>{title}</h2>
      <p>{note}</p>
      {children}
    </section>
  );
}

export function CompositionsPage() {
  return (
    <div className="wb-page">
      <header>
        <h1 className="datum-heading">Compositions</h1>
        <p>
          Components working together. These are where alignment, shared edges and keyboard flow are actually tested —
          a component that looks right alone can still break here.
        </p>
      </header>

      <Block title="Playback strip" note="State, simulation time, speed and the actions on them in one strip. Press Play: the clock runs, its width does not change. Tab reaches the buttons once (arrow keys inside), then the speed selector.">
        <div className="wb-surface"><PlaybackStrip /></div>
      </Block>

      <Block title="Camera modes + Recenter" note="Chase / Cockpit / Free are exclusive modes; Recenter is an action that sits alongside them, not inside the group.">
        <div className="wb-surface wb-row"><CameraControls /></div>
      </Block>

      <Block title="Inspector" note="Panel → tabs → collapsible sections → property grid → fields with units. Values and units align across sections because every grid shares the same column template. Try 日本語 and Long copy.">
        <div className="wb-grid-2">
          <div className="wb-surface" style={{ blockSize: '34rem', display: 'grid' }}><Inspector /></div>
          <div className="wb-surface" style={{ padding: 'var(--datum-space-12)', alignSelf: 'start' }}>
            <p className="datum-meta" style={{ marginBlockStart: 0 }}>Live telemetry — updates every frame, columns stay still.</p>
            <Telemetry />
          </div>
        </div>
      </Block>
    </div>
  );
}
