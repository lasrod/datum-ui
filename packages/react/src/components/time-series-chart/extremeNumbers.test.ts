// What a chart does with numbers from a file or a feed that no plot can show: it draws what it can, and ends.
// jsdom has no canvas, so the calls it would make go to a stand-in; how it looks is checked in the browser.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createTimeSeriesChart, type TimeSeriesOptions } from '@assurance-forge/datum-charts';

const calls: string[] = [];
const context = new Proxy({} as Record<string, unknown>, {
  get: (own, name: string) => own[name] ?? ((...args: unknown[]) => {
    calls.push(name);
    return name === 'measureText' ? { width: String(args[0]).length * 6 } : undefined;
  }),
});

function draw(samples: { t: number; values: number[] }[], options: Partial<TimeSeriesOptions> = {}) {
  const plot = document.createElement('div');
  plot.getBoundingClientRect = () => ({ left: 0, top: 0, width: 400, height: 160 }) as DOMRect;
  document.body.append(plot);
  const chart = createTimeSeriesChart(plot, { label: 'Speed', series: [{ label: 'Ego' }], ...options });
  chart.setSamples(samples);
  resize.forEach((run) => run());
  chart.destroy();
  plot.remove();
  return calls.filter((name) => name === 'lineTo').length;
}

const resize: (() => void)[] = [];

describe('numbers no plot can show', () => {
  beforeEach(() => {
    calls.length = resize.length = 0;
    vi.stubGlobal('ResizeObserver', class { constructor(run: () => void) { resize.push(run); } observe() {} disconnect() {} });
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context as never);
  });
  afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

  it('draws ordinary data', () => {
    expect(draw([{ t: 0, values: [1] }, { t: 1, values: [2] }])).toBeGreaterThan(0);
  });

  it.each([
    ['a time in nanoseconds', [{ t: 1767312000000000000, values: [1] }], {}],
    ['a time that is not finite', [{ t: 1, values: [1] }, { t: Infinity, values: [1] }], {}],
    ['values past what a double can step through', [{ t: 1, values: [1e17] }, { t: 2, values: [1e17 + 16] }], {}],
    ['values at both ends of a double', [{ t: 1, values: [1e308] }, { t: 2, values: [-1e308] }], {}],
    ['a reference that is not finite', [{ t: 1, values: [1] }], { references: [{ label: 'Limit', value: Infinity }] }],
    ['a window of centuries', [{ t: 1, values: [1] }], { window: 1e11 }],
  ])('ends for %s', (_, samples, options) => {
    draw(samples, options);
    expect(calls.length).toBeLessThan(2000);
  });
});
