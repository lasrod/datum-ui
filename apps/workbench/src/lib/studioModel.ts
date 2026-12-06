// The Simulation Studio specimen's demonstration state: one scene, one selection,
// and the edits in progress. Pure functions, so the rules can be tested without a
// screen. Nothing here is a product requirement: every value and limit is fixture
// data, chosen to exercise the UI.
//
// Mode and selection are independent. Selection says what you are looking at; it
// works in every mode, and changing it never changes the mode. Mode says what you
// can change: an object is editable only in the mode that owns it, and anything
// else is shown read-only with a way to switch. Changing mode never changes the
// selection and never discards edits.
//
// Edits are pending. Each field holds a draft until Apply commits the object's
// drafts as one undoable step, and Revert discards them. Drafts belong to the
// object, so selecting something else keeps them. Two kinds of problem stay apart:
// a draft problem is on a value that has not happened yet, it blocks Apply and shows
// on the field; a diagnostic is on the committed scene and does not block anything.
//
// The scene stores numbers and drafts store text. Only a pending field is written on
// Apply, as the exact value parsed, so display rounding never reaches the scene.
//
// The selection is a subject: a set of ids with one active member. It has at most one
// member today, and every read goes through `selected`, so a selection set can arrive
// without changing the hierarchy (docs/component-contract.md, Selection and subject).

export type Mode = 'road' | 'scenario' | 'area';
import { parseQuantity, quantityProblem, type QuantityDef, type QuantityProblem } from '@assurance-forge/datum-quantity';

export type ObjectKind = 'vehicle' | 'person' | 'prop' | 'road' | 'lane';
export type ObjectId = 'ego' | 't1' | 't2' | 'p3' | 'parked' | 'bus' | 'road' | 'lane';
export type FieldId = 's' | 't' | 'heading' | 'setSpeed' | 'walkSpeed' | 'controller' | 'laneWidth' | 'speedLimit';
export type Group = 'position' | 'behaviour' | 'geometry' | 'rules';
export type Fixture = 'reference' | 'validation' | 'stress';
export type Controller = 'default' | 'external' | 'none';

export type FieldSpec =
  | { id: FieldId; group: Group; type: 'number'; def: QuantityDef }
  | { id: FieldId; group: Group; type: 'choice'; choices: readonly Controller[] };

/** Limits and steps here are demonstration values, shown in the UI as such. */
const number = (id: FieldId, group: Group, def: QuantityDef): FieldSpec => ({ id, group, type: 'number', def });

export const FIELDS: Record<FieldId, FieldSpec> = {
  s: number('s', 'position', { unit: 'm', displayDecimals: 3, min: 1100, max: 1400, step: 1 }),
  t: number('t', 'position', { unit: 'm', displayDecimals: 3, min: -6, max: 6, step: 0.1 }),
  heading: number('heading', 'position', { unit: '°', displayDecimals: 1, min: 0, max: 360, wrap: true, step: 1 }),
  setSpeed: number('setSpeed', 'behaviour', { unit: 'km/h', displayDecimals: 0, min: 0, max: 130, step: 1 }),
  walkSpeed: number('walkSpeed', 'behaviour', { unit: 'km/h', displayDecimals: 1, min: 0, max: 12, step: 0.1 }),
  controller: { id: 'controller', group: 'behaviour', type: 'choice', choices: ['default', 'external', 'none'] },
  laneWidth: number('laneWidth', 'geometry', { unit: 'm', displayDecimals: 2, min: 2, max: 5, step: 0.1 }),
  speedLimit: number('speedLimit', 'rules', { unit: 'km/h', displayDecimals: 0, min: 10, max: 130, step: 5 }),
};

/** Below this a committed lane width is reported, but allowed. A fixture value. */
export const LANE_WIDTH_ADVISORY = 2.5;

export interface SceneObject {
  id: ObjectId;
  kind: ObjectKind;
  /** The mode in which this object can be edited. */
  mode: Mode;
  fields: readonly FieldId[];
  level?: number;
  /** Excluded from the outliner and viewport unless hidden entities are shown. */
  hidden?: boolean;
  /** Can be deleted here. Ego, the road and what telemetry compares cannot. */
  deletable?: boolean;
}

const VEHICLE: readonly FieldId[] = ['s', 't', 'heading', 'setSpeed', 'controller'];

