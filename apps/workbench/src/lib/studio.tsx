// The Simulation Studio specimen's parts. All of them read one state (studioModel),
// so selecting or editing in one place shows everywhere. Built only from
// @datum-ui/react; the layout around them belongs to the screen.
import { createContext, useContext, useEffect, useMemo, useReducer, useRef, useState, type Dispatch, type ReactNode } from 'react';
import { Box, Car, Ellipsis, PersonStanding, Route, Trash2, Undo2, Waypoints } from 'lucide-react';
import {
  Button,
  Checkbox,
  CommitBar,
  Dialog,
  ListBox,
  Menu,
  MenuItem,
  MenuSeparator,
  Panel,
  Popover,
  PropertyGrid,
  PropertyRow,
  QuantityField,
  QuantityRow,
  ReferenceLink,
  Section,
  SegmentedControl,
  Status,
  Subject,
  Tooltip,
  type Tone,
} from '@datum-ui/react';
import { useCopy, type Copy } from './copy';
import { CameraControls, fmt, formatClock, useSim, type CameraMode } from './parts';
import {
  canApply,
  canRevert,
  committedValue,
  countOf,
  diagnostics,
  draftOf,
  EVENTS,
  FIELDS,
  fieldText,
  initialState,
  invalidFields,
  isEditable,
  isRemoved,
  numberOf,
  objectOf,
  OBJECTS,
  pendingFields,
  selected,
  studioReducer,
  visibleObjects,
  type Action,
  type Controller,
  type FieldId,
  type Finding,
  type Fixture,
  type Group,
  type Level,
  type Mode,
  type ObjectId,
  type ObjectKind,
  type SceneObject,
  type StudioState,
} from './studioModel';
import { laneOf, roadPoint, runState } from './studioRun';
import { Viewport, type PlanCamera, type RoadEntity } from './Viewport';

interface Studio {
  state: StudioState;
  dispatch: Dispatch<Action>;
  /** Call before an action that removes the focused control: focus goes to the subject. */
  focusSubjectNext: () => void;
  takeFocusRequest: () => boolean;
  /** Asks before deleting. Held here, so a layout change cannot close the question. */
  confirmDelete: (id: ObjectId) => void;
  /** Independent of selection, mode and clock, like they are of each other. */
  camera: { mode: CameraMode; held: PlanCamera | null };
  setCamera: (camera: { mode: CameraMode; held: PlanCamera | null }) => void;
}

const StudioContext = createContext<Studio | null>(null);

export function StudioProvider({ fixture = 'reference', children }: { fixture?: Fixture; children: ReactNode }) {
  const [state, dispatch] = useReducer(studioReducer, fixture, initialState);
  const focusRequest = useRef(false);
  const [deleting, setDeleting] = useState<ObjectId | null>(null);
  const [camera, setCamera] = useState<Studio['camera']>({ mode: 'chase', held: null });
  const value = useMemo(() => ({
    state,
    dispatch,
    camera,
    setCamera,
    confirmDelete: setDeleting,
    focusSubjectNext: () => { focusRequest.current = true; },
    takeFocusRequest: () => {
      const requested = focusRequest.current;
      focusRequest.current = false;
      return requested;
    },
  }), [state, camera]);
  return (
    <StudioContext.Provider value={value}>
      {children}
      <DeleteDialog id={deleting} onClose={() => setDeleting(null)} />
    </StudioContext.Provider>
  );
}

function DeleteDialog({ id, onClose }: { id: ObjectId | null; onClose: () => void }) {
  const c = useCopy();
  const { state, dispatch, focusSubjectNext } = useStudio();
  const name = id ? objectName(c, state, id) : '';
  const close = () => {
    onClose();
    // If a layout change replaced the trigger, there is nothing for focus to return to.
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (document.activeElement === document.body) document.querySelector<HTMLElement>('[data-tier-focus]')?.focus();
    }));
  };
  return (
    <Dialog role="alertdialog" title={c.deleteTitle(name)} open={id !== null} onOpenChange={(open) => { if (!open) close(); }}
      actions={() => (
        <>
          <Button autoFocus onClick={close}>{c.cancel}</Button>
          <Button variant="danger" onClick={() => {
            focusSubjectNext();
            if (id) dispatch({ type: 'remove', id });
            close();
          }}>{c.deleteConfirm}</Button>
        </>
      )}>
      <p>{c.deleteBody}</p>
    </Dialog>
  );
}

