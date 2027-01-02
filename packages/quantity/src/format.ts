import type { QuantityDef } from './parse';

const MINUS_SIGN = '−';
const THIN_SPACE = ' ';

/**
 * Fixed decimals with a real minus sign (U+2212) and thin-space (U+2009) digit
 * groups, as DATUM displays read-only values. A value that rounds to zero is 0.000,
 * never −0.000.
 */
export function formatNumber(value: number, decimals: number): string {
  const text = Math.abs(value).toFixed(Math.min(decimals, 100)); // the most toFixed takes
  const negative = value < 0 && Number(text) !== 0;
  const [int = '0', frac] = text.split('.');
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, THIN_SPACE);
  return `${negative ? MINUS_SIGN : ''}${grouped}${frac ? `.${frac}` : ''}`;
}

/** Display rounding on a wrapping scale: 359.96 at one decimal is 0.0, not 360.0. */
function wrapped(value: number, def: Pick<QuantityDef, 'displayDecimals' | 'min' | 'max' | 'wrap'>) {
  if (!def.wrap || def.max === undefined) return value;
  const rounded = Number(value.toFixed(def.displayDecimals));
  return rounded >= def.max ? def.min ?? 0 : value;
}

/** How a stored value reads, in a read-only cell or a field at rest. Display only. */
export function formatQuantity(value: number, def: Pick<QuantityDef, 'displayDecimals' | 'min' | 'max' | 'wrap'>): string {
  return formatNumber(wrapped(value, def), def.displayDecimals);
}

/** Every digit a double holds, in plain ASCII: never an exponent. */
export function exactText(value: number): string {
  const text = String(value);
  const [mantissa = '', exponent] = text.split('e');
  if (exponent === undefined) return text;
  // Below 1e-6 or from 1e21. Move the point in the shortest form, which is the one that
  // reads back as this double: toFixed and BigInt would round it or add digits.
  const sign = mantissa.startsWith('-') ? '-' : '';
  const [int = '', frac = ''] = mantissa.replace('-', '').split('.');
  const point = int.length + Number(exponent);
  const digits = int + frac;
  return `${sign}${point <= 0 ? `0.${'0'.repeat(-point)}${digits}` : digits.padEnd(point, '0')}`;
}

/** A value as editable text, with at least the display decimals. */
export function editText(value: number, displayDecimals: number): string {
  const text = exactText(value);
  const decimals = text.split('.')[1]?.length ?? 0;
  if (decimals >= displayDecimals) return text;
  return `${text}${decimals === 0 ? '.' : ''}${'0'.repeat(displayDecimals - decimals)}`.replace(/\.$/, '');
}

/** Whether a value has digits its display rounds away. */
export function hasHiddenPrecision(value: number, displayDecimals: number) {
  return (exactText(value).split('.')[1]?.length ?? 0) > displayDecimals;
}