export const OBJECTS: readonly SceneObject[] = [
  { id: 'ego', kind: 'vehicle', mode: 'scenario', fields: VEHICLE },
  { id: 't1', kind: 'vehicle', mode: 'scenario', fields: VEHICLE },
  { id: 't2', kind: 'vehicle', mode: 'scenario', fields: VEHICLE, deletable: true },
  { id: 'parked', kind: 'vehicle', mode: 'scenario', fields: VEHICLE, hidden: true, deletable: true },
  { id: 'p3', kind: 'person', mode: 'scenario', fields: ['s', 't', 'walkSpeed'], deletable: true },
  { id: 'road', kind: 'road', mode: 'road', fields: ['speedLimit'] },
  { id: 'lane', kind: 'lane', mode: 'road', fields: ['laneWidth'], level: 2 },
  { id: 'bus', kind: 'prop', mode: 'area', fields: ['s', 't', 'heading'], deletable: true },
];

export const objectOf = (id: ObjectId) => OBJECTS.find((o) => o.id === id)!;

/** The object an outliner row sits under: the nearest earlier object at a lower level. */
export function parentOf(id: ObjectId): ObjectId | null {
  const index = OBJECTS.findIndex((o) => o.id === id);
  const level = OBJECTS[index]?.level ?? 1;
  for (let i = index - 1; i >= 0; i--) if ((OBJECTS[i]!.level ?? 1) < level) return OBJECTS[i]!.id;
  return null;
}

type Values = Partial<Record<FieldId, number | Controller>>;
/** Deletion is part of the scene, so one undo step brings an object back. */
export type Scene = Record<ObjectId, Values & { removed?: boolean }>;

export const SCENE: Scene = {
  ego: { s: 1204.375, t: -1.25, heading: 87.5, setSpeed: 50, controller: 'default' },
  t1: { s: 1262, t: -1.25, heading: 87.5, setSpeed: 46, controller: 'default' },
  t2: { s: 1171.5, t: 1.75, heading: 267.5, setSpeed: 42, controller: 'external' },
  parked: { s: 1236, t: 4.1, heading: 87.5, setSpeed: 0, controller: 'none' },
  p3: { s: 1290, t: 5.2, walkSpeed: 4.8 },
  road: { speedLimit: 60 },
  lane: { laneWidth: 3.5 },
  bus: { s: 1218, t: 5.6, heading: 87.5 },
};

/** Which lane each object sits in, as fixture data. Off the road's lanes if absent. */
export const LANES: Partial<Record<ObjectId, '-1' | '+1'>> = { ego: '-1', t1: '-1', t2: '+1' };

export type Drafts = Partial<Record<ObjectId, Partial<Record<FieldId, string>>>>;

/** What is selected. `active` is the member that drives focus and the viewport tag. */
export interface Subject {
  ids: readonly ObjectId[];
  active: ObjectId | null;
}

const subjectOf = (id: ObjectId | null): Subject => ({ ids: id ? [id] : [], active: id });

export interface StudioState {
  fixture: Fixture;
  mode: Mode;
  subject: Subject;
  showHidden: boolean;
  /** Open branches in the outliner. Selecting an object opens the branches above it. */
  expanded: ReadonlySet<ObjectId>;
  scene: Scene;
  drafts: Drafts;
  /** Scenes before and after the current one, one entry per Apply. */
  past: readonly Scene[];
  future: readonly Scene[];
  saved: boolean;
  /** The object whose last Apply should be confirmed, until the next edit. */
  applied: ObjectId | null;
  /** The last project-level result, for the live region. */
  notice: 'saved' | 'undone' | 'redone' | 'removed' | null;
  /** How many results have been said, so the same one said twice still changes the region. */
  notices: number;
}

/** The active member of the subject. */
export const selected = (state: StudioState) => state.subject.active;

export function initialState(fixture: Fixture = 'reference'): StudioState {
  const base: StudioState = {
    fixture, mode: 'scenario', subject: subjectOf('ego'), showHidden: false, expanded: new Set(['road']), scene: SCENE, drafts: {},
    past: [], future: [], saved: true, applied: null, notice: null, notices: 0,
  };
  if (fixture === 'validation') {
    // An entry the fixture's limits reject, in the object it belongs to.
    return { ...base, mode: 'road', subject: subjectOf('lane'), drafts: { lane: { laneWidth: '1.20' } } };
  }
  if (fixture === 'stress') {
    // Everything at once: long names, valid and invalid drafts, committed warnings.
    return {
      ...base, subject: subjectOf('t2'), showHidden: true, saved: false,
      scene: { ...SCENE, lane: { laneWidth: 2.3 }, t2: { ...SCENE.t2, setSpeed: 72 } },
      drafts: { t2: { s: '1180.000', heading: '400.0' }, ego: { setSpeed: '45' } },
    };
  }
  return base;
}

/* --- Reading ---------------------------------------------------------------- */

