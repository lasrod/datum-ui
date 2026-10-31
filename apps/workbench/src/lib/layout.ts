import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';

export type Tier = 'wide' | 'medium' | 'narrow';

export interface RegionSizes {
  outliner: number;
  inspector: number;
  dock: number;
  viewportWidth: number;
  viewportHeight: number;
}

/** Where focus goes when a tier change removes it, in order: the subject, then a view. */
const FOCUS_ORDER = ['[data-tier-focus]', '[role="tab"][aria-selected="true"]', '.datum-quantity-input', '.datum-input', '.datum-list-item[tabindex="0"]', '[data-rail-open]', '.datum-button[tabindex="0"]'];

/** Focus in an overlay counts as inside: an overlay is portalled out of the specimen. */
const OVERLAYS = '.datum-popover, .datum-dialog-scrim';

/**
 * A specimen's layout tier, from the width it actually has: a comparison column
 * is narrower than the window, so viewport media queries would give the wrong
 * answer. Thresholds are in rem, so enlarging text moves a specimen to a simpler
 * tier instead of squeezing it.
 *
 * Container queries cannot do this alone: changing tier moves regions between
 * docks, which is a change of structure, not of style. Because that remounts
 * regions, the hook also catches focus that a tier change drops, and hands it on
 * rather than leaving it on <body>. It acts only if focus was inside the specimen
 * at the moment of the change, so it never takes focus someone had already moved.
 */
export function useTier<E extends HTMLElement>(wideRem: number, mediumRem: number) {
  const ref = useRef<E>(null);
  const [tier, setTier] = useState<Tier>('wide');
  const hadFocus = useRef(false);
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const measure = () => {
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
      const width = element.getBoundingClientRect().width / rem;
      const active = document.activeElement;
      hadFocus.current = element.contains(active) || !!active?.closest(OVERLAYS);
      if (width > 0) setTier(width >= wideRem ? 'wide' : width >= mediumRem ? 'medium' : 'narrow');
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [wideRem, mediumRem]);

  useEffect(() => {
    if (!hadFocus.current || document.activeElement !== document.body) return;
    for (const selector of FOCUS_ORDER) {
      const target = ref.current?.querySelector<HTMLElement>(selector);
      if (target) {
        target.focus();
        return;
      }
    }
  }, [tier]);

  return [ref, tier] as const;
}

/**
 * What each region of a frame actually measures, in rem, read from the regions rather
 * than from what was asked for: the grid may have given a panel less.
 */
export function useRegionSizes(root: RefObject<HTMLElement | null>, selectors: Record<keyof RegionSizes, string>, layoutKey: string) {
  const [sizes, setSizes] = useState<RegionSizes>({ outliner: 0, inspector: 0, dock: 0, viewportWidth: 0, viewportHeight: 0 });
  useLayoutEffect(() => {
    const element = root.current;
    if (!element) return;
    const measure = () => {
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
      const box = (selector: string) => element.querySelector(selector)?.getBoundingClientRect();
      const viewport = box(selectors.viewportWidth);
      setSizes({
        outliner: (box(selectors.outliner)?.width ?? 0) / rem,
        inspector: (box(selectors.inspector)?.width ?? 0) / rem,
        dock: (box(selectors.dock)?.height ?? 0) / rem,
        viewportWidth: (viewport?.width ?? 0) / rem,
        viewportHeight: (viewport?.height ?? 0) / rem,
      });
    };
    measure();
    // Each region, not just the frame: when the stage scrolls, a region can change size
    // while the frame does not. The key re-subscribes when regions mount or unmount.
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    for (const selector of Object.values(selectors)) {
      const region = element.querySelector(selector);
      if (region) observer.observe(region);
    }
    return () => observer.disconnect();
  }, [root, selectors, layoutKey]);
  return sizes;
}
