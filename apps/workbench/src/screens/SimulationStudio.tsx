import { useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  FolderOpen,
  Layers,
  Minus,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  PanelsTopLeft,
  Plus,
  Redo2,
  Route,
  Save,
  TrafficCone,
  Undo2,
} from 'lucide-react';
import {
  Button,
  Dialog,
  Menu,
  MenuItem,
  MenuSection,
  MenuSeparator,
  SegmentedControl,
  StatusBar,
  StatusBarSpacer,
  Toolbar,
  ToolbarGroup,
  ToolbarSpacer,
  Tooltip,
  Workspace,
  WorkspaceSizes,
  type WorkspaceCopy,
  type WorkspaceHandle,
  type WorkspaceLayout,
  type WorkspaceMeasure,
  type WorkspaceView,
} from '@assurance-forge/datum-react';
import { useCopy } from '../lib/copy';
import { CameraControls, PlaybackStrip, SimProvider, TelemetryCharts } from '../lib/parts';
import {
  DiagnosticsTable,
  EventsTable,
  findingCount,
  objectName,
  outlinerView,
  SceneAnnouncer,
  SceneStatus,
  StudioProvider,
  StudioViewport,
  useInspectorView,
  useStudio,
} from '../lib/studio';
import { editedObjects, type Fixture, type Mode } from '../lib/studioModel';

/** Panel limits in rem. Their maximums are whatever leaves the viewport its minimum. */
const OUTLINER_MIN = 11;
const INSPECTOR_MIN = 17;
/** Tabs, one line of time context, one-line headers, and plots at their minimum. */
const DOCK_MIN = 10;

const ALL_OPEN = { start: true, end: true, bottom: true };
const DEFAULT_LAYOUT: WorkspaceLayout = { open: ALL_OPEN, size: {} };
const LARGE_SIZES = { start: 22, end: 30, bottom: 22 };

/**
 * One frame (DESIGN-SPEC §5): project bar, dominant viewport, consistent docks. The
 * docks are a shared Workspace (decisions/0022), which follows the width the specimen
 * has, not the window's:
 *
 *   wide    outliner | viewport | inspector, with the dock under the viewport
 *   medium  viewport | inspector and outliner as tabs, dock under the viewport
 *   narrow  viewport over one dock holding every view as a tab
 *
 * Nothing is removed at any tier. The screen holds which docks are open and their sizes
 * (a product would persist them), the View menu and the Panel sizes dialog. One
 * simulation clock drives the strip, the charts and the viewport, and one scene state
 * drives everything else (lib/studioModel.ts).
 */
export function SimulationStudioScreen({ fixture = 'reference' }: { fixture?: Fixture }) {
  return (
    <SimProvider>
      <StudioProvider key={fixture} fixture={fixture}>
        <StudioFrame />
      </StudioProvider>
    </SimProvider>
  );
}

