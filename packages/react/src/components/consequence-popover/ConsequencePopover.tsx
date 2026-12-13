import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { FocusScope } from 'react-aria/FocusScope';
import type { AnchorRect } from '../../AnchoredTooltip';
import { Button } from '../../components/button/Button';
import { useOverlayRoot } from '../../DatumRoot';
import { focusBack, focusableIn, pressFocuses, useF6Route, useNextInteraction, useWorkingFocus, workingFocus } from '../../interaction';
import { cx, isRtl } from '../../internal';

/**
 * What a consequence points at: the control just used, a ref that follows it when it is replaced, or a
 * rectangle in client pixels, such as the point a context menu opened at. A menu gives its trigger, or
 * its point, to `onAction` (decisions/0036, D7).
 */
export type ConsequenceAnchor = Element | RefObject<Element | null> | AnchorRect;

export type ConsequenceUndo = {
  onUndo: () => void;
  /** "Undo" by default. */
  label?: string;
  /** The application's undo shortcut, as text ("Ctrl+Z"): the button's description. It binds nothing. */
  shortcut?: string;
};

type Common = {
  /** Keep it mounted and switch this, so its live region is in the page before its text. */
  open: boolean;
  /**
   * The control it belongs to: an element, a ref, or a point. Pass a stable ref (`useRef`), not a new ref
   * object each render: a different element or ref counts as another anchor and starts below again (D16),
   * while a point may move freely. For a new question at a new point, close it and open it again.
   */
  anchor: ConsequenceAnchor | null;
  /** One line: what the action did ("Hidden nodes are no longer exported"), or what it will do. */
  message: ReactNode;
  /** Every way it closes: the next interaction, Escape, Undo, either answer. The product sets `open` to false. */
  onClose: () => void;
  /**
   * Where focus goes when it closes with nowhere else to be: when neither the control that had focus
   * before it nor anything in the anchor is still in the page, as when the product removed the control
   * that opened it. Give the region the person was working in, or a control in it: the element itself
   * if it takes focus, else the first control inside it, gets focus. Without it, focus is left on the
   * page's body (#53).
   */
  returnFocus?: () => HTMLElement | null;
  className?: string;
};

export type ConsequencePopoverProps = Common & (
  | {
    /** Informing (the default): it is done, and can be undone. Takes no focus; F6 reaches Undo. */
    mode?: 'inform';
    undo?: ConsequenceUndo;
  }
  | {
    /** Confirming: it waits. A non-modal dialog that takes focus, named by its message. */
    mode: 'confirm';
    /** A verb, the action's own: "Turn off", not OK. */
    confirmLabel: string;
    cancelLabel?: string;
    onConfirm: () => void;
    onCancel?: () => void;
    /** Starts on Cancel rather than the action. Set it on purpose, per action. */
    risky?: boolean;
  });

const OFFSET = 4;
/** How far inside the window it stays, as it did when React Aria placed it. */
const WINDOW_INSET = 12;
/** How far inside its region it stays: the gap between two regions on the frame. */
const REGION_INSET = 8;
/**
 * What bounds it, across and down (decisions/0036, D15 and D16): the nearest of these that holds its
 * anchor. Each is a region, a block of panel on the frame: a dock's stacked view, a dock, the workspace's
 * centre, a panel, or what a product marks with `data-datum-region`. With none, the window alone.
 */
export const CONSEQUENCE_REGION = '[data-datum-region], .datum-workspace-stack-view, .datum-workspace-dock, .datum-workspace-centre, .datum-panel';
/** How long a closed informing message stays in its region: past any announcement of one line. */
export const CONSEQUENCE_CLEAR_DELAY = 5000;
/** Surfaces F6 reaches: focus moving to one does not leave a question unanswered. */
const F6_SURFACE = '.datum-notice, .datum-consequence';
/** The open one: a new consequence replaces it. */
let current: { close: () => void } | null = null;

const isRect = (anchor: ConsequenceAnchor): anchor is AnchorRect => !('current' in anchor) && !(anchor instanceof Element);
const elementOf = (anchor: ConsequenceAnchor | null): Element | null =>
  !anchor || isRect(anchor) ? null : anchor instanceof Element ? anchor : anchor.current;
const clamp = (n: number, min: number, max: number) => Math.min(Math.max(n, min), max);