/** What is wrong with this text as a value of this field, if anything. */
export function fieldProblem(spec: FieldSpec, text: string): QuantityProblem | null {
  return spec.type === 'number' ? quantityProblem(text, spec.def) : null;
}

export const committedValue = (state: StudioState, id: ObjectId, field: FieldId) => state.scene[id][field];

export const draftOf = (state: StudioState, id: ObjectId, field: FieldId) => state.drafts[id]?.[field];

/** What a field shows: the draft if there is one, else the committed value. */
export const fieldText = (state: StudioState, id: ObjectId, field: FieldId) =>
  draftOf(state, id, field) ?? String(committedValue(state, id, field) ?? '');

/** A draft exists only if its value differs from the exact stored value. */
function sameValue(spec: FieldSpec, text: string, committed: number | Controller | undefined) {
  if (spec.type !== 'number') return text === committed;
  const parsed = parseQuantity(text, spec.def);
  return parsed.kind === 'value' && parsed.value === committed;
}

export const pendingFields = (state: StudioState, id: ObjectId): FieldId[] =>
  Object.keys(state.drafts[id] ?? {}) as FieldId[];

export const invalidFields = (state: StudioState, id: ObjectId): FieldId[] =>
  pendingFields(state, id).filter((field) => fieldProblem(FIELDS[field], fieldText(state, id, field)));

export const canApply = (state: StudioState, id: ObjectId) =>
  isEditable(state, id) && pendingFields(state, id).length > 0 && invalidFields(state, id).length === 0;

export const canRevert = (state: StudioState, id: ObjectId) => pendingFields(state, id).length > 0;

export const isEditable = (state: StudioState, id: ObjectId) => objectOf(id).mode === state.mode;

export const isRemoved = (state: StudioState, id: ObjectId) => state.scene[id].removed === true;

export const editedObjects = (state: StudioState): ObjectId[] =>
  OBJECTS.filter((o) => !isRemoved(state, o.id) && pendingFields(state, o.id).length > 0).map((o) => o.id);

export const visibleObjects = (state: StudioState) =>
  OBJECTS.filter((o) => !isRemoved(state, o.id) && (state.showHidden || !o.hidden));

export const numberOf = (state: StudioState, id: ObjectId, field: FieldId) => committedValue(state, id, field) as number;

export type Level = 'error' | 'warning' | 'info';

export type Finding =
  | { code: 'laneNarrow'; level: Level; object: ObjectId; where: string; width: number; advisory: number }
  | { code: 'overLimit'; level: Level; object: ObjectId; where: string; speed: number; limit: number }
  | { code: 'noSuccessor' | 'buildingsLoaded' | 'signalUnbound' | 'elevationGap'; level: Level; object: null; where: string };

const SEVERITY: Record<Level, number> = { error: 0, warning: 1, info: 2 };

/** The committed scene's findings, worst first. Drafts do not appear here until they are applied. */
export function diagnostics(state: StudioState): Finding[] {
  const found: Finding[] = [];
  const width = numberOf(state, 'lane', 'laneWidth');
  if (width < LANE_WIDTH_ADVISORY) {
    found.push({ code: 'laneNarrow', level: 'warning', object: 'lane', where: 'road_0412 lane −1', width, advisory: LANE_WIDTH_ADVISORY });
  }
  const limit = numberOf(state, 'road', 'speedLimit');
  for (const id of ['ego', 't1', 't2'] as const) {
    if (isRemoved(state, id)) continue;
    const speed = numberOf(state, id, 'setSpeed');
    if (speed > limit) found.push({ code: 'overLimit', level: 'warning', object: id, where: 'road_0412', speed, limit });
  }
  found.push({ code: 'noSuccessor', level: 'warning', object: null, where: 'junction_17' });
  if (state.fixture === 'stress') {
    found.push({ code: 'signalUnbound', level: 'warning', object: null, where: 'signal_204' });
    found.push({ code: 'elevationGap', level: 'error', object: null, where: 'road_0398 s=88.0' });
  }
  found.push({ code: 'buildingsLoaded', level: 'info', object: null, where: 'area' });
  return found.sort((a, b) => SEVERITY[a.level] - SEVERITY[b.level]);
}

export const countOf = (findings: readonly Finding[], level: Level) => findings.filter((f) => f.level === level).length;

export type EventCode = 'brake' | 'leadSlows' | 'cross' | 'signal';

export const EVENTS: ReadonlyArray<{ t: number; object: ObjectId; code: EventCode }> = [
  { t: 12.0, object: 'ego', code: 'brake' },
  { t: 24.6, object: 't1', code: 'leadSlows' },
  { t: 31.2, object: 'p3', code: 'cross' },
  { t: 38.0, object: 'ego', code: 'signal' },
];

