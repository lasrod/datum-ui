import { describe, expect, it } from 'vitest';
import { initialState, SCENE, studioReducer, type Scene } from './studioModel';
import { CROSSING_TIME, laneOf, roadPoint, runState, RUN_LENGTH, telemetry } from './studioRun';

const ego = (time: number, scene: Scene = SCENE) => runState(scene, 'ego', time)!;

describe('the run', () => {
  it('starts where the scene says, and the observed value then moves away from it', () => {
    expect(ego(0).s).toBe(1204.375);
    expect(ego(0).t).toBe(-1.25);
    expect(ego(0).heading).toBeCloseTo(87.5, 1);
    expect(ego(32.4).s).toBeCloseTo(1588.93, 1);
    expect(ego(32.4).t).toBeCloseTo(-1.179, 3);
  });

  it('is a pure function of the scene and the time, so seeking back repeats it', () => {
    expect(ego(12.3)).toEqual(ego(12.3));
  });

  it('agrees with itself: distance is the integral of speed', () => {
    let metres = 0;
    for (let time = 0; time < 30; time += 0.01) metres += (ego(time + 0.005).speed / 3.6) * 0.01;
    expect(ego(30).s - ego(0).s).toBeCloseTo(metres, 0);
  });

  it('shifts observed s and t by exactly a change of start', () => {
    const moved: Scene = { ...SCENE, ego: { ...SCENE.ego, s: 1214.375, t: -1 } };
    expect(ego(20, moved).s - ego(20).s).toBeCloseTo(10, 6);
    expect(ego(20, moved).t - ego(20).t).toBeCloseTo(0.25, 6);
  });

  it('scales with the set speed, a request and not a guarantee', () => {
    const slower: Scene = { ...SCENE, ego: { ...SCENE.ego, setSpeed: 25 } };
    expect(ego(20, slower).speed).toBeCloseTo(ego(20).speed / 2, 6);
    expect(telemetry(slower).acceleration(20)[0]).toBeCloseTo(telemetry(SCENE).acceleration(20)[0]! / 2, 6);
  });

  it('lets a start heading settle onto the road, and keeps a parked one', () => {
    const turned: Scene = { ...SCENE, ego: { ...SCENE.ego, heading: 100 } };
    expect(ego(0, turned).heading).toBeCloseTo(100, 6);
    expect(Math.abs(ego(10, turned).heading - ego(10).heading)).toBeLessThan(0.01);
    expect(runState(SCENE, 'parked', 30)!.heading).toBe(87.5);
    expect(runState(SCENE, 'parked', 30)!.s).toBe(1236);
  });

  it('drives a vehicle headed the other way toward lower s', () => {
    expect(runState(SCENE, 't2', 20)!.s).toBeLessThan(1171.5);
  });

  it('holds a person until the crossing, then moves them across', () => {
    expect(runState(SCENE, 'p3', CROSSING_TIME)!.t).toBe(5.2);
    expect(runState(SCENE, 'p3', CROSSING_TIME + 5)!.t).toBeLessThan(5.2);
    expect(runState(SCENE, 'p3', RUN_LENGTH)!.t).toBeGreaterThanOrEqual(-5.2);
  });

  it('has nothing to say about the road or its lanes', () => {
    expect(runState(SCENE, 'road', 10)).toBeNull();
    expect(runState(SCENE, 'lane', 10)).toBeNull();
  });

  it('follows the committed scene through Apply and Undo', () => {
    const applied = [
      { type: 'edit', id: 'ego', field: 'setSpeed', text: '40' } as const,
      { type: 'apply', id: 'ego' } as const,
    ].reduce(studioReducer, initialState());
    expect(ego(10, applied.scene).speed).toBeLessThan(ego(10).speed);
    const undone = studioReducer(applied, { type: 'undo' });
    expect(ego(10, undone.scene)).toEqual(ego(10));
  });
});

describe('road geometry', () => {
  it('uses one scale: stations a metre apart are a metre apart on the plan', () => {
    const a = roadPoint(1000);
    const b = roadPoint(1001);
    expect(Math.hypot(b.x - a.x, b.y - a.y)).toBeCloseTo(1, 3);
  });

  it('puts positive t to the left of travel', () => {
    const line = roadPoint(1250);
    const left = roadPoint(1250, 3);
    expect(left.y).toBeGreaterThan(line.y);
    expect(Math.hypot(left.x - line.x, left.y - line.y)).toBeCloseTo(3, 6);
  });
});

describe('lanes', () => {
  it('derives the lane from t and the lane width', () => {
    expect(laneOf(-1.25, 3.5)).toBe('-1');
    expect(laneOf(1.75, 3.5)).toBe('+1');
    expect(laneOf(4.1, 3.5)).toBeNull();
    expect(laneOf(-3.6, 3.5)).toBeNull();
  });
});