export function useStudio() {
  const studio = useContext(StudioContext);
  if (!studio) throw new Error('useStudio needs a StudioProvider');
  return studio;
}

/** A stress fixture swaps in long names; every view of an object uses this. */
export function objectName(c: Copy, state: StudioState, id: ObjectId) {
  return (state.fixture === 'stress' ? c.stressNames[id] : undefined) ?? c.objectNames[id];
}

export const modeLabel = (c: Copy, mode: Mode) => ({ road: c.road, scenario: c.scenario, area: c.area })[mode];

const KIND_ICON: Record<ObjectKind, ReactNode> = {
  vehicle: <Car />, person: <PersonStanding />, prop: <Box />, road: <Route />, lane: <Waypoints />,
};

const TONE: Record<Level, Tone> = { error: 'error', warning: 'warning', info: 'info' };

/* --- Outliner --------------------------------------------------------------- */

export function OutlinerBody() {
  const c = useCopy();
  const { state, dispatch } = useStudio();
  return (
    <ListBox label={c.outliner} value={selected(state)} onChange={(id) => dispatch({ type: 'select', id })}
      items={visibleObjects(state).map((object) => ({
        value: object.id,
        label: objectName(c, state, object.id),
        icon: KIND_ICON[object.kind],
        level: object.level,
        meta: [
          c.kinds[object.kind],
          object.hidden ? c.hidden : null,
          pendingFields(state, object.id).length ? c.edited : null,
        ].filter(Boolean).join(' · '),
      }))} />
  );
}

/** A view preference, so it sits with the view it changes, not with an object. */
export function OutlinerPreferences() {
  const c = useCopy();
  const { state, dispatch } = useStudio();
  return (
    <Checkbox label={c.showHidden} checked={state.showHidden}
      onChange={(event) => dispatch({ type: 'showHidden', show: event.target.checked })} />
  );
}

export function Outliner({ className, actions, id }: { className?: string; actions?: ReactNode; id?: string }) {
  const c = useCopy();
  return (
    <Panel id={id} title={c.outliner} className={className} actions={actions} footer={<OutlinerPreferences />}>
      <OutlinerBody />
    </Panel>
  );
}

/* --- Inspector -------------------------------------------------------------- */

const fieldLabel = (c: Copy, field: FieldId) => ({
  s: c.sAlong, t: c.tLateral, heading: c.heading, setSpeed: c.setSpeed, walkSpeed: c.walkSpeed,
  controller: c.controller, laneWidth: c.laneWidth, speedLimit: c.speedLimitLabel,
})[field];

const groupLabel = (c: Copy, group: Group) => ({
  position: c.startPosition, behaviour: c.behaviour, geometry: c.geometry, rules: c.rules,
})[group];

