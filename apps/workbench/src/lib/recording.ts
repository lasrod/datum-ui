// Mock telemetry: plausible curves for exercising charts and quantities. Demonstration
// data, not a simulation. It does not read the scene, so an edit changes none of it.
export const recording = {
  egoSpeed: (t: number) => 42 + Math.sin(t * 0.7) * 9.3 + Math.sin(t * 7.3) * 0.25,
  target1Speed: (t: number) => 46 + Math.sin(t * 0.31 + 1) * 4.5,
  acceleration: (t: number) => Math.cos(t * 0.7) * 1.81 + Math.sin(t * 5.1) * 0.06,
  heading: (t: number) => (87.5 + Math.sin(t * 0.2) * 14 + 360) % 360,
  s: (t: number) => 1204.375 + t * 11.7,
  lateral: (t: number) => -1.25 + Math.sin(t) * 0.08 + Math.sin(t * 3.7) * 0.01,
};
