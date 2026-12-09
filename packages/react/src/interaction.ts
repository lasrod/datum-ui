import { useCallback, useEffect, useLayoutEffect, useRef, type FocusEvent, type RefObject } from 'react';

/** Keys that are only modifiers: pressing one alone is not doing something else. */
export const MODIFIERS = new Set(['Shift', 'Control', 'Alt', 'Meta', 'AltGraph', 'CapsLock']);

export type NextInteractionOptions = {
  /** What is part of the overlay: a press, a wheel or a key there is not something else. */
  inside: (target: Element) => boolean;
  /** A pointer press outside counts. Default true. */
  press?: boolean;
  /** Which keys count: by default every key but a modifier alone. `false`: none. */
  keys?: false | ((event: KeyboardEvent) => boolean);
  /** A wheel outside counts. Default true. */
  wheel?: boolean;
  /**
   * A scroll outside counts: any (the default), none (`false`), or only of an element that contains
   * the one returned, the anchor's ancestors. A function that returns `null` means any.
   */
  scroll?: false | (() => Element | null);
  /** The window losing focus counts. Default true. */
  blur?: boolean;
};

const insideOf = (event: Event, inside: (target: Element) => boolean) =>
  event.target instanceof Element && inside(event.target);

/**
 * Calls `onInteraction` at the next thing the person does that is not on the overlay: a pointer press
 * outside it, a key, a wheel, a scroll, the window losing focus. Pointer movement is not an
 * interaction. Only input that starts while it is active counts: the listeners attach after the render
 * that made it active, a held key's repeats are ignored, and the release, `keyup` and `click` of the
 * input that opened it are never listened for. A scroll is the page's answer to something, not always
 * the person's: one in the two frames after it became active, or after focus moved, is that input's
 * own, as when `focus()` scrolls the field into view, and does not count. In the capture phase, so a
 * canvas that handles its own events cannot hide them.
 *
 * `useAnchoredTooltip`, `Toggletip`, an unavailable control's reason and `ConsequencePopover` close on it,
 * each with its own set.
 */
export function useNextInteraction(active: boolean, onInteraction: (event: Event) => void, options: NextInteractionOptions) {
  const latest = useRef({ onInteraction, options });
  latest.current = { onInteraction, options };
  useEffect(() => {
    if (!active) return undefined;
    const now = () => latest.current.options;
    const fire = (event: Event) => latest.current.onInteraction(event);
    // Scroll events are dispatched before the frame's animation callbacks: two frames on, any scroll
    // the opening input or a focus move caused has been dispatched.
    let quiet = 0;
    let frame = 0;
    const hush = () => {
      quiet = 2;
      cancelAnimationFrame(frame);
      const tick = () => { quiet -= 1; if (quiet > 0) frame = requestAnimationFrame(tick); };
      frame = requestAnimationFrame(tick);
    };
    hush();
    const onPointerDown = (event: PointerEvent) => {
      if (now().press !== false && !insideOf(event, now().inside)) fire(event);
    };
    const onWheel = (event: WheelEvent) => {
      if (now().wheel !== false && !insideOf(event, now().inside)) fire(event);
    };
    const onScroll = (event: Event) => {
      const { scroll, inside } = now();
      if (scroll === false || quiet > 0 || insideOf(event, inside)) return;
      const anchor = scroll?.() ?? null;
      if (anchor && !(event.target instanceof Node && event.target.contains(anchor))) return;
      fire(event);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      const { keys, inside } = now();
      if (keys === false || event.repeat || MODIFIERS.has(event.key)) return;
      if (keys && !keys(event)) return;
      if (insideOf(event, inside)) return;
      fire(event);
    };
    const onBlur = (event: Event) => { if (now().blur !== false) fire(event); };
    document.addEventListener('focusin', hush, true);
    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('wheel', onWheel, { capture: true, passive: true });
    document.addEventListener('scroll', onScroll, true);
    document.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('blur', onBlur);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('focusin', hush, true);
      document.removeEventListener('pointerdown', onPointerDown, true);
      document.removeEventListener('wheel', onWheel, { capture: true });
      document.removeEventListener('scroll', onScroll, true);
      document.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('blur', onBlur);
    };
  }, [active]);
}

/* --- One tip open at a time ------------------------------------------------------ */

/** The tip that is open: a toggletip, an unavailable control's reason, a segment's, a menu item's help or reason. */
let openTip: { close: () => void } | null = null;

/** Every tip that waits on a resting pointer shares one warm clock, so moving from one to the next opens it at once. */
export const tipWarmth = { closedAt: -Infinity };

/**
 * One tip open at a time, whatever kind it is (decisions/0038): while `open`, this one holds the record,
 * and taking it closes the one that held it. Internal: a product's own popups have no need to join once
 * DATUM's controls say why themselves. `ConsequencePopover` is not a tip and keeps its own rule.
 */
export function useOneOpenTip(open: boolean, close: () => void) {
  const me = useRef({ close });
  me.current.close = close;
  useEffect(() => {
    if (!open) return undefined;
    const self = me.current;
    if (openTip && openTip !== self) openTip.close();
    openTip = self;
    return () => { if (openTip === self) openTip = null; };
  }, [open]);
}