/* --- Changing --------------------------------------------------------------- */

export type Action =
  | { type: 'select'; id: ObjectId | null }
  | { type: 'mode'; mode: Mode }
  | { type: 'showHidden'; show: boolean }
  /** The view's own Undo, beside the checkbox: hidden entities shown again and the selection back. */
  | { type: 'undoView'; select: ObjectId | null }
  | { type: 'expanded'; ids: ReadonlySet<ObjectId> }
  /** `text` undefined removes the draft: the field is back to its stored value. */
  | { type: 'edit'; id: ObjectId; field: FieldId; text: string | undefined }
  | { type: 'apply'; id: ObjectId }
  | { type: 'revert'; id: ObjectId }
  | { type: 'remove'; id: ObjectId }
  | { type: 'undo' }
  | { type: 'redo' }
  | { type: 'save' };

const without = (drafts: Drafts, id: ObjectId): Drafts => {
  const { [id]: _removed, ...rest } = drafts;
  return rest;
};

/** The value a valid draft stands for: every digit that was typed. */
function committedFrom(spec: FieldSpec, text: string): number | Controller {
  if (spec.type === 'choice') return text as Controller;
  const parsed = parseQuantity(text, spec.def);
  if (parsed.kind !== 'value') throw new Error('Apply only runs on valid drafts');
  return parsed.value;
}

export function studioReducer(state: StudioState, action: Action): StudioState {
  switch (action.type) {
    case 'select': {
      const expanded = new Set(state.expanded);
      for (let up = action.id && parentOf(action.id); up; up = parentOf(up)) expanded.add(up);
      const opened = expanded.size !== state.expanded.size;
      return { ...state, subject: subjectOf(action.id), expanded: opened ? expanded : state.expanded, applied: null };
    }
    case 'expanded':
      return { ...state, expanded: action.ids };
    case 'mode':
      return { ...state, mode: action.mode, applied: null };
    case 'showHidden': {
      // The selection cannot stay on something the view no longer shows.
      const active = state.subject.active && objectOf(state.subject.active);
      const lost = !action.show && active && active.hidden;
      return { ...state, showHidden: action.show, subject: lost ? subjectOf(null) : state.subject };
    }
    case 'undoView': {
      const shown = { ...state, showHidden: true, notice: 'undone' as const, notices: state.notices + 1 };
      return action.select ? studioReducer(shown, { type: 'select', id: action.select }) : shown;
    }
    case 'edit': {
      const { id, field, text } = action;
      const rest = { ...state.drafts[id] };
      // Typing a field back to its committed value leaves nothing pending.
      if (text === undefined || sameValue(FIELDS[field], text, committedValue(state, id, field))) delete rest[field];
      else rest[field] = text;
      const drafts = Object.keys(rest).length ? { ...state.drafts, [id]: rest } : without(state.drafts, id);
      return { ...state, drafts, applied: null };
    }
    case 'apply': {
      const { id } = action;
      if (!canApply(state, id)) return state;
      const values = { ...state.scene[id] };
      for (const field of pendingFields(state, id)) values[field] = committedFrom(FIELDS[field], fieldText(state, id, field));
      return {
        ...state,
        scene: { ...state.scene, [id]: values },
        drafts: without(state.drafts, id),
        past: [...state.past, state.scene],
        future: [],
        saved: false,
        applied: id,
      };
    }
    case 'revert':
      return { ...state, drafts: without(state.drafts, action.id), applied: null };
    case 'remove': {
      const { id } = action;
      if (!objectOf(id).deletable) return state;
      return {
        ...state,
        scene: { ...state.scene, [id]: { ...state.scene[id], removed: true } },
        drafts: without(state.drafts, id),
        subject: state.subject.active === id ? subjectOf(null) : state.subject,
        past: [...state.past, state.scene],
        future: [],
        saved: false,
        applied: null,
        notice: 'removed',
        notices: state.notices + 1,
      };
    }
    case 'undo': {
      const previous = state.past[state.past.length - 1];
      if (!previous) return state;
      return { ...state, scene: previous, past: state.past.slice(0, -1), future: [state.scene, ...state.future], saved: false, applied: null, notice: 'undone', notices: state.notices + 1 };
    }
    case 'redo': {
      const [next, ...future] = state.future;
      if (!next) return state;
      return { ...state, scene: next, past: [...state.past, state.scene], future, saved: false, applied: null, notice: 'redone', notices: state.notices + 1 };
    }
    case 'save':
      return { ...state, saved: true, notice: 'saved', notices: state.notices + 1 };
  }
}
