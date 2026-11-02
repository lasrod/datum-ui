import { exactText, formatNumber } from './format';
import { parseQuantity, type QuantityDef } from './parse';

export type QuantityProblem =
  | { code: 'required' | 'number' | 'comma' | 'precision'; quiet: boolean }
  | { code: 'unit'; unit: string; quiet: boolean }
  | { code: 'min' | 'above'; min: number; unit: string; decimals: number; quiet: boolean }
  | { code: 'max'; max: number; unit: string; decimals: number; quiet: boolean }
  | { code: 'range'; min: number; max: number; unit: string; decimals: number; quiet: boolean }
  /** The owner refused the value, in its own words. */
  | { code: 'owner'; message: string; quiet: false };

/** A bound said at the display's precision could name a value that is refused: 0.14 is not 0.1. */
const boundDecimals = (def: QuantityDef, ...bounds: number[]) =>
  Math.max(def.displayDecimals, ...bounds.map((bound) => exactText(bound).split('.')[1]?.length ?? 0));

/**
 * What is wrong with this text as a value of this quantity, if anything. Availability
 * of Apply follows from this at once. Only the message is timed: a `quiet` problem
 * stays unsaid while the person is still typing, because `1` on the way to `1204` is
 * not an error. A rejected entry cannot be finished by typing more, so it speaks now.
 */
export function quantityProblem(text: string, def: QuantityDef): QuantityProblem | null {
  const parsed = parseQuantity(text, def);
  if (parsed.kind === 'rejected') {
    return parsed.code === 'unit' ? { code: 'unit', unit: def.unit, quiet: false } : { code: parsed.code, quiet: false };
  }
  if (parsed.kind === 'incomplete') {
    if (text.trim() === '' && def.required === false) return null;
    return { code: text.trim() === '' ? 'required' : 'number', quiet: true };
  }
  const { value } = parsed;
  const detail = { unit: def.unit, quiet: true };
  if (def.wrap && def.min !== undefined && def.max !== undefined) {
    return value < def.min || value >= def.max ? { code: 'range', min: def.min, max: def.max, decimals: boundDecimals(def, def.min, def.max), ...detail } : null;
  }
  if (def.min !== undefined && value < def.min) return { code: def.minExclusive ? 'above' : 'min', min: def.min, decimals: boundDecimals(def, def.min), ...detail };
  if (def.min !== undefined && def.minExclusive && value === def.min) return { code: 'above', min: def.min, decimals: boundDecimals(def, def.min), ...detail };
  if (def.max !== undefined && value > def.max) return { code: 'max', max: def.max, decimals: boundDecimals(def, def.max), ...detail };
  return null;
}

/** English words for a problem. A product passes its own translation. */
export function describeQuantityProblem(problem: QuantityProblem): string {
  switch (problem.code) {
    case 'required': return 'Enter a value.';
    case 'number': return 'Enter a number, such as 12.5.';
    case 'comma': return 'Use a point for decimals, not a comma.';
    case 'precision': return 'Enter at most 15 significant digits.';
    case 'unit': return `Enter this value in ${problem.unit}.`;
    case 'min': return `Enter ${formatNumber(problem.min, problem.decimals)} ${problem.unit} or more.`;
    case 'above': return `Enter more than ${formatNumber(problem.min, problem.decimals)} ${problem.unit}.`;
    case 'max': return `Enter ${formatNumber(problem.max, problem.decimals)} ${problem.unit} or less.`;
    case 'range': return `Enter ${formatNumber(problem.min, problem.decimals)} ${problem.unit} or more, and below ${formatNumber(problem.max, problem.decimals)} ${problem.unit}.`;
    case 'owner': return problem.message;
  }
}