/** One field of the selected object: editable in its own mode, read-only in any other. */
function FieldRow({ object, field }: { object: SceneObject; field: FieldId }) {
  const c = useCopy();
  const { state, dispatch } = useStudio();
  const spec = FIELDS[field];
  const label = fieldLabel(c, field);
  const editable = isEditable(state, object.id);
  const edit = (text: string) => dispatch({ type: 'edit', id: object.id, field, text });

  if (spec.type === 'choice') {
    const value = fieldText(state, object.id, field) as Controller;
    if (!editable) return <PropertyRow label={label} value={c.controllers[committedValue(state, object.id, field) as Controller]} />;
    return (
      <PropertyRow label={label}>
        <SegmentedControl legend={label} value={value} onChange={edit}
          options={spec.choices.map((choice) => ({ value: choice, label: c.controllers[choice] }))} />
      </PropertyRow>
    );
  }

  const stored = committedValue(state, object.id, field) as number;
  if (!editable) return <QuantityRow label={label} def={spec.def} value={stored} missingLabel={c.noValue} />;
  // The limit is shown where it applies, and named as fixture data.
  const fixtureRange = field === 'laneWidth' || field === 'speedLimit';
  const related = field === 'setSpeed' ? c.roadLimit(fmt(numberOf(state, 'road', 'speedLimit'), 0)) : undefined;
  return (
    <PropertyRow label={label}>
      <QuantityField label={label} hideLabel def={spec.def} value={stored} draft={draftOf(state, object.id, field)}
        onDraftChange={(text) => dispatch({ type: 'edit', id: object.id, field, text })}
        onEnter={() => dispatch({ type: 'apply', id: object.id })}
        errorLabel={c.error} pendingLabel={c.notApplied} describeProblem={c.problems}
        hint={fixtureRange ? c.fixtureLimit(spec.def.min!, spec.def.max!, spec.def.unit, spec.def.displayDecimals) : related} />
    </PropertyRow>
  );
}

/** Where an object sits: references to the objects that own that data. */
function PlacementRows({ object }: { object: SceneObject }) {
  const c = useCopy();
  const { state, dispatch, focusSubjectNext } = useStudio();
  const open = (id: ObjectId) => {
    focusSubjectNext();
    dispatch({ type: 'select', id });
  };
  const lane = laneOf(numberOf(state, object.id, 't'), numberOf(state, 'lane', 'laneWidth'));
  return (
    <>
      <PropertyRow label={c.roadRef} value={<ReferenceLink mono aria-label={c.openRoad} onClick={() => open('road')}>road_0412</ReferenceLink>} />
      {lane === '-1' ? (
        <PropertyRow label={c.lane} value={<ReferenceLink aria-label={c.openLane} onClick={() => open('lane')}>−1</ReferenceLink>} />
      ) : (
        <PropertyRow label={c.lane} value={lane ?? c.offRoad} />
      )}
    </>
  );
}

/** What the run says about this object at the clock, on the same columns as its start. */
function ObservedRows({ object }: { object: SceneObject }) {
  const c = useCopy();
  const { state } = useStudio();
  const { t } = useSim(false);
  const observed = runState(state.scene, object.id, t);
  if (!observed) return null;
  const lane = laneOf(observed.t, numberOf(state, 'lane', 'laneWidth'));
  const def = (field: 's' | 't' | 'heading') => {
    const spec = FIELDS[field];
    return spec.type === 'number' ? spec.def : { unit: '', displayDecimals: 0 };
  };
  return (
    <Section title={c.observed}>
      <PropertyGrid>
        <QuantityRow label={c.sAlong} def={def('s')} value={observed.s} />
        <QuantityRow label={c.tLateral} def={def('t')} value={observed.t} />
        <QuantityRow label={c.observedSpeed} def={{ unit: 'km/h', displayDecimals: 1 }} value={observed.speed} />
        {object.fields.includes('heading') ? <QuantityRow label={c.heading} def={def('heading')} value={observed.heading} /> : null}
        <PropertyRow label={c.lane} value={lane ? lane.replace('-', '−') : c.offRoad} />
      </PropertyGrid>
    </Section>
  );
}