function StudioFrame() {
  const c = useCopy();
  const { state, dispatch } = useStudio();
  const workspace = useRef<WorkspaceHandle>(null);
  const [layout, setLayout] = useState<WorkspaceLayout>(DEFAULT_LAYOUT);
  const [measure, setMeasure] = useState<WorkspaceMeasure | null>(null);
  const [sizingOpen, setSizingOpen] = useState(false);
  // Until someone picks a view, each tier opens on what it can least do without.
  const [dockChoice, setDockChoice] = useState<string | undefined>(state.fixture === 'stress' ? 'diagnostics' : undefined);
  const [sideView, setSideView] = useState('inspector');

  const showDiagnostics = () => {
    setDockChoice('diagnostics');
    setLayout((current) => ({ ...current, open: { ...current.open, bottom: true } }));
    workspace.current?.focus('bottom');
  };
  const openAll = (size: WorkspaceLayout['size']) => setLayout({ open: ALL_OPEN, size });
  const viewportOnly = () => setLayout((current) => ({ ...current, open: { start: false, end: false, bottom: false } }));

  const edited = editedObjects(state).length;
  const findings = findingCount(state);
  const inspector = useInspectorView(showDiagnostics);

  // Telemetry stays on the run's ego vehicle whatever is selected; the tab says so.
  const telemetry = (
    <div className="scr-studio-charts">
      <TelemetryCharts layout="auto" fill />
    </div>
  );
  const dockViews: WorkspaceView[] = [
    { id: 'telemetry', label: c.telemetryOf(objectName(c, state, 'ego')), content: telemetry },
    { id: 'diagnostics', label: findings ? `${c.diagnostics} (${findings})` : c.diagnostics, content: <DiagnosticsTable /> },
    { id: 'events', label: c.events, content: <EventsTable /> },
    { id: 'timeline', label: c.timeline, content: <p className="datum-meta scr-note">{c.noTimeline}</p> },
  ];
  const copy: Partial<WorkspaceCopy> = {
    hide: c.hidePanel,
    show: c.showPanel,
    resize: c.resizePanel,
    splitterHint: c.splitterHint,
    splitterValue: c.splitterValue,
    sideDock: c.sideDock,
    sideDockInText: c.sideDockName,
  };
  const panelKeys = measure?.docks ?? [];

  return (
    <div className="scr-studio">
      <Toolbar label={c.project} className="scr-studio-project" data-frame="">
        <ToolbarGroup>
          <span className="datum-toolbar-label">Simulation Studio</span>
          <span className="scr-project-name">{c.project}</span>
          <span className="datum-toolbar-label">{state.saved ? c.saved : c.unsaved}</span>
        </ToolbarGroup>
        <ToolbarGroup>
          <Button variant="ghost" iconOnly icon={<FolderOpen />} aria-label={c.open} title={c.open} disabled />
          {/* Unavailable, each says why where its name tooltip would be: the name stays in aria-label. */}
          <Tooltip text={c.save}>
            <Button variant="ghost" iconOnly icon={<Save />} aria-label={c.save} unavailable={state.saved} reason={c.nothingToSave} onClick={() => dispatch({ type: 'save' })} />
          </Tooltip>
          <Tooltip text={c.undo}>
            <Button variant="ghost" iconOnly icon={<Undo2 />} aria-label={c.undo} unavailable={state.past.length === 0} reason={c.nothingToUndo} onClick={() => dispatch({ type: 'undo' })} />
          </Tooltip>
          <Tooltip text={c.redo}>
            <Button variant="ghost" iconOnly icon={<Redo2 />} aria-label={c.redo} unavailable={state.future.length === 0} reason={c.nothingToRedo} onClick={() => dispatch({ type: 'redo' })} />
          </Tooltip>
        </ToolbarGroup>
        <ToolbarSpacer />
        <ToolbarGroup>
          <SegmentedControl<Mode> legend={c.mode} value={state.mode} onChange={(mode) => dispatch({ type: 'mode', mode })}
            options={[
              { value: 'road', label: c.road, icon: <Route /> },
              { value: 'scenario', label: c.scenario, icon: <TrafficCone /> },
              { value: 'area', label: c.area, icon: <Layers /> },
            ]} />
        </ToolbarGroup>
        <ToolbarGroup>
          <Menu label={c.view} placement="bottom end" trigger={<Button variant="ghost" icon={<PanelsTopLeft />}>{c.view}</Button>}>
            <MenuSection title={c.panels} selection="multiple" selected={panelKeys.filter((panel) => panel.open).map((panel) => panel.id)}
              onSelectionChange={(next) => setLayout((current) => ({
                ...current,
                open: { ...current.open, ...Object.fromEntries(panelKeys.map((panel) => [panel.id, next.includes(panel.id)])) },
              }))}>
              {panelKeys.map((panel) => <MenuItem key={panel.id} id={panel.id}>{panel.name}</MenuItem>)}
            </MenuSection>
            <MenuSeparator />
            <MenuSection title={c.layout}>
              <MenuItem id="default" onAction={() => openAll({})}>{c.layouts.default}</MenuItem>
              <MenuItem id="viewport" onAction={viewportOnly}>{c.layouts.viewport}</MenuItem>
              <MenuItem id="panels" onAction={() => openAll(LARGE_SIZES)}>{c.layouts.panels}</MenuItem>
              <MenuItem id="sizes" onAction={() => setSizingOpen(true)}>{c.panelSizes}</MenuItem>
            </MenuSection>
          </Menu>
        </ToolbarGroup>
      </Toolbar>

      <Workspace ref={workspace} className="scr-studio-workspace" centreLabel={c.viewport}
        layout={layout} onLayoutChange={setLayout} onMeasure={setMeasure} copy={copy}
        centreFooter={<div className="scr-studio-strip"><PlaybackStrip /></div>}
        start={{ name: c.outliner, views: [outlinerView(c)], min: OUTLINER_MIN, className: 'scr-studio-outliner',
          icons: { hide: <PanelLeftClose />, show: <PanelLeftOpen /> } }}
        end={{ name: c.inspector, views: [inspector], min: INSPECTOR_MIN, className: 'scr-studio-inspector',
          activeView: sideView, onActiveViewChange: setSideView,
          icons: { hide: <PanelRightClose />, show: <PanelRightOpen /> } }}
        bottom={{ name: c.bottomDock, nameInText: c.dock, views: dockViews, min: DOCK_MIN, className: 'scr-studio-dock',
          activeView: dockChoice, onActiveViewChange: setDockChoice,
          icons: { hide: <ChevronDown />, show: <ChevronUp /> } }}>
        <div className="scr-studio-viewport">
          <StudioViewport />
          <div className="scr-dock-top-end"><CameraControls unavailable={c.cameraUnavailable} /></div>
        </div>
      </Workspace>

      <StatusBar className="scr-studio-status">
        <SceneStatus onShowDiagnostics={showDiagnostics} />
        {edited ? <span>{c.editedObjects(edited)}</span> : null}
        <StatusBarSpacer />
        <span>{c.sceneOrigin} <span className="datum-mono">35.659482, 139.700554</span></span>
        <span>© PLATEAU, GSI</span>
      </StatusBar>
      <SceneAnnouncer />

      <Dialog title={c.panelSizesTitle} open={sizingOpen} onOpenChange={setSizingOpen} actions={(close) => <Button variant="primary" onClick={close}>{c.done}</Button>}>
        <WorkspaceSizes measure={measure} layout={layout} onLayoutChange={setLayout}
          icons={{ smaller: <Minus />, larger: <Plus /> }} copy={{ smaller: c.smaller, larger: c.larger, smallest: c.smallest, largest: c.largest, fitsContent: c.fitsContent }} />
      </Dialog>
    </div>
  );
}
