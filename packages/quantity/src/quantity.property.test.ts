// What holds for every input, not only the ones someone thought of: fast-check makes the text and the numbers, and
// shrinks what fails to its smallest form. A failure prints its seed and its case: add that case, by name, to
// quantity.test.ts before the fix.
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { describeQuantityProblem, editText, exactText, formatNumber, parseQuantity, quantityProblem, stepQuantity, type QuantityDef } from './index';

const open: QuantityDef = { unit: 'm', displayDecimals: 3, step: 1 };
/** Text near the grammar, where its edges are, as well as any text at all. */
const typed = fc.oneof(
  fc.string({ unit: 'binary' }),
  fc.string({ unit: fc.constantFrom(...'0123456789+-.,eExX \u2009\u3000−ー１２．、。m°%'), maxLength: 24 }),
);
const finite = fc.double({ noNaN: true, noDefaultInfinity: true });
/** A decimal of at most nine digits with up to four decimals, as a person enters one. */
const decimal = fc.tuple(fc.integer({ min: -99_999_999, max: 99_999_999 }), fc.integer({ min: 0, max: 4 })).map(([digits, places]) => digits / 10 ** places);

describe('for any text', () => {
  it('reads a finite number, asks for more, or refuses, and never throws', async () => {
    await fc.assert(fc.property(typed, (text) => {
      const parsed = parseQuantity(text, open);
      if (parsed.kind !== 'value') return;
      expect(Number.isFinite(parsed.value)).toBe(true);
      // The digits handed on are the value, in plain ASCII.
      expect(parsed.text).toMatch(/^[+-]?[\d.]+$/);
      expect(Number(parsed.text) === parsed.value).toBe(true);
    }));
  });

  it('never takes text with a comma for a value', async () => {
    await fc.assert(fc.property(typed, typed, (before, after) => {
      expect(parseQuantity(`${before},${after}`, open).kind).not.toBe('value');
    }));
  });

  it('has words for every problem it finds', async () => {
    await fc.assert(fc.property(typed, (text) => {
      const problem = quantityProblem(text, { ...open, min: -5, max: 5 });
      if (problem) expect(describeQuantityProblem(problem)).toMatch(/\.$/);
    }));
  });
});

describe('for any number', () => {
  it('writes every digit with no exponent, and the text reads back as the same number', async () => {
    await fc.assert(fc.property(finite, (value) => {
      expect(exactText(value)).toMatch(/^-?\d+(\.\d+)?$/);
      expect(Number(exactText(value)) === value).toBe(true);
    }));
  });

  it('gives the editor text that is the number, or that is refused for its precision', async () => {
    await fc.assert(fc.property(finite, fc.integer({ min: 0, max: 6 }), (value, decimals) => {
      const parsed = parseQuantity(editText(value, decimals), open);
      if (parsed.kind === 'value') expect(parsed.value === value).toBe(true);
      else expect(parsed).toEqual({ kind: 'rejected', code: 'precision' });
    }));
  });

  it('reads back what it displays, as the rounded number', async () => {
    await fc.assert(fc.property(decimal, fc.integer({ min: 0, max: 4 }), (value, decimals) => {
      const parsed = parseQuantity(formatNumber(value, decimals), open);
      expect(parsed.kind === 'value' && parsed.value === Number(value.toFixed(decimals))).toBe(true);
    }));
  });
});

describe('for any step', () => {
  const bounds = fc.tuple(decimal, decimal).filter(([a, b]) => a !== b).map(([a, b]) => [Math.min(a, b), Math.max(a, b)] as const);
  const step = fc.constantFrom(0.001, 0.01, 0.1, 0.25, 1, 5, 10);
  const power = fc.constantFrom(-1, 0, 1);
  const direction = fc.constantFrom(1 as const, -1 as const);

  it('stays inside the bounds', async () => {
    // From anywhere, and from within a step of a bound, where the rule is.
    const from = fc.oneof(decimal.map((value) => ({ near: null, off: value })),
      fc.record({ near: fc.constantFrom('min' as const, 'max' as const), off: fc.integer({ min: -99, max: 99 }).map((off) => off / 100) }));
    await fc.assert(fc.property(bounds, from, step, power, direction, ([min, max], { near, off }, size, by, way) => {
      const value = near ? Number(((near === 'min' ? min : max) + off).toFixed(4)) : off;
      const def: QuantityDef = { unit: 'm', displayDecimals: 2, min, max, step: size };
      const next = stepQuantity(exactText(value), way, def, by);
      if (value < min || value > max) expect(next).toBeNull();
      else expect(Number(next) >= min && Number(next) <= max).toBe(true);
    }));
  });

  it('stays inside a circle, whose end is its start', async () => {
    await fc.assert(fc.property(fc.integer({ min: 0, max: 35_999 }), step, power, direction, (hundredths, size, by, way) => {
      const next = stepQuantity(exactText(hundredths / 100), way, { unit: '°', displayDecimals: 1, min: 0, max: 360, wrap: true, step: size }, by);
      expect(next !== null && Number(next) >= 0 && Number(next) < 360).toBe(true);
    }));
  });

  it('goes back to where it was, with no drift', async () => {
    await fc.assert(fc.property(decimal, step, power, (value, size, by) => {
      const def: QuantityDef = { unit: 'm', displayDecimals: 2, step: size };
      const there = stepQuantity(exactText(value), 1, def, by);
      expect(Number(stepQuantity(there!, -1, def, by)) === value).toBe(true);
    }));
  });
});
