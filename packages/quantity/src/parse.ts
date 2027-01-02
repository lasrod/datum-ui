// What a typed or pasted string means as a number. One grammar for every supported
// locale (en, ja): the point is the only decimal mark, and locale changes copy, never
// parsing. Number() is not used to decide what is valid: it accepts 0x10, 1e3 and
// Infinity. See docs/component-contract.md, Quantities.

export interface QuantityDef {
  /** Shown beside the value. DATUM never converts: the value is stored in this unit. */
  unit: string;
  /** Fixed decimals for display, per measurement. Display only: it never changes the value. */
  displayDecimals: number;
  /** Inclusive, or the start of the range for a wrapping quantity. */
  min?: number;
  /** The minimum itself is refused: "greater than zero". */
  minExclusive?: boolean;
  /** Inclusive, or the excluded end of the range for a wrapping quantity. */
  max?: number;
  /** A quantity on a circle, such as a heading. Stepping wraps; typing out of range does not. */
  wrap?: boolean;
  /** Arrow-key step. */
  step: number;
  /** A whole number, such as a count: a fraction is refused as it is typed, and no step makes one. */
  integer?: boolean;
  /** Whether a value must be there: false lets it be cleared. Default true. */
  required?: boolean;
}

/** A value, or the reason there is not one. */
export type QuantityValue =
  | { state: 'value'; value: number }
  /** Text the owner's record holds and this field cannot read as a number, such as $Top. */
  | { state: 'text'; text: string }
  /** No value exists. */
  | { state: 'missing' }
  /** A value exists but cannot be known now. Never editable. */
  | { state: 'unavailable'; reason?: string }
  /** A selection set disagrees. */
  | { state: 'mixed' };

/** The shorthand a component takes: a number, null for no value, or the full state. */
export function toQuantityValue(value: number | null | QuantityValue): QuantityValue {
  if (value === null) return { state: 'missing' };
  return typeof value === 'number' ? { state: 'value', value } : value;
}

export type RejectedCode = 'number' | 'comma' | 'unit' | 'precision';

export type Parsed =
  | { kind: 'value'; value: number; text: string }
  /** A prefix of a value: more typing can finish it. */
  | { kind: 'incomplete' }
  /** No further typing can fix it. */
  | { kind: 'rejected'; code: RejectedCode };

/** More significant digits than this cannot round-trip through a double. */
export const MAX_SIGNIFICANT_DIGITS = 15;

/** Longer than the plain text of any double (326 characters). The patterns below take seconds on tens of thousands. */
const MAX_LENGTH = 400;
/** Before normalising, which takes seconds on tens of thousands of combining marks. Leaves room for group spaces and a unit. */
const MAX_TYPED_LENGTH = 1000;

const MINUS = /[−ー‐‑–]/g;
const FORMAT_CHARACTERS = /[​-‏‪-‮⁠﻿]/g;
const SPACES = /[\s   　]+/g;
const VALUE = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/;
const GROUPED = /^[+-]?\d{1,3}(?: \d{3})+(?:\.\d*)?$/;
// Partial grouping and partial signs, which more typing can finish.
const PREFIX = /^[+-]?\.?$|^[+-]?\d{1,3}(?: \d{3})*(?: \d{1,2})?$/;

/** Full-width forms, IME minus keys and paste debris, reduced to the ASCII grammar. */
export function normalize(text: string): string {
  return text
    .normalize('NFKC')
    .replace(FORMAT_CHARACTERS, '')
    .replace(MINUS, '-')
    .replaceAll('。', '.')
    .replaceAll('、', ',')
    .replace(SPACES, ' ')
    .trim();
}

function significantDigits(digits: string) {
  return digits.replace('.', '').replace(/^[+-]?0*/, '').length;
}

export function parseQuantity(input: string, def: Pick<QuantityDef, 'unit'>): Parsed {
  if (input.trim().length > MAX_TYPED_LENGTH) return { kind: 'rejected', code: 'number' };
  let text = normalize(input);
  // A pasted read-only row carries its unit.
  const unit = def.unit.normalize('NFKC');
  if (unit && text.endsWith(unit)) text = text.slice(0, -unit.length).trimEnd();

  if (text === '') return { kind: 'incomplete' };
  if (text.length > MAX_LENGTH) return { kind: 'rejected', code: 'number' };
  if (text.includes(',')) return { kind: 'rejected', code: 'comma' };
  const plain = VALUE.test(text);
  if (plain || GROUPED.test(text)) {
    const digits = text.replaceAll(' ', '');
    if (significantDigits(digits) > MAX_SIGNIFICANT_DIGITS) return { kind: 'rejected', code: 'precision' };
    const value = Number(digits);
    return { kind: 'value', value: value === 0 ? 0 : value, text: digits };
  }
  if (PREFIX.test(text)) return { kind: 'incomplete' };
  // A number followed by letters is a value in some other unit: no silent conversion.
  if (/^[+-]?[\d .]*\d[\d .]*\s*\p{L}[\p{L}\p{N}/°²³]*$/u.test(text) && !/^[+-]?\d*\.?\d*[eE][+-]?\d*$/.test(text) && !/^[+-]?0[xXbBoO]/.test(text)) {
    return { kind: 'rejected', code: 'unit' };
  }
  return { kind: 'rejected', code: 'number' };
}

/**
 * The keypad to ask for. A decimal keypad in a comma locale offers a comma, which this
 * grammar refuses, and an iOS decimal keypad has no minus key. So only a whole,
 * unsigned quantity asks for digits.
 */
export function inputModeFor(def: Pick<QuantityDef, 'displayDecimals' | 'min' | 'step' | 'integer'>) {
  const whole = def.integer || (def.displayDecimals === 0 && Number.isInteger(def.step));
  return whole && (def.min ?? -1) >= 0 ? 'numeric' : 'text';
}

/** The digits of a value as they are handed on: no trailing point, and a whole quantity as a whole number. */
export function typedDigits(text: string, def: Pick<QuantityDef, 'integer'>) {
  if (!def.integer) return text.replace(/\.$/, '');
  const whole = text.replace(/\.0*$/, '');
  return /\d/.test(whole) ? whole : `${whole}0`; // .0 is a whole 0
}