/** The part of an element's box that its scrolling and clipping ancestors leave in view. */
function visible(element: Element): DOMRect {
  let { left, top, right, bottom } = element.getBoundingClientRect();
  for (let node = element.parentElement; node && node !== document.body; node = node.parentElement) {
    const style = getComputedStyle(node);
    if (!/auto|scroll|hidden|clip/.test(`${style.overflowX} ${style.overflowY}`)) continue;
    const box = node.getBoundingClientRect();
    left = clamp(left, box.left, box.right);
    right = clamp(right, box.left, box.right);
    top = clamp(top, box.top, box.bottom);
    bottom = clamp(bottom, box.top, box.bottom);
  }
  return new DOMRect(left, top, right - left, bottom - top);
}

type Box = { left: number; top: number; right: number; bottom: number };
/** Which side of its anchor it is on. */
export type ConsequenceSide = 'below' | 'above';

/**
 * Where it may go: its region's box, 8px in, and never closer than 12px to the window's edges. A region
 * that is partly scrolled out of view bounds it by the part that can be seen; one taller or wider than
 * the window, by the window.
 */
export function consequenceBounds(region: Box | null, viewport: { width: number; height: number }): Box {
  const window = { left: WINDOW_INSET, top: WINDOW_INSET, right: viewport.width - WINDOW_INSET, bottom: viewport.height - WINDOW_INSET };
  if (!region) return window;
  return {
    left: Math.max(window.left, region.left + REGION_INSET),
    top: Math.max(window.top, region.top + REGION_INSET),
    right: Math.min(window.right, region.right - REGION_INSET),
    bottom: Math.min(window.bottom, region.bottom - REGION_INSET),
  };
}

/** Which side of its anchor it is on, and which step put it there: its region, or the window (D16). */
export type ConsequencePlace = { side: ConsequenceSide; step: 'region' | 'window' };

/**
 * Where it goes (decisions/0036, D11, D15 and D16). Across: start-aligned with its anchor where that
 * fits inside the bounds, otherwise moved back inside them; one wider than the bounds (which only a
 * region narrower than its widest button makes, since it narrows to the bounds) starts at their start.
 *
 * Down, 4px from its anchor: below it inside the bounds; else above it inside the bounds; else, when
 * neither side fits inside them (a short region), the window decides as it did before the region
 * bounded it down: below where it fits in the window, else above, else the side with more room, which
 * may cross the region's edge. `kept` is where it is now: while its side still fits at the same step it
 * stays there, so a control moving across the point where both fit does not flip it back and forth. A
 * side the other step chose is not kept: each step starts below. Opening, it is below where that fits.
 *
 * Below would sometimes cover the control that has the focus: `avoid`, where focus left the anchor and that
 * is what committed (#184). The other side is then tried first, at each step, so it is taken where it fits
 * and covers nothing.
 *
 * An anchor held at the edge of a region it scrolled out of (D10) is a line on that edge, nearer to it
 * than the region's 8px: inside the region, it is held 8px in rather than 4px from the line, so that
 * the first two steps can still place it there. Only an anchor that near is held: one further out,
 * beyond the window's edge on a page that scrolls the document, is placed 4px from it, out of view
 * with it, as before.
 */
