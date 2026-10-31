import type { ReactNode } from 'react';
import { CameraControls, PlaybackStrip, SimProvider, StartupPanel, Telemetry, TelemetryCharts } from '../lib/parts';
import { Inspector, StudioProvider } from '../lib/studio';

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

      <Block title="Live telemetry" note="One simulation clock drives the strip, the charts and the values. Press Play to stream; pause to study. Hover or arrow-key any chart and the cursor marks the same moment in all three, with the values at that moment in each header. Stacked charts share the bottom time axis; there is never a second y-axis.">
        <SimProvider>
          <div className="wb-surface"><PlaybackStrip /></div>
          <div className="wb-grid-2">
            <div className="wb-surface" style={{ padding: 'var(--datum-space-12)' }}><TelemetryCharts /></div>
            <div className="wb-surface" style={{ padding: 'var(--datum-space-12)', alignSelf: 'start' }}><Telemetry /></div>
          </div>
        </SimProvider>
      </Block>

      <Block title="Startup" note="Simulation Studio starting: overall progress with its step in text, each step's state as shape plus word, and a polite announcement when the step changes. A failure stops the bar in the error colour and says what failed and what to do.">
        <div className="wb-grid-2">
          <div className="wb-surface"><StartupPanel /></div>
          <div className="wb-surface"><StartupPanel failed /></div>
        </div>
      </Block>

      <Block title="Inspector" note="The selected object, its sections and its commit actions. The left one is a working state: edit a value and Revert and Apply become available. The right one is a deliberate error fixture: the lane width entry is outside the fixture's range, so Apply is unavailable and the field says what to enter. Values and units align across sections because every grid shares the same column template.">
        <div className="wb-grid-2">
          <div className="wb-surface" style={{ blockSize: '30rem', display: 'grid' }}><SimProvider><StudioProvider><Inspector /></StudioProvider></SimProvider></div>
          <div className="wb-surface" style={{ blockSize: '30rem', display: 'grid' }}><SimProvider><StudioProvider fixture="validation"><Inspector /></StudioProvider></SimProvider></div>
        </div>
      </Block>

      <Block title="Live values" note="Updates every frame; the columns stay still.">
        <div className="wb-grid-2">
          <div className="wb-surface" style={{ padding: 'var(--datum-space-12)', alignSelf: 'start' }}>
            <Telemetry />
          </div>
        </div>
      </Block>
    </div>
  );
}