function ObjectSections({ object }: { object: SceneObject }) {
  const c = useCopy();
  const groups = [...new Set(object.fields.map((field) => FIELDS[field].group))];
  const events = EVENTS.filter((event) => event.object === object.id);
  return (
    <>
      {groups.map((group) => (
        <Section key={group} title={groupLabel(c, group)}>
          {group === 'position' ? <p className="datum-meta scr-section-lead">{c.frameNote}</p> : null}
          <PropertyGrid>
            {group === 'position' && (object.kind === 'vehicle' || object.kind === 'person') ? <PlacementRows object={object} /> : null}
            {group === 'geometry' ? (
              <>
                <PropertyRow label={c.laneType} value={c.laneTypeDriving} />
                <PropertyRow label={c.roadRef} value="road_0412" mono />
              </>
            ) : null}
            {group === 'rules' ? <PropertyRow label={c.laneCount} value={2} /> : null}
            {object.fields.filter((field) => FIELDS[field].group === group).map((field) => (
              <FieldRow key={field} object={object} field={field} />
            ))}
          </PropertyGrid>
        </Section>
      ))}
      <ObservedRows object={object} />
      <Section key={object.id} title={events.length ? `${c.events} (${events.length})` : c.events} defaultOpen={false}>
        {events.length ? <EventRows events={events} /> : <p className="datum-meta scr-section-note">{c.noEvents}</p>}
      </Section>
    </>
  );
}

/** Commit actions for the selected object. Their availability follows the drafts. */
function InspectorActions({ object }: { object: SceneObject }) {
  const c = useCopy();
  const { state, dispatch } = useStudio();
  const id = object.id;
  const pending = pendingFields(state, id).length;
  const invalid = invalidFields(state, id).length;
  const note = invalid ? c.fixFirst(invalid) : pending ? c.pendingCount(pending) : state.applied === id ? c.appliedNote : c.noChanges;
  return (
    <CommitBar note={note} applyLabel={c.apply} revertLabel={c.reset} canApply={canApply(state, id)} canRevert={canRevert(state, id)}
      onApply={() => dispatch({ type: 'apply', id })} onRevert={() => dispatch({ type: 'revert', id })} />
  );
}

/** Findings on this object, so its problems are visible without opening the dock. */
function ObjectFindings({ object, onShow }: { object: SceneObject; onShow?: () => void }) {
  const c = useCopy();
  const { state } = useStudio();
  const found = diagnostics(state).filter((finding) => finding.object === object.id);
  if (found.length === 0) return null;
  const tone = found.some((f) => f.level === 'error') ? 'error' : 'warning';
  return (
    <div className="scr-notice">
      <Status tone={tone}>{c.forThisObject(found.length)}</Status>
      {onShow ? <Button onClick={onShow}>{c.showDiagnostics}</Button> : null}
    </div>
  );
}

/** Commands on the selected object. Deleting asks first, and can be undone. */
function ObjectMenu({ object }: { object: SceneObject }) {
  const c = useCopy();
  const { state, dispatch, confirmDelete } = useStudio();
  const revertable = canRevert(state, object.id);
  // A menu of nothing but disabled items leaves focus nowhere; the button says why instead.
  if (!revertable && !object.deletable) {
    return (
      <Tooltip text={c.noObjectActions}>
        <Button variant="ghost" iconOnly icon={<Ellipsis />} aria-label={c.objectActions} unavailable />
      </Tooltip>
    );
  }
  return (
    <Menu label={c.objectActions} tooltip={c.objectActions} placement="bottom end"
      trigger={<Button variant="ghost" iconOnly icon={<Ellipsis />} aria-label={c.objectActions} />}>
      <MenuItem id="revert" icon={<Undo2 />} disabled={!revertable} onAction={() => dispatch({ type: 'revert', id: object.id })}>{c.revertChanges}</MenuItem>
      <MenuSeparator />
      <MenuItem id="delete" icon={<Trash2 />} danger disabled={!object.deletable} note={object.deletable ? undefined : c.deleteProtected}
        textValue={c.deleteObject} onAction={() => confirmDelete(object.id)}>{c.deleteObject}</MenuItem>
    </Menu>
  );
}