export function placeConsequence({ anchor, bounds, size, viewportHeight, rtl, kept, avoid }: {
  anchor: Box;
  bounds: Box;
  size: { width: number; height: number };
  viewportHeight: number;
  rtl: boolean;
  kept?: ConsequencePlace | null;
  avoid?: Box | null;
}): { left: number; top: number } & ConsequencePlace {
  const start = rtl ? anchor.right - size.width : anchor.left;
  const left = size.width > bounds.right - bounds.left
    ? (rtl ? bounds.right - size.width : bounds.left)
    : clamp(start, bounds.left, bounds.right - size.width);
  // Between `from` and `to`: 4px from the anchor, or held at `from` or `to` where the anchor is on that
  // edge, nearer to it than the region's inset.
  const topOf = (s: ConsequenceSide, from = -Infinity, to = Infinity) => {
    if (s === 'below') return anchor.bottom >= from - REGION_INSET ? Math.max(anchor.bottom + OFFSET, from) : anchor.bottom + OFFSET;
    return (anchor.top <= to + REGION_INSET ? Math.min(anchor.top - OFFSET, to) : anchor.top - OFFSET) - size.height;
  };
  const fits = (s: ConsequenceSide, from: number, to: number) => topOf(s, from, to) >= from && topOf(s, from, to) + size.height <= to;
  // With room for the focus ring.
  const covers = (top: number) => !!avoid && top < avoid.bottom + OFFSET && top + size.height > avoid.top - OFFSET
    && left < avoid.right + OFFSET && left + size.width > avoid.left - OFFSET;
  // Below first, unless it is above now and this step put it there, or only above is clear of the focus.
  const order = (step: ConsequencePlace['step']): [ConsequenceSide, ConsequenceSide] => {
    const [below, above] = step === 'region' ? [topOf('below', bounds.top, bounds.bottom), topOf('above', bounds.top, bounds.bottom)] : [topOf('below'), topOf('above')];
    if (covers(below) !== covers(above)) return covers(below) ? ['above', 'below'] : ['below', 'above'];
    return kept?.step === step && kept.side === 'above' ? ['above', 'below'] : ['below', 'above'];
  };
  const inRegion = order('region').find((s) => fits(s, bounds.top, bounds.bottom));
  if (inRegion) return { left, top: topOf(inRegion, bounds.top, bounds.bottom), side: inRegion, step: 'region' };
  // The window decides, as before D16: 4px from the anchor, never held.
  const windowTop = WINDOW_INSET;
  const windowBottom = viewportHeight - WINDOW_INSET;
  const roomBelow = windowBottom - topOf('below');
  const roomAbove = anchor.top - OFFSET - windowTop;
  const inWindow = order('window');
  const chosen = inWindow.find((s) => topOf(s) >= windowTop && topOf(s) + size.height <= windowBottom)
    ?? (roomAbove > roomBelow ? 'above' : roomBelow > roomAbove ? 'below' : inWindow[0]);
  return { left, top: topOf(chosen), side: chosen, step: 'window' };
}

/**
 * One line at the moment of action, anchored to the control just used, saying what the action did or
 * is about to do (decisions/0036). Below the anchor, start-aligned, 4px clear, above where it does not
 * fit; on an overlay's surface, without a shadow. Controlled and kept mounted, as `Notice` is.
 *
 * It stays inside the anchor's region, the nearest `CONSEQUENCE_REGION` that holds the anchor (a dock,
 * the workspace's centre, a panel, or what a product marks with `data-datum-region`), 8px in, and 12px
 * inside the window; with no region, inside the window. Where start-aligned would cross the region's
 * end it moves back inside, and in a region narrower than itself it narrows to the region and wraps,
 * the message onto more lines and then the buttons one above the other. It never crosses into the
 * neighbouring dock, unless the region is narrower than its widest button. Down, it goes below the
 * control inside the region, else above it inside the region; only where neither fits, in a region too
 * short for it, does the window decide, and it may then cross the region's top or foot (D16).
 *
 * Informing: it is done. The message is a polite live region that was in the page before it, and Undo
 * is outside it. It takes no focus: F6 moves to Undo and back, and Tab or Shift+Tab from Undo also goes
 * back, and closes it. The next interaction closes it: a press outside, a key (not a modifier alone,
 * not F6), a wheel, a scroll of what holds the anchor, a window blur; and Escape. It does not time out.
 * The message stays in its region, hidden, for a few seconds after it closes, so a fast key does not
 * cut its announcement off, and then goes, so reading the page later does not meet it.
 *
 * Confirming: it waits. A non-modal dialog named by its message: focus moves to the action, or to Cancel
 * when `risky`, Tab stays between the two, and focus returns to the control. Escape, a press or a click
 * outside, and focus moving outside (except to another surface F6 reaches) are Cancel. A scroll, a
 * resize or a layout change never closes it: it follows its anchor, and holds at the edge of the region
 * the anchor scrolled out of.
 *
 * Not for a destructive, irreversible action (an `alertdialog`), an ordinary result such as Saved (the
 * status bar), or something the person did not do (`Notice`).
 */
