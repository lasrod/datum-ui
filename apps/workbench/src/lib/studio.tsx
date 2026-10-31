// The Simulation Studio specimen's parts. All of them read one state (studioModel),
// so selecting or editing in one place shows everywhere. Built only from
// @datum-ui/react; the layout around them belongs to the screen.
import { createContext, useContext, useEffect, useId, useMemo, useReducer, useRef, useState, type Dispatch, type ReactNode } from 'react';
import { Box, Car, Ellipsis, PersonStanding, Route, Trash2, Undo2, Waypoints } from 'lucide-react';
import {
  Button,
  Checkbox,
  Dialog,
  Field,
  ListBox,
  Menu,
  MenuItem,
  MenuSeparator,
  Panel,
  Popover,
  PropertyGrid,
  PropertyRow,
  Section,
  SegmentedControl,
  Status,
  Tooltip,
  type Tone,
} from '@datum-ui/react';
import { useCopy, type Copy } from './copy';
import { fmt, formatClock, useSim } from './parts';
import {
  canApply,
  canRevert,
  committedValue,
  countOf,
  diagnostics,
  EVENTS,
  FIELDS,
  fieldProblem,
  fieldText,
  initialState,
  invalidFields,
  isEditable,
  isRemoved,
  numberOf,
  objectOf,
  OBJECTS,
  pendingFields,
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
  type Problem,
  type SceneObject,
  type StudioState,
} from './studioModel';
import { Viewport, type RoadEntity } from './Viewport';

interface Studio {
  state: StudioState;
  dispatch: Dispatch<Action>;
  /** Call before an action that removes the focused control: focus goes to the subject. */
  focusSubjectNext: () => void;
  takeFocusRequest: () => boolean;
  /** Asks before deleting. Held here, so a layout change cannot close the question. */
  confirmDelete: (id: ObjectId) => void;
}

const StudioContext = createContext<Studio | null>(null);

