import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Tooltip as AriaTooltip, TooltipTriggerStateContext } from 'react-aria-components';
import { useOverlayRoot } from '../../DatumRoot';
import { HelpLead } from '../../HelpLead';
import { useNextInteraction } from '../../interaction';
import { TOOLTIP_CLOSE_DELAY, TOOLTIP_DELAY } from '../../components/tooltip/Tooltip';

/** A rectangle in client pixels, as `getBoundingClientRect` gives one. A `DOMRect` is one. */
export type AnchorRect = { x: number; y: number; width: number; height: number };

/**
 * `end top`: beside the rectangle, level with its top, as a submenu opens; it flips to the start side.
 * `right top` and `left top` name the side outright, for a caller that has read the direction from the
 * element: React Aria takes `end` from its locale, which a page with only `dir="rtl"` does not set.
 */
export type AnchoredTooltipPlacement = 'bottom start' | 'bottom' | 'top start' | 'top' | 'end top' | 'right top' | 'left top';

export type AnchoredTooltipProps = {
  /** Plain text only, which may be several sentences: it wraps at about 20rem. */
  text: string;
  open: boolean;
  /** What it explains, in client pixels: on a canvas, the line box of the text under the pointer. */
  anchorRect: AnchorRect | null;
  /** Called with `false` on Escape. `useAnchoredTooltip` closes it for everything else. */
  onOpenChange?: (open: boolean) => void;
  /** The pointer reached the tooltip or left it, so it can stay open while the pointer is on it. */
  onHoverChange?: (hovering: boolean) => void;
  /** Below and start-aligned by default; it goes above where it does not fit, and stays in the viewport. */
  placement?: AnchoredTooltipPlacement;
  /** A warning's lead ("Warning:"), in medium weight before the text and kept on a line with its first word. */
  lead?: string;
};

/** Clear of the rectangle, as every DATUM tooltip is. */
const OFFSET = 4;

/**
 * A tooltip anchored at a rectangle rather than at an element: for a target with no DOM node, such as
 * a term drawn on a canvas. It is `Tooltip`'s surface and rules: plain text, `role="tooltip"`, through
 * the overlay root, never focusable, Escape dismisses it without moving focus, and it is never the only
 * route to the information. It is controlled; `useAnchoredTooltip` gives the timing.
 */
export function AnchoredTooltip({ text, open, anchorRect, onOpenChange, onHoverChange, placement = 'bottom start', lead }: AnchoredTooltipProps) {
  const root = useOverlayRoot();
  const anchor = useRef<HTMLSpanElement>(null);
  const isOpen = open && anchorRect !== null && text !== '';
  const change = useRef(onOpenChange);
  change.current = onOpenChange;

  // Escape dismisses it wherever the focus is, and goes no further: the first Escape is the tooltip's.
  // Heard on the window: `useAnchoredTooltip` closes on a key on the document, and React would take this
  // listener away between the two (#222). From the moment it is drawn (#152).
  useLayoutEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      event.preventDefault();
      event.stopPropagation();
      change.current?.(false);
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [isOpen]);

  // The state a TooltipTrigger would give it. Hover is reported from the pointer events below, and
  // closing is the owner's, so React Aria's own calls do nothing.
  const state = useMemo(() => ({ isOpen, shouldSkipAnimation: true, open: () => {}, close: () => {} }), [isOpen]);
  if (typeof document === 'undefined' || !anchorRect) return null;
  const { x, y, width, height } = anchorRect;
  const hover = (hovering: boolean) => (event: { pointerType: string }) => {
    if (event.pointerType !== 'touch') onHoverChange?.(hovering);
  };
  return (
    <>
      {/* React Aria places a tooltip from an element. This one stands at the rectangle, draws nothing
          and takes no pointer, so the tooltip is placed, flipped and kept inside the viewport as any. */}
      {createPortal(
        <span ref={anchor} aria-hidden="true" data-datum-anchor=""
          style={{ position: 'fixed', left: x, top: y, width, height, pointerEvents: 'none', visibility: 'hidden' }} />,
        document.body,
      )}
      <TooltipTriggerStateContext.Provider value={state}>
        {/* A new rectangle is a new tooltip: React Aria places one when it opens. */}
        <AriaTooltip key={`${x} ${y} ${width} ${height}`} {...root} className="datum-tooltip" triggerRef={anchor}
          placement={placement} offset={OFFSET} onPointerEnter={hover(true)} onPointerLeave={hover(false)}>
          {lead ? <HelpLead lead={lead} /> : null}{text}
        </AriaTooltip>
      </TooltipTriggerStateContext.Provider>
    </>
  );
}

/** Something the pointer is on that has a tooltip: an id the product chooses, and where it is. */
export type AnchoredTooltipTarget = { id: string; rect: AnchorRect };

/** Within this long of a tooltip closing, the next target's opens at once. */
export const TOOLTIP_WARM = 300;

export type UseAnchoredTooltipOptions = {
  /** How long the pointer rests on a target before it opens. `Tooltip`'s 600 ms by default. */
  delay?: number;
  /** How long it stays after the pointer leaves, so the pointer can reach it (WCAG 1.4.13). */
  closeDelay?: number;
  /** Within this long of one closing, the next opens with no delay. */
  warm?: number;
  /**
   * Shared between several uses of the hook, so closing one warms the next: the time the last one
   * closed. Each use keeps its own by default. `Toggletip` shares one across every toggletip.
   */
  warmth?: { closedAt: number };
  /**
   * Elements that are part of what the tooltip explains, such as a toggletip's own button: a press or a
   * key there does not close it. The tooltip itself always is.
   */
  isInside?: (target: Element) => boolean;
};