/** The selected object: its name, what can be done to it now, and its properties. */
export function Inspector({ className, onShowDiagnostics, actions, id }: { className?: string; onShowDiagnostics?: () => void; actions?: ReactNode; id?: string }) {
  const c = useCopy();
  const { state, dispatch, focusSubjectNext, takeFocusRequest } = useStudio();
  const active = selected(state);
  const object = active ? objectOf(active) : null;
  const subject = useRef<HTMLSpanElement>(null);

  // A reference or a mode switch replaces the button that was pressed.
  useEffect(() => {
    if (takeFocusRequest()) subject.current?.focus();
  });

  if (!object) {
    return (
      <Panel id={id} title={<Subject ref={subject} name={c.noSelection} />} className={className} actions={actions}>
        <p className="datum-meta scr-note">{c.noSelectionHint}</p>
      </Panel>
    );
  }

  const editable = isEditable(state, object.id);
  return (
    <Panel id={id} className={className} level={2} aria-labelledby={undefined} aria-label={`${c.inspector}: ${objectName(c, state, object.id)}`}
      actions={<><ObjectMenu object={object} />{actions}</>}
      title={<Subject ref={subject} name={objectName(c, state, object.id)} kind={c.kinds[object.kind]} />}
      footer={editable ? <InspectorActions object={object} /> : undefined}>
      {editable ? null : (
        <div className="scr-notice">
          <span className="datum-meta">{c.readOnlyIn(modeLabel(c, state.mode))}</span>
          <Button onClick={() => { focusSubjectNext(); dispatch({ type: 'mode', mode: object.mode }); }}>{c.switchTo(modeLabel(c, object.mode))}</Button>
        </div>
      )}
      <ObjectFindings object={object} onShow={onShowDiagnostics} />
      <ObjectSections object={object} />
    </Panel>
  );
}

/* --- Dock views --------------------------------------------------------------- */

function findingText(c: Copy, finding: Finding) {
  switch (finding.code) {
    case 'laneNarrow': return c.findings.laneNarrow(finding.width, finding.advisory);
    case 'overLimit': return c.findings.overLimit(finding.speed, finding.limit);
    default: return c.findings[finding.code];
  }
}

