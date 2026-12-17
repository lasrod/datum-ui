// The Simulation Studio specimen's parts. All of them read one state (studioModel),
// so selecting or editing in one place shows everywhere. Built only from
// @assurance-forge/datum-react; the layout around them belongs to the screen.
import { createContext, useContext, useEffect, useMemo, useReducer, useRef, useState, type Dispatch, type ReactNode } from 'react';
import { Box, Car, Ellipsis, PersonStanding, Route, Trash2, Undo2, Waypoints } from 'lucide-react';
import {
  Button,
  Checkbox,
  ConsequencePopover,
  CommitBar,
  Dialog,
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
  StatusBarButton,
  Subject,
  Tree,
  type Tone,
  type TreeNode,
  type WorkspaceView,
  Toggletip,
} from '@assurance-forge/datum-react';
import { useCopy, type Copy } from './copy';
import { fmt, formatClock, useSim } from './parts';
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
  LANES,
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
import { recording } from './recording';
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
  return (
    <Dialog role="alertdialog" title={c.deleteTitle(name)} open={id !== null} onOpenChange={(open) => { if (!open) onClose(); }}
      // A layout change can replace the control that opened it.
      returnFocus={() => document.querySelector<HTMLElement>('[data-tier-focus]')}
      actions={(close) => (
        <>
          <Button onClick={close}>{c.cancel}</Button>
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
  // The model lists objects flat, with a level; the outliner nests each under the
  // nearest earlier object at a lower level.
  const roots: TreeNode<ObjectId>[] = [];
  const open: Array<{ level: number; children: TreeNode<ObjectId>[] }> = [{ level: 0, children: roots }];
  for (const object of visibleObjects(state)) {
    const level = object.level ?? 1;
    while (open.length > 1 && open[open.length - 1]!.level >= level) open.pop();
    const node: TreeNode<ObjectId> = {
      value: object.id,
      label: objectName(c, state, object.id),
      icon: KIND_ICON[object.kind],
      meta: [
        c.kinds[object.kind],
        object.hidden ? c.hidden : null,
        pendingFields(state, object.id).length ? c.edited : null,
      ].filter(Boolean).join(' · '),
      children: [],
    };
    open[open.length - 1]!.children.push(node);
    open.push({ level, children: node.children as TreeNode<ObjectId>[] });
  }
  return (
    <Tree label={c.outliner} nodes={roots} selected={selected(state)} onSelect={(id) => dispatch({ type: 'select', id })}
      expanded={state.expanded} onExpandedChange={(ids) => dispatch({ type: 'expanded', ids })} />
  );
}

/**
 * A view preference, so it sits with the view it changes, not with an object. Hiding entities again
 * while one of them is selected also drops the selection: that is said beside the checkbox, with Undo.
 */
export function OutlinerPreferences() {
  const c = useCopy();
  const { state, dispatch } = useStudio();
  const row = useRef<HTMLDivElement>(null);
  const [dropped, setDropped] = useState<ObjectId | null>(null);
  return (
    <div ref={row}>
      <Checkbox label={c.showHidden} checked={state.showHidden}
        toggletip={<Toggletip label={c.help.moreAbout(c.showHidden)}>{c.showHiddenHelp}</Toggletip>}
        onChange={(event) => {
          const show = event.target.checked;
          const active = state.subject.active;
          dispatch({ type: 'showHidden', show });
          setDropped(!show && active && objectOf(active).hidden ? active : null);
        }} />
      <ConsequencePopover open={dropped !== null} anchor={row} message={dropped ? c.deselectedHidden(objectName(c, state, dropped)) : null}
        undo={{ label: c.undo, shortcut: c.help.undoKey, onUndo: () => {
          // Said in the project's polite region, as the project bar's Undo is.
          if (dropped) dispatch({ type: 'undoView', select: dropped });
        } }}
        onClose={() => setDropped(null)} />
    </div>
  );
}

/** The outliner as a workspace view: the dock draws its header, Hide and rail. */
export function outlinerView(c: Copy): WorkspaceView {
  return { id: 'outliner', label: c.outliner, footer: <OutlinerPreferences />, content: <OutlinerBody /> };
}

/* --- Inspector -------------------------------------------------------------- */

const fieldLabel = (c: Copy, field: FieldId) => ({
  s: c.sAlong, t: c.tLateral, heading: c.heading, setSpeed: c.setSpeed, walkSpeed: c.walkSpeed,
  controller: c.controller, laneWidth: c.laneWidth, speedLimit: c.speedLimitLabel,
})[field];

const groupLabel = (c: Copy, group: Group) => ({
  position: c.startPosition, behaviour: c.behaviour, geometry: c.geometry, rules: c.rules,
})[group];

/** What a start position's numbers are: behind a mark on each label, read when someone wants it. */
const fieldHelp = (c: Copy, field: FieldId) => ({ s: c.sHelp, t: c.tHelp, heading: c.headingHelp } as Partial<Record<FieldId, string>>)[field];

/** A field's mark, where it has one: the same wherever the field is shown. */
function fieldToggletip(c: Copy, field: FieldId) {
  const help = fieldHelp(c, field);
  return help ? <Toggletip label={c.help.moreAbout(fieldLabel(c, field))}>{help}</Toggletip> : undefined;
}

/** A field's label, with its mark where it has one. */
function helpedLabel(c: Copy, field: FieldId) {
  const toggletip = fieldToggletip(c, field);
  return toggletip ? <>{fieldLabel(c, field)}{toggletip}</> : fieldLabel(c, field);
}

/** One field of the selected object: editable in its own mode, read-only in any other. */
function FieldRow({ object, field }: { object: SceneObject; field: FieldId }) {
  const c = useCopy();
  const { state, dispatch } = useStudio();
  const spec = FIELDS[field];
  const label = fieldLabel(c, field);
  const shown = helpedLabel(c, field);
  const editable = isEditable(state, object.id);
  const edit = (text: string) => dispatch({ type: 'edit', id: object.id, field, text });

  if (spec.type === 'choice') {
    const value = fieldText(state, object.id, field) as Controller;
    if (!editable) return <PropertyRow label={shown} value={c.controllers[committedValue(state, object.id, field) as Controller]} />;
    return (
      <PropertyRow label={shown}>
        <SegmentedControl legend={label} value={value} onChange={edit}
          options={spec.choices.map((choice) => ({ value: choice, label: c.controllers[choice] }))} />
      </PropertyRow>
    );
  }

  const stored = committedValue(state, object.id, field) as number;
  if (!editable) return <QuantityRow label={label} toggletip={fieldToggletip(c, field)} def={spec.def} value={stored} missingLabel={c.noValue} />;
  // The limit is shown where it applies, and named as fixture data.
  const fixtureRange = field === 'laneWidth' || field === 'speedLimit';
  const related = field === 'setSpeed' ? c.roadLimit(fmt(numberOf(state, 'road', 'speedLimit'), 0)) : undefined;
  return (
    <PropertyRow label={shown}>
      <QuantityField label={label} hideLabel def={spec.def} value={stored} draft={draftOf(state, object.id, field)}
        onDraftChange={(text) => dispatch({ type: 'edit', id: object.id, field, text })}
        onEnter={() => dispatch({ type: 'apply', id: object.id })}
        errorLabel={c.error} pendingLabel={c.notApplied} missingLabel={c.noValue} describeProblem={c.problems}
        hint={fixtureRange ? c.fixtureLimit(spec.def.min!, spec.def.max!, spec.def.unit, spec.def.displayDecimals) : related} />
    </PropertyRow>
  );
}

/** A link to the road, which owns what is shown here by reference. */
function RoadReference() {
  const c = useCopy();
  const { dispatch, focusSubjectNext } = useStudio();
  return (
    <PropertyRow label={c.roadRef} value={(
      <ReferenceLink mono aria-label={c.openRoad} onClick={() => { focusSubjectNext(); dispatch({ type: 'select', id: 'road' }); }}>road_0412</ReferenceLink>
    )} />
  );
}

/** Where an object sits: references to the objects that own that data. */
function PlacementRows({ object }: { object: SceneObject }) {
  const c = useCopy();
  const { dispatch, focusSubjectNext } = useStudio();
  const open = (id: ObjectId) => {
    focusSubjectNext();
    dispatch({ type: 'select', id });
  };
  const lane = LANES[object.id];
  return (
    <>
      <RoadReference />
      {lane === '-1' ? (
        <PropertyRow label={c.lane} value={<ReferenceLink aria-label={c.openLane} onClick={() => open('lane')}>−1</ReferenceLink>} />
      ) : (
        <PropertyRow label={c.lane} value={lane ?? c.offRoad} />
      )}
    </>
  );
}

/** The recording at the clock, on the same columns as the start values. It holds ego only. */
function ObservedRows({ object }: { object: SceneObject }) {
  const c = useCopy();
  const { state } = useStudio();
  const { t } = useSim(false);
  const quantity = (field: 's' | 't' | 'heading') => {
    const spec = FIELDS[field];
    return spec.type === 'number' ? spec.def : { unit: '', displayDecimals: 0 };
  };
  return (
    <Section title={c.observed}>
      {object.id === 'ego' ? (
        <PropertyGrid>
          {/* The same marks as the start values: the numbers mean the same here. */}
          <QuantityRow label={fieldLabel(c, 's')} toggletip={fieldToggletip(c, 's')} def={quantity('s')} value={recording.s(t)} />
          <QuantityRow label={fieldLabel(c, 't')} toggletip={fieldToggletip(c, 't')} def={quantity('t')} value={recording.lateral(t)} />
          <QuantityRow label={fieldLabel(c, 'heading')} toggletip={fieldToggletip(c, 'heading')} def={quantity('heading')} value={recording.heading(t)} />
          <QuantityRow label={c.observedSpeed} def={{ unit: 'km/h', displayDecimals: 1 }} value={recording.egoSpeed(t)} />
        </PropertyGrid>
      ) : <p className="datum-meta scr-section-note">{c.observedFor(objectName(c, state, 'ego'))}</p>}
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
        <Section key={group} title={groupLabel(c, group)}
          // What the numbers in it are: requests, which the observed values below may not meet (decisions/0041).
          toggletip={group === 'behaviour' ? <Toggletip label={c.help.moreAbout(c.behaviour)}>{c.behaviourHelp}</Toggletip> : undefined}>
          <PropertyGrid>
            {group === 'position' && (object.kind === 'vehicle' || object.kind === 'person') ? <PlacementRows object={object} /> : null}
            {group === 'geometry' ? (
              <>
                <PropertyRow label={c.laneType} value={c.laneTypeDriving} />
                <RoadReference />
              </>
            ) : null}
            {group === 'rules' ? <PropertyRow label={c.laneCount} value={2} /> : null}
            {object.fields.filter((field) => FIELDS[field].group === group).map((field) => (
              <FieldRow key={field} object={object} field={field} />
            ))}
          </PropertyGrid>
        </Section>
      ))}
      {object.kind === 'vehicle' || object.kind === 'person' ? <ObservedRows object={object} /> : null}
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
  const blocked = invalidFields(state, id);
  const invalid = blocked.length;
  // Named, because the field may be in a closed section.
  const note = blocked[0] && invalid === 1 ? c.fixField(fieldLabel(c, blocked[0])) : invalid ? c.fixFirst(invalid) : pending ? c.pendingCount(pending) : state.applied === id ? c.appliedNote : c.noChanges;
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
      <Button variant="ghost" iconOnly icon={<Ellipsis />} aria-label={c.objectActions} unavailable reason={c.noObjectActions} />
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

/**
 * The inspector's title: the subject. It takes focus when a reference or a mode switch
 * replaces the button that was pressed, so the request waits until it is on screen.
 */
function InspectorSubject() {
  const c = useCopy();
  const { state, takeFocusRequest } = useStudio();
  const active = selected(state);
  const object = active ? objectOf(active) : null;
  const subject = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (takeFocusRequest()) subject.current?.focus();
  });
  return object
    ? <Subject ref={subject} name={objectName(c, state, object.id)} kind={c.kinds[object.kind]} />
    : <Subject ref={subject} name={c.noSelection} />;
}