/* --- Focus going back ---------------------------------------------------------- */

const CLIPS = /^(hidden|clip|auto|scroll)$/;

/** The part of an element that can be seen: its box, clipped by each ancestor that clips and by the window. */
export function seenBox(element: Element) {
  let { top, bottom, left, right } = element.getBoundingClientRect();
  for (let at = element.parentElement; at && at !== element.ownerDocument.documentElement; at = at.parentElement) {
    const style = getComputedStyle(at);
    if (!CLIPS.test(style.overflowX) && !CLIPS.test(style.overflowY)) continue;
    const clip = at.getBoundingClientRect();
    top = Math.max(top, clip.top); bottom = Math.min(bottom, clip.bottom);
    left = Math.max(left, clip.left); right = Math.min(right, clip.right);
  }
  return { top: Math.max(top, 0), bottom: Math.min(bottom, window.innerHeight), left: Math.max(left, 0), right: Math.min(right, window.innerWidth) };
}

/**
 * A modal: DATUM's `Dialog` (marked, since React Aria's makes the rest of the page inert only once it
 * has finished entering), a native one, or one that says it is.
 */
const MODAL = '[data-datum-modal], dialog[open], [aria-modal="true"]';
/** Open: a native dialog shown as a modal, rendered, and not inside one that is closing. */
const isOpenModal = (element: Element) => {
  if (element.localName === 'dialog') {
    try { if (!element.matches(':modal')) return false; } catch { return false; }
  }
  if (element.closest('[hidden], [data-exiting]')) return false;
  return (element as HTMLElement).checkVisibility?.() ?? true;
};

/**
 * The modal on top, if one is open: the last open one in the document, as React Aria puts each dialog
 * at the body's end and a native one nested in another comes after it. Only it holds what the person
 * can reach: a dialog opened from a dialog is not behind the first.
 */
export function topModal(): Element | null {
  const open = [...document.querySelectorAll(MODAL)].filter(isOpenModal);
  return open[open.length - 1] ?? null;
}

/**
 * Whether focus may go to `element`: it is in the page, not inert, and not behind a modal that is open.
 * A modal makes what is outside it inert, at once or when it has finished entering; focus sent there is
 * lost to the page's body (Chromium 159 moves it there as the element turns inert), where Escape reaches
 * nothing (#94). A modal that opened in the same update counts: its own focus goes in.
 */
export function canTakeFocus(element: Element | null | undefined): element is HTMLElement {
  return element instanceof HTMLElement && element.isConnected && !behindModal(element);
}

/** Whether `element` is inert, or outside the modal on top: what the person can no longer reach. */
export function behindModal(element: Element): boolean {
  if (element.closest('[inert]')) return true;
  const modal = topModal();
  return !!modal && !modal.contains(element);
}

/**
 * Focus going back to where it came from, as F6 back and a closing surface send it. The page does not
 * move while at least half of the element can be seen; one that is mostly or wholly out of view (the
 * page scrolled sideways to reach the surface, say) is scrolled the least distance into it, so focus is
 * not left where it cannot be seen (WCAG 2.4.11, #74). Half, not all: a large element such as a canvas
 * may be clipped on purpose, and scrolling its container would move what it shows.
 *
 * Never to an element that cannot take it (`canTakeFocus`): inert, or behind a modal that is open, as
 * when the click that closed the surface opened that modal (#94). Says whether focus went.
 */
export function focusBack(element: HTMLElement): boolean {
  if (!canTakeFocus(element)) return false;
  element.focus({ preventScroll: true });
  const box = element.getBoundingClientRect();
  const seen = seenBox(element);
  const area = Math.max(0, seen.bottom - seen.top) * Math.max(0, seen.right - seen.left);
  if (area < (box.width * box.height) / 2) element.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  return true;
}

/* --- F6 ---------------------------------------------------------------------- */

/** The surfaces F6 reaches now, the latest opened last: only that one answers. */
const f6Order: Array<RefObject<HTMLElement | null>> = [];

/**
 * F6 to a non-modal surface that arrived without taking focus, and back: from anywhere, F6 moves focus
 * to `first()` (or the surface), and F6 from inside returns it to where it was. In the capture phase,
 * so a canvas that handles its own keys cannot keep the person out. With several open, the one that
 * opened last answers (decisions/0033, 0036). Closing with focus inside returns it.
 *
 * Spread `focusProps` on the surface, so focus that came in by Tab or a click also knows its way back.
 */
