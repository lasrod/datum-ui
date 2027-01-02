import { describe, expect, it } from 'vitest';
import { decimalsFor, formatClock, formatNumber, nearestIndex, niceDomain, niceStep, stableDomain, stepsIn, ticksFor, timeStep } from './scale';

describe('scale', () => {
  it('picks 1-2-5 steps', () => {
    expect(niceStep(0.13)).toBe(0.1);
    expect(niceStep(0.3)).toBe(0.2);
    expect(niceStep(4)).toBe(5);
    expect(niceStep(8)).toBe(10);
  });

  it('widens a domain to whole steps and handles a flat line', () => {
    expect(niceDomain(33.2, 51.4, 4)).toEqual([30, 55]);
    expect(niceDomain(2, 2, 4)).toEqual([1.8, 2.2]);
  });

  it('keeps the domain while the data still uses enough of it', () => {
    const first = stableDomain(null, 33, 51, 4);
    expect(first).toEqual([30, 55]);
    expect(stableDomain(first, 35, 50, 4)).toEqual([30, 55]);
    expect(stableDomain(first, 35, 60, 4)).toEqual([35, 60]); // left it: refit
    expect(stableDomain([0, 100], 40, 45, 4)).toEqual([40, 45]); // uses <40%: shrink
  });

  it('can force zero into the domain', () => {
    expect(stableDomain(null, 3, 9, 4, true)[0]).toBe(0);
  });

  it('produces ticks without floating-point drift', () => {
    expect(ticksFor(-1.8, 1.8, 4).values).toEqual([-1, 0, 1]);
    expect(ticksFor(0.1, 0.7, 6).values).toEqual([0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7]);
    // A fitted domain of [30, 60] with room for two intervals: both ends still get a tick.
    expect(ticksFor(30, 60, 2).values).toEqual([30, 40, 50, 60]);
    expect(ticksFor(-1.4, -1.1, 3).values).toEqual([-1.4, -1.3, -1.2, -1.1]);
    expect(decimalsFor(0.5)).toBe(1);
    expect(decimalsFor(5)).toBe(0);
  });

  it('gives no ticks for numbers too large to step through, where a loop would never end', () => {
    for (const [lo, hi] of [[1e17, 1e17 + 16], [-1e308, 1e308], [0, Infinity], [-Infinity, 0], [Number.NaN, 1]] as const) {
      expect(ticksFor(lo, hi, 4).values.length).toBeLessThan(20);
    }
    expect(stepsIn(1767312000000000000 - 20, 1767312000000000000, 5)).toEqual([]);
    expect(stepsIn(0, 1e11, 3600)).toEqual([]); // more than any plot could show
    expect(stepsIn(-7, 11, 5)).toEqual([-5, 0, 5, 10]);
  });

  it('chooses readable time steps', () => {
    expect(timeStep(20, 5)).toBe(5);
    expect(timeStep(60, 4)).toBe(15);
  });

  it('finds the nearest sample', () => {
    const t = [0, 1, 2, 3];
    expect(nearestIndex(t, 1.4)).toBe(1);
    expect(nearestIndex(t, 1.6)).toBe(2);
    expect(nearestIndex(t, -5)).toBe(0);
    expect(nearestIndex(t, 9)).toBe(3);
    expect(nearestIndex([], 1)).toBe(-1);
  });

  it('formats with a real minus sign and never shows −0', () => {
    expect(formatNumber(-1.25, 2)).toBe('−1.25');
    expect(formatNumber(-0.001, 2)).toBe('0.00');
    expect(formatNumber(-12345.6, 1)).toBe('−12 345.6');
    expect(formatClock(59.999, true)).toBe('01:00.00');
    expect(formatClock(-3)).toBe('−00:03');
    expect(formatClock(12.4)).toBe('00:12');
  });
});
