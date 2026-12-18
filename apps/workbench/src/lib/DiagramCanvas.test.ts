import { describe, expect, it } from 'vitest';
import { fitView, selectedMarks, zoomAbout, ZOOM_MAX, ZOOM_MIN } from './DiagramCanvas';
import { DIAGRAM, diagramOrder } from './diagramModel';

describe('diagram view', () => {
  it('zooms about the pointer, which stays over the same diagram point', () => {
    const v = { x: 100, y: 50, zoom: 1 };
    const next = zoomAbout(v, 2, 300, 200);
    const before = { x: (300 - v.x) / v.zoom, y: (200 - v.y) / v.zoom };
    const after = { x: (300 - next.x) / next.zoom, y: (200 - next.y) / next.zoom };
    expect(next.zoom).toBe(2);
    expect(after.x).toBeCloseTo(before.x);
    expect(after.y).toBeCloseTo(before.y);
  });

  it('keeps zoom within its limits', () => {
    expect(zoomAbout({ x: 0, y: 0, zoom: 1 }, 100, 0, 0).zoom).toBe(ZOOM_MAX);
    expect(zoomAbout({ x: 0, y: 0, zoom: 1 }, 0.001, 0, 0).zoom).toBe(ZOOM_MIN);
  });

  it('fits boxes in the view with a margin, and never enlarges past 100%', () => {
    const boxes = [{ x0: 0, y0: 0, w: 1000, h: 500 }];
    const v = fitView(boxes, 564, 564, 32);
    expect(v.zoom).toBeCloseTo(0.5);
    expect(v.x).toBeCloseTo(32);
    expect(fitView([{ x0: 0, y0: 0, w: 10, h: 10 }], 800, 600).zoom).toBe(1);
  });

  it('orders nodes depth first, as the keyboard moves', () => {
    expect(diagramOrder(DIAGRAM).map((r) => r.node.ident)).toEqual(['G1', 'C1', 'S1', 'G2', 'Sn1', 'Sn2', 'G3']);
  });
});

describe('selected outline (decisions/0023)', () => {
  it('draws one 1px line for a node that is not selected', () => {
    expect(selectedMarks(false, 200, 60, true)).toEqual({ outline: 1, inner: false });
    expect(selectedMarks(false, 4, 4, false)).toEqual({ outline: 1, inner: false });
  });

  it('doubles the outline inside a selected shape with room for it, fill or none (#256)', () => {
    expect(selectedMarks(true, 200, 60, true)).toEqual({ outline: 1, inner: true });
    expect(selectedMarks(true, 200, 60, false)).toEqual({ outline: 1, inner: true });
  });

  it('keeps one line on a shape too small for the inner one, 2px where no fill says it is selected (#290)', () => {
    expect(selectedMarks(true, 24, 6, true)).toEqual({ outline: 1, inner: false });
    expect(selectedMarks(true, 24, 6, false)).toEqual({ outline: 2, inner: false });
    expect(selectedMarks(true, 8, 40, false)).toEqual({ outline: 2, inner: false });
  });
});
