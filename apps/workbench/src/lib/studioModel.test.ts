import { describe, expect, it } from 'vitest';
import {
  canApply,
  canRevert,
  countOf,
  diagnostics,
  editedObjects,
  fieldProblem,
  FIELDS,
  fieldText,
  initialState,
  invalidFields,
  isEditable,
  pendingFields,
  studioReducer,
  visibleObjects,
  type Action,
  type StudioState,
} from './studioModel';

const run = (state: StudioState, ...actions: Action[]) => actions.reduce(studioReducer, state);
const editLane = (text: string): Action => ({ type: 'edit', id: 'lane', field: 'laneWidth', text });

describe('the reference state', () => {
  it('is internally consistent: nothing invalid or pending, one warning, no errors', () => {
    const state = initialState('reference');
    expect(editedObjects(state)).toEqual([]);
    const findings = diagnostics(state);
    expect(countOf(findings, 'error')).toBe(0);
    expect(countOf(findings, 'warning')).toBe(1);
  });
});

describe('mode and selection', () => {
  it('stay independent: neither change touches the other', () => {
    const state = initialState('reference');
    expect(run(state, { type: 'select', id: 'lane' }).mode).toBe('scenario');
    expect(run(state, { type: 'mode', mode: 'road' }).subject.active).toBe('ego');
  });

  it('lets a mode edit only the objects it owns', () => {
    const state = run(initialState('reference'), { type: 'select', id: 'lane' });
    expect(isEditable(state, 'lane')).toBe(false);
    expect(isEditable(run(state, { type: 'mode', mode: 'road' }), 'lane')).toBe(true);
  });

  it('clears the selection when its object is hidden from view', () => {
    const shown = run(initialState('reference'), { type: 'showHidden', show: true }, { type: 'select', id: 'parked' });
    const hidden = run(shown, { type: 'showHidden', show: false });
    expect(hidden.subject.active).toBeNull();
    expect(run(initialState('reference'), { type: 'showHidden', show: false }).subject.active).toBe('ego');
  });
});

describe('editing', () => {
  const road = () => run(initialState('reference'), { type: 'mode', mode: 'road' }, { type: 'select', id: 'lane' });

  it('derives validity from the value being edited', () => {
    const invalid = run(road(), editLane('1.20'));
    expect(invalidFields(invalid, 'lane')).toEqual(['laneWidth']);
    expect(canApply(invalid, 'lane')).toBe(false);
    expect(canRevert(invalid, 'lane')).toBe(true);

    const valid = run(invalid, editLane('3.20'));
    expect(invalidFields(valid, 'lane')).toEqual([]);
    expect(canApply(valid, 'lane')).toBe(true);
  });

  it('reports what is wrong and which limit applies', () => {
    const spec = FIELDS.laneWidth;
    expect(fieldProblem(spec, 'wide')).toMatchObject({ code: 'number' });
    expect(fieldProblem(spec, '')).toMatchObject({ code: 'required' });
    expect(fieldProblem(spec, '1.20')).toMatchObject({ code: 'min', min: 2 });
    expect(fieldProblem(spec, '9')).toMatchObject({ code: 'max', max: 5 });
    expect(fieldProblem(spec, '3.5')).toBeNull();
  });

  it('holds nothing pending when a field returns to its committed value', () => {
    const state = run(road(), editLane('3.20'), editLane('3.5'));
    expect(pendingFields(state, 'lane')).toEqual([]);
    expect(canApply(state, 'lane')).toBe(false);
    expect(canRevert(state, 'lane')).toBe(false);
  });

  it('keeps drafts with their object when the selection moves', () => {
    const state = run(road(), editLane('3.20'), { type: 'select', id: 'ego' });
    expect(fieldText(state, 'lane', 'laneWidth')).toBe('3.20');
    expect(editedObjects(state)).toEqual(['lane']);
  });

  it('ignores Apply on an invalid draft', () => {
    const state = run(road(), editLane('1.20'));
    expect(run(state, { type: 'apply', id: 'lane' })).toBe(state);
  });

  it('commits the exact value typed, marks the scene unsaved and can be undone', () => {
    const applied = run(road(), editLane('3.2'), { type: 'apply', id: 'lane' });
    expect(applied.scene.lane.laneWidth).toBe(3.2);
    expect(pendingFields(applied, 'lane')).toEqual([]);
    expect(applied.saved).toBe(false);

    const undone = run(applied, { type: 'undo' });
    expect(undone.scene.lane.laneWidth).toBe(3.5);
    expect(run(undone, { type: 'redo' }).scene.lane.laneWidth).toBe(3.2);
  });

  it('never rounds a value to what the field displays', () => {
    const scene = { ...initialState().scene, ego: { ...initialState().scene.ego, s: 1204.37512 } };
    const start = { ...initialState(), scene };
    const edited = run(start, { type: 'edit', id: 'ego', field: 't', text: '-1.5' }, { type: 'apply', id: 'ego' });
    expect(edited.scene.ego.s).toBe(1204.37512);
    expect(edited.scene.ego.t).toBe(-1.5);
    const typed = run(start, { type: 'edit', id: 'ego', field: 's', text: '1204.1234567' }, { type: 'apply', id: 'ego' });
    expect(typed.scene.ego.s).toBe(1204.1234567);
  });

  it('counts each change to the scene, because the run must be read again', () => {
    const applied = run(road(), editLane('3.2'), { type: 'apply', id: 'lane' });
    expect(applied.revision).toBe(1);
    expect(run(applied, { type: 'undo' }).revision).toBe(2);
    expect(run(applied, { type: 'undo' }, { type: 'redo' }).revision).toBe(3);
    expect(run(road(), editLane('3.2')).revision).toBe(0);
  });

  it('drops a draft that an undo makes equal to the scene', () => {
    const applied = run(road(), editLane('3.2'), { type: 'apply', id: 'lane' }, editLane('3.5'));
    expect(pendingFields(applied, 'lane')).toEqual(['laneWidth']);
    expect(pendingFields(run(applied, { type: 'undo' }), 'lane')).toEqual([]);
  });

  it('discards drafts on Revert without touching the scene', () => {
    const state = run(road(), editLane('3.20'), { type: 'revert', id: 'lane' });
    expect(fieldText(state, 'lane', 'laneWidth')).toBe('3.5');
    expect(state.past).toEqual([]);
  });
});