/** The selected object as a workspace view: its name, what can be done to it now, and its properties. */
export function useInspectorView(onShowDiagnostics?: () => void): WorkspaceView {
  const c = useCopy();
  const { state, dispatch, focusSubjectNext } = useStudio();
  const active = selected(state);
  const object = active ? objectOf(active) : null;
  const title = <InspectorSubject />;
  if (!object) {
    return { id: 'inspector', label: c.inspector, title, content: <p className="datum-meta scr-note">{c.noSelectionHint}</p> };
  }
  const editable = isEditable(state, object.id);
  return {
    id: 'inspector',
    label: c.inspector,
    title,
    regionLabel: `${c.inspector}: ${objectName(c, state, object.id)}`,
    actions: <ObjectMenu object={object} />,
    footer: editable ? <InspectorActions object={object} /> : undefined,
    content: (
      <>
        {editable ? null : (
          <div className="scr-notice">
            <span className="datum-meta">{c.readOnlyIn(modeLabel(c, state.mode))}</span>
            <Button onClick={() => { focusSubjectNext(); dispatch({ type: 'mode', mode: object.mode }); }}>{c.switchTo(modeLabel(c, object.mode))}</Button>
          </div>
        )}
        <ObjectFindings object={object} onShow={onShowDiagnostics} />
        <ObjectSections object={object} />
      </>
    ),
  };
}