export function StudioProvider({ fixture = 'reference', children }: { fixture?: Fixture; children: ReactNode }) {
  const [state, dispatch] = useReducer(studioReducer, fixture, initialState);
  const focusRequest = useRef(false);
  const [deleting, setDeleting] = useState<ObjectId | null>(null);
  const value = useMemo(() => ({
    state,
    dispatch,
    confirmDelete: setDeleting,
    focusSubjectNext: () => { focusRequest.current = true; },
    takeFocusRequest: () => {
      const requested = focusRequest.current;
      focusRequest.current = false;
      return requested;
    },
  }), [state]);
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
    <ListBox label={c.outliner} value={state.selection} onChange={(id) => dispatch({ type: 'select', id })}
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

const problemText = (c: Copy, problem: Problem) => {
  if (problem.code === 'number') return c.problemNumber;
  const { limits, unit, decimals } = problem;
  return problem.code === 'min' ? c.problemMin(limits.min, unit, decimals) : c.problemMax(limits.max, unit, decimals);
};

const fieldLabel = (c: Copy, field: FieldId) => ({
  s: 's', t: 't', heading: c.heading, targetSpeed: c.targetSpeed, walkSpeed: c.walkSpeed,
  controller: c.controller, laneWidth: c.laneWidth, speedLimit: c.speedLimitLabel,
})[field];

const groupLabel = (c: Copy, group: Group) => ({
  position: c.position, behaviour: c.behaviour, geometry: c.geometry, rules: c.rules,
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

  if (!editable) {
    return <PropertyRow label={label} value={fmt(Number(committedValue(state, object.id, field)), spec.decimals)} unit={spec.unit} />;
  }
  const text = fieldText(state, object.id, field);
  const problem = fieldProblem(spec, text);
  // The limit is shown where it applies, and named as fixture data.
  const limited = field === 'laneWidth' || field === 'speedLimit';
  return (
    <PropertyRow label={label}>
      <Field label={label} hideLabel unit={spec.unit} numeric value={text} errorLabel={c.error}
        error={problem ? problemText(c, problem) : undefined}
        hint={limited ? c.fixtureLimit(spec.limits.min, spec.limits.max, spec.unit, spec.decimals) : undefined}
        onChange={(event) => edit(event.target.value)} />
    </PropertyRow>
  );
}

/** Where an object sits: references to the objects that own that data. */
function PlacementRows() {
  const c = useCopy();
  const { dispatch, focusSubjectNext } = useStudio();
  const open = (id: ObjectId) => {
    focusSubjectNext();
    dispatch({ type: 'select', id });
  };
  return (
    <>
      <PropertyRow label={c.roadRef}>
        <Button variant="ghost" className="scr-ref-button datum-mono" aria-label={c.openRoad} onClick={() => open('road')}>road_0412</Button>
      </PropertyRow>
      <PropertyRow label={c.lane}>
        <Button variant="ghost" className="scr-ref-button" aria-label={c.openLane} onClick={() => open('lane')}>−1</Button>
      </PropertyRow>
    </>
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
          <PropertyGrid>
            {group === 'position' && (object.kind === 'vehicle' || object.kind === 'person') ? <PlacementRows /> : null}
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
  const noteId = useId();
  const id = object.id;
  const pending = pendingFields(state, id).length;
  const invalid = invalidFields(state, id).length;
  const message = invalid ? c.fixFirst(invalid) : pending ? c.pendingCount(pending) : state.applied === id ? c.appliedNote : c.noChanges;
  return (
    <>
      <p id={noteId} role="status" className="datum-meta scr-footer-note">{message}</p>
      <Button aria-describedby={noteId} unavailable={!canRevert(state, id)} onClick={() => dispatch({ type: 'revert', id })}>{c.reset}</Button>
      <Button aria-describedby={noteId} variant="primary" unavailable={!canApply(state, id)} onClick={() => dispatch({ type: 'apply', id })}>{c.apply}</Button>
    </>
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
  const object = state.selection ? objectOf(state.selection) : null;
  const subject = useRef<HTMLSpanElement>(null);

  // A reference or a mode switch replaces the button that was pressed.
  useEffect(() => {
    if (takeFocusRequest()) subject.current?.focus();
  });

  if (!object) {
    return (
      <Panel id={id} title={<span ref={subject} tabIndex={-1} data-tier-focus="" className="datum-panel-subject">{c.noSelection}</span>} className={className} actions={actions}>
        <p className="datum-meta scr-note">{c.noSelectionHint}</p>
      </Panel>
    );
  }

  const editable = isEditable(state, object.id);
  const apply = () => dispatch({ type: 'apply', id: object.id });
  return (
    <Panel id={id} className={className} level={2} aria-labelledby={undefined} aria-label={`${c.inspector}: ${objectName(c, state, object.id)}`}
      actions={<><ObjectMenu object={object} />{actions}</>}
      title={<><span ref={subject} tabIndex={-1} data-tier-focus="" className="datum-panel-subject">{objectName(c, state, object.id)}</span><span className="datum-panel-meta">{c.kinds[object.kind]}</span></>}
      footer={editable ? <InspectorActions object={object} /> : undefined}>
      {editable ? null : (
        <div className="scr-notice">
          <span className="datum-meta">{c.readOnlyIn(modeLabel(c, state.mode))}</span>
          <Button onClick={() => { focusSubjectNext(); dispatch({ type: 'mode', mode: object.mode }); }}>{c.switchTo(modeLabel(c, object.mode))}</Button>
        </div>
      )}
      <ObjectFindings object={object} onShow={onShowDiagnostics} />
      {/* Enter commits, as Apply does; the model ignores it while a field is invalid. */}
      <div onKeyDown={(event) => { if (event.key === 'Enter' && (event.target as HTMLElement).matches('.datum-input')) apply(); }}>
        <ObjectSections object={object} />
      </div>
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
            <tr key={i} aria-current={object && object === state.selection ? 'true' : undefined}>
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
            <tr key={`${event.t}-${event.object}`} aria-current={event.object === state.selection ? 'true' : undefined}>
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
  const object = state.selection ? objectOf(state.selection) : null;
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

const MIN_S = 1120;
const MAX_S = 1340;

const TONES: Partial<Record<ObjectId, RoadEntity['tone']>> = { ego: 'data.series-1', t1: 'data.series-2' };

// Road objects are not entities on the road; the rest take their place from the scene.
const ON_ROAD = OBJECTS.filter((object) => object.kind !== 'road' && object.kind !== 'lane');

/** Representative traffic for the busy fixture, never selectable. */
const TRAFFIC: readonly RoadEntity[] = [
  { id: 'a', along: 0.1, offset: -1.75, shape: 'vehicle', tone: 'text.secondary' },
  { id: 'b', along: 0.26, offset: 1.75, shape: 'vehicle', tone: 'text.secondary' },
  { id: 'c', along: 0.34, offset: -1.75, shape: 'vehicle', tone: 'text.secondary' },
  { id: 'd', along: 0.52, offset: 1.75, shape: 'vehicle', tone: 'text.secondary' },
  { id: 'e', along: 0.62, offset: 1.75, shape: 'vehicle', tone: 'text.secondary' },
  { id: 'f', along: 0.88, offset: -1.75, shape: 'vehicle', tone: 'text.secondary' },
  { id: 'g', along: 0.71, offset: 5.2, shape: 'person', tone: 'text.secondary' },
  { id: 'h', along: 0.74, offset: 5.4, shape: 'person', tone: 'text.secondary' },
  { id: 'i', along: 0.45, offset: -5.2, shape: 'person', tone: 'text.secondary' },
];

/** The viewport draws the committed scene: an unapplied draft has not happened. */
export function StudioViewport() {
  const c = useCopy();
  const { state } = useStudio();
  const { t } = useSim(false);
  const selection = state.selection;
  const entities = useMemo(() => {
    const placed = visibleObjectsOnRoad(state).map((object): RoadEntity => ({
      id: object.id,
      along: (numberOf(state, object.id, 's') - MIN_S) / (MAX_S - MIN_S),
      offset: numberOf(state, object.id, 't'),
      shape: object.kind === 'person' ? 'person' : object.kind === 'prop' ? 'prop' : 'vehicle',
      tone: TONES[object.id] ?? 'text.secondary',
      selected: object.id === selection,
      ghost: object.hidden,
    }));
    return state.fixture === 'stress' ? [...TRAFFIC, ...placed] : placed;
  }, [state, selection]);
  const name = selection ? objectName(c, state, selection) : c.nothing;
  return (
    <Viewport kind="road" label={c.viewportLabel(name)}
      scene={{
        laneWidth: numberOf(state, 'lane', 'laneWidth'),
        entities,
        highlight: selection === 'road' ? 'road' : selection === 'lane' ? 'lane' : undefined,
        travelled: t,
        busy: state.fixture === 'stress',
        tag: selection ? name : undefined,
      }} />
  );
}

const visibleObjectsOnRoad = (state: StudioState) =>
  ON_ROAD.filter((object) => !isRemoved(state, object.id) && (state.showHidden || !object.hidden));

