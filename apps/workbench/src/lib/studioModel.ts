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

export type Mode = 'road' | 'scenario' | 'area';
export type ObjectKind = 'vehicle' | 'person' | 'prop' | 'road' | 'lane';
export type ObjectId = 'ego' | 't1' | 't2' | 'p3' | 'parked' | 'bus' | 'road' | 'lane';
export type FieldId = 's' | 't' | 'heading' | 'targetSpeed' | 'walkSpeed' | 'controller' | 'laneWidth' | 'speedLimit';
export type Group = 'position' | 'behaviour' | 'geometry' | 'rules';
export type Fixture = 'reference' | 'validation' | 'stress';
export type Controller = 'default' | 'external' | 'none';

export interface Limits {
  min: number;
  max: number;
}

export type FieldSpec =
  | { id: FieldId; group: Group; type: 'number'; unit: string; decimals: number; limits: Limits }
  | { id: FieldId; group: Group; type: 'choice'; choices: readonly Controller[] };

/** Limits here are demonstration values, shown in the UI as such. */
const number = (id: FieldId, group: Group, unit: string, decimals: number, min: number, max: number): FieldSpec =>
  ({ id, group, type: 'number', unit, decimals, limits: { min, max } });

export const FIELDS: Record<FieldId, FieldSpec> = {
  s: number('s', 'position', 'm', 3, 1100, 1400),
  t: number('t', 'position', 'm', 3, -6, 6),
  heading: number('heading', 'position', '°', 1, 0, 360),
  targetSpeed: number('targetSpeed', 'behaviour', 'km/h', 0, 0, 130),
  walkSpeed: number('walkSpeed', 'behaviour', 'km/h', 1, 0, 12),
  controller: { id: 'controller', group: 'behaviour', type: 'choice', choices: ['default', 'external', 'none'] },
  laneWidth: number('laneWidth', 'geometry', 'm', 2, 2, 5),
  speedLimit: number('speedLimit', 'rules', 'km/h', 0, 10, 130),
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

const VEHICLE: readonly FieldId[] = ['s', 't', 'heading', 'targetSpeed', 'controller'];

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

type Values = Partial<Record<FieldId, string>>;
/** Deletion is part of the scene, so one undo step brings an object back. */
export type Scene = Record<ObjectId, Values & { removed?: boolean }>;

const SCENE: Scene = {
  ego: { s: '1204.375', t: '-1.250', heading: '87.5', targetSpeed: '50', controller: 'default' },
  t1: { s: '1262.000', t: '-1.250', heading: '87.5', targetSpeed: '46', controller: 'default' },
  t2: { s: '1171.500', t: '1.750', heading: '267.5', targetSpeed: '42', controller: 'external' },
  parked: { s: '1236.000', t: '4.100', heading: '87.5', targetSpeed: '0', controller: 'none' },
  p3: { s: '1290.000', t: '5.200', walkSpeed: '4.8' },
  road: { speedLimit: '50' },
  lane: { laneWidth: '3.50' },
  bus: { s: '1218.000', t: '5.600', heading: '87.5' },
};

export type Drafts = Partial<Record<ObjectId, Values>>;

export interface StudioState {
  fixture: Fixture;
  mode: Mode;
  selection: ObjectId | null;
  showHidden: boolean;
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
}

export function initialState(fixture: Fixture = 'reference'): StudioState {
  const base: StudioState = {
    fixture, mode: 'scenario', selection: 'ego', showHidden: false, scene: SCENE, drafts: {},
    past: [], future: [], saved: true, applied: null, notice: null,
  };
  if (fixture === 'validation') {
    // An entry the fixture's limits reject, in the object it belongs to.
    return { ...base, mode: 'road', selection: 'lane', drafts: { lane: { laneWidth: '1.20' } } };
  }
  if (fixture === 'stress') {
    // Everything at once: long names, valid and invalid drafts, committed warnings.
    return {
      ...base, selection: 't2', showHidden: true, saved: false,
      scene: { ...SCENE, lane: { laneWidth: '2.30' }, t2: { ...SCENE.t2, targetSpeed: '72' } },
      drafts: { t2: { s: '1180.000', heading: '400.0' }, ego: { targetSpeed: '45' } },
    };
  }
  return base;
}

/* --- Reading ---------------------------------------------------------------- */

export type Problem =
  | { code: 'number' }
  | { code: 'min' | 'max'; limits: Limits; unit: string; decimals: number };

/** What is wrong with this text as a value of this field, if anything. */
export function fieldProblem(spec: FieldSpec, text: string): Problem | null {
  if (spec.type === 'choice') return null;
  const trimmed = text.trim();
  const value = Number(trimmed);
  if (trimmed === '' || !Number.isFinite(value)) return { code: 'number' };
  const detail = { limits: spec.limits, unit: spec.unit, decimals: spec.decimals };
  if (value < spec.limits.min) return { code: 'min', ...detail };
  if (value > spec.limits.max) return { code: 'max', ...detail };
  return null;
}

export const committedValue = (state: StudioState, id: ObjectId, field: FieldId) => state.scene[id][field] ?? '';

/** What a field shows: the draft if there is one, else the committed value. */
export const fieldText = (state: StudioState, id: ObjectId, field: FieldId) =>
  state.drafts[id]?.[field] ?? committedValue(state, id, field);

const sameValue = (spec: FieldSpec, a: string, b: string) =>
  spec.type === 'number' ? a.trim() !== '' && Number(a) === Number(b) : a === b;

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

export const numberOf = (state: StudioState, id: ObjectId, field: FieldId) => Number(committedValue(state, id, field));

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
    const speed = numberOf(state, id, 'targetSpeed');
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

export type EventCode = 'brake' | 'cutIn' | 'cross' | 'signal';

export const EVENTS: ReadonlyArray<{ t: number; object: ObjectId; code: EventCode }> = [
  { t: 12.0, object: 'ego', code: 'brake' },
  { t: 24.6, object: 't1', code: 'cutIn' },
  { t: 31.2, object: 'p3', code: 'cross' },
  { t: 38.0, object: 'ego', code: 'signal' },
];

/* --- Changing --------------------------------------------------------------- */

export type Action =
  | { type: 'select'; id: ObjectId | null }
  | { type: 'mode'; mode: Mode }
  | { type: 'showHidden'; show: boolean }
  | { type: 'edit'; id: ObjectId; field: FieldId; text: string }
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

/** Store the canonical text, so "3.5" and "3.50" are the same committed value. */
const canonical = (spec: FieldSpec, text: string) =>
  spec.type === 'number' ? Number(text).toFixed(spec.decimals) : text;

export function studioReducer(state: StudioState, action: Action): StudioState {
  switch (action.type) {
    case 'select':
      return { ...state, selection: action.id, applied: null };
    case 'mode':
      return { ...state, mode: action.mode, applied: null };
    case 'showHidden': {
      // The selection cannot stay on something the view no longer shows.
      const selected = state.selection && objectOf(state.selection);
      const lost = !action.show && selected && selected.hidden;
      return { ...state, showHidden: action.show, selection: lost ? null : state.selection };
    }
    case 'edit': {
      const { id, field, text } = action;
      const rest = { ...state.drafts[id] };
      // Typing a field back to its committed value leaves nothing pending.
      if (sameValue(FIELDS[field], text, committedValue(state, id, field))) delete rest[field];
      else rest[field] = text;
      const drafts = Object.keys(rest).length ? { ...state.drafts, [id]: rest } : without(state.drafts, id);
      return { ...state, drafts, applied: null };
    }
    case 'apply': {
      const { id } = action;
      if (!canApply(state, id)) return state;
      const values = { ...state.scene[id] };
      for (const field of pendingFields(state, id)) values[field] = canonical(FIELDS[field], fieldText(state, id, field));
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
        selection: state.selection === id ? null : state.selection,
        past: [...state.past, state.scene],
        future: [],
        saved: false,
        applied: null,
        notice: 'removed',
      };
    }
    case 'undo': {
      const previous = state.past[state.past.length - 1];
      if (!previous) return state;
      return { ...state, scene: previous, past: state.past.slice(0, -1), future: [state.scene, ...state.future], saved: false, applied: null, notice: 'undone' };
    }
    case 'redo': {
      const [next, ...future] = state.future;
      if (!next) return state;
      return { ...state, scene: next, past: [...state.past, state.scene], future, saved: false, applied: null, notice: 'redone' };
    }
    case 'save':
      return { ...state, saved: true, notice: 'saved' };
  }
}