describe('draft problems and scene diagnostics stay apart', () => {
  const road = () => run(initialState('reference'), { type: 'mode', mode: 'road' });

  it('does not report a draft as a diagnostic', () => {
    const state = run(road(), editLane('2.20'));
    expect(diagnostics(state).some((f) => f.code === 'laneNarrow')).toBe(false);
  });

  it('reports the same value once it is committed, and it does not block Apply', () => {
    const state = run(road(), editLane('2.20'), { type: 'apply', id: 'lane' });
    expect(diagnostics(state).find((f) => f.code === 'laneNarrow')).toMatchObject({ object: 'lane', width: 2.2 });
  });

  it('checks one object against another: a vehicle against the road limit', () => {
    const state = run(road(), { type: 'edit', id: 'road', field: 'speedLimit', text: '40' }, { type: 'apply', id: 'road' });
    const objects = diagnostics(state).filter((f) => f.code === 'overLimit').map((f) => f.object);
    expect(objects).toEqual(['ego', 't1', 't2']);
  });
});

describe('deleting', () => {
  it('clears the selection, drops drafts, and one undo brings the object back', () => {
    const edited = run(initialState('reference'),
      { type: 'select', id: 't2' },
      { type: 'edit', id: 't2', field: 's', text: '1180' },
      { type: 'remove', id: 't2' });
    expect(edited.subject.active).toBeNull();
    expect(visibleObjects(edited).some((o) => o.id === 't2')).toBe(false);
    expect(editedObjects(edited)).toEqual([]);
    expect(edited.saved).toBe(false);

    const undone = run(edited, { type: 'undo' });
    expect(visibleObjects(undone).some((o) => o.id === 't2')).toBe(true);
  });

  it('refuses what cannot be deleted', () => {
    const state = initialState('reference');
    expect(run(state, { type: 'remove', id: 'ego' })).toBe(state);
  });

  it('takes a deleted object out of the diagnostics', () => {
    const state = run(initialState('stress'), { type: 'remove', id: 't2' });
    expect(diagnostics(state).some((f) => f.code === 'overLimit' && f.object === 't2')).toBe(false);
  });
});

describe('diagnostics', () => {
  it('lists the worst first', () => {
    const levels = diagnostics(initialState('stress')).map((f) => f.level);
    expect(levels[0]).toBe('error');
    expect(levels[levels.length - 1]).toBe('info');
  });
});

describe('fixtures', () => {
  it('validation holds an invalid draft on the lane, not on a vehicle', () => {
    const state = initialState('validation');
    expect(state.subject.active).toBe('lane');
    expect(invalidFields(state, 'lane')).toEqual(['laneWidth']);
    expect(invalidFields(state, 'ego')).toEqual([]);
  });

  it('stress holds valid and invalid drafts and committed warnings together', () => {
    const state = initialState('stress');
    expect(invalidFields(state, 't2')).toEqual(['heading']);
    expect(canApply(state, 'ego')).toBe(true);
    expect(countOf(diagnostics(state), 'warning')).toBeGreaterThan(1);
  });
});