export function useF6Route(open: boolean, ref: RefObject<HTMLElement | null>, first: () => HTMLElement | null) {
  // Where focus was before it came in, and whether it is inside now.
  const from = useRef<HTMLElement | null>(null);
  const inside = useRef(false);
  const firstRef = useRef(first);
  firstRef.current = first;

  const back = useCallback(() => {
    inside.current = false;
    const target = from.current;
    from.current = null;
    // Where it came from may have gone, or be behind a modal that opened since: then not there.
    if (!(target && focusBack(target)) && ref.current?.contains(document.activeElement)) (document.activeElement as HTMLElement).blur();
  }, [ref]);

  useEffect(() => {
    if (!open) return undefined;
    f6Order.push(ref);
    const onKey = (event: KeyboardEvent) => {
      const el = ref.current;
      if (!el || event.key !== 'F6' || event.altKey || event.ctrlKey || event.metaKey) return;
      if (f6Order[f6Order.length - 1] !== ref || event.defaultPrevented) return;
      event.preventDefault();
      if (el.contains(document.activeElement)) { back(); return; }
      from.current = document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : null;
      (firstRef.current() ?? el).focus();
    };
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('keydown', onKey, true);
      const at = f6Order.lastIndexOf(ref);
      if (at >= 0) f6Order.splice(at, 1);
    };
  }, [open, ref, back]);

  // Closing with focus inside returns it, rather than leaving it on the page's body.
  useLayoutEffect(() => {
    if (!open && inside.current) back();
  }, [open, back]);

  const focusProps = {
    onFocus(event: FocusEvent<HTMLElement>) {
      if (!inside.current && !(event.relatedTarget instanceof Node && ref.current?.contains(event.relatedTarget))) {
        from.current ??= event.relatedTarget instanceof HTMLElement ? event.relatedTarget : null;
      }
      inside.current = true;
    },
    onBlur(event: FocusEvent<HTMLElement>) {
      // Focus that goes nowhere, as when a button is removed, has not left for somewhere else.
      if (event.relatedTarget instanceof Node && !ref.current?.contains(event.relatedTarget)) {
        inside.current = false;
        from.current = null;
      }
    },
  };
  return { back, focusProps };
}

/* --- Focus order -------------------------------------------------------------- */

const TABBABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]';

/** The elements Tab reaches, in document order. Positive tabindex is not honoured: DATUM never sets one. */
export function tabbables(root: ParentNode = document): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>(TABBABLE)].filter((element) =>
    element.tabIndex >= 0 && !element.closest('[inert], [hidden]') && (element.checkVisibility?.() ?? true));
}

/** The next Tab stop after `after` in the document, leaving out anything inside `skip`. */
export function nextTabbable(after: Element, skip: Element | null): HTMLElement | null {
  const all = tabbables();
  const position = (element: Element) => after.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING;
  return all.find((element) => element !== after && !after.contains(element) && !skip?.contains(element) && position(element)) ?? null;
}

/* --- Where focus was ------------------------------------------------------------ */

/** Overlays: focus inside one is not where a person was working. */
const OVERLAY = '.datum-popover, .datum-dialog, .datum-consequence, .datum-toggletip-content, .datum-notice';
/** Overlays that come and go over the work: all of them but a modal dialog, which is work while it is on top. */
const PASSING = '.datum-popover, .datum-consequence, .datum-toggletip-content, .datum-notice';
let lastOutside: HTMLElement | null = null;
let lastInDialog: HTMLElement | null = null;
let watchers = 0;
const track = (event: Event) => {
  if (!(event.target instanceof HTMLElement)) return;
  if (!event.target.closest(OVERLAY)) lastOutside = event.target;
  else if (!event.target.closest(PASSING)) lastInDialog = event.target;
};

/** Keeps `workingFocus` current while a component that needs it is mounted. */
export function useWorkingFocus() {
  useEffect(() => {
    if (watchers++ === 0) document.addEventListener('focusin', track, true);
    if (!lastOutside && document.activeElement instanceof HTMLElement && document.activeElement !== document.body) lastOutside = document.activeElement;
    return () => {
      if (--watchers === 0) document.removeEventListener('focusin', track, true);
    };
  }, []);
}

/**
 * Where the person was working: the focused element, or, while focus is on the body or in an overlay
 * that is closing, such as a menu that ran a command, the last element focused outside any overlay.
 * While a modal is open, the work is in it: the focused element there, or the last one focused there,
 * never one behind it (#94).
 */
export function workingFocus(): HTMLElement | null {
  const active = document.activeElement;
  const modal = topModal();
  if (modal) {
    const inModal = (element: Element | null): element is HTMLElement =>
      element instanceof HTMLElement && element.isConnected && modal.contains(element) && !element.closest(PASSING);
    if (inModal(active)) return active;
    return inModal(lastInDialog) ? lastInDialog : null;
  }
  if (active instanceof HTMLElement && active !== document.body && !active.closest(OVERLAY)) return active;
  return lastOutside?.isConnected ? lastOutside : null;
}

const FOCUSABLE = 'a[href], button, input, select, textarea, [tabindex]';

/** The element itself if it takes focus, else the first inside it that does. */
export function focusableIn(element: Element | null): HTMLElement | null {
  if (!(element instanceof HTMLElement) || !element.isConnected) return null;
  if (element.matches(FOCUSABLE) && !element.matches(':disabled')) return element;
  return element.querySelector<HTMLElement>(`${FOCUSABLE.split(', ').map((s) => `${s}:not(:disabled)`).join(', ')}`);
}