/** The committed scene's findings. A row about the selection is marked; its place opens it. */
export function DiagnosticsTable() {
  const c = useCopy();
  const { state, dispatch } = useStudio();
  const findings = diagnostics(state);
  return (
    <table className="scr-table">
      <thead><tr><th scope="col">{c.level}</th><th scope="col">{c.where}</th><th scope="col">{c.message}</th></tr></thead>
      <tbody>
        {findings.map((finding, i) => {
          const { object } = finding;
          return (
            <tr key={i} aria-current={object && object === selected(state) ? 'true' : undefined}>
              <td><Status tone={TONE[finding.level]}>{c.levels[finding.level]}</Status></td>
              <td className="datum-mono">
                {object ? (
                  <Button variant="ghost" className="scr-cell-button datum-mono" aria-label={c.whereOpens(finding.where, objectName(c, state, object))}
                    onClick={() => dispatch({ type: 'select', id: object })}>{finding.where}</Button>
                ) : finding.where}
              </td>
              <td>{findingText(c, finding)}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function EventRows({ events }: { events: typeof EVENTS }) {
  const c = useCopy();
  const { state, dispatch } = useStudio();
  const { seek } = useSim(false);
  return (
    <table className="scr-table">
      <thead><tr><th scope="col">{c.time}</th><th scope="col">{c.object}</th><th scope="col">{c.event}</th></tr></thead>
      <tbody>
        {events.map((event) => {
          const time = formatClock(event.t);
          return (
            <tr key={`${event.t}-${event.object}`} aria-current={event.object === selected(state) ? 'true' : undefined}>
              <td className="datum-mono">
                <Button variant="ghost" className="scr-cell-button datum-mono" aria-label={c.seekTo(time)} onClick={() => seek(event.t)}>{time}</Button>
              </td>
              <td>
                <Button variant="ghost" className="scr-cell-button" aria-label={c.openObject(objectName(c, state, event.object))}
                  onClick={() => dispatch({ type: 'select', id: event.object })}>{objectName(c, state, event.object)}</Button>
              </td>
              <td>{c.eventNames[event.code]}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

export function EventsTable() {
  const { state } = useStudio();
  return <EventRows events={EVENTS.filter((event) => !isRemoved(state, event.object))} />;
}

/** Status bar counts: the same findings the Diagnostics view lists. */
export function SceneStatus({ onShowDiagnostics }: { onShowDiagnostics?: () => void }) {
  const c = useCopy();
  const { state } = useStudio();
  const findings = diagnostics(state);
  const errors = countOf(findings, 'error');
  const warnings = countOf(findings, 'warning');
  return (
    <>
      <Status tone="success">{c.connected}</Status>
      {errors ? <Status tone="error">{c.errorCount(errors)}</Status> : <Status tone="success">{c.validated}</Status>}
      {warnings ? (
        <Popover label={c.findingsTitle} placement="top start"
          trigger={<button type="button" className="datum-statusbar-button"><Status tone="warning">{c.warningCount(warnings)}</Status></button>}>
          {(close) => (
            <>
              <h3 className="datum-dialog-title">{c.findingsTitle}</h3>
              <ul className="scr-findings">
                {findings.filter((finding) => finding.level !== 'info').map((finding, i) => (
                  <li key={i}><Status tone={TONE[finding.level]}>{c.levels[finding.level]}</Status><span>{findingText(c, finding)}</span></li>
                ))}
              </ul>
              {onShowDiagnostics ? <div><Button onClick={() => { close(); onShowDiagnostics(); }}>{c.showDiagnostics}</Button></div> : null}
            </>
          )}
        </Popover>
      ) : null}
    </>
  );
}

/**
 * Results that otherwise change silently: Save, Undo, Redo, the warning count,
 * read-only. Three regions, so a change to one never repeats the others, and all
 * mounted from the start, or the first change is not announced.
 */
export function SceneAnnouncer() {
  const c = useCopy();
  const { state } = useStudio();
  const findings = diagnostics(state);
  const active = selected(state);
  const object = active ? objectOf(active) : null;
  const readOnly = object && !isEditable(state, object.id) ? c.readOnlyIn(modeLabel(c, state.mode)) : null;
  // A second Undo reads the same: the space toggles, so the text still changes.
  const notice = state.notice ? `${c.notices[state.notice]}${state.past.length % 2 ? '\u00a0' : ''}` : '';
  return (
    <>
      <p role="status" className="datum-visually-hidden" data-announce="notice">{notice}</p>
      <p role="status" className="datum-visually-hidden" data-announce="count">{c.warningCount(countOf(findings, 'warning'))}</p>
      <p role="status" className="datum-visually-hidden" data-announce="mode">{readOnly}</p>
    </>
  );
}

export const findingCount = (state: StudioState) => diagnostics(state).length;

/* --- Viewport ----------------------------------------------------------------- */

const TONES: Partial<Record<ObjectId, RoadEntity['tone']>> = { ego: 'data.series-1', t1: 'data.series-2' };

// Road objects are not entities on the road; the rest take their place from the run.
const ON_ROAD = OBJECTS.filter((object) => object.kind !== 'road' && object.kind !== 'lane');

const SHAPES: Partial<Record<ObjectKind, RoadEntity['shape']>> = { person: 'person', prop: 'prop', vehicle: 'vehicle' };

/** Representative traffic for the busy fixture, placed around ego. Never selectable. */
const TRAFFIC: ReadonlyArray<{ id: string; ahead: number; t: number; shape: RoadEntity['shape'] }> = [
  { id: 'a', ahead: -60, t: -1.75, shape: 'vehicle' },
  { id: 'b', ahead: -34, t: 1.75, shape: 'vehicle' },
  { id: 'c', ahead: -22, t: -1.75, shape: 'vehicle' },
  { id: 'd', ahead: 6, t: 1.75, shape: 'vehicle' },
  { id: 'e', ahead: 28, t: 1.75, shape: 'vehicle' },
  { id: 'f', ahead: 62, t: -1.75, shape: 'vehicle' },
  { id: 'g', ahead: 36, t: 5.2, shape: 'person' },
  { id: 'h', ahead: 41, t: 5.4, shape: 'person' },
  { id: 'i', ahead: -8, t: -5.2, shape: 'person' },
];

/** Who a camera follows or centres on: the selected object, else ego. */
function focusPoint(state: StudioState, time: number) {
  const active = selected(state);
  return (active && runState(state.scene, active, time)?.point) || runState(state.scene, 'ego', time)!.point;
}

/** Chase holds ego left of centre, so more of the road ahead is in view. */
const CHASE_ANCHOR = 0.38;

/** Camera modes and Recenter, on the specimen's one camera state. */
export function StudioCameraControls() {
  const c = useCopy();
  const { state, camera, setCamera } = useStudio();
  const { t } = useSim(false);
  const egoName = objectName(c, state, 'ego');
  const active = selected(state);
  const onRoad = active && runState(state.scene, active, t);
  const subjectName = active && onRoad ? objectName(c, state, active) : egoName;
  const chasing = camera.mode === 'chase';
  return (
    <CameraControls mode={camera.mode}
      onModeChange={(mode) => setCamera({
        mode,
        // Entering Free keeps the current view; it only stops following.
        held: mode === 'free' ? { point: runState(state.scene, 'ego', t)!.point, anchor: CHASE_ANCHOR } : null,
      })}
      recenterLabel={c.recenterOn(chasing ? egoName : subjectName)}
      recenterReason={chasing ? c.alreadyCentred(egoName) : undefined}
      onRecenter={() => setCamera({ mode: 'free', held: { point: focusPoint(state, t), anchor: 0.5 } })} />
  );
}

/**
 * The plan at the simulation clock. It draws the committed scene's run: an unapplied
 * draft has not happened. Inspecting a chart moves neither the clock nor the plan.
 */
export function StudioViewport() {
  const c = useCopy();
  const { state, camera } = useStudio();
  const { t } = useSim(false);
  const active = selected(state);
  const scene = useMemo(() => {
    const ego = runState(state.scene, 'ego', t)!;
    const placed = visibleObjectsOnRoad(state).map((object): RoadEntity => {
      const run = runState(state.scene, object.id, t)!;
      return {
        id: object.id,
        point: run.point,
        heading: run.heading,
        shape: SHAPES[object.kind] ?? 'prop',
        tone: TONES[object.id] ?? 'text.secondary',
        selected: object.id === active,
        ghost: object.hidden,
      };
    });
    const traffic = TRAFFIC.map(({ id, ahead, t: lateral, shape }): RoadEntity => ({
      id, shape, heading: lateral > 0 ? 267.5 : 87.5, tone: 'text.secondary', point: roadPoint(ego.s + ahead, lateral),
    }));
    const start = active ? runState(state.scene, active, 0) : null;
    return {
      laneWidth: numberOf(state, 'lane', 'laneWidth'),
      entities: state.fixture === 'stress' ? [...traffic, ...placed] : placed,
      camera: camera.held ?? { point: ego.point, anchor: CHASE_ANCHOR },
      highlight: active === 'road' ? 'road' as const : active === 'lane' ? 'lane' as const : undefined,
      start: start?.point,
      busy: state.fixture === 'stress',
      tag: active ? objectName(c, state, active) : undefined,
    };
  }, [state, t, camera, active, c]);
  const name = active ? objectName(c, state, active) : c.nothing;
  const cameraName = camera.mode === 'chase' ? c.chase : camera.mode === 'cockpit' ? c.cockpit : c.free;
  return (
    <Viewport kind="road" label={c.viewportLabel(cameraName, name)} scene={scene}
      copy={{ north: c.north, northShort: c.northShort, note: c.planNote, start: c.startMark }} />
  );
}

const visibleObjectsOnRoad = (state: StudioState) =>
  ON_ROAD.filter((object) => !isRemoved(state, object.id) && (state.showHidden || !object.hidden));