export type AnchoredTooltipState<T extends AnchoredTooltipTarget> = {
  /** Report what the pointer is on: a target, or `null` for nothing that has a tooltip. */
  hover: (target: T | null) => void;
  /** The target whose tooltip is open, to find its text. */
  target: T | null;
  /** Closes it now. It stays closed for that target until the pointer leaves it. */
  close: () => void;
  /** Spread onto `AnchoredTooltip`, with `text`. */
  tooltipProps: Required<Pick<AnchoredTooltipProps, 'open' | 'anchorRect' | 'onOpenChange' | 'onHoverChange'>>;
};

/**
 * The timing of a tooltip whose target is not in the DOM. The product reports, from its own hit test,
 * what the pointer is on, and the hook says what to show: it opens after `delay`; it opens at once on
 * a new target within `warm` of one closing; it stays while the pointer is on the tooltip, and closes
 * `closeDelay` after the pointer leaves its target and the tooltip. A target the pointer reaches while
 * one is open takes over then, not at once, since the way to the tooltip may cross it. A pointer press, a wheel or scroll, a window blur
 * and a key close it, and it stays closed for that target until the pointer leaves it. It does not
 * follow the pointer: a target keeps the rectangle it opened with.
 */
export function useAnchoredTooltip<T extends AnchoredTooltipTarget = AnchoredTooltipTarget>(options: UseAnchoredTooltipOptions = {}): AnchoredTooltipState<T> {
  const settings = useRef(options);
  settings.current = options;
  const [shown, setShown] = useState<T | null>(null);
  const live = useRef<{
    shown: T | null;
    pending: T | null;
    onTip: boolean;
    closedAt: number;
    /** Closed by a press, a key or a scroll: it does not open again until the pointer leaves it. */
    dismissed: string | null;
    openTimer?: ReturnType<typeof setTimeout>;
    closeTimer?: ReturnType<typeof setTimeout>;
  }>({ shown: null, pending: null, onTip: false, closedAt: -Infinity, dismissed: null });

  const show = useCallback((target: T | null) => {
    live.current.shown = target;
    setShown(target);
  }, []);
  const stopTimers = useCallback(() => {
    const s = live.current;
    clearTimeout(s.openTimer);
    clearTimeout(s.closeTimer);
    s.openTimer = undefined;
    s.closeTimer = undefined;
  }, []);
  /** `dismiss`: the person did something else, so the same target stays closed and the next waits. */
  const hide = useCallback((dismiss: boolean) => {
    const s = live.current;
    stopTimers();
    if (dismiss) s.dismissed = (s.shown ?? s.pending)?.id ?? s.dismissed;
    s.pending = null;
    s.onTip = false;
    if (s.shown) {
      (settings.current.warmth ?? s).closedAt = dismiss ? -Infinity : performance.now();
      show(null);
    }
  }, [show, stopTimers]);
  // Closes after the close delay; a target the pointer reached meanwhile opens then, at once.
  const closeLater = useCallback(() => {
    const s = live.current;
    if (s.closeTimer !== undefined) return;
    s.closeTimer = setTimeout(() => {
      s.closeTimer = undefined;
      const next = s.pending;
      hide(false);
      if (next) show(next);
    }, settings.current.closeDelay ?? TOOLTIP_CLOSE_DELAY);
  }, [hide, show]);

  const hover = useCallback((target: T | null) => {
    const s = live.current;
    if (!target) {
      s.dismissed = null;
      clearTimeout(s.openTimer);
      s.openTimer = undefined;
      s.pending = null;
      if (s.shown && !s.onTip) closeLater();
      return;
    }
    if (target.id === s.dismissed) return;
    s.dismissed = null;
    if (s.shown?.id === target.id) {
      clearTimeout(s.closeTimer);
      s.closeTimer = undefined;
      s.pending = null;
      return;
    }
    // Another target while one is open: the way to the open tooltip may cross it, as it crosses the
    // next line of a statement. It takes over when the open one closes, unless the pointer reaches
    // the tooltip first.
    if (s.shown) {
      s.pending = target;
      if (!s.onTip) closeLater();
      return;
    }
    // One just closed: the next opens at once, as moving along a toolbar does.
    if (performance.now() - (settings.current.warmth ?? s).closedAt < (settings.current.warm ?? TOOLTIP_WARM)) {
      stopTimers();
      s.pending = null;
      s.onTip = false;
      show(target);
      return;
    }
    if (s.pending?.id === target.id) return;
    clearTimeout(s.openTimer);
    s.pending = target;
    s.openTimer = setTimeout(() => {
      s.openTimer = undefined;
      const next = s.pending;
      s.pending = null;
      if (next) show(next);
    }, settings.current.delay ?? TOOLTIP_DELAY);
  }, [closeLater, show, stopTimers]);

  const onHoverChange = useCallback((hovering: boolean) => {
    const s = live.current;
    s.onTip = hovering;
    if (hovering) {
      clearTimeout(s.closeTimer);
      s.closeTimer = undefined;
      s.pending = null;
    } else if (s.shown) closeLater();
  }, [closeLater]);

  // What moves the target, or says the person has moved on, closes it: a press, a key, a wheel or a
  // scroll, a window blur (the same set as a consequence popover's, decisions/0036).
  useNextInteraction(true, () => {
    if (live.current.shown !== null || live.current.pending !== null) hide(true);
  }, { inside: (target) => !!target.closest('.datum-tooltip') || !!settings.current.isInside?.(target) });
  useEffect(() => stopTimers, [stopTimers]);

  const close = useCallback(() => hide(true), [hide]);
  const onOpenChange = useCallback((next: boolean) => { if (!next) hide(true); }, [hide]);
  return {
    hover,
    target: shown,
    close,
    tooltipProps: { open: shown !== null, anchorRect: shown?.rect ?? null, onOpenChange, onHoverChange },
  };
}
