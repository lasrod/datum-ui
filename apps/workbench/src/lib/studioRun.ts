// The Studio specimen's run: what happens in the scene over time, as a pure function
// of the committed scene and the simulation time. Illustrative data, not a simulator:
// objects do not interact, so a fast ego drives through Target 1. Nothing here is a
// product requirement, and the viewport says so.
//
// Coordinates. road_0412's reference line runs s = 0 to 2 400 m. s and t are metres in
// its frame: s increases in lane −1's direction of travel, and t is perpendicular,
// positive left of +s. Lane −1 is right of the line. The plan is x east, y north, in
// metres, and north is up. Heading is compass degrees, clockwise from north. Observed
// values are an object's reference point, the centre of its mark.
import type { Controller, ObjectId, Scene } from './studioModel';

export const ROAD_LENGTH = 2400;
export const RUN_LENGTH = 60;
/** Pedestrian 3 starts to cross. */
export const CROSSING_TIME = 31.2;

/** Past this distance from the line the road ends and the verge begins: lanes plus a shoulder. */
export const SHOULDER = 1.5;

const STEP = 2;

/** The road's compass bearing at s: a long, gentle curve. */
const bearing = (s: number) => 90 + 8 * Math.sin(((s - 1250) * 2 * Math.PI) / 900);

const radians = (degrees: number) => (degrees * Math.PI) / 180;

/** The reference line in plan coordinates, integrated once from its bearing. */
const LINE = (() => {
  const x = [0];
  const y = [0];
  for (let i = 1; i * STEP <= ROAD_LENGTH; i++) {
    const psi = radians(bearing((i - 0.5) * STEP));
    x.push(x[i - 1]! + Math.sin(psi) * STEP);
    y.push(y[i - 1]! + Math.cos(psi) * STEP);
  }
  return { x, y };
})();

export interface PlanPoint {
  x: number;
  y: number;
}

/** A point `t` metres left of the reference line at `s`. */
export function roadPoint(s: number, t = 0): PlanPoint {
  const clamped = Math.max(0, Math.min(ROAD_LENGTH, s));
  const i = Math.min(LINE.x.length - 2, Math.floor(clamped / STEP));
  const f = clamped / STEP - i;
  const psi = radians(bearing(clamped));
  return {
    x: LINE.x[i]! + (LINE.x[i + 1]! - LINE.x[i]!) * f - Math.cos(psi) * t,
    y: LINE.y[i]! + (LINE.y[i + 1]! - LINE.y[i]!) * f + Math.sin(psi) * t,
  };
}

/** The station nearest a plan point. */
export function nearestStation({ x, y }: PlanPoint) {
  let best = 0;
  let distance = Infinity;
  for (let i = 0; i < LINE.x.length; i += 5) {
    const d = (LINE.x[i]! - x) ** 2 + (LINE.y[i]! - y) ** 2;
    if (d < distance) {
      distance = d;
      best = i * STEP;
    }
  }
  return best;
}

export interface RunState {
  s: number;
  t: number;
  /** Compass degrees, in [0, 360). */
  heading: number;
  /** km/h. */
  speed: number;
  point: PlanPoint;
}

const egoFactor = (time: number) => 0.84 + 0.186 * Math.sin(0.7 * time) + 0.005 * Math.sin(7.3 * time);
const trafficFactor = (time: number) => 1 + (4.5 / 46) * Math.sin(0.31 * time + 1);

/** ∫factor dτ from 0 to time, in closed form, so seeking costs nothing. */
const egoDistance = (time: number) =>
  0.84 * time + (0.186 / 0.7) * (1 - Math.cos(0.7 * time)) + (0.005 / 7.3) * (1 - Math.cos(7.3 * time));
const trafficDistance = (time: number) =>
  time + (4.5 / 46 / 0.31) * (Math.cos(1) - Math.cos(0.31 * time + 1));

const sway = (time: number) => Math.sin(time) * 0.08 + Math.sin(time * 3.7) * 0.01;

const circle = (degrees: number) => ((degrees % 360) + 360) % 360;

/** Which way along the road a heading points. */
function direction(heading: number, s: number) {
  const difference = Math.abs(((heading - bearing(s) + 540) % 360) - 180);
  return difference <= 90 ? 1 : -1;
}

function atRest(s: number, t: number, heading: number): RunState {
  return { s, t, heading: circle(heading), speed: 0, point: roadPoint(s, t) };
}

/** Where a vehicle, person or prop is at a moment. Null for the road and its lanes. */
export function runState(scene: Scene, id: ObjectId, time: number): RunState | null {
  const values = scene[id];
  if (id === 'road' || id === 'lane' || values.s === undefined) return null;
  const clock = Math.max(0, Math.min(RUN_LENGTH, time));
  const start = { s: values.s as number, t: (values.t as number | undefined) ?? 0 };
  const heading = (values.heading as number | undefined) ?? 0;

  if (values.walkSpeed !== undefined) {
    const walked = (values.walkSpeed as number) / 3.6 * Math.max(0, clock - CROSSING_TIME);
    const target = -start.t;
    const t = start.t + Math.sign(target - start.t) * Math.min(walked, Math.abs(target - start.t));
    const crossing = clock > CROSSING_TIME && t !== target;
    const state = atRest(start.s, t, start.t > 0 ? bearing(start.s) - 90 : bearing(start.s) + 90);
    return crossing ? { ...state, speed: values.walkSpeed as number } : state;
  }

  const set = values.setSpeed as number | undefined;
  const controller = values.controller as Controller | undefined;
  if (set === undefined || set === 0 || controller === 'none') return atRest(start.s, start.t, heading);

  const ego = id === 'ego';
  const dir = direction(heading, start.s);
  const metres = (set / 3.6) * (ego ? egoDistance(clock) : trafficDistance(clock));
  const s = Math.max(0, Math.min(ROAD_LENGTH, start.s + dir * metres));
  const stopped = s === 0 || s === ROAD_LENGTH;
  const t = start.t + (ego ? sway(clock) : 0);
  const tangent = (at: number) => bearing(at) + (dir < 0 ? 180 : 0);
  // A start heading off the road's line settles onto it within about two seconds.
  const settled = tangent(s) + (heading - tangent(start.s)) * Math.exp(-clock / 0.7);
  return {
    s, t,
    heading: circle(settled),
    speed: stopped ? 0 : set * (ego ? egoFactor(clock) : trafficFactor(clock)),
    point: roadPoint(s, t),
  };
}

/** The signals the telemetry dock plots, for the run of this scene. */
export function telemetry(scene: Scene) {
  const set = (scene.ego.setSpeed as number) / 50;
  return {
    /** Observed speed of ego and of Target 1, km/h. */
    speed: (time: number) => [
      runState(scene, 'ego', time)?.speed ?? Number.NaN,
      runState(scene, 't1', time)?.speed ?? Number.NaN,
    ],
    /** Ego's observed acceleration, m/s². */
    acceleration: (time: number) => [set * (Math.cos(time * 0.7) * 1.81 + Math.sin(time * 5.1) * 0.06)],
    /** Ego's observed t, m. */
    lateral: (time: number) => [runState(scene, 'ego', time)?.t ?? Number.NaN],
  };
}

export type Lane = '-1' | '+1' | null;

/** The lane a t falls in, or null off the road's lanes. */
export function laneOf(t: number, laneWidth: number): Lane {
  if (t >= -laneWidth && t <= 0) return '-1';
  if (t > 0 && t <= laneWidth) return '+1';
  return null;
}
