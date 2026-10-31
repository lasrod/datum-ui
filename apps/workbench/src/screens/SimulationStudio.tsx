import { useEffect, useMemo, useState, type CSSProperties, type ReactElement } from 'react';
import {
  ChevronDown,
  ChevronUp,
  FolderOpen,
  Layers,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  PanelsTopLeft,
  Redo2,
  Route,
  Save,
  TrafficCone,
  Undo2,
} from 'lucide-react';
import {
  Button,
  Menu,
  MenuItem,
  MenuSection,
  MenuSeparator,
  Rail,
  SegmentedControl,
  Splitter,
  StatusBar,
  StatusBarSpacer,
  Tabs,
  Toolbar,
  ToolbarGroup,
  ToolbarSpacer,
  Tooltip,
} from '@datum-ui/react';
import { useCopy } from '../lib/copy';
import { useRegionSizes, useTier } from '../lib/layout';
import { CameraControls, PlaybackStrip, SimProvider, TelemetryCharts } from '../lib/parts';
import {
  DiagnosticsTable,
  EventsTable,
  findingCount,
  Inspector,
  objectName,
  Outliner,
  OutlinerBody,
  OutlinerPreferences,
  SceneAnnouncer,
  SceneStatus,
  StudioProvider,
  StudioViewport,
  useStudio,
} from '../lib/studio';
import { editedObjects, numberOf, type Fixture, type Mode } from '../lib/studioModel';

/** Room for both docks beside a viewport that is still the main surface. */
const WIDE_REM = 70;
/** Below this a side dock would leave too little viewport, so docks stack under it. */
const MEDIUM_REM = 44;

type DockView = 'inspector' | 'outliner' | 'telemetry' | 'diagnostics' | 'events' | 'timeline';
type SideView = 'inspector' | 'outliner';
type LayoutPreset = 'default' | 'viewport' | 'panels';

/** Panel limits in rem. Their maximums are whatever leaves the viewport its minimum. */
const OUTLINER_MIN = 11;
const INSPECTOR_MIN = 17;
const DOCK_MIN = 9;
const VIEWPORT_MIN_WIDTH = 36;
const VIEWPORT_MIN_HEIGHT = 13;

/** Sizes in rem, or null to use the size the frame's CSS gives it. */
interface PanelSizes {
  outliner: number | null;
  inspector: number | null;
  dock: number | null;
}

const PRESETS: Record<LayoutPreset, PanelSizes> = {
  default: { outliner: null, inspector: null, dock: null },
  viewport: { outliner: OUTLINER_MIN, inspector: INSPECTOR_MIN, dock: DOCK_MIN },
  panels: { outliner: 22, inspector: 30, dock: 22 },
};

const MEASURED = {
  outliner: '.scr-studio-outliner',
  inspector: '.scr-studio-inspector',
  dock: '.scr-studio-dock',
  viewportWidth: '.scr-studio-viewport',
  viewportHeight: '.scr-studio-viewport',
};

