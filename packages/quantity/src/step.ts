import { editText, exactText } from './format';
import { parseQuantity, type QuantityDef } from './parse';

/** A decimal as a whole number of 10^-places, so 0.1 + 0.2 is exactly 0.3. */
function scaled(text: string, places: number) {
  const negative = text.startsWith('-');
  const [int = '0', frac = ''] = text.replace(/^[+-]/, '').split('.');
  const whole = BigInt(int + frac.padEnd(places, '0').slice(0, places));
  return negative ? -whole : whole;
}

const decimalsOf = (text: string) => text.split('.')[1]?.length ?? 0;

function unscaled(whole: bigint, places: number, minDecimals: number) {
  const negative = whole < 0n;
  const digits = (negative ? -whole : whole).toString().padStart(places + 1, '0');
  const int = digits.slice(0, digits.length - places);
  const frac = places ? digits.slice(-places) : '';
  const trimmed = frac.replace(/0+$/, '').padEnd(Math.min(minDecimals, frac.length), '0');
  const text = trimmed ? `${int}.${trimmed}` : int;
  return negative && whole !== 0n ? `-${text}` : text;
}

/**
 * The next value after one arrow-key press, as editable text, or null when stepping
 * cannot act: on text that is not a valid in-range value. Sub-display digits are kept,
 * not snapped to the step. Linear quantities stop at their bound; wrapping ones go round.
 *
 * `power` scales the step by a power of ten: 1 for Shift or Page keys, -1 for Alt. A whole
 * quantity steps by whole numbers, so a tenth of 1 is still 1.
 */
export function stepQuantity(text: string, direction: 1 | -1, def: QuantityDef, power = 0): string | null {
  const parsed = parseQuantity(text, def);
  if (parsed.kind !== 'value') return null;
  const { value } = parsed;
  if (def.integer && !Number.isInteger(value)) return null;
  if (def.min !== undefined && (def.minExclusive ? value <= def.min : value < def.min)) return null;
  if (def.max !== undefined && (def.wrap ? value >= def.max : value > def.max)) return null;

  const stepText = exactText(def.step);
  const shift = Math.max(0, -power);
  const bounds = [def.min, def.max].flatMap((bound) => (bound === undefined ? [] : [decimalsOf(exactText(bound))]));
  const places = Math.max(decimalsOf(parsed.text), decimalsOf(stepText) + shift, ...bounds);
  let by = scaled(stepText, places) * 10n ** BigInt(Math.max(0, power)) / 10n ** BigInt(shift);
  const one = 10n ** BigInt(places);
  if (def.integer) by = by < one ? one : by - by % one;
  let next = scaled(parsed.text, places) + (direction === 1 ? by : -by);

  // A whole quantity stops on the last whole number inside a fractional bound.
  const low = def.min === undefined ? undefined : scaled(exactText(def.integer && !def.minExclusive ? Math.ceil(def.min) : def.min), places);
  const high = def.max === undefined ? undefined : scaled(exactText(def.integer ? Math.floor(def.max) : def.max), places);
  if (def.wrap && low !== undefined && high !== undefined) {
    const span = high - low;
    next = ((next - low) % span + span) % span + low;
  } else {
    // There is no last value above an exclusive minimum to stop on.
    if (low !== undefined && def.minExclusive && next <= low) return null;
    if (low !== undefined && next < low) next = low;
    if (high !== undefined && next > high) next = high;
  }
  const result = unscaled(next, places, def.displayDecimals);
  return editText(Number(result), def.displayDecimals) === result ? result : padded(result, def.displayDecimals);
}

function padded(text: string, decimals: number) {
  const present = decimalsOf(text);
  if (present >= decimals) return text;
  return `${text}${present === 0 ? '.' : ''}${'0'.repeat(decimals - present)}`;
}