export function ConsequencePopover(props: ConsequencePopoverProps) {
  const { open, anchor, message, className } = props;
  const confirming = props.mode === 'confirm';
  const root = useOverlayRoot();
  const ref = useRef<HTMLDivElement>(null);
  const messageId = useId();
  const shortcutId = useId();
  useWorkingFocus();

  const latest = useRef({ props, anchor });
  latest.current = { props, anchor };
  const close = useCallback(() => latest.current.props.onClose(), []);

  // Confirming: the control that had focus before the question, and the one it was given back to.
  const from = useRef<HTMLElement | null>(null);
  const given = useRef<HTMLElement | null>(null);
  // While the question itself, or the product answering it, moves focus or clicks: that is not someone leaving.
  const own = useRef(false);
  const asker = useCallback(() => (from.current?.isConnected ? from.current : focusableIn(elementOf(latest.current.anchor))), []);
  const adrift = useCallback(() => {
    const active = document.activeElement;
    return !active || active === document.body || !!ref.current?.contains(active);
  }, []);
  // Focus goes back before the product hears the answer, so a dialog it opens finds focus there, and gives it
  // back there as it closes (#102, decisions/0057).
  const answer = useCallback((say?: () => void) => {
    const back = adrift() ? asker() : null;
    own.current = true;
    try {
      if (back) focusBack(back);
      say?.();
      latest.current.props.onClose();
    } finally {
      own.current = false;
    }
    given.current = back && document.activeElement === back ? back : null;
  }, [adrift, asker]);
  const cancel = useCallback(() => {
    const p = latest.current.props;
    if (p.mode === 'confirm') answer(p.onCancel);
    else p.onClose();
  }, [answer]);

  // A new consequence replaces the one before it.
  const me = useRef({ close });
  useEffect(() => {
    if (!open) return undefined;
    if (current && current !== me.current) current.close();
    current = me.current;
    return () => { if (current === me.current) current = null; };
  }, [open]);

  // Where it points: the anchor, what replaced it, or, if it went, where focus went. Kept inside the
  // regions that scroll it, so a waiting question holds at their edge.
  const last = useRef<{ rect: DOMRect; element: Element | null } | null>(null);
  const target = useCallback(() => {
    const a = latest.current.anchor;
    if (a && isRect(a)) {
      // A point has no element: what is under it says which region it is in.
      const under = document.elementsFromPoint?.(a.x + a.width / 2, a.y + a.height / 2).find((el) => !ref.current?.contains(el)) ?? null;
      last.current = { rect: new DOMRect(a.x, a.y, a.width, a.height), element: under };
    } else {
      let element = elementOf(a);
      if (!element?.isConnected) element = workingFocus();
      if (element?.isConnected) last.current = { rect: visible(element), element };
    }
    return last.current ?? { rect: new DOMRect(0, 0, 0, 0), element: null };
  }, []);

  // Placed from the anchor and its region each frame while it is open, so it follows a scroll, a resize
  // and a layout change, and writes only when something moved. The region's span, as
  // --datum-consequence-room, narrows it: its CSS wraps the message and then the buttons.
  // The side it is on, and the step that chose it, kept while it still fits there, so a moving control
  // does not flip it each frame. Another anchor is a new opening: it starts below where that fits again.
  // Another anchor is the one the product passes, not where it resolves: another element or ref, or a
  // point where it pointed at an element. A point that moves (a canvas panned, a menu following its
  // content), a ref whose element remounts (a virtualised row) and the fallback to where focus went are
  // the same anchor, which a threshold on distance could not tell from another reliably.
  const kept = useRef<ConsequencePlace | null>(null);
  const placedFor = useRef<unknown>(null);
  // What has the focus outside the anchor, as when leaving a field committed it. Read as it is placed, since
  // the focus may arrive a moment after it opens; F6 into the line does not change it.
  const focused = useRef<Element | null>(null);
  const place = useCallback(() => {
    const el = ref.current;
    const at = target();
    if (!el) return '';
    const view = document.documentElement;
    const region = at.element?.closest(CONSEQUENCE_REGION);
    const viewport = { width: view.clientWidth || window.innerWidth, height: view.clientHeight || window.innerHeight };
    const bounds = consequenceBounds(region ? visible(region) : null, viewport);
    const room = `${Math.max(0, bounds.right - bounds.left)}px`;
    if (el.style.getPropertyValue('--datum-consequence-room') !== room) el.style.setProperty('--datum-consequence-room', room);
    const { width, height } = el.getBoundingClientRect();
    const rtl = isRtl(at.element ?? view);
    const a = latest.current.anchor;
    const anchorKey = a && isRect(a) ? 'point' : a;
    if (anchorKey !== placedFor.current) kept.current = null;
    placedFor.current = anchorKey;
    const active = document.activeElement;
    if (!confirming && active && active !== document.body && !el.contains(active)) focused.current = active;
    const avoid = focused.current?.isConnected && !at.element?.contains(focused.current) && !focused.current.contains(at.element)
      ? visible(focused.current) : null;
    const placed = placeConsequence({ anchor: at.rect, bounds, size: { width, height }, viewportHeight: viewport.height, rtl, kept: kept.current, avoid });
    const { left, top } = placed;
    kept.current = { side: placed.side, step: placed.step };
    const style = `${left}px ${top}px`;
    if (`${el.style.left} ${el.style.top}` !== style) {
      el.style.left = `${left}px`;
      el.style.top = `${top}px`;
    }
    return style;
  }, [target, confirming]);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!open || !el) return undefined;
    // Above what is open, as React Aria's placement put it. Each opening starts below where that fits.
    el.style.zIndex = '100000';
    kept.current = null;
    placedFor.current = null;
    focused.current = null;
    place();
    let frame = 0;
    const follow = () => { place(); frame = requestAnimationFrame(follow); };
    frame = requestAnimationFrame(follow);
    return () => {
      cancelAnimationFrame(frame);
      for (const property of ['left', 'top', 'z-index', '--datum-consequence-room']) el.style.removeProperty(property);
    };
  }, [open, place]);
  // Its own size changes with its message: placed again at once, not a frame late.
  useLayoutEffect(() => { if (open) place(); });

  // Escape closes it, or cancels, wherever focus is, and goes no further: the first Escape is its own.
  // Heard from the moment it is drawn: an effect after the paint would miss a quick one (#152).
  useLayoutEffect(() => {
    if (!open) return undefined;
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      event.preventDefault();
      event.stopPropagation();
      cancel();
    };
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, [open, cancel]);

  const inside = useCallback((target: Element) => !!ref.current?.contains(target), []);
  // Informing: the next interaction that is not on it.
  useNextInteraction(open && !confirming, close, {
    inside,
    keys: (event) => event.key !== 'F6' && event.key !== 'Escape',
    scroll: () => elementOf(latest.current.anchor),
  });
  // Confirming: a press outside is Cancel, and nothing else closes it.
  useNextInteraction(open && confirming, cancel, { inside, keys: false, wheel: false, scroll: false, blur: false });
  const enter = useCallback(() => {
    from.current = workingFocus();
    const p = latest.current.props;
    ref.current?.querySelector<HTMLElement>(p.mode === 'confirm' && p.risky ? '[data-consequence="cancel"]' : '[data-consequence="confirm"]')?.focus();
  }, []);
  // So are a click outside that came without a press, as from a script or an assistive technology, and
  // focus moving out. Both from the next task on: the click of the input that asked, and a menu handing
  // focus back to its trigger as it closes, are part of asking.
  useEffect(() => {
    if (!open || !confirming) return undefined;
    let armed = false;
    let frame = 0;
    const timer = setTimeout(() => { frame = requestAnimationFrame(() => { frame = requestAnimationFrame(() => { armed = true; }); }); });
    // Closing returns focus before this is removed: that is not someone leaving.
    const outside = (target: EventTarget | null) =>
      latest.current.props.open && target instanceof Element && !ref.current?.contains(target);
    const onClick = (event: MouseEvent) => {
      if (own.current || !armed || !outside(event.target)) return;
      // Focus goes where a press would have put it.
      const to = pressFocuses(event.target as Element);
      own.current = true;
      if (to) focusBack(to);
      own.current = false;
      cancel();
      // A script's click on what asks, asks again before this has closed: the question is entered again.
      requestAnimationFrame(() => { if (latest.current.props.open && ref.current && !ref.current.contains(document.activeElement)) enter(); });
    };
    const onFocusIn = (event: FocusEvent) => {
      if (!own.current && armed && outside(event.target) && !(event.target as Element).closest(F6_SURFACE)) cancel();
    };
    document.addEventListener('click', onClick, true);
    document.addEventListener('focusin', onFocusIn, true);
    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      document.removeEventListener('click', onClick, true);
      document.removeEventListener('focusin', onFocusIn, true);
    };
  }, [open, confirming, cancel, enter]);

  // Informing: F6 to Undo and back.
  const undo = !confirming ? props.undo : undefined;
  const { back, focusProps } = useF6Route(open && !confirming && !!undo, ref, () => ref.current?.querySelector<HTMLElement>('.datum-button') ?? null);

  // Confirming: focus moves to the starting button, and back to the control when it closes.
  const wasConfirming = useRef(false);
  const risky = confirming && props.risky;
  useEffect(() => {
    if (!open || !confirming) return undefined;
    given.current = null;
    enter();
    // A menu that ran the command may still be handing focus back to its trigger.
    const frame = requestAnimationFrame(() => { if (!ref.current?.contains(document.activeElement)) enter(); });
    return () => cancelAnimationFrame(frame);
  }, [open, confirming, risky, enter]);
  useLayoutEffect(() => {
    if (open && confirming) { wasConfirming.current = true; return; }
    if (!wasConfirming.current) return;
    wasConfirming.current = false;
    const { returnFocus } = latest.current.props;
    // Only when focus has nowhere else to be: an answer that moved focus on keeps it there. Where the answer
    // removed the control, a list may have found focus another row by now: the product's `returnFocus` goes first.
    const removed = !!returnFocus && !!given.current && !given.current.isConnected;
    given.current = null;
    if (!adrift() && !removed) return;
    const back = asker() ?? focusableIn(returnFocus?.() ?? null);
    from.current = null;
    if (back?.isConnected) focusBack(back);
  }, [open, confirming, adrift, asker]);

  // Confirming: Tab and Shift+Tab stay among its buttons. Informing: they go back where F6 came from,
  // as F6 does, and close it: it is a moment, not a place in the page's order.
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'Tab') return;
    if (!confirming) {
      event.preventDefault();
      back();
      if (ref.current?.contains(document.activeElement) || document.activeElement === document.body) {
        const fallback = focusableIn(elementOf(latest.current.anchor)) ?? workingFocus() ?? focusableIn(latest.current.props.returnFocus?.() ?? null);
        if (fallback?.isConnected) focusBack(fallback);
      }
      close();
      return;
    }
    const buttons = [...(ref.current?.querySelectorAll<HTMLElement>('.datum-button') ?? [])];
    if (!buttons.length) return;
    event.preventDefault();
    const at = buttons.indexOf(document.activeElement as HTMLElement);
    buttons[(at + (event.shiftKey ? -1 : 1) + buttons.length) % buttons.length]?.focus();
  };

  // The informing message stays in its region after it closes, hidden, so a fast key does not cut its
  // announcement off, and goes a few seconds later. Each opening is a new node, so the same text is
  // said again.
  const said = useRef<{ text: ReactNode; count: number }>({ text: null, count: 0 });
  const wasOpen = useRef(false);
  if (open && !confirming && !wasOpen.current) said.current = { text: message, count: said.current.count + 1 };
  else if (open && !confirming) said.current.text = message;
  wasOpen.current = open && !confirming;
  const [, forget] = useState(0);
  const informing = open && !confirming;
  useEffect(() => {
    if (informing || said.current.text === null) return undefined;
    const timer = setTimeout(() => { said.current.text = null; forget((n) => n + 1); }, CONSEQUENCE_CLEAR_DELAY);
    return () => clearTimeout(timer);
  }, [informing]);

  if (typeof document === 'undefined') return null;
  const p = props;
  return createPortal(
    <div
      ref={ref}
      {...root}
      // Kept visible to assistive technology while a modal is open behind it.
      data-react-aria-top-layer=""
      className={cx('datum-consequence', className)}
      data-mode={confirming ? 'confirm' : 'inform'}
      data-open={open ? '' : undefined}
      role={open ? (confirming ? 'dialog' : 'group') : undefined}
      aria-labelledby={open ? messageId : undefined}
      {...focusProps}
      onKeyDown={onKeyDown}
    >
      {/* Informing only: a confirming message is the dialog's name, and focus moving there reads it. */}
      {confirming ? null : (
        <div className="datum-consequence-message" role="status" id={messageId}>
          <span key={said.current.count}>{said.current.text}</span>
        </div>
      )}
      {open ? (
        <FocusScope>
          {p.mode === 'confirm' ? (
            <>
              <p className="datum-consequence-message" id={messageId}>{message}</p>
              <div className="datum-consequence-actions">
                <Button data-consequence="cancel" onClick={cancel}>{p.cancelLabel ?? 'Cancel'}</Button>
                <Button data-consequence="confirm" variant={p.risky ? undefined : 'primary'} onClick={() => answer(p.onConfirm)}>{p.confirmLabel}</Button>
              </div>
            </>
          ) : undo ? (
            <div className="datum-consequence-actions">
              <Button variant="ghost" aria-describedby={undo.shortcut ? shortcutId : undefined} onClick={() => { undo.onUndo(); p.onClose(); }}>{undo.label ?? 'Undo'}</Button>
              {undo.shortcut ? <span id={shortcutId} className="datum-visually-hidden">{undo.shortcut}</span> : null}
            </div>
          ) : null}
        </FocusScope>
      ) : null}
    </div>,
    document.body,
  );
}