/** The inspector on its own, outside a workspace: the same view in a panel. */
export function Inspector({ onShowDiagnostics }: { onShowDiagnostics?: () => void }) {
  const view = useInspectorView(onShowDiagnostics);
  return (
    <Panel title={view.title} actions={view.actions} footer={view.footer}
      {...(view.regionLabel ? { 'aria-label': view.regionLabel, 'aria-labelledby': undefined } : {})}>
      {view.content}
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
          trigger={<StatusBarButton tone="warning">{c.warningCount(warnings)}</StatusBarButton>}>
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
  const notice = state.notice ? `${c.notices[state.notice]}${state.notices % 2 ? '\u00a0' : ''}` : '';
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
  { id: 'a', along: 0.1, offset: -1.75, heading: 87.5, shape: 'vehicle', tone: 'text.secondary' },
  { id: 'b', along: 0.26, offset: 1.75, heading: 267.5, shape: 'vehicle', tone: 'text.secondary' },
  { id: 'c', along: 0.34, offset: -1.75, heading: 87.5, shape: 'vehicle', tone: 'text.secondary' },
  { id: 'd', along: 0.52, offset: 1.75, heading: 267.5, shape: 'vehicle', tone: 'text.secondary' },
  { id: 'e', along: 0.62, offset: 1.75, heading: 267.5, shape: 'vehicle', tone: 'text.secondary' },
  { id: 'f', along: 0.88, offset: -1.75, heading: 87.5, shape: 'vehicle', tone: 'text.secondary' },
  { id: 'g', along: 0.71, offset: 5.2, heading: 0, shape: 'person', tone: 'text.secondary' },
  { id: 'h', along: 0.74, offset: 5.4, heading: 0, shape: 'person', tone: 'text.secondary' },
  { id: 'i', along: 0.45, offset: -5.2, heading: 0, shape: 'person', tone: 'text.secondary' },
];

/** The viewport draws the committed scene: an unapplied draft has not happened. */
export function StudioViewport() {
  const c = useCopy();
  const { state } = useStudio();
  const active = selected(state);
  const entities = useMemo(() => {
    const placed = visibleObjectsOnRoad(state).map((object): RoadEntity => ({
      id: object.id,
      along: (numberOf(state, object.id, 's') - MIN_S) / (MAX_S - MIN_S),
      offset: numberOf(state, object.id, 't'),
      heading: (committedValue(state, object.id, 'heading') as number | undefined) ?? 0,
      shape: object.kind === 'person' ? 'person' : object.kind === 'prop' ? 'prop' : 'vehicle',
      tone: TONES[object.id] ?? 'text.secondary',
      selected: object.id === active,
      ghost: object.hidden,
    }));
    return state.fixture === 'stress' ? [...TRAFFIC, ...placed] : placed;
  }, [state, active]);
  const name = active ? objectName(c, state, active) : c.nothing;
  return (
    <Viewport kind="road" label={c.viewportLabel(name)} note={c.schematicNote}
      scene={{
        laneWidth: numberOf(state, 'lane', 'laneWidth'),
        entities,
        highlight: active === 'road' ? 'road' : active === 'lane' ? 'lane' : undefined,
        busy: state.fixture === 'stress',
        tag: active ? name : undefined,
      }} />
  );
}

const visibleObjectsOnRoad = (state: StudioState) =>
  ON_ROAD.filter((object) => !isRemoved(state, object.id) && (state.showHidden || !object.hidden));