/**
 * One frame (DESIGN-SPEC §5): project bar, dominant viewport, consistent docks.
 * The layout follows the width the specimen has, not the window's:
 *
 *   wide    outliner | viewport | inspector, with the dock under the viewport
 *   medium  viewport | inspector and outliner as tabs, dock under the viewport
 *   narrow  viewport over one dock holding every view as a tab
 *
 * Nothing is removed at any tier; regions move into tabs before the viewport gets
 * too small to use. Each dock can be resized on its seam, closed from its own header,
 * and reopened from the rail it leaves at the same edge. One simulation clock drives the strip, the charts and the
 * viewport, and one scene state drives everything else (lib/studioModel.ts).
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
  const [ref, tier] = useTier<HTMLDivElement>(WIDE_REM, MEDIUM_REM);
  const [outlinerOpen, setOutlinerOpen] = useState(true);
  const [sideOpen, setSideOpen] = useState(true);
  const [dockOpen, setDockOpen] = useState(true);
  const [sizes, setSizes] = useState<PanelSizes>(PRESETS.default);
  const [preset, setPreset] = useState<LayoutPreset | null>('default');
  // Until someone picks a view, each tier opens on what it can least do without.
  const [dockChoice, setDockChoice] = useState<DockView | null>(state.fixture === 'stress' ? 'diagnostics' : null);
  const [sideView, setSideView] = useState<SideView>('inspector');
  const measured = useRegionSizes(ref, MEASURED);

  // Opening or closing a panel removes the button that was pressed, so focus moves to
  // the button that replaced it. An object, because the same target can repeat.
  const [focusTarget, setFocusTarget] = useState<{ selector: string } | null>(null);
  const focusNext = (selector: string) => setFocusTarget({ selector });
  useEffect(() => {
    if (focusTarget) ref.current?.querySelector<HTMLElement>(focusTarget.selector)?.focus();
  }, [focusTarget, ref]);

  const selectedDockTab = '.scr-studio-dock [role="tab"][aria-selected="true"]';
  const openOutliner = () => { setOutlinerOpen(true); focusNext('[data-panel-close="outliner"]'); };
  const closeOutliner = () => { setOutlinerOpen(false); focusNext('[data-rail-open="outliner"]'); };
  const openSide = (view: SideView = sideView) => { setSideView(view); setSideOpen(true); focusNext('[data-panel-close="side"]'); };
  const closeSide = () => { setSideOpen(false); focusNext('[data-rail-open="side"]'); };
  const openDock = (view?: DockView) => { if (view) setDockChoice(view); setDockOpen(true); focusNext(selectedDockTab); };
  const closeDock = () => { setDockOpen(false); focusNext('[data-rail-open="dock"]'); };
  const showDiagnostics = () => openDock('diagnostics');

  const resize = (panel: keyof PanelSizes, value: number | null) => {
    setSizes((current) => ({ ...current, [panel]: value }));
    setPreset(null);
  };
  const applyPreset = (name: LayoutPreset) => {
    setSizes(PRESETS[name]);
    setPreset(name);
    setOutlinerOpen(true);
    setSideOpen(true);
    setDockOpen(true);
  };

  const edited = editedObjects(state).length;
  const findings = findingCount(state);
  const narrow = tier === 'narrow';
  const hideLabel = (name: string) => c.hidePanel(name);
  const closeButton = (panel: 'outliner' | 'side', name: string, onClose: () => void, icon: ReactElement) => (
    <Tooltip text={hideLabel(name)}>
      <Button variant="ghost" iconOnly icon={icon} aria-label={hideLabel(name)} aria-expanded data-panel-close={panel} onClick={onClose} />
    </Tooltip>
  );
  const outlinerBody = <div className="scr-studio-fill"><OutlinerBody /><div className="scr-tab-footer"><OutlinerPreferences /></div></div>;

  // Telemetry stays on the run's ego vehicle whatever is selected; the tab says so.
  const telemetry = (
    <div className="scr-studio-charts">
      <TelemetryCharts layout={narrow ? 'stack' : 'row'} height="4.5rem" limit={numberOf(state, 'road', 'speedLimit')} />
    </div>
  );
  const diagnosticsLabel = findings ? `${c.diagnostics} (${findings})` : c.diagnostics;
  const dockItems = [
    { value: 'telemetry' as const, label: c.telemetryOf(objectName(c, state, 'ego')), panel: telemetry },
    { value: 'diagnostics' as const, label: diagnosticsLabel, panel: <DiagnosticsTable /> },
    { value: 'events' as const, label: c.events, panel: <EventsTable /> },
    { value: 'timeline' as const, label: c.timeline, panel: <p className="datum-meta scr-note">{c.noTimeline}</p> },
  ];
  // Narrow: no room beside the viewport, so the inspector and outliner join the dock.
  const narrowItems = [
    { value: 'inspector' as const, label: c.inspector, panel: <Inspector className="scr-studio-fill" onShowDiagnostics={showDiagnostics} /> },
    { value: 'outliner' as const, label: c.outliner, panel: outlinerBody },
    ...dockItems,
  ];
  const items = narrow ? narrowItems : dockItems;
  const activeDock = dockChoice && items.some((item) => item.value === dockChoice) ? dockChoice : items[0]!.value;

  // Each panel may grow only by what the viewport can give up.
  const spareWidth = Math.max(0, measured.viewportWidth - (tier === 'wide' ? VIEWPORT_MIN_WIDTH : 24));
  const spareHeight = Math.max(0, measured.viewportHeight - VIEWPORT_MIN_HEIGHT);
  const frameStyle = useMemo(() => ({
    '--scr-outliner-size': sizes.outliner === null ? undefined : `${sizes.outliner}rem`,
    '--scr-inspector-size': sizes.inspector === null ? undefined : `${sizes.inspector}rem`,
    '--scr-dock-size': sizes.dock === null ? undefined : `${sizes.dock}rem`,
  } as CSSProperties), [sizes]);

  const panelKeys = [
    ...(tier === 'wide' ? [{ id: 'outliner', label: c.outliner, open: outlinerOpen, toggle: () => setOutlinerOpen(!outlinerOpen) }] : []),
    ...(narrow ? [] : [{ id: 'side', label: c.inspector, open: sideOpen, toggle: () => setSideOpen(!sideOpen) }]),
    { id: 'dock', label: c.bottomDock, open: dockOpen, toggle: () => setDockOpen(!dockOpen) },
  ];

  return (
    <div ref={ref} className="scr-studio" data-tier={tier} style={frameStyle}
      data-outliner={tier === 'wide' && outlinerOpen ? '' : undefined}
      data-side={!narrow && sideOpen ? '' : undefined}
      data-dock={dockOpen ? '' : undefined}
      data-dock-sized={sizes.dock === null ? undefined : ''}>
      <Toolbar label={c.project} className="scr-studio-project">
        <ToolbarGroup>
          <span className="datum-toolbar-label">Simulation Studio</span>
          <span className="scr-project-name">{c.project}</span>
          <span className="datum-toolbar-label">{state.saved ? c.saved : c.unsaved}</span>
        </ToolbarGroup>
        <ToolbarGroup>
          <Button variant="ghost" iconOnly icon={<FolderOpen />} aria-label={c.open} title={c.open} disabled />
          <Tooltip text={state.saved ? c.nothingToSave : c.save}>
            <Button variant="ghost" iconOnly icon={<Save />} aria-label={c.save} unavailable={state.saved} onClick={() => dispatch({ type: 'save' })} />
          </Tooltip>
          <Tooltip text={state.past.length ? c.undo : c.nothingToUndo}>
            <Button variant="ghost" iconOnly icon={<Undo2 />} aria-label={c.undo} unavailable={state.past.length === 0} onClick={() => dispatch({ type: 'undo' })} />
          </Tooltip>
          <Tooltip text={state.future.length ? c.redo : c.nothingToRedo}>
            <Button variant="ghost" iconOnly icon={<Redo2 />} aria-label={c.redo} unavailable={state.future.length === 0} onClick={() => dispatch({ type: 'redo' })} />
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
              onSelectionChange={(next) => panelKeys.forEach((panel) => { if (next.includes(panel.id) !== panel.open) panel.toggle(); })}>
              {panelKeys.map((panel) => <MenuItem key={panel.id} id={panel.id}>{panel.label}</MenuItem>)}
            </MenuSection>
            <MenuSeparator />
            <MenuSection title={c.layout} selection="single" selected={preset ? [preset] : []}
              onSelectionChange={(next) => { if (next[0]) applyPreset(next[0] as LayoutPreset); }}>
              <MenuItem id="default">{c.layouts.default}</MenuItem>
              <MenuItem id="viewport">{c.layouts.viewport}</MenuItem>
              <MenuItem id="panels">{c.layouts.panels}</MenuItem>
            </MenuSection>
          </Menu>
        </ToolbarGroup>
      </Toolbar>

      {tier === 'wide' ? (
        outlinerOpen ? (
          <>
            <Outliner id="scr-outliner" className="scr-studio-outliner" actions={closeButton('outliner', c.outliner, closeOutliner, <PanelLeftClose />)} />
            <Splitter className="scr-split-outliner" label={c.resizePanel(c.outliner)} orientation="vertical" controls="scr-outliner"
              value={measured.outliner} min={OUTLINER_MIN} max={measured.outliner + spareWidth}
              onChange={(value) => resize('outliner', value)} onCollapse={closeOutliner} onReset={() => resize('outliner', null)} />
          </>
        ) : (
          <Rail label={c.panels} className="scr-rail-outliner">
            <Button variant="ghost" icon={<PanelLeftOpen />} aria-expanded={false} data-rail-open="outliner" onClick={openOutliner}>{c.outliner}</Button>
          </Rail>
        )
      ) : null}

      <section className="scr-studio-viewport" aria-label={c.viewport}>
        <StudioViewport />
        <div className="scr-dock-top-end"><CameraControls /></div>
      </section>

      <div className="scr-studio-strip"><PlaybackStrip /></div>

      {!narrow ? (
        sideOpen ? (
          <>
            {tier === 'wide' ? (
              <Inspector id="scr-side" className="scr-studio-inspector" onShowDiagnostics={showDiagnostics}
                actions={closeButton('side', c.inspector, closeSide, <PanelRightClose />)} />
            ) : (
              <div id="scr-side" className="scr-studio-inspector">
                <Tabs label={c.sideDock} className="scr-tabs-fill" value={sideView} onChange={setSideView}
                  actions={closeButton('side', c.sideDockName, closeSide, <PanelRightClose />)}
                  items={[
                    { value: 'inspector', label: c.inspector, panel: <Inspector className="scr-studio-fill" onShowDiagnostics={showDiagnostics} /> },
                    { value: 'outliner', label: c.outliner, panel: outlinerBody },
                  ]} />
              </div>
            )}
            <Splitter className="scr-split-inspector" label={c.resizePanel(c.inspector)} orientation="vertical" grow="backward" controls="scr-side"
              value={measured.inspector} min={INSPECTOR_MIN} max={measured.inspector + spareWidth}
              onChange={(value) => resize('inspector', value)} onCollapse={closeSide} onReset={() => resize('inspector', null)} />
          </>
        ) : (
          <Rail label={c.panels} className="scr-rail-inspector">
            <Button variant="ghost" icon={<PanelRightOpen />} aria-expanded={false} data-rail-open="side" onClick={() => openSide('inspector')}>{c.inspector}</Button>
            {tier === 'medium' ? <Button variant="ghost" aria-expanded={false} onClick={() => openSide('outliner')}>{c.outliner}</Button> : null}
          </Rail>
        )
      ) : null}

      {dockOpen ? (
        <>
          <div id="scr-dock" className="scr-studio-dock">
            <Tabs label={c.bottomDock} className="scr-tabs-fill" value={activeDock} onChange={setDockChoice} items={items}
              actions={(
                <Tooltip text={hideLabel(c.dock)}>
                  <Button variant="ghost" iconOnly icon={<ChevronDown />} aria-label={hideLabel(c.dock)} aria-expanded onClick={closeDock} />
                </Tooltip>
              )} />
          </div>
          <Splitter className="scr-split-dock" label={c.resizePanel(c.dock)} orientation="horizontal" grow="backward" controls="scr-dock"
            value={measured.dock} min={DOCK_MIN} max={measured.dock + spareHeight}
            onChange={(value) => resize('dock', value)} onCollapse={closeDock} onReset={() => resize('dock', null)} />
        </>
      ) : (
        <Rail label={c.bottomDock} orientation="horizontal" className="scr-rail-dock">
          {items.map((item, i) => (
            <Button key={item.value} variant="ghost" aria-expanded={false} data-rail-open={i === 0 ? 'dock' : undefined} onClick={() => openDock(item.value)}>{item.label}</Button>
          ))}
          <ToolbarSpacer />
          <Tooltip text={c.showPanel(c.dock)}>
            <Button variant="ghost" iconOnly icon={<ChevronUp />} aria-label={c.showPanel(c.dock)} aria-expanded={false} onClick={() => openDock()} />
          </Tooltip>
        </Rail>
      )}

      <StatusBar className="scr-studio-status">
        <SceneStatus onShowDiagnostics={showDiagnostics} />
        {edited ? <span>{c.editedObjects(edited)}</span> : null}
        <StatusBarSpacer />
        <span className="datum-mono">35.659482, 139.700554</span>
        <span>© PLATEAU, GSI</span>
      </StatusBar>
      <SceneAnnouncer />
    </div>
  );
}
