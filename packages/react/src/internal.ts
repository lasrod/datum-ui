import { isValidElement, useEffect, type KeyboardEvent, type ReactNode } from 'react';
import { MarkedText, type MarkedTextProps } from './components/marked-text/MarkedText';

export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ');
}

type AnyRef<T> = ((node: T | null) => unknown) | { current: T | null } | null | undefined;

/** Gives a node to a ref of either kind, and returns what undoes it: the ref's own cleanup, or null given to it. */
function assignRef<T>(ref: AnyRef<T>, node: T | null): () => void {
  if (typeof ref === 'function') {
    const cleanup = ref(node);
    return typeof cleanup === 'function' ? () => { cleanup(); } : () => { ref(null); };
  }
  if (ref) ref.current = node;
  return () => { if (ref) ref.current = null; };
}

/**
 * Gives one node to several refs: a component that needs its own ref keeps the caller's too. Return what it returns from
 * the ref callback, so that React runs it as the node goes: with a cleanup, React does not call the callback with null.
 */
export function assignRefs<T>(node: T | null, ...refs: Array<AnyRef<T>>): () => void {
  const undo = refs.map((ref) => assignRef(ref, node));
  return () => { for (const each of undo) each(); };
}

/**
 * A CSS value that cannot end its declaration and start another. A server writes styles into the page as text, where
 * a browser sets each property alone (docs/threat-model.md, "Content from outside").
 */
export function cssValue(value: string | undefined): string | undefined {
  return value === undefined || /[;{}]/.test(value) ? undefined : value;
}

/** A space-separated id list for `aria-describedby`, or undefined when there is none. */
export function ids(...parts: Array<string | false | null | undefined>): string | undefined {
  return parts.filter(Boolean).join(' ') || undefined;
}

/** Text as it is seen: without visually hidden words, such as those a link adds to its name. */
export function shownText(element: Element | DocumentFragment): string {
  if (!element.querySelector('.datum-visually-hidden')) return element.textContent ?? '';
  const copy = element.cloneNode(true) as typeof element;
  copy.querySelectorAll('.datum-visually-hidden').forEach((hidden) => hidden.remove());
  return copy.textContent ?? '';
}

/** A label's words as text, for a name made from them: the strings in it, through its elements, and a `MarkedText`'s pieces. */
export function textOf(node: ReactNode): string {
  if (node === null || node === undefined || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join('');
  if (isValidElement(node) && node.type === MarkedText) return (node.props as MarkedTextProps).pieces.map((piece) => piece.text).join('');
  if (isValidElement(node)) return textOf((node.props as { children?: ReactNode }).children);
  return '';
}

/** A row's meta of up to four characters, such as "G1", stays beside a name that wraps (decisions/0087): its attribute. */
export const shortMeta = (meta: ReactNode) => {
  const { length } = [...textOf(meta).trim()];
  return length > 0 && length <= 4 ? { 'data-short': '' } : undefined;
};

/** Whether a description was given: `cond && text` gives none when `cond` is false. */
export const isGiven = (description: ReactNode) => description !== undefined && description !== null && description !== false;

/** A control of its own, inside something that takes keys and clicks. */
export const CONTROLS = 'button, a[href], input, select, textarea';

/**
 * Whether a key is an input method's: while it composes, and, in WebKit, the Enter that ends the composition, which
 * comes after `compositionend` with key code 229.
 */
export const isComposing = (event: KeyboardEvent) => event.nativeEvent.isComposing || event.keyCode === 229;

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

declare const process: { env: { NODE_ENV?: string } };

/**
 * In development, says once per mounted control that it is unavailable with nothing to say why: no
 * `reason` and no `aria-describedby` (decisions/0038). A consumer's bundler replaces
 * `process.env.NODE_ENV`; where there is no bundler and no `process`, nothing is said.
 */
export function useUnavailableWarning(component: string, unavailable: boolean | undefined, explained: boolean) {
  const silent = !unavailable || explained;
  useEffect(() => {
    if (silent) return;
    let development = false;
    try {
      development = process.env.NODE_ENV !== 'production';
    } catch {
      development = false;
    }
    if (development) console.warn(`DATUM: an unavailable ${component} says why with \`reason\`, or with \`aria-describedby\` at text that is in the page. This one has neither.`);
  }, [silent, component]);
}
