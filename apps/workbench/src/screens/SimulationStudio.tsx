import { useState } from 'react';
import { Box, Car, FolderOpen, Layers, PersonStanding, Redo2, Route, Save, TrafficCone, Undo2 } from 'lucide-react';
import {
  Button,
  ListBox,
  Panel,
  Status,
  StatusBar,
  StatusBarSpacer,
  Tabs,
  Toolbar,
  ToolbarGroup,
  ToolbarSpacer,
} from '@datum-ui/react';
import { useCopy } from '../lib/copy';
import { CameraControls, Inspector, PlaybackStrip, SimProvider, TelemetryCharts } from '../lib/parts';
import { Viewport } from '../lib/Viewport';

/**
 * One frame (DESIGN-SPEC §5): global project bar, local scenario toolbar,
 * dominant viewport, consistent docks. Nothing floats unanchored — the camera
 * and playback controls dock to the viewport's edges. One simulation clock
 * drives the playback strip, the inspector's telemetry and the charts.
 */
export function SimulationStudioScreen() {
  const c = useCopy();
  const [entity, setEntity] = useState<string | null>('ego');
  return (
    <SimProvider>
      <div className="scr-studio">
        <Toolbar label="Project" className="scr-studio-project">
          <ToolbarGroup>
            <span className="datum-toolbar-label">Simulation Studio</span>
            <span>{c.project}</span>
          </ToolbarGroup>
          <ToolbarGroup>
            <Button variant="ghost" iconOnly icon={<FolderOpen />} aria-label="Open" />
            <Button variant="ghost" iconOnly icon={<Save />} aria-label={c.save} />
          </ToolbarGroup>
          <ToolbarGroup>
            <Button variant="ghost" iconOnly icon={<Undo2 />} aria-label="Undo" />
            <Button variant="ghost" iconOnly icon={<Redo2 />} aria-label="Redo" />
          </ToolbarGroup>
          <ToolbarSpacer />
          <ToolbarGroup>
            <Button variant="ghost" icon={<Route />} pressed>Road</Button>
            <Button variant="ghost" icon={<TrafficCone />}>{c.scenario}</Button>
            <Button variant="ghost" icon={<Layers />}>Area</Button>
          </ToolbarGroup>
        </Toolbar>

        <Panel title={c.outliner} className="scr-studio-outliner">
          <ListBox label={c.outliner} value={entity} onChange={setEntity}
            items={[
              { value: 'ego', label: c.ego, icon: <Car />, meta: 'vehicle' },
              { value: 't1', label: 'Target 1', icon: <Car />, meta: 'vehicle' },
              { value: 't2', label: 'Target 2', icon: <Car />, meta: 'vehicle' },
              { value: 'p3', label: 'Pedestrian 3', icon: <PersonStanding />, meta: 'person' },
              { value: 'b1', label: 'Bus stop', icon: <Box />, meta: 'prop' },
            ]} />
        </Panel>

        <section className="scr-studio-viewport" aria-label="Viewport">
          <Viewport kind="road" label="Road network viewport" />
          <div className="scr-dock-top-end"><CameraControls /></div>
          <div className="scr-dock-bottom"><PlaybackStrip /></div>
        </section>

        <div className="scr-studio-inspector"><Inspector /></div>

        <div className="scr-studio-bottom">
          <Tabs label="Bottom dock"
            items={[
              { value: 'telemetry', label: c.telemetry, panel: <div className="scr-studio-charts"><TelemetryCharts layout="row" height="5rem" /></div> },
              { value: 'diag', label: c.diagnostics, panel: <DiagnosticsTable /> },
              { value: 'events', label: c.events, panel: <p className="datum-meta" style={{ padding: 12 }}>—</p> },
              { value: 'timeline', label: c.timeline, panel: <p className="datum-meta" style={{ padding: 12 }}>—</p> },
            ]} />
        </div>

        <StatusBar className="scr-studio-status">
          <Status tone="success">{c.connected}</Status>
          <Status tone="success">{c.validated}</Status>
          <Status tone="warning">{c.warnings}</Status>
          <StatusBarSpacer />
          <span className="datum-mono">35.659482, 139.700554</span>
          <span>© PLATEAU, GSI</span>
        </StatusBar>
      </div>
    </SimProvider>
  );
}

function DiagnosticsTable() {
  return (
    <table className="wb-table">
      <thead><tr><th>Level</th><th>Where</th><th>Message</th></tr></thead>
      <tbody>
        <tr><td><Status tone="warning">Warning</Status></td><td className="datum-mono">road_0412 s=1204.4</td><td>Lane width below 2.50 m</td></tr>
        <tr><td><Status tone="warning">Warning</Status></td><td className="datum-mono">junction_17</td><td>Connecting road has no successor</td></tr>
        <tr><td><Status tone="info">Info</Status></td><td className="datum-mono">area</td><td>Buildings loaded for 4 of 4 tiles</td></tr>
      </tbody>
    </table>
  );
}
