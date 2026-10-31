export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ');
}

export type Orientation = 'horizontal' | 'vertical';

const NEXT: Record<Orientation, string> = { horizontal: 'ArrowRight', vertical: 'ArrowDown' };
const PREV: Record<Orientation, string> = { horizontal: 'ArrowLeft', vertical: 'ArrowUp' };

/**
 * Index to move to for a roving-focus key press, or null when the key is not a
 * navigation key. Wraps at the ends; Home/End jump. Disabled items are skipped
 * by the caller passing `isEnabled`.
 *
 * In right-to-left layouts the horizontal arrows are mirrored, matching the
 * visual order (WAI-ARIA APG).
 */
export function nextIndex(
  key: string,
  current: number,
  count: number,
  orientation: Orientation,
  isEnabled: (index: number) => boolean = () => true,
  rtl = false,
): number | null {
  if (count === 0) return null;
  let step: number;
  let start = current;
  const next = rtl && orientation === 'horizontal' ? PREV.horizontal : NEXT[orientation];
  const prev = rtl && orientation === 'horizontal' ? NEXT.horizontal : PREV[orientation];
  if (key === next) step = 1;
  else if (key === prev) step = -1;
  else if (key === 'Home') { step = 1; start = -1; }
  else if (key === 'End') { step = -1; start = count; }
  else return null;
  for (let i = 1; i <= count; i++) {
    const candidate = (((start + step * i) % count) + count) % count;
    if (isEnabled(candidate)) return candidate;
  }
  return null;
}

export function isRtl(element: Element | null): boolean {
  return !!element && getComputedStyle(element).direction === 'rtl';
}
